import { describe, expect, it } from 'vitest'
import { crear, plannerInicial, semanaDe, type Planner } from './datos'
import { acostarse, alarmaParaPoner, anotarNoche, choque, despertarSolo, despiertaEl, dormido, dormidoEnTotal, habitual, levantarse, nocheActual, paraAcostarse, ponerDespertar, proximaAlarma, resumenDeSueño } from './dormir'

const p0 = plannerInicial, hoy = '2026-12-30' // miércoles
const a = (hora: string, dia = hoy) => new Date(`${dia}T${hora}:00`)
const con = (noches: Planner['noches']): Planner => ({ ...p0, noches })

describe('noches', () => {
  it('cuenta lo dormido aunque pase la medianoche', () => {
    expect(dormido({ acosto: '23:30', desperto: '07:00' })).toBe(450)
    expect(dormido({ acosto: '01:15', desperto: '07:00' })).toBe(345)
    expect(dormido({ acosto: '23:30' })).toBeUndefined()
    expect(dormidoEnTotal({ acosto: '23:30', desperto: '07:00', siesta: 30 })).toBe(480)
    expect(dormidoEnTotal({ siesta: 30 })).toBe(30)
  })

  it('una noche es del día en que te levantás', () => {
    expect(nocheActual(a('23:10'))).toBe('2026-12-31')
    expect(nocheActual(a('01:10'))).toBe(hoy)
    let p = acostarse(p0, a('23:10'))
    p = levantarse(p, a('06:50', '2026-12-31'))
    expect(p.noches).toEqual({ '2026-12-31': { acosto: '23:10', desperto: '06:50' } })
    // acostarse pasada la medianoche es de la misma noche
    expect(levantarse(acostarse(p0, a('00:40')), a('08:00')).noches).toEqual({ [hoy]: { acosto: '00:40', desperto: '08:00' } })
  })

  it('una noche vacía se borra', () => {
    const p = anotarNoche(p0, hoy, { acosto: '23:00', desperto: '07:00', calidad: 4, nota: '' })
    expect(p.noches[hoy]).toEqual({ acosto: '23:00', desperto: '07:00', calidad: 4 })
    expect(anotarNoche(p, hoy, {}).noches).toEqual({})
  })

  it('resume la semana, también con noches de los dos lados de la medianoche', () => {
    const r = resumenDeSueño(con({
      '2026-12-28': { acosto: '23:00', desperto: '07:00' },
      '2026-12-29': { acosto: '01:00', desperto: '07:00' },
      '2026-12-30': { acosto: '00:00', desperto: '08:00', siesta: 60 },
      '2026-12-31': { acosto: '23:00' },
    }), semanaDe(hoy))
    expect(r).toEqual({ noches: 3, promedio: 460, acosto: '00:00', desperto: '07:20', vaiven: 120, bien: 2 })
    expect(resumenDeSueño(p0, semanaDe(hoy))).toEqual({ noches: 0, bien: 0 })
  })

  it('propone lo de costumbre o, si no hay, lo planeado', () => {
    expect(habitual(p0, hoy)).toEqual({ acosto: '22:45', desperto: '07:00' })
    expect(habitual(con({ '2026-12-27': { acosto: '23:40', desperto: '08:10' }, '2026-12-28': { acosto: '00:10', desperto: '07:30' }, '2026-12-29': { acosto: '23:50', desperto: '07:40' } }), hoy)).toEqual({ acosto: '23:50', desperto: '07:40' })
  })
})

describe('alarma', () => {
  const p = ponerDespertar(p0, { alarma: true }, hoy)

  it('apagada no suena', () => {
    expect(proximaAlarma(p0, a('20:00'))).toBeUndefined()
    expect(alarmaParaPoner(ponerDespertar(p0, { alarma: false }, hoy), a('20:00'))).toBeUndefined()
  })

  it('suena de lunes a viernes si no se cambia', () => {
    expect(proximaAlarma(p, a('06:30'))).toEqual({ fecha: hoy, hora: '07:00' })
    expect(proximaAlarma(p, a('07:00'))).toEqual({ fecha: '2026-12-31', hora: '07:00' })
    // el viernes de noche, la próxima es el lunes
    expect(proximaAlarma(p, a('20:00', '2027-01-01'))).toEqual({ fecha: '2027-01-04', hora: '07:00' })
  })

  it('al iPhone le pasa solo la que suena dentro de las próximas 24 horas, porque no guarda la fecha', () => {
    expect(alarmaParaPoner(p, a('21:00'))).toBe('07:00')
    expect(alarmaParaPoner(p, a('05:00'))).toBe('07:00')
    expect(alarmaParaPoner(p, a('21:00', '2027-01-01'))).toBeUndefined() // mañana es sábado
    expect(alarmaParaPoner(p, a('06:00', '2027-01-03'))).toBeUndefined() // la del lunes a las 7 es dentro de 25 horas
  })

  it('se cambia un solo día, y se olvida cuando pasó', () => {
    let q = despertarSolo(p, '2026-12-31', '05:30', hoy)
    expect(alarmaParaPoner(q, a('21:00'))).toBe('05:30')
    expect(despiertaEl(q, '2027-01-07')).toBe('07:00')
    q = despertarSolo(q, '2026-12-31', '', hoy)
    expect(alarmaParaPoner(q, a('21:00'))).toBeUndefined()
    expect(proximaAlarma(q, a('21:00'))).toEqual({ fecha: '2027-01-01', hora: '07:00' })
    expect(despertarSolo(q, '2026-12-31', undefined, hoy).ajustes.sueño).toEqual(p.ajustes.sueño)
    expect(ponerDespertar(q, { meta: 420 }, '2027-01-02').ajustes.sueño!.solo).toBeUndefined()
  })

  it('dice a qué hora acostarse, y si algo empieza antes', () => {
    expect(paraAcostarse(p, '07:00')).toBe('22:45')
    const q = crear(p, { titulo: 'Médico', fecha: '2026-12-31', hora: '07:30' })
    expect(choque(q, '2026-12-31', '07:00')).toEqual({ titulo: 'Médico', hora: '07:30', conviene: '06:30' })
    expect(choque(q, '2026-12-31', '06:30')).toBeUndefined()
    expect(choque(q, hoy, '07:00')).toBeUndefined()
  })
})
