import { describe, expect, it } from 'vitest'
import { crearApartado, type Ficha } from './apartados'
import { plannerInicial as p0 } from './datos'
import { sumarRenglones } from './listas'
import { alternarDia, anotarValor, comoViene, enElDia, escribirTexto, fichasDe, modelos, plazo, textoAvance, textoDe, total, valorDe } from './propios'

const hoy = '2026-12-30'
const f = (x: Partial<Ficha>): Ficha => ({ id: 'f1', tipo: 'cantidad', nombre: 'X', ...x })

describe('fichas propias', () => {
  it('una cantidad se suma por día, por semana o por mes', () => {
    const agua = f({ meta: 8, unidad: 'vasos' })
    const p = [1, 2].reduce(q => anotarValor(q, agua, hoy, valorDe(q, agua, hoy) + 1), anotarValor(p0, agua, '2026-12-28', 5))
    expect([textoAvance(p, agua, hoy), comoViene(p, agua, hoy)]).toEqual(['2 de 8 vasos', undefined])
    expect(total(p, { ...agua, cada: 'semana' }, hoy)).toBe(7)
    expect(plazo(f({ cada: 'mes' }), '2027-02-10')).toHaveLength(28)
    expect(comoViene(anotarValor(p, agua, hoy, 8), agua, hoy)).toBe('llego')
    expect(anotarValor(p0, agua, hoy, 0.1 + 0.2).anotado).toEqual({ [`f1|${hoy}`]: 0.3 })
    expect(anotarValor(p, agua, hoy, -3).anotado[`f1|${hoy}`]).toBeUndefined()
  })
  it('un tope avisa al pasarse', () => {
    const g = f({ meta: 20000, unidad: '$', tope: true, cada: 'mes' }), p = anotarValor(p0, g, '2026-12-01', 20500)
    expect([textoAvance(p, g, hoy), comoViene(p, g, hoy)]).toEqual(['$ 20.500 de 20.000 este mes', 'paso'])
  })
  it('sí o no, texto y lista', () => {
    const d = f({ tipo: 'dia', meta: 5 }), p = alternarDia(p0, d, hoy)
    expect(textoAvance(p, d, hoy)).toBe('1 de 5 esta semana')
    expect(alternarDia(p, d, hoy).anotado).toEqual({})
    const n = f({ tipo: 'nota' })
    expect(textoDe(escribirTexto(p0, n, 'hola\nchau'), n)).toBe('hola\nchau')
    expect(escribirTexto(escribirTexto(p0, n, 'x'), n, ' ').anotado).toEqual({})
    expect(textoAvance(sumarRenglones(p0, 'f1', ['a', 'b']), f({ tipo: 'lista' }), hoy)).toBe('2 por hacer')
  })
  it('en Hoy van las que se resuelven con un toque', () => {
    const p = crearApartado(p0, { nombre: 'Estudio', icono: '📚', fichas: fichasDe(modelos[2]) })
    expect(enElDia(p).map(x => x.fichas.map(y => y.nombre))).toEqual([['Horas de estudio']])
  })
})
