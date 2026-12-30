import { describe, expect, it } from 'vitest'
import { cambiarApartado } from './apartados'
import { ponerComida, proponer, comidaDe } from './comidas'
import { consejoDeHoy, consejosDe, descartar } from './consejos'
import { crear, delDia, plannerInicial, semanaDe, sumarDias, type Planner } from './datos'
import { ponerDespertar, proximaAlarma } from './dormir'
import { guardarRutina, usarPlantilla, plantillas } from './gimnasio'

const hoy = '2026-12-30', ahora = new Date(`${hoy}T20:00:00`), p0 = plannerInicial // miércoles
const ids = (p: Planner, tema?: 'sueño' | 'gimnasio' | 'comidas') => consejosDe(p, ahora, tema).map(c => c.id)
const noches = (...ns: [string, string][]): Planner => ({ ...p0, noches: Object.fromEntries(ns.map(([acosto, desperto], i) => [sumarDias(hoy, -i), { acosto, desperto }])) })

describe('consejos', () => {
  it('sin nada anotado invita a empezar, pero no molesta en Hoy', () => {
    expect(ids(p0)).toEqual(['sueño-pantallas', 'gimnasio-empezar', 'comidas-planear', 'salud-datos', 'salud-mover'])
    expect(consejoDeHoy(p0, ahora)).toBeUndefined()
    expect(ids(cambiarApartado(p0, 'gimnasio', { oculto: true }))).not.toContain('gimnasio-empezar')
  })

  it('mira cuánto y a qué hora se duerme', () => {
    const poco = noches(['00:30', '06:30'], ['00:20', '06:30'], ['00:40', '06:30'])
    const [c] = consejosDe(poco, ahora, 'sueño')
    expect(c).toMatchObject({ id: 'sueño-poco', texto: 'Venís durmiendo 6 h por noche' })
    const p = c.accion!.hacer(poco)
    expect(delDia(p, sumarDias(hoy, 1)).map(o => [o.titulo, o.hora])).toEqual([['Prepararme para dormir', '21:45']])
    expect(consejosDe(p, ahora, 'sueño')[0].accion).toBeUndefined()
    expect(ids(noches(['22:00', '06:00'], ['01:00', '09:00'], ['23:00', '07:00']), 'sueño')).toEqual(['sueño-vaiven'])
    expect(ids(noches(['23:00', '07:00'], ['23:10', '07:00'], ['23:00', '07:00']), 'sueño')).toEqual([])
  })

  it('avisa si algo empieza antes que la alarma, y lo arregla', () => {
    const p = crear(ponerDespertar(p0, { alarma: true }, hoy), { titulo: 'Médico', fecha: '2026-12-31', hora: '07:15' })
    const c = consejoDeHoy(p, ahora)!
    expect(c.texto).toBe('Mañana tenés “Médico” a las 07:15')
    expect(proximaAlarma(c.accion!.hacer(p), ahora)?.hora).toBe('06:15')
  })

  it('en el gimnasio mira el descanso, lo que quedó atrás y cuándo subir', () => {
    const r = { id: 'r', nombre: 'R', ejercicios: [{ nombre: 'Sentadillas', series: 2, reps: '8' }, { nombre: 'Remo con barra', series: 2, reps: '8' }] }
    const e = (n: number, nombre: string, peso = 40) => ({ id: 1000 - n, fecha: sumarDias(hoy, -n), texto: 'x', ejercicios: [{ nombre, series: [{ n: 8, peso }, { n: 8, peso }] }] })
    const p = { ...guardarRutina(p0, r), entrenos: [e(0, 'Sentadillas'), e(1, 'Sentadillas'), e(12, 'Remo con barra')] }
    expect(ids(p, 'gimnasio')).toEqual(['subir-sentadillas', 'gimnasio-grupo', 'gimnasio-dos'])
    expect(ids({ ...guardarRutina(p0, r), entrenos: [0, 1, 2, 3, 4, 5].map(n => e(n, 'Sentadillas', 40 + n)) }, 'gimnasio')).toEqual(['gimnasio-descanso'])
    expect(ids(usarPlantilla(p0, plantillas[0], hoy), 'gimnasio')).toEqual([])
  })

  it('en las comidas propone, y mira el pescado y las verduras', () => {
    const [c] = consejosDe(p0, ahora, 'comidas'), p = c.accion!.hacer(p0)
    expect(comidaDe(p, hoy, 'cena')).toBeDefined()
    expect(ids(p, 'comidas')).toContain('comidas-compras')
    const semana = semanaDe(hoy)
    let q = semana.reduce((x, f) => ponerComida(ponerComida(x, f, 'almuerzo', 'Milanesas'), f, 'merienda', 'Galletitas'), p0)
    expect(ids(q, 'comidas')).toEqual(['comidas-pescado', `verdura-${hoy}`])
    q = consejosDe(q, ahora, 'comidas')[0].accion!.hacer(q)
    expect(comidaDe(q, hoy, 'cena')?.texto).toContain('Pescado')
    expect(ids(q, 'comidas')).not.toContain('comidas-pescado')
    expect(proponer(q, []).comidas).toEqual(q.comidas)
  })

  it('lo descartado no vuelve hasta su fecha, o nunca', () => {
    const p = descartar(p0, 'comidas-planear', hoy, 7)
    expect(ids(p, 'comidas')).toEqual([])
    expect(consejosDe(p, new Date('2027-01-07T10:00:00'), 'comidas')).toHaveLength(1)
    expect(consejosDe(descartar(p, 'comidas-planear', hoy), new Date('2028-01-07T10:00:00'), 'comidas')).toEqual([])
  })
})
