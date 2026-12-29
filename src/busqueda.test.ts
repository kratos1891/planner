import { expect, it } from 'vitest'
import { diaBuscado, encontrar, resaltar } from './busqueda'
import { plannerInicial, type Actividad, type Planner } from './datos'

const hoy = '2026-12-29'
const a = (id: string, titulo: string, desde: string, mas: Partial<Actividad> = {}): Actividad => ({ id, titulo, desde, orden: 0, ...mas })
const p: Planner = {
  ...plannerInicial,
  actividades: [
    a('den', 'Dentista', '2027-01-05', { hora: '09:30', notas: 'Llevar la cédula\nPreguntar por la muela' }),
    a('viejo', 'Turno con el dentista', '2026-03-02'),
    a('gim', 'Gimnasio', '2026-01-01', { dias: [1, 3], categoria: 'entreno' }),
    a('alq', 'Alquiler', '2026-01-10', { cadaMeses: 1, delMes: 10 }),
    a('sup', 'Súper', '', { pasos: [{ texto: 'Muñecos de jengibre' }, { texto: 'Pan' }] }),
    a('fin', 'Curso de inglés', '2026-02-03', { dias: [2], hasta: '2026-11-30' }),
    a('cum', 'Cumple de Leo', '2020-03-03', { cadaMeses: 12 }),
    a('mu', 'Mudanza', '2026-12-20'),
  ],
  registros: {
    'viejo|2026-03-02': { estado: 'hecha' },
    'gim|2026-12-30': { estado: 'movida' },
    'gim|2027-01-04': { campos: { titulo: 'Gimnasio con Joaquín', hora: '19:00' } },
    'fin|2026-11-24': { estado: 'borrada' },
  },
}
const ver = (t: string) => encontrar(p, t, hoy).map(h => `${h.o.titulo} ${h.o.fecha || 'bandeja'}${h.trozo ? ` (${h.trozo})` : ''}`)

it('encuentra por el título, las notas, los pasos y la categoría, sin importar tildes ni orden', () => {
  expect(ver('dentista')).toEqual(['Dentista 2027-01-05', 'Turno con el dentista 2026-03-02'])
  expect(ver('CEDULA')).toEqual(['Dentista 2027-01-05 (Llevar la cédula)'])
  expect(ver('munecos')).toEqual(['Súper bandeja (Muñecos de jengibre)'])
  expect(ver('super pan')).toEqual(['Súper bandeja (Pan)'])
  expect(ver('leo cumple')).toEqual(['Cumple de Leo 2027-03-03'])
  expect(ver('#entreno')).toEqual(ver('entreno'))
  expect(ver('entreno')).toEqual(['Gimnasio con Joaquín 2027-01-04'])
  expect(ver('nada de esto')).toEqual([])
  expect(ver('  ')).toEqual([])
})

it('de lo que se repite muestra la próxima vez que sigue en pie, o la última si ya terminó', () => {
  expect(ver('alquiler')).toEqual(['Alquiler 2027-01-10'])
  expect(ver('ingles')).toEqual(['Curso de inglés 2026-11-17'])
})

it('encuentra lo que se cambió solo para un día', () => {
  expect(ver('joaquin')).toEqual(['Gimnasio con Joaquín 2027-01-04'])
})

it('primero lo que empieza con lo buscado, y un plural también encuentra el singular', () => {
  expect(ver('mu')).toEqual(['Dentista 2027-01-05 (Preguntar por la muela)', 'Súper bandeja (Muñecos de jengibre)', 'Mudanza 2026-12-20'])
  expect(ver('dentistas')).toEqual(ver('dentista'))
  const q = { ...p, actividades: [a('1', 'Comprar compota', '2027-01-01'), a('2', 'Pota', '2027-02-01')], registros: {} }
  expect(encontrar(q, 'pota', hoy).map(h => h.o.titulo)).toEqual(['Pota', 'Comprar compota'])
})

it('reconoce cuando se busca un día', () => {
  const ahora = new Date(2026, 11, 29, 10)
  expect(['mañana', '5 de marzo', 'el viernes', 'dentista', 'dentista mañana', 'cada lunes', ''].map(t => diaBuscado(t, hoy, ahora)))
    .toEqual(['2026-12-30', '2027-03-05', '2027-01-01', undefined, undefined, undefined, undefined])
})

it('marca lo buscado respetando cómo está escrito', () => {
  expect(resaltar('Llevar la Cédula', ['cedula', 'la'])).toEqual([{ t: 'Llevar ', si: false }, { t: 'la', si: true }, { t: ' ', si: false }, { t: 'Cédula', si: true }])
  expect(resaltar('Pan', [])).toEqual([{ t: 'Pan', si: false }])
})

it('con miles de actividades responde al instante', () => {
  const grande: Planner = { ...p, registros: {}, actividades: Array.from({ length: 5000 }, (_, i) => a(`${i}`, `Tarea ${i}`, i % 10 ? '2026-06-01' : '2024-01-31', { notas: 'x '.repeat(400), ...(i % 10 ? {} : { cadaMeses: 12 }) })) }
  encontrar(grande, 'tarea', hoy)
  const t = performance.now()
  expect(encontrar(grande, 'tarea', hoy)).toHaveLength(5000)
  expect(performance.now() - t).toBeLessThan(400)
})
