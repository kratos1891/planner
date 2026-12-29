import type { FormEvent } from 'react'
import { categorias, clave, delDia, estaHecha, type Tarea } from './datos'
import { useGuardado } from './useGuardado'

type Sesion = { id: number; fecha: string; texto: string }

export default function Progreso({ tareas }: { tareas: Tarea[] }) {
  const [metas, setMetas] = useGuardado<Record<string, number>>('planner-metas', { entreno: 3, estudio: 5, proyectos: 5, ocio: 0 })
  const [sesiones, setSesiones] = useGuardado<Sesion[]>('planner-entrenos', [])

  const hoy = new Date()
  const lunes = hoy.getDate() - ((hoy.getDay() + 6) % 7)
  const hechas = Array.from({ length: 7 }, (_, i) => new Date(hoy.getFullYear(), hoy.getMonth(), lunes + i))
    .flatMap(f => delDia(tareas, f).filter(t => estaHecha(t, f)))

  const anotar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const texto = String(new FormData(e.currentTarget).get('texto')).trim()
    if (!texto) return
    setSesiones([{ id: Date.now(), fecha: clave(new Date()), texto }, ...sesiones])
    e.currentTarget.reset()
  }

  return (
    <>
      <h1 className="text-3xl font-bold">Esta semana</h1>
      <ul className="mt-6 space-y-3">
        {Object.entries(categorias).map(([k, c]) => {
          const de = hechas.filter(t => t.categoria === k)
          const horas = de.reduce((n, t) => n + (t.minutos ?? 0), 0) / 60
          const meta = metas[k] ?? 0
          return (
            <li key={k} className="rounded-xl bg-panel p-4">
              <div className="flex justify-between font-bold">
                <span style={{ color: c.color }}>{c.nombre}</span>
                <span>{horas.toFixed(1)} h</span>
              </div>
              <progress value={Math.min(de.length, meta)} max={meta || 1} className="mt-2 h-1.5 w-full accent-acento" />
              <label className="text-sm text-suave">
                {de.length} de{' '}
                <input type="number" min="0" value={meta} aria-label={`Meta semanal de ${c.nombre}`}
                  onChange={e => setMetas({ ...metas, [k]: Number(e.target.value) })}
                  className="w-14 rounded border border-linea bg-fondo px-2 text-texto" />{' '}veces
              </label>
            </li>
          )
        })}
      </ul>

      <h2 className="mt-8 mb-3 text-lg font-bold">Registro de entreno</h2>
      <form onSubmit={anotar} className="flex gap-2">
        <input name="texto" required placeholder="Ej.: piernas, 4 series de sentadillas"
          className="min-w-0 flex-1 rounded-lg border border-linea bg-panel px-3 py-2" />
        <button className="rounded-lg bg-acento px-4 font-bold text-fondo">Anotar</button>
      </form>
      <ul className="mt-3 space-y-2">
        {sesiones.map(s => (
          <li key={s.id} className="flex gap-3 rounded-xl bg-panel px-4 py-3">
            <span className="text-sm tabular-nums text-suave">{s.fecha.slice(5).split('-').reverse().join('/')}</span>
            <span className="mr-auto">{s.texto}</span>
            <button aria-label="Borrar registro" className="text-suave"
              onClick={() => setSesiones(sesiones.filter(x => x.id !== s.id))}>✕</button>
          </li>
        ))}
      </ul>
    </>
  )
}
