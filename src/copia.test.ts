import { expect, it } from 'vitest'
import { faltantes, leerCopia, recuperar } from './copia'
import { borrar, borrarCategoria, completar, crear, delDia, editar, marcar, plannerInicial, type Planner } from './datos'
import { perfilInicial } from './perfil'

const lleno = (): Planner => {
  let p: Planner = { ...plannerInicial, categorias: [...plannerInicial.categorias, { id: '3f0c9a52-1111-4222-8333-abcdefabcdef', nombre: 'Música', color: '#12ab9F', orden: 1 }], metas: { entreno: 3, ocio: 0 } }
  p = crear(p, { titulo: 'Dentista', fecha: '2026-12-30', hora: '15:00', minutos: 45, prioridad: 'alta', enlace: 'https://meet.google.com/abc?x=1#y', avisos: [60, 0], categoria: 'salud' })
  p = crear(p, { titulo: 'Gimnasio', fecha: '2026-12-01', dias: [1, 3, 5], hora: '07:30' })
  p = crear(p, { titulo: 'Idea suelta', fecha: '', notas: 'Una\ny otra', pasos: [{ texto: 'Uno', hecho: true }, { texto: 'Dos' }] })
  p = crear(p, { titulo: 'Alquiler', fecha: '2027-02-28', cadaMeses: 1, delMes: 31 })
  p = crear(p, { titulo: 'Asado', fecha: '2027-01-29', cadaMeses: 2, puesto: -1 })
  p = crear(p, { titulo: 'Regar', fecha: '2026-12-30', cadaDias: 3 })
  p = crear(p, { titulo: 'Reunión', fecha: '2026-12-30', dias: [3], cadaSemanas: 2 })
  const [gim] = delDia(p, '2026-12-28')
  p = marcar(p, gim, 'hecha')
  p = editar(p, delDia(p, '2026-12-30').find(o => o.titulo === 'Gimnasio')!, { titulo: 'Gimnasio corto', fecha: '2026-12-30', hora: '08:00' }, 'dia')
  p = { ...p, actividades: p.actividades.map((a, i) => ({ ...a, lugar: i })), entrenos: [{ id: 1798512341, fecha: '2026-12-28', texto: 'Sentadillas 4x10\npeso muerto' }] }
  return { ...p, perfil: { ...perfilInicial, nombre: 'Ana', frase: 'Un paso a la vez', avatar: { tipo: 'foto', valor: 'data:image/jpeg;base64,AAAA/+9=' }, tema: 'bosque', acento: '#b4d65c', avisos: [45], silencio: null, guiaVista: true, guiaEdicion: 5 } }
}

it('una copia del planner vuelve igual', () => {
  const p = completar(lleno())
  expect(leerCopia(JSON.stringify(p, null, 2))).toEqual(JSON.parse(JSON.stringify(p)))
  expect(leerCopia(JSON.stringify(plannerInicial))).toEqual(plannerInicial)
})

it('otro archivo no se toma como copia', () => {
  for (const x of ['', 'hola', 'null', '[]', '{}', '{"actividades":[]}', '{"actividades":{},"categorias":[],"registros":{}}', '{"actividades":[],"categorias":[],"registros":null}', '{"actividades":[],"categorias":[],"registros":[]}'])
    expect(leerCopia(x), x).toBeUndefined()
})

it('lo que viene mal hecho no pasa, y lo demás sí', () => {
  const buena = { id: 'a1', titulo: 'Buena', desde: '2026-12-30' }
  const r = leerCopia(JSON.stringify({
    actividades: [
      null, 7, 'x', [], {}, { id: 'a0', desde: '2026-12-30' }, { id: '', titulo: 'Sin id', desde: '' }, { id: 'a|b', titulo: 'Id raro', desde: '' }, { id: 'a2', titulo: 'Día roto', desde: 'ayer' },
      { ...buena, hora: '25:00', minutos: -5, enlace: 'javascript:alert(1)', categoria: { x: 1 }, dias: 'lunes', avisos: [60, 'x', -1, 60], prioridad: 'baja', orden: 'x', __proto__: { malo: 1 }, extra: '<img onerror=1>' },
      { id: 'a3', titulo: 'Rutina', desde: '2026-12-01', dias: [1, 1, 9, '2'] },
      { id: 'a4', titulo: 'Mezcla', desde: '2026-12-01', cadaMeses: 1, puesto: 0, delMes: 99, cadaDias: '3', notas: 7, pasos: [null, 'x', { texto: 5 }, { texto: 'Va', hecho: 'si', extra: 1 }] },
      { id: 'a5', titulo: 'Por mes sin día', desde: '', cadaMeses: 1 },
    ],
    registros: { 'a1|2026-12-30': { estado: 'hecha' }, 'a1|mañana': { estado: 'hecha' }, a1: { estado: 'hecha' }, 'a3|2026-12-07': { estado: 'inventado' }, 'a3|2026-12-14': { campos: { titulo: 5 } }, 'a3|2026-12-21': { campos: { titulo: 'Otra', hora: '9' } } },
    categorias: [null, { id: 'c1', nombre: 'Roja', color: 'url(https://malo.example/x)' }, { id: 'c2', nombre: 'Verde', color: '#00ff00' }],
    metas: { c2: 4, c1: 'muchas' }, entrenos: 'no',
    perfil: { tema: 'constructor', acento: 'red', avatar: { tipo: 'foto', valor: 'https://malo.example/foto.jpg' }, silencio: { desde: '99', hasta: '08:00' }, avisos: 'nunca', nombre: 5, animaciones: 'si' },
  }))!
  expect(r.actividades).toEqual([{ ...buena, avisos: [60], orden: 0 }, { id: 'a3', titulo: 'Rutina', desde: '2026-12-01', dias: [1], orden: 1 }, { id: 'a4', titulo: 'Mezcla', desde: '2026-12-01', cadaMeses: 1, pasos: [{ texto: 'Va' }], orden: 2 }])
  expect(r.registros).toEqual({ 'a1|2026-12-30': { estado: 'hecha' }, 'a3|2026-12-21': { campos: { titulo: 'Otra' } } })
  expect(r.categorias).toEqual([{ id: 'c2', nombre: 'Verde', color: '#00ff00', orden: 0 }])
  expect(r.metas).toEqual({ c2: 4 })
  expect(r.entrenos).toEqual([])
  expect(r.perfil).toEqual(perfilInicial)
})

it('dice qué falta de una copia y lo trae de vuelta', () => {
  const copia = completar(lleno()), de = (p: Planner, f: string, t: string) => delDia(p, f).find(o => o.titulo === t)!
  const quien = (p: Planner) => faltantes(p, copia).map(f => [f.actividad.titulo, f.dia])
  expect(quien(copia)).toEqual([])

  // Editar, completar o cortar una rutina para cambiarla no es borrar
  let p = editar(copia, de(copia, '2026-12-30', 'Dentista'), { titulo: 'Otro', fecha: '2027-01-04' }, 'siguientes')
  p = editar(p, de(p, '2027-01-04', 'Gimnasio'), { titulo: 'Pesas', fecha: '2027-01-04', dias: [1] }, 'siguientes')
  expect(quien(p)).toEqual([])

  p = borrarCategoria(borrar(copia, de(copia, '2026-12-30', 'Dentista'), 'siguientes'), 'salud')
  p = borrar(p, de(p, '2027-01-04', 'Gimnasio'), 'siguientes')
  p = borrar(p, de(p, '2026-12-30', 'Reunión'), 'dia')
  expect(quien(p)).toEqual([['Dentista', undefined], ['Gimnasio', undefined], ['Reunión', '2026-12-30']])
  for (const f of faltantes(p, copia)) p = recuperar(p, copia, f)
  expect(quien(p)).toEqual([])
  expect(p.categorias.some(c => c.id === 'salud')).toBe(true)
  expect(['2026-12-28', '2026-12-30', '2027-01-04'].map(f => delDia(p, f).map(o => [o.titulo, o.estado]))).toEqual(
    ['2026-12-28', '2026-12-30', '2027-01-04'].map(f => delDia(copia, f).map(o => [o.titulo, o.estado])))

  // Lo que se hizo después de la copia no se pierde
  p = marcar(copia, de(copia, '2026-12-30', 'Regar'), 'hecha')
  const q = borrar(p, de(p, '2027-01-02', 'Regar'), 'siguientes')
  expect(delDia(recuperar(q, copia, faltantes(q, copia)[0]), '2026-12-30').find(o => o.titulo === 'Regar')!.estado).toBe('hecha')
})
