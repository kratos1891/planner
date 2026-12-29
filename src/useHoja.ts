import { useEffect, useRef } from 'react'
import { sinMovimiento } from './movimiento'

/** Abre un <dialog> al aparecer y lo despide con una animación corta. */
export function useHoja(cerrar: () => void) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])
  const salir = async () => {
    if (!sinMovimiento()) {
      await ref.current?.animate({ opacity: 0, transform: 'translateY(30px) scale(.97)' }, { duration: 140, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {})
    }
    cerrar()
  }
  return { salir, hoja: { ref, onClose: cerrar, onCancel: (e: React.SyntheticEvent) => { e.preventDefault(); void salir() } } }
}

export const claseHoja = 'hoja mx-auto mt-auto mb-4 md:mb-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl border border-linea bg-panel p-5 text-texto shadow-2xl backdrop:bg-black/60'
