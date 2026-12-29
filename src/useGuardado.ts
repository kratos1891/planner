import { useEffect, useState } from 'react'

// Guarda en este navegador. En la etapa 2 se reemplaza por Supabase.
export function useGuardado<T>(nombre: string, inicial: T | (() => T)) {
  const [valor, setValor] = useState<T>(() => {
    const porDefecto = () => (inicial instanceof Function ? inicial() : inicial)
    let v: string | null = null
    try {
      v = localStorage.getItem(nombre)
      return v ? (JSON.parse(v) as T) : porDefecto()
    } catch {
      // Si lo guardado no se puede leer, se aparta una copia en vez de pisarlo
      try { if (v) localStorage.setItem(`${nombre}-ilegible`, v) } catch { /* sin acceso */ }
      return porDefecto()
    }
  })
  const [fallo, setFallo] = useState(false)

  useEffect(() => {
    try { localStorage.setItem(nombre, JSON.stringify(valor)); setFallo(false) } catch { setFallo(true) }
  }, [nombre, valor])

  // Si la app está abierta en otra pestaña, toma sus cambios
  useEffect(() => {
    const oir = (e: StorageEvent) => {
      if (e.key !== nombre || !e.newValue) return
      try { setValor(JSON.parse(e.newValue) as T) } catch { /* se ignora */ }
    }
    addEventListener('storage', oir)
    return () => removeEventListener('storage', oir)
  }, [nombre])

  return [valor, setValor, fallo] as const
}
