import { esPropio, menuDe, type Apartado, type EnMenu, type Ficha } from './apartados.ts'
import { nuevoId, semanaDe, sumarDias, type Planner } from './datos.ts'
import { renglonesDe } from './listas.ts'

// Lo que cada uno quiera llevar: los apartados propios y sus fichas.

export const tiposDeFicha: Record<Ficha['tipo'], { nombre: string; detalle: string; ejemplo: string }> = {
  lista: { nombre: 'Lista para tildar', detalle: 'Libros por leer, cosas para el viaje', ejemplo: 'Por leer' },
  dia: { nombre: 'Sí o no, cada día', detalle: 'Tomé la pastilla, leí, no fumé', ejemplo: 'Tomé la pastilla' },
  cantidad: { nombre: 'Una cantidad', detalle: 'Vasos de agua, gastos, páginas', ejemplo: 'Vasos de agua' },
  nota: { nombre: 'Un texto libre', detalle: 'Ideas, datos, apuntes', ejemplo: 'Apuntes' },
}
export const dibujitos = ['📚', '✏️', '💡', '🎯', '⭐', '🔥', '❤️', '🧠', '💧', '💊', '🩺', '🧘', '🏃', '🚴', '💪', '⚽', '🥗', '🍎', '🍳', '☕', '🛒', '💰', '🧾', '🏠', '🧹', '🌱', '🐶', '🐱', '👶', '🎂', '✈️', '🚗', '🎬', '🎮', '🎧', '🎸', '🎨', '📷', '💻', '🌙']
export const maximoFichas = 30, largoFicha = 60, largoNota = 5000

const lugar = (f: Ficha, fecha: string) => `${f.id}|${fecha}`
export const valorDe = (p: Planner, f: Ficha, fecha: string) => { const v = p.anotado[lugar(f, fecha)]; return typeof v === 'number' ? v : 0 }
export function anotarValor(p: Planner, f: Ficha, fecha: string, valor: number): Planner {
  const { [lugar(f, fecha)]: _, ...resto } = p.anotado, v = Math.round(Math.max(0, Math.min(1e9, valor)) * 100) / 100
  return { ...p, anotado: v ? { ...resto, [lugar(f, fecha)]: v } : resto }
}
export const alternarDia = (p: Planner, f: Ficha, fecha: string) => anotarValor(p, f, fecha, valorDe(p, f, fecha) ? 0 : 1)

export const textoDe = (p: Planner, f: Ficha) => String(p.anotado[f.id] ?? '')
export function escribirTexto(p: Planner, f: Ficha, texto: string): Planner {
  const { [f.id]: _, ...resto } = p.anotado, t = texto.slice(0, largoNota)
  return { ...p, anotado: t.trim() ? { ...resto, [f.id]: t } : resto }
}

const mesDe = (fecha: string) => { const m = fecha.slice(0, 8); return Array.from({ length: 31 }, (_, i) => sumarDias(`${m}01`, i)).filter(f => f.startsWith(m)) }
/** Los días que cuentan para la meta: ese, su semana o su mes. */
export const plazo = (f: Ficha, fecha: string) => f.cada === 'mes' ? mesDe(fecha) : f.cada === 'semana' || f.tipo === 'dia' ? semanaDe(fecha) : [fecha]
export const total = (p: Planner, f: Ficha, fecha: string) => Math.round(plazo(f, fecha).reduce((n, d) => n + valorDe(p, f, d), 0) * 100) / 100

export const enNumero = (n: number) => n.toLocaleString('es-UY', { maximumFractionDigits: 2 })
const plazos = { semana: ' esta semana', mes: ' este mes' }
/** "5 de 8 vasos", "$ 3.200 de 10.000 este mes", "3 de 5 esta semana". */
export function textoAvance(p: Planner, f: Ficha, fecha: string): string {
  if (f.tipo === 'lista') { const n = renglonesDe(p, f.id).filter(r => !r.hecho).length; return n ? `${n} por hacer` : 'Al día' }
  if (f.tipo === 'nota') return textoDe(p, f).split('\n')[0]
  const n = total(p, f, fecha)
  if (f.tipo === 'dia') return `${n}${f.meta ? ` de ${f.meta}` : n === 1 ? ' vez' : ' veces'} esta semana`
  const plata = /^[$€]|^US?\$?|^U\$S/i.test(f.unidad ?? '') && f.unidad!.length <= 4
  const cuanto = `${enNumero(n)}${f.meta ? ` de ${enNumero(f.meta)}` : ''}`
  return `${plata ? `${f.unidad} ${cuanto}` : `${cuanto}${f.unidad ? ` ${f.unidad}` : ''}`}${f.cada ? plazos[f.cada] : ''}`
}
/** Si se llegó, o si se pasó cuando la meta es un tope. */
export const comoViene = (p: Planner, f: Ficha, fecha: string): 'llego' | 'paso' | undefined => {
  if (!f.meta || f.tipo === 'lista' || f.tipo === 'nota') return
  const n = total(p, f, fecha)
  return f.tope ? n > f.meta ? 'paso' : undefined : n >= f.meta ? 'llego' : undefined
}

/** Las que se resuelven con un toque en Hoy: las de sí o no y las de cantidad. */
export const enElDia = (p: Planner): { a: EnMenu; fichas: Ficha[] }[] => menuDe(p).filter(a => esPropio(a.id) && !a.sinHoy)
  .map(a => ({ a, fichas: (a.fichas ?? []).filter(f => !f.sinHoy && (f.tipo === 'dia' || f.tipo === 'cantidad')) })).filter(x => x.fichas.length)

type Modelo = Pick<Apartado, 'icono'> & { nombre: string; detalle: string; fichas: Omit<Ficha, 'id'>[] }
export const modelos: Modelo[] = [
  { nombre: 'Agua', icono: '💧', detalle: 'Un toque por vaso', fichas: [{ tipo: 'cantidad', nombre: 'Vasos de agua', unidad: 'vasos', meta: 8, suma: 1 }] },
  { nombre: 'Gastos', icono: '💰', detalle: 'Cuánto va este mes y en qué', fichas: [{ tipo: 'cantidad', nombre: 'Gastado', unidad: '$', meta: 20000, tope: true, cada: 'mes', suma: 100 }, { tipo: 'lista', nombre: 'Cuentas por pagar' }] },
  { nombre: 'Estudio', icono: '📚', detalle: 'Horas, temas y apuntes', fichas: [{ tipo: 'cantidad', nombre: 'Horas de estudio', unidad: 'h', meta: 10, cada: 'semana', suma: 1 }, { tipo: 'lista', nombre: 'Temas para repasar' }, { tipo: 'nota', nombre: 'Apuntes' }] },
  { nombre: 'Medicación', icono: '💊', detalle: 'Para saber si ya la tomaste', fichas: [{ tipo: 'dia', nombre: 'La tomé', meta: 7 }, { tipo: 'nota', nombre: 'Indicaciones' }] },
  { nombre: 'Lectura', icono: '💡', detalle: 'Páginas por día y libros por leer', fichas: [{ tipo: 'cantidad', nombre: 'Páginas', unidad: 'páginas', meta: 20, suma: 5 }, { tipo: 'lista', nombre: 'Por leer' }] },
  { nombre: 'Casa', icono: '🏠', detalle: 'Arreglos, limpieza y datos', fichas: [{ tipo: 'lista', nombre: 'Limpieza' }, { tipo: 'lista', nombre: 'Para arreglar' }, { tipo: 'nota', nombre: 'Datos útiles' }] },
]
export const fichasDe = (m: Modelo): Ficha[] => m.fichas.map(f => ({ ...f, id: nuevoId() }))
