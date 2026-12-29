import { useEffect, useState } from 'react'
import type { Ocurrencia } from './datos'

export default function Temporizador({ o, cerrar }: { o: Ocurrencia; cerrar: () => void }) {
  const total = (o.minutos ?? 25) * 60
  const [fin] = useState(() => Date.now() + total * 1000)
  const [ahora, setAhora] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 500)
    return () => clearInterval(id)
  }, [])
  const resto = Math.max(0, Math.round((fin - ahora) / 1000))
  return (
    <div role="timer" className="entra fixed inset-x-4 bottom-40 z-20 flex items-center gap-4 rounded-2xl border border-acento bg-panel p-4 shadow-xl md:left-auto md:bottom-6 md:w-80">
      <svg viewBox="0 0 40 40" className="size-10 shrink-0 -rotate-90" fill="none" strokeWidth="5" strokeLinecap="round" aria-hidden="true">
        <circle cx="20" cy="20" r="16" stroke="var(--color-linea)" />
        {resto > 0 && <circle cx="20" cy="20" r="16" pathLength="100" stroke="var(--color-acento)" className="anillo" strokeDasharray="100" strokeDashoffset={100 - (100 * resto) / total} />}
      </svg>
      <span className="text-2xl font-bold tabular-nums">
        {Math.floor(resto / 60)}:{String(resto % 60).padStart(2, '0')}
      </span>
      <span className="mr-auto min-w-0 truncate">{resto ? o.titulo : '¡Tiempo cumplido!'}</span>
      <button onClick={cerrar} className="boton">Cerrar</button>
    </div>
  )
}
