import { useState } from 'react'
import { categorias, delDia, estaHecha, type Tarea } from './datos'

export default function Calendario({ tareas, alternar }: { tareas: Tarea[]; alternar: (id: number, f: Date) => void }) {
  const hoy = new Date()
  const [dia, setDia] = useState(hoy)
  const año = dia.getFullYear()
  const mes = dia.getMonth()
  const huecos = (new Date(año, mes, 1).getDay() + 6) % 7 // la semana empieza el lunes
  const total = new Date(año, mes + 1, 0).getDate()
  const titulo = dia.toLocaleDateString('es-UY', { month: 'long', year: 'numeric' })
  const lista = delDia(tareas, dia).sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99'))
  const boton = 'rounded-lg bg-panel px-4 py-2'

  return (
    <>
      <div className="flex items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold first-letter:uppercase">{titulo}</h1>
        <button className={boton} aria-label="Mes anterior" onClick={() => setDia(new Date(año, mes - 1, 1))}>‹</button>
        <button className={boton} onClick={() => setDia(new Date())}>Hoy</button>
        <button className={boton} aria-label="Mes siguiente" onClick={() => setDia(new Date(año, mes + 1, 1))}>›</button>
      </div>

      <div className="mt-6 grid grid-cols-7 gap-1 text-center">
        {['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map(d => (
          <span key={d} className="pb-1 text-sm text-suave">{d}</span>
        ))}
        {Array.from({ length: huecos }, (_, i) => <span key={`h${i}`} />)}
        {Array.from({ length: total }, (_, i) => {
          const f = new Date(año, mes, i + 1)
          const elegido = i + 1 === dia.getDate()
          const esHoy = f.toDateString() === hoy.toDateString()
          const colores = [...new Set(delDia(tareas, f).map(t => categorias[t.categoria].color))]
          return (
            <button key={i} onClick={() => setDia(f)} aria-pressed={elegido}
              className={`flex aspect-square flex-col items-center justify-center rounded-xl ${elegido ? 'bg-acento text-fondo' : 'bg-panel'} ${esHoy ? 'font-bold ring-2 ring-acento' : ''}`}>
              {i + 1}
              <span className="mt-1 flex h-1.5 gap-0.5">
                {colores.map(c => <span key={c} className="size-1.5 rounded-full" style={{ background: c }} />)}
              </span>
            </button>
          )
        })}
      </div>

      <h2 className="mt-8 mb-3 text-lg font-bold first-letter:uppercase">
        {dia.toLocaleDateString('es-UY', { weekday: 'long', day: 'numeric', month: 'long' })}
      </h2>
      <ul className="space-y-2">
        {lista.map(t => (
          <li key={t.id}>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border-l-4 bg-panel px-4 py-3"
              style={{ borderColor: categorias[t.categoria].color }}>
              <input type="checkbox" className="size-5 accent-acento"
                checked={estaHecha(t, dia)} onChange={() => alternar(t.id, dia)} />
              <span className="w-12 text-sm tabular-nums text-suave">{t.hora ?? 'libre'}</span>
              <span className={estaHecha(t, dia) ? 'text-suave line-through' : ''}>{t.titulo}</span>
            </label>
          </li>
        ))}
        {lista.length === 0 && <li className="text-suave">Día libre, sin tareas.</li>}
      </ul>
    </>
  )
}
