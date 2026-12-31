import { afterEach, expect, it, vi } from 'vitest'
import { atender } from '../../supabase/functions/lista/lista'
import { crear, marcar, plannerInicial, type Datos, type Planner } from '../datos'
import { filaDeEnlace } from '../enlaces'
import { aplanar } from '../sincronizar'
import { ordenar } from './lista'
import { enRenglones } from './texto'

const ahora = new Date('2026-12-30T10:00:00')
const con = (...ds: (Partial<Datos> & { titulo: string })[]): Planner => ds.reduce((p, d) => crear(p, { fecha: '', ...d } as Datos), plannerInicial)

it('separa por día, con la hora adelante', () => {
  const p = con({ titulo: 'Dentista', fecha: '2026-12-30', hora: '15:00' }, { titulo: 'Comprar pan', fecha: '2026-12-30' }, { titulo: 'Médico', fecha: '2026-12-31', hora: '08:00' }, { titulo: 'Leer' })
  expect(enRenglones(p, ahora)).toBe('HOY\n15:00 Dentista\n• Comprar pan\n\nMAÑANA\n08:00 Médico\n\nSIN DÍA\n• Leer')
  expect(enRenglones(p, ahora, [], 2)).toBe('HOY\n15:00 Dentista\n• Comprar pan\n\ny 2 más')
  const enOrden = ordenar(p, [...p.actividades].reverse().map(a => a.id))
  expect(enRenglones(enOrden, ahora)).toBe('EN TU ORDEN\n• Leer\nmañana 08:00 Médico\n• Comprar pan\n15:00 Dentista')
  expect(enRenglones(plannerInicial, ahora)).toBe('No queda nada pendiente.')
  expect(enRenglones(con({ titulo: 'Una tarea con un nombre larguísimo que no entra', fecha: '2026-12-30' }), ahora)).toBe('HOY\n• Una tarea con un nombre larguísim…')
})

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
it('el enlace muestra las tareas de su cuenta, y no escribe nada', async () => {
  const k = 'ab'.repeat(24), clave = await filaDeEnlace('lista', k)
  const p = con({ titulo: 'Dentista', fecha: '2026-12-30', hora: '15:00' }, { titulo: 'Ya está', fecha: '2026-12-30' })
  const filas = Object.entries(aplanar(marcar(p, { actividad: p.actividades[1], fecha: '2026-12-30' } as never, 'hecha'))).map(([c, datos]) => ({ clave: c, datos }))
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-30T13:00:00Z') })
  vi.stubGlobal('Deno', { env: { get: (n: string) => ({ SUPABASE_URL: 'https://nube.prueba', SUPABASE_SERVICE_ROLE_KEY: 'eyLlave' })[n] } })
  vi.stubGlobal('fetch', (dir: string, init: RequestInit = {}) => {
    expect(init.method).toBe('GET')
    const u = new URL(dir), pedida = u.searchParams.get('clave')
    if (!pedida) expect(u.searchParams.get('usuario')).toBe('eq.u1')
    return Promise.resolve(new Response(JSON.stringify(pedida === `eq.${clave}` ? [{ usuario: 'u1', datos: { creada: 'x', zona: 'America/Montevideo' } }] : !pedida && u.pathname.endsWith('/elementos') ? filas : [])))
  })
  const pedir = async (con: string) => (await atender(new Request(`https://nube.prueba/functions/v1/lista?k=${con}`))).text()
  expect(await pedir(k)).toBe('HOY\n15:00 Dentista')
  for (const mala of ['cd'.repeat(24), 'x', '']) expect(await pedir(mala)).toMatch(/^Este widget quedó desconectado/)
  expect((await atender(new Request('https://nube.prueba/lista', { method: 'POST' }))).status).toBe(405)
})
