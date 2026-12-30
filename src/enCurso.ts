import { useSyncExternalStore } from 'react'
import type { EnCurso } from './gimnasio'

// El entrenamiento a medio hacer queda en este dispositivo: si se cierra la app, se sigue donde estaba.
const nombre = 'planner-entreno'
const oyentes = new Set<() => void>()
let actual: EnCurso | undefined = (() => {
  try {
    const c = JSON.parse(localStorage.getItem(nombre) ?? 'null') as EnCurso | null
    return c && Array.isArray(c.ejercicios) && Date.now() - c.empezo < 12 * 3600_000 ? c : undefined
  } catch { return }
})()

export function guardarEnCurso(c: EnCurso | undefined) {
  actual = c
  try { if (c) localStorage.setItem(nombre, JSON.stringify(c)); else localStorage.removeItem(nombre) } catch { /* bloqueado: queda en memoria */ }
  oyentes.forEach(f => f())
}
export const useEnCurso = () => useSyncExternalStore(f => { oyentes.add(f); return () => oyentes.delete(f) }, () => actual)
