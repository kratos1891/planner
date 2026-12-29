import { expect, it } from 'vitest'
import { aMano, anotar, atender, completar, cuandoEs, ordenar, planDe, tareas, type Fila } from './lista'
import { pasar } from '../datos'

const ahora = new Date(2026, 11, 29, 10, 0)
const filas: Fila[] = [
  { clave: 'categoria|estudio', datos: { id: 'estudio', nombre: 'Estudio', color: '#fff' } },
  { clave: 'actividad|a', datos: { id: 'a', titulo: 'Estudiar', desde: '2026-12-29', hora: '15:00' } },
  { clave: 'actividad|b', datos: { id: 'b', titulo: 'Disco duro', desde: '' } },
  { clave: 'actividad|c', datos: { id: 'c', titulo: 'Correr', desde: '2026-12-01', dias: [2] } },
  { clave: 'registro|c|2026-12-29', datos: { estado: 'hecha' } },
]
const sumar = (f: Fila[], c: Fila[]) => [...f.filter(x => !c.some(y => y.clave === x.clave)), ...c]
const titulos = (f: Fila[]) => tareas(planDe(f), ahora).map(o => o.titulo)

it('muestra lo que falta de hoy y la bandeja', () => expect(titulos(filas)).toEqual(['Estudiar', 'Disco duro']))

it('anota entendiendo el día y la hora, y manda solo lo nuevo', () => {
  const r = anotar(planDe(filas), ['dentista mañana 15:00 #estudio'], ahora)
  expect(r.dichos).toEqual(['Dentista: mañana a las 15:00'])
  expect(r.cambios).toHaveLength(1)
  expect(r.cambios[0].datos).toMatchObject({ desde: '2026-12-30', hora: '15:00', categoria: 'estudio' })
})

it('anota varias juntas y las deja en el orden en que se escribieron', () => {
  const { cambios, dichos } = anotar(planDe(filas), ['comprar pan', '', 'llamar a Ana', 'gimnasio lunes y jueves 19:00'], ahora)
  expect(dichos).toHaveLength(3)
  expect(titulos(sumar(filas, cambios))).toEqual(['Estudiar', 'Gimnasio', 'Comprar pan', 'Llamar a Ana', 'Disco duro']) // la rutina, por la próxima vez que toca
})

it('lo que tiene fecha más adelante también se ve, con su día', () => {
  const f = sumar(filas, anotar(planDe(filas), ['juntada viernes 15:00', 'dentista mañana', 'viaje 20/1'], ahora).cambios)
  expect(tareas(planDe(f), ahora).map(o => `${o.titulo} ${cuandoEs(o, ahora)}`.trim())).toEqual(['Estudiar 15:00', 'Dentista mañana', 'Juntada vie 15:00', 'Viaje 20/1', 'Disco duro'])
})

it('completa lo de hoy y lo de la bandeja', () => {
  let f = filas
  for (const o of tareas(planDe(f), ahora)) f = sumar(f, completar(planDe(f), o, ahora))
  expect(titulos(f)).toEqual([])
  expect(f.find(x => x.clave === 'registro|b|2026-12-29')?.datos).toMatchObject({ estado: 'hecha' })
})

it('hablado: anota, marca y mueve con las reglas del asistente', () => {
  const p = planDe(filas)
  const r = atender(p, 'Anotá dentista mañana a las tres de la tarde.', ahora)
  expect(r.texto).toBe('Anoté Dentista para mañana a las 3 de la tarde.')
  expect(r.cambios).toHaveLength(1)
  expect(r.cambios[0]).toMatchObject({ clave: `actividad|${r.nueva}`, datos: { titulo: 'Dentista', desde: '2026-12-30', hora: '15:00' } })
  expect(titulos(sumar(filas, atender(p, 'ya hice estudiar', ahora).cambios))).toEqual(['Disco duro'])
  expect(atender(p, 'pasá estudiar al viernes', ahora).cambios.length).toBeGreaterThan(0)
  expect(atender(p, 'comprar pan', ahora).cambios[0].datos).toMatchObject({ titulo: 'Comprar pan', desde: '' })
})

it('hablado: corregir reescribe la misma tarea', () => {
  const mal = atender(planDe(filas), 'dentista mañana', ahora)
  const f = sumar(filas, mal.cambios)
  const bien = atender(planDe(f), 'dentista viernes 16:00', ahora, undefined, mal.nueva)
  expect(bien.cambios).toHaveLength(1)
  expect(titulos(sumar(f, bien.cambios))).toEqual(['Estudiar', 'Dentista', 'Disco duro'])
  expect(bien.cambios[0].datos).toMatchObject({ id: mal.nueva, desde: '2027-01-01', hora: '16:00' })
})

it('hablado: contesta sin guardar nada, y no promete lo que el widget no puede', () => {
  const p = planDe(filas), t = (s: string) => { const r = atender(p, s, ahora); expect(r.cambios).toEqual([]); return r.texto }
  expect(t('¿Qué tengo hoy?')).toContain('Estudiar')
  expect(t('borrá disco duro')).toBe('Para borrar, abrí el planner.')
  expect(t('abrí la semana')).toBe('Las pantallas se ven abriendo el planner.')
  expect(t('deshacer')).toBe('Para deshacer, abrí el planner.')
  expect(t('¿Quién ganó el mundial de 1950?')).toContain('Preguntáselo al asistente')
  expect(t('cómo voy')).not.toContain('Llevás')
  expect(t('mostrame el tutorial')).toContain('Ayuda')
})

const variadas: Fila[] = [
  ['bandeja', { desde: '' }], ['viernes', { desde: '2027-01-01' }], ['mañana sin hora', { desde: '2026-12-30' }], ['mañana 20', { desde: '2026-12-30', dias: [0, 1, 2, 3, 4, 5, 6], hora: '20:00' }],
  ['mañana 15', { desde: '2026-12-30', hora: '15:00' }], ['hoy sin hora', { desde: '2026-12-29' }], ['hoy 18', { desde: '2026-12-29', hora: '18:00' }], ['hoy 11', { desde: '2026-12-01', dias: [2], hora: '11:00' }], ['en un mes', { desde: '2027-01-29' }],
].map(([t, d]) => ({ clave: `actividad|${t}`, datos: { id: t, titulo: t, ...d as object } }))
const enOrden = ['hoy 11', 'hoy 18', 'hoy sin hora', 'mañana 15', 'mañana 20', 'mañana sin hora', 'viernes', 'en un mes', 'bandeja']

it('por tiempo: arriba la que falta menos, y cada rutina una sola vez', () => {
  expect(titulos(variadas)).toEqual(enOrden)
  // La rutina hecha hoy no vuelve a aparecer enseguida como la de la próxima vez
  expect(titulos([...variadas, { clave: 'registro|hoy 11|2026-12-29', datos: { estado: 'hecha' } }])).toEqual(enOrden.slice(1))
})

it('a mano: respeta el orden elegido, lo nuevo va arriba y se puede volver', () => {
  const p = planDe(variadas), al = [...enOrden].reverse()
  const q = ordenar(p, al)
  expect(aMano(p)).toBe(false)
  expect(aMano(q)).toBe(true)
  const ver = (x: typeof p) => tareas(x, ahora).map(o => o.titulo)
  expect(ver(q)).toEqual(al)
  const nueva = anotar(q, ['pan'], ahora).cambios
  expect(ver(planDe([...q.actividades.map(a => ({ clave: `actividad|${a.id}`, datos: a })), ...nueva]))).toEqual(['Pan', ...al])
  // Cambiarle el día a una no la saca de su lugar
  expect(ver(pasar(q, tareas(q, ahora)[0], '2026-12-31'))).toEqual(al)
  expect(ordenar(q).actividades).toEqual(p.actividades)
})
