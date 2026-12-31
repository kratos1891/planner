import { afterEach, expect, it, vi } from 'vitest'
import { atender } from '../supabase/functions/android/android'
import { ajustar } from './apartados'
import { crear, marcar, plannerInicial, type Datos, type Planner } from './datos'
import { filaDeEnlace } from './enlaces'
import { alarmasDe, avisosDe, paqueteDe } from './paquete'
import { aplanar } from './sincronizar'

const ahora = new Date('2026-12-30T10:00:00')
const con = (...ds: (Partial<Datos> & { titulo: string })[]): Planner => ds.reduce((p, d) => crear(p, { fecha: '', ...d } as Datos), plannerInicial)
const perfil = (p: Planner, x: Partial<Planner['perfil']>): Planner => ({ ...p, perfil: { ...p.perfil, ...x } })
const horas = (p: Planner, d = ahora) => avisosDe(p, d).map(a => `${a.cuando} ${a.texto}`)

it('los avisos salen antes de cada actividad, y de noche esperan', () => {
  const p = perfil(con({ titulo: 'Dentista', fecha: '2026-12-31', hora: '15:00' }), { resumen: null })
  expect(horas(p)).toEqual(['2026-12-30T15:00 Mañana a las 15:00', '2026-12-31T08:00 Hoy a las 15:00', '2026-12-31T14:00 En 1 hora, a las 15:00'])
  expect(horas(perfil(p, { silencio: null }))[1]).toBe('2026-12-31T03:00 Hoy a las 15:00')
  // Empieza antes de que termine el silencio: suena igual a su hora
  expect(horas(perfil(con({ titulo: 'Vuelo', fecha: '2026-12-31', hora: '06:00', avisos: [60] }), { resumen: null }))).toEqual(['2026-12-31T05:00 En 1 hora, a las 6:00'])
  // Dos que el silencio junta: sale uno
  expect(horas(perfil(con({ titulo: 'Clase', fecha: '2026-12-31', hora: '09:00', avisos: [120, 180, 0] }), { resumen: null }))).toEqual(['2026-12-31T08:00 En 1 hora, a las 9:00', '2026-12-31T09:00 Es ahora, a las 9:00'])
})

it('lo hecho y lo que ya pasó no avisa, y el resumen cuenta el día', () => {
  const p = con({ titulo: 'Uno', fecha: '2026-12-31', hora: '15:00', avisos: [] }, { titulo: 'Dos', fecha: '2026-12-31' })
  expect(avisosDe(p, ahora)).toEqual([{ id: 'resumen', cuando: '2026-12-31T08:00', titulo: 'Hoy tenés 2 actividades', texto: '15:00 Uno y Dos' }])
  expect(avisosDe(p, new Date('2026-12-31T08:00:00'))).toEqual([])
  const q = con({ titulo: 'Uno', fecha: '2026-12-30', hora: '15:00' })
  expect(avisosDe(q, ahora)).toHaveLength(1)
  expect(avisosDe(marcar(q, { actividad: q.actividades[0], fecha: '2026-12-30' } as never, 'hecha'), ahora)).toEqual([])
})

it('las alarmas de dos semanas, con los cambios de un solo día', () => {
  expect(alarmasDe(plannerInicial, ahora)).toEqual([])
  const p = ajustar(plannerInicial, 'sueño', { alarma: true, despertar: [null, '07:00', '07:00', '07:00', '07:00', '07:00', null], solo: { '2026-12-31': '09:30', '2027-01-01': '' } })
  expect(alarmasDe(p, ahora).slice(0, 2)).toEqual(['2026-12-31T09:30', '2027-01-04T07:00'])
  expect(alarmasDe(p, new Date('2026-12-30T06:59:00'))[0]).toBe('2026-12-30T07:00')
  expect(alarmasDe(p, new Date('2026-12-30T07:00:00'))[0]).toBe('2026-12-31T09:30')
})

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
const k = 'ab'.repeat(24)
async function servidor(p: Planner) {
  const fila = await filaDeEnlace('android', k), guardado: { usuario: string; clave: string; datos: unknown }[] = []
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-30T13:00:00Z') })
  vi.stubGlobal('Deno', { env: { get: (n: string) => ({ SUPABASE_URL: 'https://nube.prueba', SUPABASE_SERVICE_ROLE_KEY: 'eyLlave' })[n] } })
  vi.stubGlobal('fetch', async (dir: string, init: RequestInit = {}) => {
    if (init.method === 'POST') { guardado.push(...JSON.parse(String(init.body))); return new Response('') }
    const u = new URL(dir), clave = u.searchParams.get('clave')
    if (u.pathname.endsWith('calendarios_google')) return Response.json([])
    if (clave) return Response.json(clave === `eq.${fila}` ? [{ usuario: 'yo' }] : [])
    expect(u.searchParams.get('usuario')).toBe('eq.yo')
    return Response.json(Object.entries(aplanar(p)).map(([c, datos]) => ({ clave: c, datos })))
  })
  const pedir = async (cuerpo: object) => { const r = await atender(new Request('https://x/android', { method: 'POST', body: JSON.stringify(cuerpo) })); return { estado: r.status, j: await r.json() } }
  return { pedir, guardado }
}

it('la función contesta lo mismo que arma la página, y guarda lo marcado en el widget', async () => {
  const p = con({ titulo: 'Dentista', fecha: '2026-12-30', hora: '15:00' }, { titulo: 'Leer' })
  const { pedir, guardado } = await servidor(p), zona = 'America/Montevideo'
  const uno = await pedir({ k, zona })
  expect(uno.j).toEqual(JSON.parse(JSON.stringify(paqueteDe(p, ahora))))
  expect(guardado).toEqual([])
  const [a, b] = p.actividades, dos = await pedir({ k, zona, hechas: [{ id: a.id, fecha: '2026-12-30' }, { id: b.id, fecha: '' }, { id: 'otra', fecha: '2026-12-30' }, { id: 1 }, null] })
  expect(dos.j).toMatchObject({ faltan: 0, total: 0, grupos: [] })
  expect(guardado.every(x => x.usuario === 'yo')).toBe(true)
  expect(guardado.map(x => x.clave)).toContain(`registro|${a.id}|2026-12-30`)
})

it('sin la clave correcta no contesta nada', async () => {
  const { pedir, guardado } = await servidor(con({ titulo: 'Dentista', fecha: '2026-12-30' }))
  for (const mala of [undefined, '', 'cd'.repeat(24), `${k}&`, { k }]) expect(await pedir({ k: mala, hechas: [{ id: 'x', fecha: '' }] })).toEqual({ estado: 401, j: { error: 'desconectada' } })
  expect(guardado).toEqual([])
})
