import { useEffect, useRef } from 'react'
import { delDia, enHora, type Ocurrencia, type Planner } from './datos'
import { juntar } from './eventos'
import { acomodar } from './semana'
import { horario } from './Tarjeta'

type Props = { plan: Planner; eventos: Ocurrencia[]; hoy: string; ahora: Date; nueva: (fecha: string, hora: string) => void; abrir: (o: Ocurrencia) => void }

export default function BloquesDeHoy({ plan, eventos, hoy, ahora, nueva, abrir }: Props) {
  const caja = useRef<HTMLDivElement>(null)
  const enHueco = useRef(true) // apretar sobre un bloque y soltar al lado no es tocar un hueco
  const minuto = ahora.getHours() * 60 + ahora.getMinutes()
  const lugares = acomodar(juntar(delDia(plan, hoy), eventos))
  // De 8 a 22, y más si hay algo antes o después
  const desde = Math.min(8, ...lugares.map(l => Math.floor(l.inicio / 60)))
  const hasta = Math.max(22, ...lugares.map(l => Math.ceil(l.fin / 60)))
  const total = (hasta - desde) * 60
  const alto = (min: number) => `${((min - desde * 60) / total) * 100}%`
  const seVe = minuto >= desde * 60 && minuto <= hasta * 60

  useEffect(() => {
    const c = caja.current
    if (c && seVe) c.scrollTop = ((minuto - desde * 60) / total) * c.scrollHeight - c.clientHeight / 2
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desde, hasta])

  return (
    <div ref={caja} className="mt-4 min-h-0 flex-1 overflow-y-auto pt-2 pb-2">
      <div className="relative ml-12 h-full" style={{ minHeight: (hasta - desde) * 34 }}
        onPointerDown={e => { enHueco.current = e.target === e.currentTarget }}
        onClick={e => {
          if (e.target !== e.currentTarget || !enHueco.current) return
          const r = e.currentTarget.getBoundingClientRect()
          nueva(hoy, enHora(Math.min(1410, desde * 60 + Math.floor(((e.clientY - r.top) / r.height) * total / 30) * 30)))
        }}>
        {Array.from({ length: hasta - desde + 1 }, (_, i) => (
          <div key={i} aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t border-linea" style={{ top: alto((desde + i) * 60) }}>
            <span className="absolute -top-2.5 -left-12 text-xs leading-5 tabular-nums text-suave">{String(desde + i).padStart(2, '0')}:00</span>
          </div>
        ))}
        {lugares.map(({ o, inicio, fin, columna, columnas }) => {
          const color = o.evento?.color ?? plan.categorias.find(c => c.id === o.categoria)?.color ?? 'var(--color-marca)'
          const corto = fin - inicio < 50
          return (
            <button key={o.actividad.id} onClick={() => abrir(o)} aria-label={`${o.evento ? 'Ver' : 'Editar'} ${o.titulo}, ${horario(o)}`}
              className={`${o.evento ? 'ajeno border' : 'bloque text-white'} absolute flex overflow-hidden rounded-lg border-l-4 px-2 text-left text-[0.82rem] leading-4 ${corto ? 'items-center gap-2' : 'flex-col justify-start pt-0.5'} ${o.estado ? 'opacity-55' : ''}`}
              style={{ '--tono': color, top: alto(inicio), height: `calc(${((fin - inicio) / total) * 100}% - 1px)`, left: `${(columna / columnas) * 100}%`, width: `calc(${100 / columnas}% - 2px)` } as React.CSSProperties}>
              <span className="block shrink-0 text-[0.7rem] leading-3.5 tabular-nums opacity-85">{horario(o)?.replace(' - ', ' – ')}</span>
              <span className={`block max-w-full truncate font-medium ${o.estado === 'hecha' ? 'line-through' : ''}`}>{o.titulo}</span>
            </button>
          )
        })}
        {seVe && (
          <div aria-label={`Ahora, ${enHora(minuto)}`} className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-marca" style={{ top: alto(minuto) }}>
            <span className="latir absolute -top-1.5 -left-1 size-2.5 rounded-full bg-marca ring-2 ring-panel" />
            <span className="absolute -top-3 right-0 rounded-md bg-marca px-2 text-xs leading-5.5 ring-2 ring-panel font-bold tabular-nums text-white">Ahora: {enHora(minuto)}</span>
          </div>
        )}
      </div>
    </div>
  )
}
