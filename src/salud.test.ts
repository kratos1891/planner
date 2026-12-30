import { describe, expect, it } from 'vitest'
import { ideas, leSirve, opciones, momentosDeFabrica } from './comidas'
import { plannerInicial, sumarDias, type Planner } from './datos'
import { responder } from './reglas'
import { recursosDe } from './recursos'
import { cuentasDe, edadDe, medidaDe, medir, objetivoDe, ponerSalud, reparoDeMeta, ritmoReal, saludDe, type AjusteSalud } from './salud'

const hoy = '2026-12-30'
const con = (x: Partial<AjusteSalud>, peso?: number): Planner => { const p = ponerSalud(plannerInicial, x); return peso ? medir(p, hoy, 'peso', peso) : p }
const adulto = { edad: 30, edadEl: hoy, altura: 175, sexo: 'm', mueve: 'algo' } as const

describe('salud', () => {
  it('cumple años sola', () => {
    const p = con({ edad: 20, edadEl: '2026-03-10' })
    expect([edadDe(p, '2027-03-09'), edadDe(p, '2027-03-10'), edadDe(p, '2029-05-01')]).toEqual([20, 21, 23])
  })
  it('lo vacío no se guarda', () => expect(saludDe(ponerSalud(con({ altura: 170, evita: ['gluten'] }), { altura: undefined, evita: [] }))).toEqual({}))
  it('las cuentas de un adulto', () => {
    const c = cuentasDe(con({ ...adulto, objetivo: 'musculo' }, 70), hoy)
    expect(c).toMatchObject({ imc: 22.9, banda: 'saludable', saludable: [57, 76], proteina: [100, 140], ritmo: [200, 350] })
    expect(c.energia![0]).toBeGreaterThan(2000)
    expect(c.energia![1]).toBeLessThan(3500)
    expect(cuentasDe(con({ ...adulto, objetivo: 'bajar' }, 90), hoy).ritmo).toEqual([225, 500])
  })
  it('no hay cuentas para un menor, ni si lo atiende un profesional, ni si falta algo', () => {
    expect(cuentasDe(con({ ...adulto, edad: 15 }, 60), hoy)).toEqual({ sin: 'menor', faltan: [] })
    expect(cuentasDe(con({ ...adulto, cuidado: true }, 60), hoy)).toEqual({ sin: 'cuidado', faltan: [] })
    expect(cuentasDe(con({ edad: 30 }), hoy)).toEqual({ sin: 'faltan', faltan: ['altura', 'peso'] })
  })
  it('no acompaña a bajar de más', () => {
    expect(objetivoDe(con({ ...adulto, edad: 15, objetivo: 'bajar' }, 80), hoy)).toBeUndefined()
    expect(objetivoDe(con({ ...adulto, objetivo: 'bajar' }, 52), hoy)).toBeUndefined()
    expect(objetivoDe(con({ ...adulto, objetivo: 'bajar' }, 90), hoy)).toBe('bajar')
    expect(reparoDeMeta(con(adulto), 50, hoy)).toContain('57 kg')
    expect(reparoDeMeta(con(adulto), 70, hoy)).toBeUndefined()
  })
  it('la tendencia mira varias semanas', () => {
    const p = [0, 7, 14, 21].reduce((q, n) => medir(q, sumarDias(hoy, n - 21), 'peso', 70 + n / 7 * 0.3), plannerInicial)
    expect(ritmoReal(p)).toBeCloseTo(300, -1)
    expect(ritmoReal(medir(plannerInicial, hoy, 'peso', 70))).toBeUndefined()
  })
  it('se le puede decir', () => {
    const di = (t: string, p = plannerInicial) => responder(t, p, new Date(`${hoy}T10:00`), hoy).cambio?.(p) ?? p
    expect(medidaDe(di('peso 72,5 kilos'), hoy, 'peso')).toBe(72.5)
    expect(medidaDe(di('caminé 8 mil pasos'), hoy, 'pasos')).toBe(8000)
    expect(medidaDe(di('tomé dos vasos de agua', di('tomé un vaso de agua')), hoy, 'agua')).toBe(3)
  })
})

describe('las comidas según cómo come', () => {
  const van = (x: Partial<AjusteSalud>) => ideas.filter(i => leSirve(con(x), i)).map(i => `${i.nombre} ${i.ingredientes.join(' ')}`)
  it('nunca trae lo que no come', () => {
    expect(van({ estilo: 'vegana' }).filter(t => /pollo|carne|pescado|atún|merluza|huevo|leche|queso|yogur|ricota|jamón|panceta|miel/i.test(t) && !/leche de (coco|soja|almendras)|bebida vegetal/i.test(t))).toEqual([])
    expect(van({ estilo: 'vegetariana' }).filter(t => /pollo|carne|pescado|atún|merluza|jamón|panceta|milanesas/i.test(t))).toEqual([])
    expect(van({ evita: ['huevo'] }).filter(t => /huevo|tortilla/i.test(t))).toEqual([])
    expect(van({ evita: ['gluten'] }).filter(t => /\bpan\b|fideos(?! de arroz)|tostadas|harina|masa de tarta|milanesas/i.test(t))).toEqual([])
    for (const x of [{ estilo: 'vegana' }, { evita: ['gluten', 'lactosa'] }] as Partial<AjusteSalud>[]) for (const m of momentosDeFabrica) expect(opciones(con(x), m).length, `${JSON.stringify(x)} ${m.nombre}`).toBeGreaterThan(1)
  })
  it('lo que no le gusta tampoco', () => expect(van({ noGusta: ['lentejas'] }).filter(t => /lenteja/i.test(t))).toEqual([]))
  it('los videos van con su objetivo', () => {
    const t = (x: Partial<AjusteSalud>) => recursosDe(con(x), 'comidas', hoy).map(r => r.titulo)
    expect(t({ objetivo: 'musculo' })[0]).toContain('masa muscular')
    expect(t({}).some(x => x.includes('masa muscular') || x.includes('vegana'))).toBe(false)
  })
})
