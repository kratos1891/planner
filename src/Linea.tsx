import { useState } from 'react'
import { nombreDia, sumarDias } from './datos'
import { enPeso } from './gimnasio'

export const cuando = (f: string, hoy: string) => f === hoy ? 'hoy' : f === sumarDias(hoy, 1) ? 'mañana' : f === sumarDias(hoy, -1) ? 'ayer' : f > hoy && f <= sumarDias(hoy, 6) ? `el ${nombreDia(f, { weekday: 'long' })}` : `el ${nombreDia(f, { day: 'numeric', month: 'short' })}`

type Punto = { fecha: string; valor: number; texto: string }
type Props = { nombre: string; que: string; puntos: Punto[]; hoy: string; meta?: { valor: number; texto: string } }

/** Cómo cambia un valor en el tiempo. Se recorre con el dedo, el mouse o las flechas. */
export default function Linea({ nombre, que, puntos, hoy, meta }: Props) {
  const [mira, setMira] = useState<number>()
  const valores = puntos.map(p => p.valor), min = Math.min(...valores), max = Math.max(...valores)
  const bajo = Math.min(min, meta?.valor ?? min), alto = Math.max(max, meta?.valor ?? max), margen = (alto - bajo || alto || 1) * 0.15, abajo = Math.max(0, bajo - margen), arriba = alto + margen
  const t0 = Date.parse(puntos[0].fecha), largo = Date.parse(puntos.at(-1)!.fecha) - t0 || 1
  const x = (i: number) => ((Date.parse(puntos[i].fecha) - t0) / largo) * 100, y = (v: number) => 100 - ((v - abajo) / (arriba - abajo)) * 100
  const i = Math.min(mira ?? puntos.length - 1, puntos.length - 1)
  const cerca = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * 100; setMira(puntos.reduce((mejor, _, j) => Math.abs(x(j) - px) < Math.abs(x(mejor) - px) ? j : mejor, 0)) }
  const marcas = min === max ? [max] : [min, max]
  return (
    <figure className="mt-3">
      <figcaption className="text-sm"><b>{nombre}</b><span className="text-suave"> · <span aria-live="polite">{cuando(puntos[i].fecha, hoy)}, {puntos[i].texto}</span></span></figcaption>
      <div className="mt-2 grid grid-cols-[3rem_minmax(0,1fr)] pr-2">
        <div aria-hidden="true" className="relative h-36 text-xs text-suave tabular-nums">{marcas.map(v => <span key={v} className="absolute right-2.5 -translate-y-1/2" style={{ top: `${y(v)}%` }}>{enPeso(v)}</span>)}</div>
        <div tabIndex={0} role="slider" aria-label={`Avance en ${nombre}, en ${que}`} aria-valuemin={1} aria-valuemax={puntos.length} aria-valuenow={i + 1} aria-valuetext={`${nombreDia(puntos[i].fecha)}: ${enPeso(valores[i])} ${que}`}
          onKeyDown={e => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { e.preventDefault(); setMira(Math.max(0, Math.min(puntos.length - 1, i + d))) } }}
          onPointerMove={cerca} onPointerDown={cerca} onPointerLeave={() => setMira(undefined)} className="relative h-36 touch-pan-y rounded-lg">
          {marcas.map(v => <span key={v} aria-hidden="true" className="absolute inset-x-0 border-t border-linea" style={{ top: `${y(v)}%` }} />)}
          {meta && <span className="absolute inset-x-0 border-t border-dashed border-suave" style={{ top: `${y(meta.valor)}%` }}><span className={`absolute left-0 bg-panel pr-1.5 text-xs text-suave ${y(meta.valor) > 50 ? 'bottom-0.5' : 'top-0.5'}`}>{meta.texto}</span></span>}
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible"><polyline points={puntos.map((_, j) => `${x(j)},${y(valores[j])}`).join(' ')} fill="none" stroke="var(--color-marca)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>
          {mira !== undefined && <span aria-hidden="true" className="absolute inset-y-0 border-l border-suave/60" style={{ left: `${x(i)}%` }} />}
          <span aria-hidden="true" className="absolute size-3 -translate-1/2 rounded-full bg-marca ring-2 ring-panel" style={{ left: `${x(i)}%`, top: `${y(valores[i])}%` }} />
        </div>
        <span /><div aria-hidden="true" className="mt-1.5 flex justify-between text-xs text-suave"><span>{nombreDia(puntos[0].fecha, { day: 'numeric', month: 'short' })}</span><span>{nombreDia(puntos.at(-1)!.fecha, { day: 'numeric', month: 'short' })}</span></div>
      </div>
    </figure>
  )
}
