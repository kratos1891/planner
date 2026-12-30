import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { atender, loDicho } from '../supabase/functions/siri/siri'
import { crear, delDia, bandeja, plannerInicial, type Planner } from './datos'
import { repartir } from './eventos'
import { filaDeEnlace } from './enlaces'
import { atenderSiri, type Memoria } from './siri'
import { aplanar, armar } from './sincronizar'

const hoy = '2026-12-29', ahora = new Date(2026, 11, 29, 14, 0) // martes
const creada = [
  { titulo: 'Estudiar química', hora: '15:00', minutos: 60, fecha: hoy },
  { titulo: 'Dentista', hora: '10:30', fecha: '2026-12-31' },
  { titulo: 'Comprar auriculares', fecha: '' },
].reduce((q, d) => crear(q, d), plannerInicial)
const base = { ...creada, actividades: creada.actividades.map((a, orden) => ({ ...a, orden })) } // el reloj de las pruebas es otro: sin esto, el orden dependería del día en que se corren

/** Una charla con Siri: cada pedido guarda y recuerda, como en la nube. */
function charla(preguntar?: Parameters<typeof atenderSiri>[0]['preguntar']) {
  let mapa: Record<string, unknown> = JSON.parse(JSON.stringify(aplanar(base))), memoria: Memoria = {}, reloj = 1e12
  return {
    plan: () => armar(mapa),
    pasan: (ms: number) => { reloj += ms },
    async di(dicho: string, ms = 60_000) {
      reloj += ms
      const r = await atenderSiri({ plan: armar(mapa), dicho, ahora, nombre: 'Ana', eventos: () => [], memoria, preguntar, reloj })
      memoria = JSON.parse(JSON.stringify(r.memoria))
      mapa = { ...mapa }
      for (const { clave, datos } of JSON.parse(JSON.stringify(r.cambios))) if (datos === null) delete mapa[clave]; else mapa[clave] = datos
      return r.texto
    },
  }
}
const ver = (p: Planner, f: string) => (f ? delDia(p, f) : bandeja(p)).map(o => [o.titulo, o.hora, o.estado].filter(Boolean).join(' '))

it('anota, corrige y deshace en pedidos separados', async () => {
  const s = charla()
  expect(await s.di('podar mañana a las 3')).toBe('Anoté Podar para mañana a las 3 de la tarde.')
  expect(await s.di('no, a las 5')).toBe('Pasé Podar para mañana a las 5 de la tarde.')
  expect(ver(s.plan(), '2026-12-30')).toEqual(['Podar 17:00'])
  expect(await s.di('deshacer')).toBe('Listo, lo deshice.')
  expect(ver(s.plan(), '2026-12-30')).toEqual(['Podar 15:00'])
  expect(await s.di('ya hice estudiar química')).toContain('Marqué Estudiar química como hecha')
  expect(await s.di('deshacer')).toBe('Listo, lo deshice.')
  expect(ver(s.plan(), hoy)).toEqual(['Estudiar química 15:00'])
})

it('borra solo lo que se anotó por acá recién', async () => {
  const s = charla()
  expect(await s.di('borrá el dentista')).toBe('Para borrar, abrí el planner.')
  await s.di('comprar pan')
  await s.di('mejor el jueves a las 5')
  expect(ver(s.plan(), '2026-12-31')).toEqual(['Dentista 10:30', 'Comprar pan 17:00'])
  expect(await s.di('mejor borrala')).toBe('Borré Comprar pan.')
  expect(ver(s.plan(), '2026-12-31')).toEqual(['Dentista 10:30'])
  expect(await s.di('deshacer')).toBe('Listo, lo deshice.')
  expect(ver(s.plan(), '2026-12-31')).toEqual(['Dentista 10:30', 'Comprar pan 17:00'])
  expect(await s.di('borrá comprar pan')).toBe('Borré Comprar pan.')
  await s.di('comprar pan')
  s.pasan(11 * 60_000)
  expect(await s.di('borrá comprar pan')).toBe('Para borrar, abrí el planner.')
  expect(await s.di('deshacer')).toBe('No hay nada reciente para deshacer.')
  expect(ver(s.plan(), '2026-12-31')).toEqual(['Dentista 10:30'])
})

it('un pedido repetido por el iPhone no se hace dos veces, uno dicho más tarde sí', async () => {
  const s = charla()
  expect(await s.di('comprar pan')).toBe(await s.di('comprar pan', 3000))
  expect(ver(s.plan(), '')).toEqual(['Comprar pan', 'Comprar auriculares'])
  await s.di('comprar pan')
  expect(ver(s.plan(), '')).toHaveLength(3)
})

it('lo que no sabe se lo pregunta a Groq, con la charla y la agenda, y sin dejarle borrar', async () => {
  const pedidos: { pregunta: string; agenda: string; historial: { content: string }[] }[] = []
  let contesta: unknown = { respuesta: 'Ganó Uruguay.', acciones: [] }
  const s = charla(p => { pedidos.push(p); return Promise.resolve(contesta as { respuesta: string; acciones: unknown }) })
  expect(await s.di('¿Quién ganó el mundial de 1950?')).toBe('Ganó Uruguay.')
  expect(pedidos[0].agenda).toContain('Estudiar química')
  contesta = { respuesta: 'Listo, te anoté las compras.', acciones: [{ tipo: 'anotar', titulo: 'Compras', fecha: '2026-12-30', pasos: ['Pan', 'Leche'] }] }
  expect(await s.di('¿me ayudás con lo que falta para la cena?')).toBe('Listo, te anoté las compras.')
  expect(pedidos[1].historial.map(m => m.content)).toEqual(['¿Quién ganó el mundial de 1950?', 'Ganó Uruguay.'])
  expect(await s.di('mejor el viernes')).toBe('Pasé Compras para el viernes, 1 de enero.')
  contesta = { respuesta: 'Borré el dentista.', acciones: [{ tipo: 'borrar', id: 'a2' }] }
  expect(await s.di('¿podés sacar lo que ya no me sirve?')).toBe('Para borrar, abrí el planner.')
  contesta = undefined
  expect(await s.di('¿Quién ganó el mundial de 1954?')).toBe('Eso todavía no lo sé responder.')
  expect(await charla().di('¿Quién ganó el mundial?')).toBe('Eso todavía no lo sé responder.')
})

it('entiende lo dicho venga como venga', async () => {
  const get = (t: string) => loDicho(new Request(`https://x.y/siri?k=1&t=${t}`)), post = (body: string) => loDicho(new Request('https://x.y/siri?k=1&t=', { method: 'POST', body }))
  expect(await get('%C2%BFQu%C3%A9%20tengo%20hoy%3F')).toBe('¿Qué tengo hoy?')
  expect(await get('¿Qué tengo hoy?')).toBe('¿Qué tengo hoy?')
  expect(await get('comprar%2520pan')).toBe('comprar pan')
  expect(await get('pan & queso 50%')).toBe('pan & queso 50%')
  expect(await get('')).toBe('')
  expect(await post('Comprar pan\n')).toBe('Comprar pan')
  expect(await post('{"texto":"Comprar pan"}')).toBe('Comprar pan')
})

// ---- La función, con la base y Google imitados ----

const nube = 'https://nube.prueba', clave = 'ab'.repeat(24)
const otras = Array.from({ length: 1500 }, (_, i) => ({ clave: `registro|viejo${String(i).padStart(4, '0')}|2026-01-01`, datos: { estado: 'hecha' } }))
let pedidos: string[], subido: { usuario: string; clave: string; datos: Record<string, unknown> }[], googleAnda: boolean
beforeEach(async () => {
  pedidos = []; subido = []; googleAnda = true
  const enlace = { usuario: 'u1', datos: { creada: '2026-12-29T08:00:00Z', zona: 'America/Montevideo' } }, mia = await filaDeEnlace('siri', clave)
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-30T01:30:00Z') }) // en Montevideo todavía es martes 29, 22:30
  vi.stubGlobal('Deno', { env: { get: (n: string) => ({ SUPABASE_URL: nube, SUPABASE_SERVICE_ROLE_KEY: 'eyLlave' })[n] } })
  vi.stubGlobal('fetch', (dir: string, init: RequestInit = {}) => {
    const u = new URL(dir), de = (x: string | null) => (x ?? '').replace(/^eq\./, ''), dar = (x: unknown) => Promise.resolve(new Response(JSON.stringify(x)))
    pedidos.push(`${init.method ?? 'GET'} ${u.host}${u.pathname}`)
    if (u.host === 'calendar.google.com') return googleAnda ? Promise.resolve(new Response(['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'UID:g1', 'DTSTART:20261230T160000Z', 'DTEND:20261230T170000Z', 'SUMMARY:Reunión', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'))) : Promise.reject(new Error('no'))
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer eyLlave')
    const tabla = u.pathname.split('/').pop()!, q = u.searchParams
    if (init.method === 'POST') { subido = JSON.parse(init.body as string); return Promise.resolve(new Response(null, { status: 201 })) }
    if (tabla === 'elementos' && q.has('clave')) return dar(de(q.get('clave')) === mia ? [enlace] : [])
    expect(de(q.get('usuario'))).toBe('u1') // nunca se piden filas sin decir de quién
    if (tabla === 'elementos') return dar([...Object.entries(aplanar(base)).map(([clave, datos]) => ({ clave, datos })), ...otras].sort((a, b) => a.clave < b.clave ? -1 : 1).slice(Number(q.get('offset')), Number(q.get('offset')) + Number(q.get('limit'))))
    if (tabla === 'calendarios_google') return dar([{ id: 'c1', nombre: 'Trabajo', direccion: 'https://calendar.google.com/calendar/ical/yo%40x.com/private-0/basic.ics' }])
    return dar([])
  })
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
const pedir = async (cola: string, k = clave) => { const r = await atender(new Request(`${nube}/functions/v1/siri?k=${k}${cola}`)); return [r.status, await r.text()] }

it('la función contesta con la hora del lugar y lo de Google, y guarda en la cuenta del enlace', async () => {
  expect(await pedir('&t=qu%C3%A9%20tengo%20ma%C3%B1ana')).toEqual([200, 'Mañana tenés 1 cosa. A la 1 de la tarde, Reunión.'])
  expect(await pedir('&t=podar%20ma%C3%B1ana%20a%20las%203')).toEqual([200, 'Anoté Podar para mañana a las 3 de la tarde.'])
  expect(subido.map(f => [f.usuario, f.clave.split('|')[0]])).toEqual([['u1', 'actividad'], ['u1', 'siri']])
  expect(subido[0].datos).toMatchObject({ titulo: 'Podar', desde: '2026-12-30', hora: '15:00' })
  expect(subido[1]).toMatchObject({ clave: await filaDeEnlace('siri', clave), datos: { creada: '2026-12-29T08:00:00Z', zona: 'America/Montevideo', dicho: 'podar mañana a las 3' } })
  expect((await pedir(''))[1]).toBe('Hoy tenés 1 cosa. A las 3 de la tarde, Estudiar química.')
})

it('avisa si Google no contestó, y con una clave que no es no toca nada', async () => {
  googleAnda = false
  expect((await pedir('&t=qu%C3%A9%20tengo%20ma%C3%B1ana'))[1]).toBe('Mañana no tenés nada anotado. No pude mirar Google Calendar.')
  pedidos = []
  for (const k of ['cd'.repeat(24), 'x', '', `${clave}'`]) expect((await pedir('&t=comprar%20pan', k))[0]).toBe(404)
  expect(pedidos).toHaveLength(1)
  expect((await atender(new Request(`${nube}/functions/v1/siri?k=${clave}`, { method: 'DELETE' }))).status).toBe(405)
})

it('los eventos se ponen en la hora de cada lugar', () => {
  expect(repartir([{ id: 'c', nombre: 'C', eventos: [{ id: 'a|1', titulo: 'A', inicio: new Date(2026, 11, 29, 13).toISOString(), fin: new Date(2026, 11, 29, 14).toISOString() }] }]).get(hoy)?.[0].hora).toBe('13:00')
})

it('Supabase puede bajar del repositorio todo lo que usa: cada archivo se importa con su extensión', () => {
  const codigo = Object.fromEntries(Object.entries(import.meta.glob(['./**/*.ts', '../supabase/functions/**/*.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>)
    .map(([f, t]) => [new URL(f, 'file:///src/').pathname, t]))
  const usados = ['/supabase/functions/siri/index.ts']
  for (const f of usados) for (const [, ruta] of codigo[f].matchAll(/from '([^']+)'/g)) {
    if (ruta === 'ical.js') continue // está en deno.json
    const otro = new URL(ruta, `file://${f}`).pathname
    expect(codigo[otro], `${f} importa ${ruta}`).toBeTypeOf('string')
    if (!usados.includes(otro)) usados.push(otro)
  }
  expect(usados).toContain('/src/busqueda.ts')
})
