import { describe, expect, it } from 'vitest'
import { delDia, marcar, plannerInicial, semanaDe, sumarDias, type Planner } from './datos'
import { aNumero, borrarRutina, diasEntrenados, empezar, enPeso, filasDe, grupoDe, gruposDe, guardarRutina, hechosDe, marcas, metaSemanal, plantillas, programada, programar, proximoEntreno, siguiente, sinTrabajar, superadas, terminar, textoDescanso, textoSerie, textoSeries, tocan, usarPlantilla, volumen, type Hecho, type Rutina } from './gimnasio'

const p0 = plannerInicial, hoy = '2026-12-30' // miércoles
const a = (hora: string, dia = hoy) => new Date(`${dia}T${hora}:00`)
const pierna: Rutina = { id: 'r1', nombre: 'Piernas', ejercicios: [{ nombre: 'Sentadillas', series: 3, reps: '8-10', peso: 40 }, { nombre: 'Plancha', series: 2, reps: '40', en: 'seg' }] }
const base = guardarRutina(p0, pierna)
const sesion = (id: number, fecha: string, ...ejercicios: Hecho[]) => ({ id, fecha, texto: 'x', ejercicios })

describe('rutinas', () => {
  it('sus días son los de una actividad que se repite', () => {
    let p = programar(base, pierna, { dias: [1, 4], hora: '19:00', minutos: 60 }, hoy)
    const x = programada(p, 'r1', hoy)!
    expect(x).toMatchObject({ titulo: 'Piernas', categoria: 'entreno', dias: [1, 4], hora: '19:00', rutina: 'r1' })
    expect(tocan(p, '2026-12-31').map(o => o.titulo)).toEqual(['Piernas'])
    expect(tocan(p, '2027-01-01')).toEqual([])
    expect(proximoEntreno(p, hoy)?.fecha).toBe('2026-12-31')
    // Guardar sin cambiar nada no toca nada
    expect(programar(p, pierna, { dias: [1, 4], hora: '19:00', minutos: 60 }, hoy)).toBe(p)
    // Cambiar los días conserva lo hecho
    p = marcar(p, tocan(p, '2026-12-31')[0], 'hecha')
    p = programar(p, pierna, { dias: [2], hora: '20:00' }, '2027-01-02')
    expect(tocan(p, '2026-12-31')[0].estado).toBe('hecha')
    expect(tocan(p, '2027-01-04')).toEqual([])
    expect(tocan(p, '2027-01-05').map(o => [o.titulo, o.hora])).toEqual([['Piernas', '20:00']])
    expect(programada(p, 'r1', '2027-01-02')).toMatchObject({ dias: [2], hora: '20:00' })
    // Y al sacarle los días deja de estar en la semana
    p = programar(p, pierna, { dias: [] }, '2027-01-02')
    expect(programada(p, 'r1', '2027-01-02')).toBeUndefined()
    expect(tocan(p, '2026-12-31')).toHaveLength(1)
  })

  it('cambia de nombre en los dos lados, y al borrarla queda lo entrenado', () => {
    let p = programar(base, pierna, { dias: [3] }, hoy)
    const otra = { ...pierna, nombre: 'Tren inferior' }
    p = programar(guardarRutina(p, otra), otra, { dias: [3] }, hoy)
    expect(tocan(p, hoy).map(o => o.titulo)).toEqual(['Tren inferior'])
    p = { ...p, entrenos: [sesion(1, hoy, { nombre: 'Sentadillas', series: [{ n: 8 }] })] }
    p = borrarRutina(p, otra, hoy)
    expect(p.rutinas).toEqual([])
    expect(delDia(p, hoy)).toEqual([])
    expect(p.entrenos).toHaveLength(1)
  })

  it('conserva lo que se le puso a la actividad desde el editor', () => {
    let p = programar(base, pierna, { dias: [3], hora: '19:00' }, hoy)
    p = { ...p, actividades: p.actividades.map(x => ({ ...x, categoria: 'salud', notas: 'Llevar agua', prioridad: 'alta' as const })) }
    p = programar(p, pierna, { dias: [3, 5], hora: '19:00' }, hoy)
    expect(programada(p, 'r1', hoy)).toMatchObject({ categoria: 'salud', notas: 'Llevar agua', prioridad: 'alta', dias: [3, 5] })
  })

  it('las plantillas quedan puestas en la semana', () => {
    for (const t of plantillas) {
      const p = usarPlantilla(p0, t, hoy)
      expect(p.rutinas).toHaveLength(t.rutinas.length)
      const dias = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i)).filter(f => tocan(p, f).length)
      expect(dias, t.nombre).toHaveLength(t.rutinas.reduce((n, r) => n + r.dias.length, 0))
      for (const r of t.rutinas) for (const e of r.ejercicios) expect(grupoDe(e.nombre), e.nombre).toBeDefined()
    }
  })
})

describe('entrenar', () => {
  const enCurso = () => { const c = empezar(base, pierna, a('19:00')); c.ejercicios[0].hechas.forEach(h => { h.n = '10'; h.peso = '42,5'; h.lista = true }); return c }

  it('propone lo de la rutina, y después lo de la última vez', () => {
    expect(filasDe(base, pierna.ejercicios[0]).hechas).toEqual(Array(3).fill({ n: '8', peso: '40', lista: false }))
    const p = { ...base, entrenos: [sesion(1, '2026-12-28', { nombre: 'sentadilla', series: [{ n: 10, peso: 45 }, { n: 9, peso: 47.5 }] })] }
    expect(filasDe(p, pierna.ejercicios[0]).hechas.map(h => [h.n, h.peso])).toEqual([['10', '45'], ['9', '47,5'], ['9', '47,5']])
  })

  it('guarda lo tildado y marca como hecho lo de ese día', () => {
    const p = terminar(programar(base, pierna, { dias: [3], hora: '19:00' }, hoy), enCurso(), a('19:52'))
    expect(p.entrenos[0]).toMatchObject({ fecha: hoy, rutina: 'r1', minutos: 52, texto: 'Piernas: 1 ejercicio, 3 series', ejercicios: [{ nombre: 'Sentadillas', series: [{ n: 10, peso: 42.5 }, { n: 10, peso: 42.5 }, { n: 10, peso: 42.5 }] }] })
    expect(tocan(p, hoy)[0].estado).toBe('hecha')
    expect(volumen(p.entrenos[0])).toBe(1275)
  })

  it('sin nada tildado no guarda', () => {
    expect(terminar(base, empezar(base, pierna, a('19:00')), a('19:30'))).toBe(base)
    expect(hechosDe(empezar(base, undefined, a('19:00')))).toEqual([])
  })

  it('lee los números como se escriben', () => {
    expect([aNumero('42,5'), aNumero(' 8 '), aNumero(''), aNumero('x'), aNumero('-3'), enPeso(42.5)]).toEqual([42.5, 8, undefined, undefined, undefined, '42,5'])
    expect([textoSeries(pierna.ejercicios[0]), textoSeries(pierna.ejercicios[1]), textoSerie({ n: 8, peso: 42.5 }, undefined, 'kg'), textoSerie({ n: 40 }, 'seg', 'kg'), textoDescanso(90), textoDescanso(45)])
      .toEqual(['3 × 8-10', '2 × 40 s', '42,5 kg × 8', '40 s', '1:30 min', '45 s'])
  })
})

describe('cómo viene', () => {
  const s = (peso: number, ...ns: number[]): Hecho => ({ nombre: 'Sentadillas', series: ns.map(n => ({ n, peso })) })

  it('guarda la mejor marca y avisa cuando se supera', () => {
    const p = { ...base, entrenos: [sesion(3, '2026-12-28', s(45, 8, 6)), sesion(2, '2026-12-24', s(50, 5)), sesion(1, '2026-12-21', s(40, 10))] }
    expect(marcas(p)[0]).toMatchObject({ nombre: 'Sentadillas', mejor: { n: 5, peso: 50 }, fecha: '2026-12-24' })
    expect(marcas(p)[0].historia.map(h => h.mejor.peso)).toEqual([40, 50, 45])
    expect(superadas(p, [s(50, 6)])).toHaveLength(1)
    expect(superadas(p, [s(50, 5)])).toHaveLength(0)
    expect(superadas(p, [{ nombre: 'Remo', series: [{ n: 8, peso: 30 }] }])).toHaveLength(0)
  })

  it('dice cuándo subir el peso, entre un 2 y un 10 por ciento', () => {
    const e = { nombre: 'Sentadillas', series: 3, reps: '8-10' }
    const dos = (peso: number, ...ns: number[]) => ({ ...base, entrenos: [sesion(2, '2026-12-28', s(peso, ...ns)), sesion(1, '2026-12-24', s(peso, 10, 10, 10))] })
    expect(siguiente(dos(40, 10, 10, 11), e)).toBe(42.5)
    expect(siguiente(dos(40, 10, 10, 9), e)).toBeUndefined()
    expect(siguiente(dos(40, 10, 10), e)).toBeUndefined()
    expect(siguiente(base, e)).toBeUndefined()
    for (const peso of [5, 8, 10, 12, 20, 24, 25, 40, 60, 100, 140]) {
      const sube = siguiente(dos(peso, 10, 10, 10), e)! / peso - 1
      expect(sube, String(peso)).toBeGreaterThanOrEqual(0.02)
      expect(sube, String(peso)).toBeLessThanOrEqual(0.101)
    }
  })

  it('cuenta los días entrenados, con lo que se marcó sin anotar', () => {
    let p: Planner = programar(base, pierna, { dias: [1, 3, 5] }, '2026-12-28')
    p = marcar(p, tocan(p, '2026-12-28')[0], 'hecha')
    p = { ...p, entrenos: [sesion(1, '2026-12-29', s(40, 8)), sesion(2, '2026-12-28', s(40, 8))] }
    expect(diasEntrenados(p, semanaDe(hoy))).toEqual(['2026-12-28', '2026-12-29'])
    expect(metaSemanal(p, semanaDe(hoy))).toBe(3)
  })

  it('sabe qué se trabaja y qué quedó atrás', () => {
    expect([grupoDe('sentadilla'), grupoDe('Press de Banca'), grupoDe('Remo con barra T'), grupoDe('algo raro')]).toEqual(['Piernas', 'Pecho', 'Espalda', undefined])
    expect(gruposDe(pierna.ejercicios)).toEqual(['Piernas', 'Abdomen'])
    const p = { ...base, entrenos: [sesion(1, '2026-12-18', s(40, 8))] }
    expect(sinTrabajar(p, hoy)).toEqual([{ grupo: 'Piernas', dias: 12 }])
  })
})
