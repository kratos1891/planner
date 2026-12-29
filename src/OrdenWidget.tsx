import { useRef, useState, type PointerEvent } from 'react'
import type { Planner } from './datos'
import { aMano, cuandoEs, ordenar, tareas } from './widget/lista'

type Arrastre = { id: string; desde: number; hasta: number; y0: number; alto: number; corrido: number }

/** La lista tal como la muestra el widget. Arrastrar una tarea la deja ordenada a mano. */
export default function OrdenWidget({ plan, cambiar }: { plan: Planner; cambiar: (f: (p: Planner) => Planner, aviso?: string) => void }) {
  const lista = tareas(plan), manual = aMano(plan)
  const [arrastre, setArrastre] = useState<Arrastre>()
  const filas = useRef<HTMLUListElement>(null)
  const ids = lista.map(o => o.actividad.id)

  const llevar = (desde: number, hasta: number) => {
    if (desde === hasta || hasta < 0 || hasta >= ids.length) return
    const n = [...ids]
    n.splice(hasta, 0, ...n.splice(desde, 1))
    cambiar(p => ordenar(p, n))
  }
  const empezar = (e: PointerEvent<HTMLElement>, id: string, desde: number) => {
    if (e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const [a, b] = Array.from(filas.current!.children) as HTMLElement[]
    setArrastre({ id, desde, hasta: desde, y0: e.pageY, alto: b ? b.offsetTop - a.offsetTop : a.offsetHeight, corrido: 0 })
  }
  const mover = (e: PointerEvent<HTMLElement>) => {
    if (!arrastre) return
    if (e.clientY < 90) scrollBy(0, -12)
    else if (e.clientY > innerHeight - 110) scrollBy(0, 12)
    const corrido = e.pageY - arrastre.y0
    setArrastre({ ...arrastre, corrido, hasta: Math.max(0, Math.min(ids.length - 1, arrastre.desde + Math.round(corrido / arrastre.alto))) })
  }
  const soltar = () => {
    if (arrastre) llevar(arrastre.desde, arrastre.hasta)
    setArrastre(undefined)
  }
  const lugar = (id: string, i: number) => {
    if (!arrastre) return undefined
    const { desde, hasta, alto, corrido } = arrastre
    if (id === arrastre.id) return { transform: `translateY(${corrido}px)`, zIndex: 1 }
    return { transition: 'transform .15s', transform: `translateY(${i > desde && i <= hasta ? -alto : i < desde && i >= hasta ? alto : 0}px)` }
  }

  return (
    <div data-guia="widget-orden" className="mt-4">
      <h3 className="font-bold">Orden de las tareas</h3>
      <div role="group" aria-label="Orden de las tareas en el widget" className="mt-2 grid grid-cols-2 gap-1 rounded-xl border border-linea bg-panel p-1 text-sm">
        {([[false, 'Por tiempo'], [true, 'A mi manera']] as const).map(([m, t]) => (
          <button key={t} aria-pressed={manual === m} disabled={!lista.length && manual !== m && m}
            onClick={() => { if (manual !== m) cambiar(p => ordenar(p, m ? ids : undefined), m ? undefined : 'Widget ordenado por tiempo') }}
            className={`rounded-lg py-2 ${manual === m ? 'bg-marca font-bold text-white' : 'text-suave hover:text-texto'}`}>{t}</button>
        ))}
      </div>
      <p className="mt-2 text-sm text-suave">{manual ? 'Arrastrá desde ⠿ para cambiar el orden. Lo que anotes nuevo aparece arriba.' : 'Arriba va la tarea que falta menos, y al final las que no tienen día. Si arrastrás una desde ⠿, pasa a tu orden.'}</p>
      {lista.length ? (
        <ul ref={filas} className="mt-2 space-y-1.5">
          {lista.map((o, i) => (
            <li key={o.actividad.id} style={lugar(o.actividad.id, i)} className={`relative flex items-center gap-2 rounded-xl border bg-ficha pr-3 ${arrastre?.id === o.actividad.id ? 'border-acento shadow-xl' : 'border-linea'}`}>
              <button aria-label={`Mover ${o.titulo}, lugar ${i + 1} de ${lista.length}. Usá las flechas arriba y abajo`} className="grid size-11 shrink-0 cursor-grab touch-none place-items-center text-lg text-suave select-none active:cursor-grabbing"
                onPointerDown={e => empezar(e, o.actividad.id, i)} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={() => setArrastre(undefined)}
                onKeyDown={e => {
                  const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
                  if (d) { e.preventDefault(); llevar(i, i + d) }
                }}><span aria-hidden="true">⠿</span></button>
              <span className="mr-auto min-w-0 truncate">{o.titulo}</span>
              <span className="shrink-0 text-sm text-suave">{cuandoEs(o) || (o.fecha ? 'hoy' : 'sin día')}</span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-sm text-suave">No queda nada pendiente.</p>}
    </div>
  )
}
