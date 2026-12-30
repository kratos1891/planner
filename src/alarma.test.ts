import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { atender } from '../supabase/functions/alarma/alarma'
import { filaDeEnlace } from './enlaces'

const nube = 'https://nube.prueba', clave = 'ab'.repeat(24)
let filas: Record<string, unknown>, subido: { usuario: string; clave: string; datos: Record<string, unknown> }[], anda: boolean
beforeEach(async () => {
  subido = []; anda = true
  filas = { [await filaDeEnlace('alarma', clave)]: { creada: 'x', zona: 'America/Montevideo' }, 'ajuste|sueño': { alarma: true, despertar: [null, '07:00', '07:00', '07:00', '06:15', '07:00', null] } }
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T00:00:00Z') }) // en Montevideo, miércoles 30 a las 21:00
  vi.stubGlobal('Deno', { env: { get: (n: string) => ({ SUPABASE_URL: nube, SUPABASE_SERVICE_ROLE_KEY: 'eyLlave' })[n] } })
  vi.stubGlobal('fetch', (dir: string, init: RequestInit = {}) => {
    const u = new URL(dir), fila = (u.searchParams.get('clave') ?? '').replace(/^eq\./, '')
    if (!anda) return Promise.resolve(new Response('', { status: 500 }))
    if (init.method === 'POST') { for (const f of JSON.parse(init.body as string)) { subido.push(f); filas[f.clave] = f.datos } return Promise.resolve(new Response(null, { status: 201 })) }
    if (!fila.startsWith('alarma|')) expect(u.searchParams.get('usuario')).toBe('eq.u1') // nunca se piden filas sin decir de quién
    return Promise.resolve(new Response(JSON.stringify(u.pathname.endsWith('/elementos') && filas[fila] ? [{ usuario: 'u1', datos: filas[fila] }] : [])))
  })
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
const pedir = async (cola = '', k = clave) => { const r = await atender(new Request(`${nube}/functions/v1/alarma?k=${k}${cola}`)); return [r.status, await r.text()] }

it('dice la hora de mañana en la zona de la persona, y deja anotado que la leyeron', async () => {
  expect(await pedir()).toEqual([200, '06:15'])
  expect(subido).toMatchObject([{ usuario: 'u1', datos: { zona: 'America/Montevideo', vista: '2026-12-31T00:00:00.000Z', dijo: '06:15' } }])
})

it('dice que no si está apagada, si mañana no toca o si nunca se usó', async () => {
  filas['ajuste|sueño'] = { alarma: false }
  expect(await pedir()).toEqual([200, 'no'])
  filas['ajuste|sueño'] = { alarma: true, solo: { '2026-12-31': '' } }
  expect(await pedir()).toEqual([200, 'no'])
  delete filas['ajuste|sueño']
  expect(await pedir()).toEqual([200, 'no'])
})

it('si algo falla no manda ninguna hora: el atajo busca dos puntos y deja la alarma que estaba', async () => {
  anda = false
  const [estado, dijo] = await pedir()
  expect(estado).toBe(500)
  expect(dijo).not.toContain(':')
  anda = true
  for (const k of ['cd'.repeat(24), 'x', '']) { const [e, t] = await pedir('', k); expect(e).toBe(404); expect(t).not.toContain(':') }
  expect((await atender(new Request(`${nube}/functions/v1/alarma?k=${clave}`, { method: 'POST' }))).status).toBe(405)
  expect(subido).toEqual([])
})

it('anota cuándo te dormiste y cuándo te despertaste, sin pisar lo que ya estaba', async () => {
  expect((await pedir('&a=duermo'))[1]).toBe('Anotado: te dormiste a las 21:00.')
  vi.setSystemTime(new Date('2026-12-31T09:20:00Z'))
  expect((await pedir('&a=desperte'))[1]).toBe('Anotado: te despertaste a las 06:20.')
  vi.setSystemTime(new Date('2026-12-31T12:00:00Z'))
  expect((await pedir('&a=desperte'))[1]).toBe('Ya estaba anotado que te despertaste a las 06:20.')
  expect(filas['noche|2026-12-31']).toEqual({ acosto: '21:00', desperto: '06:20' })
})
