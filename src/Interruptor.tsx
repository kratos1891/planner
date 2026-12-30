import type { ReactNode } from 'react'

/** La perilla sola, para una fila que ya dice de qué es. */
export const Perilla = ({ si }: { si: boolean }) => (
  <span className={`block h-7 w-12 shrink-0 rounded-full p-1 transition-colors ${si ? 'bg-acento' : 'bg-linea'}`}>
    <span className={`block size-5 rounded-full transition-transform ${si ? 'translate-x-5 bg-fondo' : 'bg-suave'}`} />
  </span>
)

type Props = { si: boolean; cambiar: () => void; nombre: ReactNode; detalle?: ReactNode; className?: string }

export default function Interruptor({ si, cambiar, nombre, detalle, className = 'rounded-2xl border border-linea bg-panel p-4' }: Props) {
  return (
    <button type="button" role="switch" aria-checked={si} onClick={cambiar} className={`flex w-full items-center gap-4 text-left ${className}`}>
      <span className="mr-auto min-w-0"><span className="block font-medium">{nombre}</span>{detalle && <span className="block text-sm text-suave">{detalle}</span>}</span>
      <Perilla si={si} />
    </button>
  )
}
