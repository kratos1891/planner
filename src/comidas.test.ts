import { describe, expect, it } from 'vitest'
import { borrarPlato, cambiarMomentos, comidaDe, comidaQueViene, comidasDel, conPescado, conVerdura, copiarSemana, cuantasComidas, faltaComprar, anotarCompras, guardarPlato, ideas, momentosDe, momentosDeFabrica, opciones, ponerComida, proponer, queLleva, vaciarSemana } from './comidas'
import { plannerInicial, semanaDe, sumarDias } from './datos'
import { compras, renglonesDe, tildarRenglon } from './listas'

const p0 = plannerInicial, hoy = '2026-12-30', semana = semanaDe(hoy)
const azar = () => { let n = 0; return () => (n = (n * 7 + 3) % 11) / 11 }

describe('comidas', () => {
  it('se ponen, se cambian y se sacan', () => {
    let p = ponerComida(p0, hoy, 'cena', '  Pizza ')
    expect(comidaDe(p, hoy, 'cena')).toEqual({ texto: 'Pizza' })
    expect(comidasDel(p, hoy).map(m => m.comida?.texto)).toEqual([undefined, undefined, undefined, 'Pizza'])
    p = ponerComida(p, hoy, 'cena', '')
    expect(p.comidas).toEqual({})
  })

  it('la que viene es la primera que no pasó', () => {
    expect(comidaQueViene(p0, hoy, '12:00')?.id).toBe('almuerzo')
    expect(comidaQueViene(p0, hoy, '13:20')?.id).toBe('almuerzo')
    expect(comidaQueViene(p0, hoy, '14:00')?.id).toBe('merienda')
    expect(comidaQueViene(p0, hoy, '23:30')).toBeUndefined()
  })

  it('lo planeado con un plato tuyo cambia de nombre con él', () => {
    let p = guardarPlato(p0, { id: 'x1', nombre: 'Tuco de mamá', ingredientes: ['Carne', 'Tomate'] })
    p = ponerComida(p, hoy, 'almuerzo', 'tuco de mamá')
    expect(comidaDe(p, hoy, 'almuerzo')).toEqual({ texto: 'tuco de mamá', plato: 'x1' })
    p = ponerComida(p, hoy, 'cena', 'Tuco de mamá', 'x1')
    p = guardarPlato(p, { id: 'x1', nombre: 'Tuco', ingredientes: ['Carne'] })
    expect(comidaDe(p, hoy, 'cena')?.texto).toBe('Tuco')
    expect(queLleva(p, comidaDe(p, hoy, 'almuerzo')!)).toEqual(['Carne'])
    // sin el plato, lo planeado queda
    expect(comidaDe(borrarPlato(p, 'x1'), hoy, 'cena')?.texto).toBe('Tuco')
  })

  it('propone solo donde está libre, sin repetir almuerzos ni cenas', () => {
    let p = ponerComida(p0, hoy, 'cena', 'Asado')
    p = proponer(p, semana, azar())
    expect(cuantasComidas(p, semana)).toBe(28)
    expect(comidaDe(p, hoy, 'cena')?.texto).toBe('Asado')
    const principales = semana.flatMap(f => [comidaDe(p, f, 'almuerzo')!.texto, comidaDe(p, f, 'cena')!.texto])
    expect(new Set(principales).size).toBe(14)
    // cada cosa en un momento que le va
    for (const f of semana) for (const m of ['desayuno', 'merienda']) expect(ideas.find(i => i.nombre === comidaDe(p, f, m)!.texto)!.momentos).toContain(m)
  })

  it('con cinco platos propios usa solo los propios', () => {
    const p = ['A', 'B', 'C', 'D', 'E'].reduce((q, nombre) => guardarPlato(q, { id: nombre, nombre }), p0)
    const q = proponer(p, semana.slice(0, 2), azar())
    expect(semana.slice(0, 2).flatMap(f => [comidaDe(q, f, 'almuerzo')!.plato, comidaDe(q, f, 'cena')!.plato]).every(x => 'ABCDE'.includes(x!))).toBe(true)
    expect(opciones(p, momentosDeFabrica[0]).some(o => o.suyo)).toBe(false)
  })

  it('trae la semana pasada sin pisar, y vacía la semana', () => {
    const pasada = semana.map(f => sumarDias(f, -7))
    let p = ponerComida(ponerComida(p0, pasada[0], 'cena', 'Ravioles'), pasada[1], 'cena', 'Sopa')
    p = copiarSemana(ponerComida(p, semana[1], 'cena', 'Asado'), pasada, semana)
    expect([comidaDe(p, semana[0], 'cena')?.texto, comidaDe(p, semana[1], 'cena')?.texto]).toEqual(['Ravioles', 'Asado'])
    p = vaciarSemana(p, semana)
    expect([cuantasComidas(p, semana), cuantasComidas(p, pasada)]).toEqual([0, 2])
  })

  it('los momentos se eligen', () => {
    const p = cambiarMomentos(p0, [{ id: 'almuerzo', nombre: 'Vianda', hora: '13:00' }, { id: 'previa', nombre: 'Antes de entrenar' }])
    expect(momentosDe(p).map(m => m.nombre)).toEqual(['Vianda', 'Antes de entrenar'])
    expect(cuantasComidas(proponer(p, [hoy], azar()), [hoy])).toBe(2)
  })

  it('arma las compras sin repetir lo que ya está', () => {
    let p = ponerComida(p0, hoy, 'almuerzo', 'guiso de lentejas')
    p = ponerComida(p, hoy, 'cena', 'Tortilla de papas con ensalada')
    p = anotarCompras(p, ['papa', 'Yerba'])
    expect(faltaComprar(p, [hoy])).toEqual(['Lentejas', 'Zanahoria', 'Cebolla', 'Morrón', 'Huevos', 'Lechuga', 'Tomate'])
    p = anotarCompras(p, faltaComprar(p, [hoy]))
    expect(faltaComprar(p, [hoy])).toEqual([])
    p = tildarRenglon(p, renglonesDe(p, compras)[0].id)
    expect(faltaComprar(p, [hoy])).toEqual([]) // lo comprado no se vuelve a pedir
  })

  it('reconoce el pescado y las verduras, por el nombre o por lo que lleva', () => {
    const c = (texto: string) => ({ texto })
    expect([c('Merluza al limón'), c('Tarta de atún'), c('Milanesas')].map(x => conPescado(p0, x))).toEqual([true, true, false])
    expect([c('Milanesas al horno con ensalada'), c('Hamburguesas caseras con ensalada'), c('Empanadas de jamón'), c('Ensalada')].map(x => conVerdura(p0, x))).toEqual([true, true, false, true])
    expect(ideas.filter(i => i.momentos.includes('cena')).filter(i => conPescado(p0, c(i.nombre))).length).toBeGreaterThan(1)
  })
})
