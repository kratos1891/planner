import type { FormEvent } from 'react'
import { clave, delDia, sumarDias, type Planner } from './datos'

export default function Progreso({ plan, hoy, cambiar }: { plan: Planner; hoy: string; cambiar: (f: (p: Planner) => Planner, aviso?: string) => void }) {
  const { metas, entrenos: sesiones } = plan

  const lunes = sumarDias(hoy, -((new Date(`${hoy}T12:00`).getDay() + 6) % 7))
  const hechas = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i))
    .flatMap(f => delDia(plan, f).filter(o => o.estado === 'hecha'))

  const anotar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const texto = String(new FormData(e.currentTarget).get('texto')).trim()
    if (!texto) return
    cambiar(p => ({ ...p, entrenos: [{ id: Date.now(), fecha: clave(new Date()), texto }, ...p.entrenos] }))
    e.currentTarget.reset()
  }

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Esta semana</h1>
      <ul className="mt-6 space-y-3">
        {plan.categorias.map(c => {
          const k = c.id
          const de = hechas.filter(t => t.categoria === k)
          const horas = de.reduce((n, t) => n + (t.minutos ?? 0), 0) / 60
          const meta = metas[k] ?? 0
          return (
            <li key={k} className="rounded-2xl border border-linea bg-panel p-4">
              <div className="flex justify-between font-bold">
                <span className="flex items-center gap-2">
                  <span className="size-3 rounded-full" style={{ background: c.color }} />{c.nombre}
                </span>
                <span>{horas.toFixed(1)} h</span>
              </div>
              <progress value={Math.min(de.length, meta)} max={meta || 1} aria-label={`Avance de ${c.nombre}`} className="mt-3 mb-2 h-1.5 w-full" />
              <label className="text-sm text-suave">
                {de.length} de{' '}
                <input type="number" min="0" value={meta} aria-label={`Meta semanal de ${c.nombre}`}
                  onChange={e => cambiar(p => ({ ...p, metas: { ...p.metas, [k]: Number(e.target.value) } }))}
                  className="w-14 rounded border border-linea bg-fondo px-2 text-texto" />{' '}veces
              </label>
            </li>
          )
        })}
      </ul>

      <h2 className="mt-8 mb-3 text-lg font-bold">Registro de entreno</h2>
      <form onSubmit={anotar} className="flex gap-2">
        <input name="texto" required placeholder="Ej.: piernas, 4 series de sentadillas"
          className="campo" />
        <button className="boton-fuerte">Anotar</button>
      </form>
      <ul className="mt-3 space-y-2">
        {sesiones.map(s => (
          <li key={s.id} className="flex gap-3 rounded-2xl border border-linea bg-panel px-4 py-3">
            <span className="text-sm tabular-nums text-suave">{s.fecha.slice(5).split('-').reverse().join('/')}</span>
            <span className="mr-auto">{s.texto}</span>
            <button aria-label="Borrar registro" className="text-suave"
              onClick={() => cambiar(p => ({ ...p, entrenos: p.entrenos.filter(x => x.id !== s.id) }), 'Registro borrado')}>✕</button>
          </li>
        ))}
      </ul>
    </>
  )
}
