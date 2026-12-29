import { useSyncExternalStore } from 'react'
import { clave, completar, migrar, plannerInicial, type Planner } from './datos'
import type { Guardado } from './sincronizar'

// El plan y lo que se sabe de la nube van juntos en un solo valor, para que nunca se
// guarde uno sin el otro: si no, un dato recién bajado podría parecer borrado acá.
const nombre = 'planner-v3'

const parsear = (texto: string | null) => {
  try { return texto ? JSON.parse(texto) : null } catch { return null }
}

function inicial(): Guardado {
  try {
    const v2 = parsear(localStorage.getItem('planner-v2'))
    const v1 = parsear(localStorage.getItem('planner-tareas'))
    const plan: Partial<Planner> | null = v2 ?? (v1 && migrar(v1, clave(new Date())))
    if (!plan) return { plan: plannerInicial }
    return {
      plan: completar({
        ...plan,
        metas: parsear(localStorage.getItem('planner-metas')) ?? undefined,
        entrenos: parsear(localStorage.getItem('planner-entrenos')) ?? undefined,
      }),
    }
  } catch { return { plan: plannerInicial } }
}

let texto: string | null = null
let actual: Guardado | null = null
let fallo = false
const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach(f => f())

/** Lee siempre lo último guardado, también si lo escribió otra pestaña. */
export function leer(): Guardado {
  if (!fallo) {
    try {
      const t = localStorage.getItem(nombre)
      if (t !== null && t !== texto) {
        const g = parsear(t)
        if (g?.plan) actual = { ...g, plan: completar(g.plan) }
        else localStorage.setItem(`${nombre}-ilegible`, t) // se aparta en vez de pisarlo
        texto = t
      }
    } catch { fallo = true }
  }
  return (actual ??= inicial())
}

export function cambiar(f: (g: Guardado) => Guardado) {
  const antes = leer()
  const g = f(antes)
  if (g === antes) return
  actual = g
  try {
    const t = JSON.stringify(g)
    localStorage.setItem(nombre, t)
    texto = t
    fallo = false
  } catch { fallo = true }
  avisar()
}

const suscribir = (f: () => void) => {
  const oir = (e: StorageEvent) => { if (e.key === nombre) f() }
  oyentes.add(f)
  addEventListener('storage', oir)
  return () => { oyentes.delete(f); removeEventListener('storage', oir) }
}

export const useAlmacen = () => ({
  guardado: useSyncExternalStore(suscribir, leer),
  fallo: useSyncExternalStore(suscribir, () => fallo),
})
