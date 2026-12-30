import { describe, expect, it } from 'vitest'
import { apartadosDe, alternarTarjeta, borrarApartado, cambiarApartado, cambiarFichas, crearApartado, inicioDe, menuDe, nombreDe, ordenarApartados, tarjetas, verTarjeta, ajustar, type Ficha } from './apartados'
import { plannerInicial, vistas, type Planner } from './datos'
import { cambiarRenglon, compras, partirRenglones, renglonesDe, sacarHechos, sumarRenglones, tildarRenglon } from './listas'

const ids = (p: Planner) => menuDe(p).map(a => a.id)
const p0 = plannerInicial

describe('apartados', () => {
  it('sin tocar nada están los de fábrica, en su orden', () => {
    expect(ids(p0)).toEqual([...vistas])
    expect(nombreDe(p0, 'progreso')).toBe('Progreso & Estadísticas')
  })

  it('se renombran, se esconden y vuelven a lo de fábrica', () => {
    let p = cambiarApartado(p0, 'gimnasio', { nombre: 'Pesas', icono: '💪' })
    expect(apartadosDe(p).find(a => a.id === 'gimnasio')).toMatchObject({ nombre: 'Pesas', largo: 'Pesas', icono: '💪' })
    p = cambiarApartado(p, 'comidas', { oculto: true })
    expect(ids(p)).not.toContain('comidas')
    expect(apartadosDe(p).map(a => a.id)).toContain('comidas')
    p = cambiarApartado(cambiarApartado(p, 'gimnasio', { nombre: '', icono: undefined }), 'comidas', { oculto: false })
    expect(menuDe(p)).toEqual(menuDe(p0))
  })

  it('Hoy y Perfil no se pueden esconder', () => {
    const p = cambiarApartado(cambiarApartado(p0, 'hoy', { oculto: true }), 'perfil', { oculto: true })
    expect(ids(p)).toEqual([...vistas])
  })

  it('se ordenan como cada uno quiera', () => {
    const orden = [...vistas].reverse(), p = ordenarApartados(p0, orden)
    expect(ids(p)).toEqual(orden)
    // y mover uno solo no desordena a los demás
    expect(ids(ordenarApartados(p, ['sueño', ...orden.filter(x => x !== 'sueño')]))).toEqual(['sueño', ...orden.filter(x => x !== 'sueño')])
  })

  it('uno propio entra antes de Perfil, y al borrarlo se va lo que tenía', () => {
    const fichas: Ficha[] = [{ id: 'f1', tipo: 'lista', nombre: 'Libros' }, { id: 'f2', tipo: 'cantidad', nombre: 'Páginas', meta: 20 }, { id: 'f3', tipo: 'nota', nombre: 'Ideas' }]
    let p = crearApartado(p0, { nombre: 'Lecturas', icono: '📚', fichas }, 'mio-1')
    expect(ids(p).slice(-2)).toEqual(['mio-1', 'perfil'])
    p = sumarRenglones(p, 'f1', ['Rayuela'])
    p = { ...sumarRenglones(p, compras, ['Leche']), anotado: { 'f2|2026-12-30': 12, f3: 'algo', 'otra|2026-12-30': 1 }, ajustes: { inicio: 'mio-1' } }
    expect(inicioDe(p)).toBe('mio-1')
    const sin = cambiarFichas(p, 'mio-1', fichas.filter(f => f.id !== 'f2'))
    expect(sin.anotado).toEqual({ f3: 'algo', 'otra|2026-12-30': 1 })
    expect(sin.renglones).toHaveLength(2)
    p = borrarApartado(p, 'mio-1')
    expect(ids(p)).toEqual([...vistas])
    expect(p.renglones.map(r => r.texto)).toEqual(['Leche'])
    expect(p.anotado).toEqual({ 'otra|2026-12-30': 1 })
    expect(inicioDe(p)).toBe('hoy')
  })

  it('no abre en un apartado escondido', () => {
    const p = ajustar(p0, 'inicio', 'gimnasio')
    expect(inicioDe(p)).toBe('gimnasio')
    expect(inicioDe(cambiarApartado(p, 'gimnasio', { oculto: true }))).toBe('hoy')
  })

  it('las tarjetas de Hoy se ordenan y se esconden', () => {
    expect(tarjetas(p0).map(t => t.id)).toEqual(['progreso', 'apartados', 'bandeja', 'habitos', 'horarios'])
    let p = alternarTarjeta(p0, 'bandeja')
    expect(verTarjeta(p, 'bandeja')).toBe(false)
    p = ajustar(p, 'hoy', { ...p.ajustes.hoy, orden: ['habitos', 'bandeja'] })
    expect(tarjetas(p).map(t => t.id)).toEqual(['habitos', 'bandeja', 'progreso', 'apartados', 'horarios'])
    expect(verTarjeta(alternarTarjeta(p, 'bandeja'), 'bandeja')).toBe(true)
  })
})

describe('listas', () => {
  it('suma sin repetir, tilda, y lo tildado baja', () => {
    let p = sumarRenglones(p0, compras, ['Leche', ' pan ', '', 'leche'])
    expect(renglonesDe(p, compras).map(r => r.texto)).toEqual(['Leche', 'pan'])
    p = tildarRenglon(p, renglonesDe(p, compras)[0].id)
    expect(renglonesDe(p, compras).map(r => [r.texto, !!r.hecho])).toEqual([['pan', false], ['Leche', true]])
    // lo tachado que hace falta de nuevo vuelve a la lista
    p = sumarRenglones(p, compras, ['LECHE'])
    expect(renglonesDe(p, compras).map(r => [r.texto, !!r.hecho])).toEqual([['pan', false], ['Leche', false]])
    p = sacarHechos(tildarRenglon(p, renglonesDe(p, compras)[0].id), compras)
    expect(renglonesDe(p, compras).map(r => r.texto)).toEqual(['Leche'])
    p = cambiarRenglon(p, renglonesDe(p, compras)[0].id, 'Leche descremada')
    expect(renglonesDe(p, compras).map(r => r.texto)).toEqual(['Leche descremada'])
    expect(cambiarRenglon(p, renglonesDe(p, compras)[0].id, ' ').renglones).toEqual([])
  })

  it('entiende varias cosas juntas', () => {
    expect(partirRenglones('leche, pan y huevos')).toEqual(['leche', 'pan', 'huevos'])
    expect(partirRenglones('- leche\n- pan integral\n\n')).toEqual(['leche', 'pan integral'])
    expect(partirRenglones('yerba')).toEqual(['yerba'])
  })
})
