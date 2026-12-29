import { describe, expect, it } from 'vitest'
import { alternar, borrar, borrarCategoria, crear, delDia, editar, marcar, migrar, numeros, pasar, plannerInicial, sinResolver, type Planner } from './datos'

const lun = '2026-12-28', mar = '2026-12-29', mie = '2026-12-30', jue = '2026-12-31'
const todos = [0, 1, 2, 3, 4, 5, 6]
const rutina = crear(plannerInicial, { titulo: 'Estudiar', hora: '15:00', categoria: 'estudio', fecha: lun, dias: todos })
const suelta = crear(plannerInicial, { titulo: 'Banco', fecha: lun })
const ver = (p: Planner, f: string) => delDia(p, f).map(o => [o.titulo, o.hora, o.estado])

describe('rutinas', () => {
  it('cambiar solo un día no toca los demás', () => {
    const p = editar(rutina, delDia(rutina, mar)[0], { titulo: 'Estudiar', hora: '18:00', fecha: mar }, 'dia')
    expect([lun, mar, mie].map(f => ver(p, f)[0][1])).toEqual(['15:00', '18:00', '15:00'])
  })
  it('mover un día a otro lo saca del original', () => {
    const p = editar(rutina, delDia(rutina, mar)[0], { titulo: 'Estudiar', hora: '09:00', fecha: mie }, 'dia')
    expect(ver(p, mar)).toEqual([])
    expect(ver(p, mie).map(x => x[1])).toEqual(['09:00', '15:00'])
  })
  it('cambiar los siguientes conserva el pasado y lo hecho', () => {
    let p = alternar(rutina, delDia(rutina, lun)[0])
    p = alternar(p, delDia(p, mar)[0])
    p = editar(p, delDia(p, mar)[0], { titulo: 'Repasar', hora: '10:00', fecha: mar, dias: todos }, 'siguientes')
    expect([lun, mar, mie].map(f => ver(p, f))).toEqual([
      [['Estudiar', '15:00', 'hecha']], [['Repasar', '10:00', 'hecha']], [['Repasar', '10:00', undefined]],
    ])
  })
  it('borrar un día o los siguientes', () => {
    const uno = borrar(rutina, delDia(rutina, mar)[0], 'dia')
    expect([lun, mar, mie].map(f => ver(uno, f).length)).toEqual([1, 0, 1])
    const resto = borrar(rutina, delDia(rutina, mar)[0], 'siguientes')
    expect([lun, mar, mie].map(f => ver(resto, f).length)).toEqual([1, 0, 0])
    expect(borrar(rutina, delDia(rutina, lun)[0], 'siguientes').actividades).toEqual([])
  })
})

describe('lo no cumplido', () => {
  it('pregunta hasta que se responde', () => {
    expect(sinResolver(suelta, mar)).toHaveLength(1)
    expect(sinResolver(marcar(suelta, delDia(suelta, lun)[0], 'sin-hacer'), mar)).toEqual([])
    expect(sinResolver(alternar(suelta, delDia(suelta, lun)[0]), mar)).toEqual([])
  })
  it('pasa una actividad suelta con la hora elegida', () => {
    const p = pasar(suelta, delDia(suelta, lun)[0], mar, '11:00')
    expect(ver(p, lun)).toEqual([])
    expect(ver(p, mar)).toEqual([['Banco', '11:00', undefined]])
  })
  it('no duplica una rutina que ya está a esa hora', () => {
    const o = delDia(rutina, lun)[0]
    expect(ver(pasar(rutina, o, mar, '15:00'), mar)).toHaveLength(1)
    const otra = pasar(rutina, o, mar, '19:00')
    expect(ver(otra, mar).map(x => x[1])).toEqual(['15:00', '19:00'])
    expect(ver(otra, lun)).toEqual([])
    expect(ver(otra, mie)).toHaveLength(1)
  })
})

it('borrar una categoría conserva sus actividades', () => {
  const p = borrarCategoria(rutina, 'estudio')
  expect(delDia(p, jue)[0]).toMatchObject({ titulo: 'Estudiar', categoria: undefined })
})

it('migra los datos de la primera versión', () => {
  const p = migrar([
    { id: 1, titulo: 'Leer', hechas: [lun] },
    { id: 2, titulo: 'Banco', fecha: mie },
    { id: 3, titulo: 'Correr', dias: [1], saltadas: [lun] },
  ], mar)
  expect(ver(p, lun)).toEqual([['Leer', undefined, 'hecha']])
  expect(ver(p, mie)).toEqual([['Leer', undefined, undefined], ['Banco', undefined, undefined]])
})

it('cuenta la racha sin cortarla por hoy', () => {
  const p = [lun, mar, jue].reduce((q, f) => alternar(q, delDia(q, f)[0]), rutina)
  expect(numeros(p, mie)).toEqual({ racha: 1, mejor: 2, total: 3 })
  expect(numeros(p, '2027-01-01').racha).toBe(1)
  expect(numeros(p, '2027-01-02').racha).toBe(0)
})
