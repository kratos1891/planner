import { useState } from 'react'
import Fila from './Fila'
import { alternar, clave, delDia, nombreDia, type Ocurrencia, type Planner } from './datos'

type Props = {
  plan: Planner
  hoy: string
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  nueva: (fecha: string) => void
  abrir: (o: Ocurrencia) => void
  dia: Date
  setDia: (d: Date) => void
}

export default function Calendario({ plan, hoy, cambiar, nueva, abrir, dia, setDia }: Props) {
  const año = dia.getFullYear()
  const mes = dia.getMonth()
  const huecos = (new Date(año, mes, 1).getDay() + 6) % 7 // la semana empieza el lunes
  const total = new Date(año, mes + 1, 0).getDate()
  const elegido = clave(dia)
  const lista = delDia(plan, elegido)

  return (
    <>
      <div className="flex items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold first-letter:uppercase">{dia.toLocaleDateString('es-UY', { month: 'long', year: 'numeric' })}</h1>
        <button className="boton" aria-label="Mes anterior" onClick={() => setDia(new Date(año, mes - 1, 1))}>‹</button>
        <button className="boton" onClick={() => setDia(new Date())}>Hoy</button>
        <button className="boton" aria-label="Mes siguiente" onClick={() => setDia(new Date(año, mes + 1, 1))}>›</button>
      </div>

      <div key={`${año}-${mes}`} className="entra mt-6 grid grid-cols-7 gap-1 text-center">
        {['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map(d => <span key={d} className="pb-1 text-sm text-suave">{d}</span>)}
        {Array.from({ length: huecos }, (_, i) => <span key={`h${i}`} />)}
        {Array.from({ length: total }, (_, i) => {
          const f = clave(new Date(año, mes, i + 1))
          const colores = [...new Set(delDia(plan, f).map(o => plan.categorias.find(c => c.id === o.categoria)?.color ?? 'var(--color-suave)'))]
          return (
            <button key={f} onClick={() => setDia(new Date(año, mes, i + 1))} aria-pressed={f === elegido} aria-label={nombreDia(f)}
              className={`flex aspect-square flex-col items-center justify-center rounded-xl border transition-colors ${f === elegido ? 'border-acento bg-acento/20' : 'border-transparent bg-panel hover:border-linea'} ${f === hoy ? 'font-bold text-acento' : ''}`}>
              {i + 1}
              <span className="mt-1 flex h-1.5 gap-0.5">
                {colores.slice(0, 4).map(c => <span key={c} className="size-1.5 rounded-full" style={{ background: c }} />)}
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-8 mb-3 flex items-center gap-3">
        <h2 className="mr-auto text-lg font-bold first-letter:uppercase">{nombreDia(elegido)}</h2>
        <button className="boton" onClick={() => nueva(elegido)}>Agregar</button>
      </div>
      <ul key={elegido} className="entra space-y-2.5">
        {lista.map(o => (
          <li key={o.actividad.id} className="flex items-start gap-3">
            <span className="w-11 pt-4.5 text-sm tabular-nums text-suave">{o.hora ?? 'libre'}</span>
            <Fila o={o} categorias={plan.categorias} alternar={() => cambiar(p => alternar(p, o))} abrir={() => abrir(o)} />
          </li>
        ))}
        {lista.length === 0 && <li className="text-suave">Día libre, sin actividades.</li>}
      </ul>
    </>
  )
}
