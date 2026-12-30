import { nuevoId, type Planner } from './datos.ts'
import type { Renglon } from './apartados.ts'
import { simple } from './frase.ts'

// Las listas para tildar: la de las compras, y las de los apartados propios.

export const compras = 'compras'
export const largoRenglon = 200

/** Primero lo que falta, en el orden en que se anotó. */
export const renglonesDe = (p: Planner, lista: string): Renglon[] => p.renglones
  .filter(r => r.lista === lista)
  .sort((a, b) => Number(!!a.hecho) - Number(!!b.hecho) || (a.orden ?? 0) - (b.orden ?? 0))

/** Suma lo que falta. Lo que ya está y no se tachó no se repite, y lo tachado vuelve a la lista. */
export function sumarRenglones(p: Planner, lista: string, textos: string[]): Planner {
  let orden = Math.max(Date.now(), ...p.renglones.map(r => (r.orden ?? 0) + 1)) // siempre al final, aunque se sumen en el mismo instante
  return textos.map(t => t.trim().slice(0, largoRenglon)).filter(Boolean).reduce((q, texto) => {
    const esta = q.renglones.find(r => r.lista === lista && simple(r.texto) === simple(texto))
    if (esta && !esta.hecho) return q
    if (esta) return { ...q, renglones: q.renglones.map(r => r === esta ? { ...justo(r), orden: orden++ } : r) }
    return { ...q, renglones: [...q.renglones, { id: nuevoId(), lista, texto, orden: orden++ }] }
  }, p)
}
const justo = ({ hecho: _, ...r }: Renglon): Renglon => r

export const tildarRenglon = (p: Planner, id: string): Planner =>
  ({ ...p, renglones: p.renglones.map(r => r.id !== id ? r : r.hecho ? justo(r) : { ...r, hecho: true }) })

/** Sin texto, se borra. */
export const cambiarRenglon = (p: Planner, id: string, texto: string): Planner => {
  const t = texto.trim().slice(0, largoRenglon)
  return { ...p, renglones: t ? p.renglones.map(r => r.id === id ? { ...r, texto: t } : r) : p.renglones.filter(r => r.id !== id) }
}
export const sacarHechos = (p: Planner, lista: string): Planner => ({ ...p, renglones: p.renglones.filter(r => r.lista !== lista || !r.hecho) })

/** "leche, pan y huevos" son tres cosas. */
export const partirRenglones = (texto: string) => texto.split(/\n|,|;|\s+y\s+(?=\S)/i).map(t => t.trim().replace(/^[-•*]\s*/, '')).filter(Boolean)
