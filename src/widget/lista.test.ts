import { expect, it } from 'vitest'
import { anotar, completar, cuandoEs, planDe, tareas, type Fila } from './lista'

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
  expect(titulos(sumar(filas, cambios))).toEqual(['Estudiar', 'Comprar pan', 'Llamar a Ana', 'Disco duro'])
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
