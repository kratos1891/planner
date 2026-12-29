import { enHora, enMinutos, type Categoria, type Ocurrencia } from './datos'

const emojis: Record<string, string> = { estudio: '📚', entreno: '🏋️', proyectos: '💻', ocio: '🎮', casa: '🏠', salud: '🩺', social: '👥' }
const trazo = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

export const Agenda = () => <svg {...trazo} className="size-5 shrink-0 text-suave"><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>

export const horario = (o: Ocurrencia) => o.hora && (o.minutos ? `${o.hora} - ${enHora(Math.min(1439, enMinutos(o.hora) + o.minutos))}` : o.hora)

function sitio(enlace?: string) {
  if (!enlace || !/^https?:\/\//i.test(enlace)) return
  try {
    const h = new URL(enlace).hostname.replace(/^www\./, '')
    return h === 'meet.google.com' ? 'Google Meet' : /(^|\.)zoom\.us$/.test(h) ? 'Zoom' : /(^|\.)teams\.(microsoft|live)\.com$/.test(h) ? 'Teams' : h
  } catch { return }
}

type Props = { o: Ocurrencia; categorias: Categoria[]; alternar: () => void; abrir: () => void; enfocar: () => void }

export default function Tarjeta({ o, categorias, alternar, abrir, enfocar }: Props) {
  const c = categorias.find(x => x.id === o.categoria)
  const hecha = o.estado === 'hecha', cerrada = !!o.estado
  const alta = o.prioridad === 'alta' && !cerrada
  const lugar = sitio(o.enlace)
  const pastilla = 'inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-0.5 text-xs font-medium'
  return (
    <div style={{ viewTransitionName: `f-${o.actividad.id}-${o.fecha}` }}
      className={`group flex rounded-xl border bg-ficha transition-colors hover:border-suave ${alta ? 'border-suave/60' : 'border-linea'}`}>
      <button role="checkbox" aria-checked={hecha} aria-label={`Completar ${o.titulo}`} onClick={alternar} className="grid h-12 w-11 shrink-0 place-items-center">
        {hecha ? (
          <span className="tilde relative grid size-5 place-items-center rounded-full bg-marca text-white">
            <span className="onda absolute inset-0 rounded-full border-2 border-marca" />
            <svg {...trazo} strokeWidth={3.5} className="size-3.5"><path className="trazo" d="m5 12.5 5 5L19 7.5" /></svg>
          </span>
        ) : alta || (c && emojis[c.id]) ? <span aria-hidden="true" className="text-xl leading-none">{alta ? '⚡' : emojis[c!.id]}</span>
          : o.hora ? <Agenda />
            : <span className="size-5 rounded-md border-2 border-suave/70" />}
      </button>
      <div className="min-w-0 flex-1 py-2.5 pr-3">
        <div className="flex items-start gap-2">
          <button onClick={abrir} aria-label={`Editar ${o.titulo}`} className="min-w-0 flex-1 text-left">
            <span className="block text-[0.95rem] leading-snug break-words"><span className={`tachable ${cerrada ? 'text-suave' : 'font-medium'} ${hecha ? 'tachado' : ''}`}>{o.titulo}</span></span>
            {o.hora && <span className="mt-0.5 flex items-center gap-1.5 text-[0.8rem] leading-4.5 tabular-nums text-suave"><svg {...trazo} className="size-3.5"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>{horario(o)}</span>}
          </button>
          {alta && <span className={`${pastilla} shrink-0 border-[#e5484d]/40 bg-[#e5484d]/20 text-alerta`}>⚡ Alta prioridad</span>}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {lugar && <a href={o.enlace} target="_blank" rel="noopener noreferrer" className={`${pastilla} border-linea bg-fondo/40 hover:border-acento`}><span aria-hidden="true">🎥</span>{lugar}</a>}
          {c && <span className={pastilla} style={{ background: `color-mix(in oklab, ${c.color} 22%, transparent)`, borderColor: `color-mix(in oklab, ${c.color} 45%, transparent)`, color: `color-mix(in oklab, ${c.color} var(--tinta), var(--color-texto))` }}>{c.nombre}</span>}
          {o.actividad.dias && <span className={`${pastilla} border-[#2fb5b5]/40 bg-[#2fb5b5]/20`}>Hábito</span>}
          {!c && !lugar && !o.actividad.dias && !cerrada && <span className={`${pastilla} border-linea bg-linea/60`}>Pendiente</span>}
          <span className="ml-auto flex items-center gap-3 text-xs text-suave">
            {!cerrada && <button onClick={enfocar} aria-label={`Iniciar temporizador: ${o.titulo}`} className="hover:text-acento max-md:py-1.5">▶ Enfocar</button>}
            {hecha ? <span><span className="text-[#3fb57b]">✓</span> Hecha</span> : o.estado === 'sin-hacer' ? <span>Sin hacer</span>
              : <button onClick={alternar} aria-label={`Marcar como hecha: ${o.titulo}`} className="hover:text-acento max-md:py-1.5">✓ Completar</button>}
          </span>
        </div>
      </div>
    </div>
  )
}
