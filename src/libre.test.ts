import { expect, it } from 'vitest'
import { bandeja, crear, delDia, plannerInicial } from './datos'
import { agenda, preparar } from './libre'

const hoy = '2026-12-29', ahora = new Date(2026, 11, 29, 14, 0)
const p = [
  { titulo: 'Estudiar', hora: '15:00', minutos: 60, fecha: hoy },
  { titulo: 'Gimnasio', hora: '08:00', fecha: hoy, dias: [3, 4] },
  { titulo: 'Idea | rara', fecha: '' },
].reduce((q, d) => crear(q, d), plannerInicial)
const { texto, refs } = agenda(p, ahora, hoy, 'Ana')
const id = (t: string) => [...refs].find(([, o]) => o.titulo.startsWith(t))![0]
const con = (...a: unknown[]) => preparar(a, refs, p, hoy)

it('describe la agenda en pocas líneas', () => {
  expect(texto).toContain('| 2026-12-29 | 15:00 | 60 | Estudiar | pendiente')
  expect(texto).toContain('Idea   rara')
})
it('aplica varias acciones juntas', () => {
  const q = con(
    { tipo: 'anotar', titulo: 'Pan', fecha: null, hora: null, categoria: 'inventada' },
    { tipo: 'cambiar', id: id('Estudiar'), hora: '17:00' },
    { tipo: 'completar', id: id('Idea') },
    { tipo: 'borrar', id: id('Gimnasio') },
    { tipo: 'abrir', vista: 'semana' },
  )
  const r = q.cambio!(p)
  expect(q.vista).toBe('semana')
  expect(bandeja(r).map(o => [o.titulo, o.categoria])).toEqual([['Pan', undefined]])
  expect(delDia(r, hoy).map(o => [o.titulo, o.hora, o.minutos, o.estado])).toEqual([['Estudiar', '17:00', 60, undefined], ['Idea | rara', undefined, undefined, 'hecha']])
  expect(['2026-12-30', '2026-12-31'].map(f => delDia(r, f).length)).toEqual([0, 1])
})
it('ignora lo que no existe o no tiene sentido', () => {
  expect(con({ tipo: 'borrar', id: 'a99' }, { tipo: 'anotar', titulo: ' ' }, { tipo: 'explotar', id: id('Estudiar') }, null, 7).cambio).toBeUndefined()
  expect(preparar('nada', refs, p, hoy).cambio).toBeUndefined()
  const r = con({ tipo: 'anotar', titulo: 'X', fecha: '2026-02-31', hora: '25:00', minutos: -4, dias: [9] }).cambio!(p)
  expect(bandeja(r).find(o => o.titulo === 'X')).toMatchObject({ hora: undefined, minutos: undefined })
})

it('repite, suma notas y pasos, y descarta lo que no tiene sentido', () => {
  const uno = (a: object) => con({ tipo: 'anotar', titulo: 'X', ...a }).cambio!(p).actividades.at(-1)!
  expect(uno({ fecha: '2027-01-10', cada: 1, unidad: 'mes', puesto: null })).toMatchObject({ desde: '2027-01-10', cadaMeses: 1 })
  expect(uno({ fecha: '2027-01-12', cada: 1, unidad: 'mes', puesto: 1 })).toMatchObject({ cadaMeses: 1, puesto: 2 }) // ese es el segundo martes, diga lo que diga
  expect(uno({ fecha: '2027-05-09', cada: 1, unidad: 'año', puesto: 2 })).toMatchObject({ cadaMeses: 12, puesto: 2 })
  expect(uno({ dias: [5], cada: 2, unidad: 'semana', hasta: '2027-06-30' })).toMatchObject({ dias: [5], cadaSemanas: 2, desde: '2027-01-01', hasta: '2027-06-30' })
  expect(uno({ cada: 3, unidad: 'días' })).toMatchObject({ cadaDias: 3, desde: hoy })
  for (const a of [{ cada: 0, unidad: 'dia' }, { cada: 3, unidad: 'siglo' }, { cada: 9999, unidad: 'mes' }, { cada: 'dos', unidad: 'dia' }, { puesto: 2 }]) {
    const x = uno(a)
    expect([x.dias, x.cadaDias, x.cadaMeses, x.desde]).toEqual([undefined, undefined, undefined, ''])
  }
  expect(uno({ notas: ' Llevar los estudios ', pasos: ['Pan', ' ', 7, 'Leche'] })).toMatchObject({ notas: 'Llevar los estudios', pasos: [{ texto: 'Pan' }, { texto: 'Leche' }] })
  const q = crear(plannerInicial, { titulo: 'Súper', fecha: hoy, notas: 'Con | bolsa', pasos: [{ texto: 'Pan', hecho: true }, { texto: 'Leche' }] })
  const a = agenda(q, ahora, hoy, 'Ana')
  expect(a.texto).toContain('| Súper | pendiente | Con   bolsa | Leche')
  const r = preparar([{ tipo: 'cambiar', id: 'a1', pasos: ['Pan', 'Yerba'] }], a.refs, q, hoy).cambio!(q)
  expect(delDia(r, hoy)[0]).toMatchObject({ notas: 'Con | bolsa', pasos: [{ texto: 'Pan', hecho: true }, { texto: 'Leche' }, { texto: 'Yerba' }] })
})
