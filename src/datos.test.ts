import { describe, expect, it } from 'vitest'
import { acomodar } from './semana'
import { alternar, bandeja, borrar, borrarCategoria, crear, delDia, editar, habitos, hacerHoy, marcar, migrar, numeroDeSemana, numeros, pasar, plannerInicial, proxima, sinResolver, sumarDias, textoDias, textoMinutos, tildar, type Datos, type Planner } from './datos'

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

describe('bandeja', () => {
  const p = crear(plannerInicial, { titulo: 'Idea', fecha: '' })
  it('lo que no tiene día espera sin aparecer en ningún día', () => {
    expect(bandeja(p).map(o => o.titulo)).toEqual(['Idea'])
    expect(sinResolver(p, mar)).toEqual([])
    expect(bandeja(suelta)).toEqual([])
  })
  it('al darle día sale de la bandeja, y puede volver', () => {
    const q = pasar(p, bandeja(p)[0], mie)
    expect([bandeja(q).length, ver(q, mie).length]).toEqual([0, 1])
    const v = editar(q, delDia(q, mie)[0], { titulo: 'Idea', fecha: '' }, 'dia')
    expect([bandeja(v).length, ver(v, mie).length]).toEqual([1, 0])
  })
  it('completarla cuenta para hoy', () => {
    const q = hacerHoy(p, bandeja(p)[0], mar)
    expect(ver(q, mar)).toEqual([['Idea', undefined, 'hecha']])
    expect(numeros(q, mar).total).toBe(1)
  })
  it('un día de una rutina puede ir a la bandeja sin tocar el resto', () => {
    const q = editar(rutina, delDia(rutina, mar)[0], { titulo: 'Estudiar', fecha: '' }, 'dia')
    expect([lun, mar, mie].map(f => ver(q, f).length)).toEqual([1, 0, 1])
    expect(bandeja(q).length).toBe(1)
  })
})

it('la semana reparte en columnas solo lo que se superpone', () => {
  const p = [['A', '09:00', 60], ['B', '09:30', 60], ['C', '10:00', 30], ['D', '12:00', 30]].reduce((q, [titulo, hora, minutos]) =>
    crear(q, { titulo: String(titulo), hora: String(hora), minutos: Number(minutos), fecha: mar }), plannerInicial)
  expect(acomodar(delDia(p, mar)).map(l => [l.o.titulo, l.columna, l.columnas])).toEqual([['A', 0, 2], ['B', 1, 2], ['C', 0, 2], ['D', 0, 1]])
})

it('escribe días y duraciones como se dicen', () => {
  expect([textoDias([1, 3, 0]), textoDias([1, 2, 3, 4, 5]), textoMinutos(90), textoMinutos(20), textoMinutos(120)])
    .toEqual(['los lunes, miércoles y domingos', 'lunes a viernes', '1 h 30 min', '20 min', '2 h'])
})

it('hábitos: marca en racha lo que siguió a otra vez cumplida', () => {
  let p = crear(plannerInicial, { titulo: 'Leer', fecha: '2026-12-21', dias: todos })
  for (const f of ['2026-12-27', lun, mie]) p = alternar(p, delDia(p, f)[0])
  const [h] = habitos(p, mie)
  expect(h.dias.slice(0, 3).map(d => [d.o?.estado, d.enRacha])).toEqual([['hecha', true], [undefined, false], ['hecha', false]])
  expect(habitos(suelta, mie)).toEqual([])
})
it('numera las semanas como el calendario', () => {
  expect(['2026-12-28', '2027-01-03', '2027-01-04', '2026-01-01'].map(numeroDeSemana)).toEqual([53, 53, 1, 1])
})
it('mover no pierde la prioridad ni el enlace', () => {
  const p = crear(plannerInicial, { titulo: 'Reunión', fecha: lun, prioridad: 'alta', enlace: 'https://meet.google.com/x' })
  expect(delDia(pasar(p, delDia(p, lun)[0], mar), mar)[0]).toMatchObject({ prioridad: 'alta', enlace: 'https://meet.google.com/x' })
})

describe('repetir', () => {
  const con = (d: Partial<Datos>) => crear(plannerInicial, { titulo: 'X', fecha: mar, ...d })
  const cuando = (p: Planner, desde: string, n: number) => Array.from({ length: n }, (_, i) => sumarDias(desde, i)).filter(f => delDia(p, f).length)
  it('semana por medio cuenta desde la primera vez que toca', () => {
    expect(con({ dias: [1], cadaSemanas: 2 }).actividades[0]).toMatchObject({ desde: '2027-01-04', dias: [1], cadaSemanas: 2 })
    expect(cuando(con({ dias: [1], cadaSemanas: 2 }), mar, 30)).toEqual(['2027-01-04', '2027-01-18'])
    expect(cuando(con({ dias: [1, 4], cadaSemanas: 2 }), mar, 30)).toEqual(['2026-12-31', '2027-01-11', '2027-01-14', '2027-01-25'])
  })
  it('cada 7 o 14 días se guarda por semana, para poder cambiarle el día', () => {
    expect(con({ cadaDias: 14 }).actividades[0]).toMatchObject({ dias: [2], cadaSemanas: 2 })
    expect(con({ cadaDias: 7 }).actividades[0]).toMatchObject({ dias: [2] })
    expect(con({ cadaDias: 3 }).actividades[0]).toMatchObject({ cadaDias: 3 })
  })
  it('termina el día elegido, y editarla no le saca el final salvo que se pida', () => {
    const p = con({ dias: todos, hasta: jue })
    expect(cuando(p, mar, 10)).toEqual([mar, mie, jue])
    const o = delDia(p, mar)[0], d = { titulo: 'Y', fecha: mar, dias: todos }
    expect(editar(p, o, d, 'siguientes').actividades[0].hasta).toBe(jue)
    expect(editar(p, o, { ...d, hasta: undefined }, 'siguientes').actividades[0].hasta).toBeUndefined()
  })
  it('lo del 31 sigue siendo del 31 aunque se cambie en febrero, y se puede pasar al último día', () => {
    const p = con({ fecha: '2026-12-31', cadaMeses: 1 }), feb = '2027-02-28', o = delDia(p, feb)[0]
    expect(editar(p, o, { titulo: 'Y', fecha: feb, cadaMeses: 1 }, 'siguientes').actividades.at(-1)).toMatchObject({ desde: feb, delMes: 31 })
    const q = con({ fecha: '2026-12-30', cadaMeses: 1 }), u = delDia(q, feb)[0]
    expect(editar(q, u, { titulo: 'Y', fecha: feb, cadaMeses: 1, delMes: 31 }, 'siguientes').actividades.at(-1)).toMatchObject({ delMes: 31 })
  })
  it('la próxima vez, aunque falte mucho', () => {
    expect(proxima(con({ fecha: '2026-03-05', cadaMeses: 12 }).actividades[0], mar, 366)).toBe('2027-03-05')
    expect(proxima(con({ fecha: '2026-03-05', cadaMeses: 12 }).actividades[0], mar, 31)).toBeUndefined()
    expect(proxima(con({ fecha: '2027-08-05' }).actividades[0], mar, 31)).toBe('2027-08-05')
  })
})

describe('pasos', () => {
  const pasos = [{ texto: 'Pan' }, { texto: 'Leche', hecho: true }]
  const listos = (p: Planner, f: string) => (f ? delDia(p, f) : bandeja(p))[0].pasos?.map(x => !!x.hecho)
  it('se tildan y se destildan, con día o en la bandeja', () => {
    for (const fecha of [mar, '']) {
      const p = crear(plannerInicial, { titulo: 'Súper', fecha, pasos }), o = (q: Planner) => (fecha ? delDia(q, fecha) : bandeja(q))[0]
      expect(listos(p, fecha)).toEqual([false, true])
      expect(listos(tildar(p, o(p), 0), fecha)).toEqual([true, true])
      expect(listos(tildar(p, o(p), 1), fecha)).toEqual([false, false])
      expect(tildar(p, o(p), 0).registros).toEqual({})
    }
  })
  it('en una rutina son de cada día, y cambiar la lista de siempre conserva lo de hoy', () => {
    let p = crear(plannerInicial, { titulo: 'Mañana', fecha: mar, dias: todos, pasos })
    expect([listos(p, mar), listos(p, mie)]).toEqual([[false, false], [false, false]])
    p = tildar(p, delDia(p, mar)[0], 0)
    expect([listos(p, mar), listos(p, mie)]).toEqual([[true, false], [false, false]])
    const o = delDia(p, mar)[0]
    p = editar(p, o, { titulo: 'Temprano', fecha: mar, dias: todos, pasos: [...o.pasos!, { texto: 'Mate' }] }, 'siguientes')
    expect([listos(p, mar), listos(p, mie)]).toEqual([[true, false, false], [false, false, false]])
    expect([mar, mie].map(f => delDia(p, f)[0].titulo)).toEqual(['Temprano', 'Temprano'])
  })
})
