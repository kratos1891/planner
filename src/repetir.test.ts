import { expect, it } from 'vitest'
import { textoPlan, type Repeticion } from './datos'
import { juntar, separar } from './Repetir'

const hoy = '2026-12-29' // el último martes de diciembre
it.each<[Repeticion & { hasta?: string }, string]>([
  [{}, hoy], [{ dias: [1, 4] }, hoy], [{ dias: [2], cadaSemanas: 2 }, hoy], [{ cadaDias: 3 }, hoy], [{ cadaMeses: 1 }, hoy], [{ cadaMeses: 3, puesto: -1 }, hoy],
  [{ cadaMeses: 1, puesto: 2 }, '2027-01-12'], [{ cadaMeses: 1, delMes: 31 }, '2027-02-28'], [{ cadaMeses: 12 }, '2027-03-05'], [{ cadaMeses: 24, puesto: 2 }, '2027-05-09'],
  [{ dias: [2], hasta: '2027-06-30' }, hoy],
])('la pantalla no cambia lo guardado: %o', (r, fecha) => expect(juntar(separar(r, fecha), fecha)).toEqual(r))

it('nombra el día elegido de todas las maneras que valen', () => {
  const plan = (x: Partial<ReturnType<typeof separar>>, fecha: string, numero = 0) => textoPlan({ ...juntar({ ...separar({ cadaMeses: 1 }), ...x }, fecha, numero), fecha }, hoy)
  expect(plan({ cual: 'numero' }, hoy)).toBe('todos los meses, el 29')
  expect(plan({ cual: 'ultimo' }, hoy)).toBe('todos los meses, el último martes')
  expect(plan({ cual: 'cierre' }, '2027-02-28')).toBe('todos los meses, el último día')
  expect(plan({ modo: 'año', cual: 'puesto' }, '2027-05-09')).toBe('todos los años, el segundo domingo de mayo')
  // Con otro día, "el último" pasa a ser el que corresponda; y sin número válido, cada uno
  expect(plan({ cual: 'ultimo' }, '2027-01-12')).toBe('todos los meses, el segundo martes')
  expect(plan({ cada: 0 }, hoy)).toBe('todos los meses, el 29')
  // Lo del 31, abierto en febrero
  expect(plan({ cual: 'numero' }, '2027-02-28', 31)).toBe('todos los meses, el último día')
  expect(plan({ cual: 'numero' }, '2027-02-28', 30)).toBe('todos los meses, el 30')
})
