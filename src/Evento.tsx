import { nombreDia, type Ocurrencia } from './datos'
import { Icono } from './iconos'
import { horario } from './Tarjeta'
import { claseHoja, useHoja } from './useHoja'

/** Un evento de Google en la lista del día: sin casilla, porque acá no se completa. */
export function TarjetaEvento({ o, abrir }: { o: Ocurrencia; abrir: () => void }) {
  const e = o.evento!
  return (
    <button onClick={abrir} aria-label={`Ver ${o.titulo}, de Google Calendar`} style={{ '--tono': e.color } as React.CSSProperties}
      className="ajeno flex w-full items-start rounded-xl border border-l-4 py-2.5 pr-3 text-left hover:brightness-110">
      <span className="grid w-10 shrink-0 place-items-center pt-0.5"><Icono de="agenda" className="size-4.5 text-suave" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.95rem] leading-snug font-medium break-words">{o.titulo}</span>
        <span className="mt-0.5 flex flex-wrap gap-x-2 text-[0.8rem] leading-4.5 text-suave">
          <span className="tabular-nums">{horario(o) ?? 'Todo el día'}</span>{e.lugar && <span className="min-w-0 break-words">{e.lugar}</span>}
        </span>
      </span>
    </button>
  )
}

/** Lo que dice Google de ese evento. Para cambiarlo hay que ir allá. */
export default function VerEvento({ o, cerrar, copiar }: { o: Ocurrencia; cerrar: () => void; copiar: () => void }) {
  const { hoja, salir } = useHoja(cerrar)
  const e = o.evento!, enlace = /^https:\/\//.test(o.enlace ?? '') ? o.enlace : undefined
  const cuando = e.desde === e.hasta ? `${nombreDia(o.fecha)} · ${horario(o) ?? 'Todo el día'}`
    : `${nombreDia(e.desde, { day: 'numeric', month: 'long' })} al ${nombreDia(e.hasta, { day: 'numeric', month: 'long' })}${o.hora ? ` · Este día, ${horario(o)}` : ''}`
  return (
    <dialog {...hoja} aria-label="Evento de Google" className={claseHoja}>
      <p className="flex items-center gap-2 text-sm text-suave"><span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: e.color }} /><span className="min-w-0 truncate">Google Calendar · {e.calendario}</span></p>
      <h2 className="mt-2 text-xl font-bold break-words">{o.titulo}</h2>
      <p className="mt-1 first-letter:uppercase">{cuando}</p>
      {e.lugar && <p className="mt-2 break-words text-suave">{e.lugar}</p>}
      {o.notas && <p className="mt-3 max-h-60 overflow-y-auto rounded-xl bg-fondo/60 p-3 text-sm break-words whitespace-pre-line">{o.notas}</p>}
      <div className="mt-5 grid gap-2">
        {enlace && <a href={enlace} target="_blank" rel="noopener noreferrer" className="boton-fuerte text-center">Entrar a la reunión</a>}
        <button onClick={copiar} className="boton">Copiar a mi planner</button>
        <a href={`https://calendar.google.com/calendar/r/day/${o.fecha.split('-').map(Number).join('/')}`} target="_blank" rel="noopener noreferrer" className="boton text-center">Abrir en Google Calendar</a>
        <button autoFocus onClick={() => void salir()} className="boton">Cerrar</button>
      </div>
      <p className="mt-3 text-sm text-suave">Acá solo se ve; para cambiarlo, abrilo en Google. Si lo copiás a tu planner podés completarlo y recibir avisos.</p>
    </dialog>
  )
}
