import { useEffect, useState } from 'react'

// Guarda en este navegador. En el paso 2 se reemplaza por Supabase.
export function useGuardado<T>(nombre: string, inicial: T) {
  const [valor, setValor] = useState<T>(() => {
    try {
      const v = localStorage.getItem(nombre)
      return v ? (JSON.parse(v) as T) : inicial
    } catch { return inicial }
  })
  useEffect(() => {
    try { localStorage.setItem(nombre, JSON.stringify(valor)) } catch { /* sin espacio o bloqueado */ }
  }, [nombre, valor])
  return [valor, setValor] as const
}
