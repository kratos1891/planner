import type { Planner } from './datos'
import { useOrden } from './useOrden'
import { aMano, cuandoEs, ordenar, tareas } from './widget/lista'

/** La lista tal como la muestra el widget. Arrastrar una tarea la deja ordenada a mano. */
export default function OrdenWidget({ plan, cambiar }: { plan: Planner; cambiar: (f: (p: Planner) => Planner, aviso?: string) => void }) {
  const lista = tareas(plan), manual = aMano(plan)
  const ids = lista.map(o => o.actividad.id)
  const { lista: filas, fila, asa, mueve } = useOrden(ids, n => cambiar(p => ordenar(p, n)))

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
            <li key={o.actividad.id} style={fila(o.actividad.id, i)} className={`relative flex items-center gap-2 rounded-xl border bg-ficha pr-3 ${mueve === o.actividad.id ? 'border-acento shadow-xl' : 'border-linea'}`}>
              <button {...asa(o.actividad.id, i, o.titulo)} />
              <span className="mr-auto min-w-0 truncate">{o.titulo}</span>
              <span className="shrink-0 text-sm text-suave">{cuandoEs(o) || (o.fecha ? 'hoy' : 'sin día')}</span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-sm text-suave">No queda nada pendiente.</p>}
    </div>
  )
}
