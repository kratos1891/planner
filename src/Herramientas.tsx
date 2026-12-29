import { useEffect, useState, type FormEvent } from 'react'
import { categorias, type Tarea } from './datos'

const campo = 'rounded-lg border border-linea bg-panel px-3 py-2'

export function NuevaTarea({ crear }: { crear: (t: Omit<Tarea, 'id' | 'fecha'>) => void }) {
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const titulo = String(d.get('titulo')).trim()
    if (!titulo) return
    crear({
      titulo,
      categoria: d.get('categoria') as Tarea['categoria'],
      hora: String(d.get('hora')) || undefined,
      minutos: Number(d.get('minutos')) || undefined,
    })
    e.currentTarget.reset()
  }
  return (
    <form onSubmit={enviar} className="mt-6 flex flex-wrap gap-2">
      <input name="titulo" required placeholder="Nueva tarea para hoy" className={`${campo} w-full`} />
      <select name="categoria" className={campo}>
        {Object.entries(categorias).map(([k, c]) => <option key={k} value={k}>{c.nombre}</option>)}
      </select>
      <input name="hora" type="time" aria-label="Hora (opcional)" className={campo} />
      <input name="minutos" type="number" min="1" placeholder="min" className={`${campo} w-20`} />
      <button className="rounded-lg bg-acento px-4 py-2 font-bold text-fondo">Agregar</button>
    </form>
  )
}

export function Temporizador({ tarea, cerrar }: { tarea: Tarea; cerrar: () => void }) {
  const [fin] = useState(() => Date.now() + (tarea.minutos ?? 25) * 60_000)
  const [ahora, setAhora] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 500)
    return () => clearInterval(id)
  }, [])
  const resto = Math.max(0, Math.round((fin - ahora) / 1000))
  return (
    <div role="timer" className="fixed inset-x-4 bottom-24 z-20 flex items-center gap-4 rounded-2xl border border-acento bg-panel p-4 md:left-auto md:bottom-6 md:w-80">
      <span className="text-3xl font-bold tabular-nums">
        {Math.floor(resto / 60)}:{String(resto % 60).padStart(2, '0')}
      </span>
      <span className="mr-auto">{resto ? tarea.titulo : '¡Tiempo cumplido!'}</span>
      <button onClick={cerrar} className="rounded-lg bg-fondo px-3 py-2">Cerrar</button>
    </div>
  )
}
