import { emojiDe, Icono } from './iconos'
import { enHora, enMinutos, esHabito, seRepite, type Categoria, type Ocurrencia } from './datos'

const trazo = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

export const horario = (o: Ocurrencia) => o.hora && (o.minutos ? `${o.hora} - ${enHora(Math.min(1439, enMinutos(o.hora) + o.minutos))}` : o.hora)

function sitio(enlace?: string) {
  if (!enlace || !/^https?:\/\//i.test(enlace)) return
  try {
    const h = new URL(enlace).hostname.replace(/^www\./, '')
    return h === 'meet.google.com' ? 'Google Meet' : /(^|\.)zoom\.us$/.test(h) ? 'Zoom' : /(^|\.)teams\.(microsoft|live)\.com$/.test(h) ? 'Teams' : h
  } catch { return }
}

type Props = { compacta?: boolean; o: Ocurrencia; categorias: Categoria[]; alternar: () => void; abrir: () => void; enfocar: () => void; tildar: (paso: number) => void }

export default function Tarjeta({ compacta, o, categorias, alternar, abrir, enfocar, tildar }: Props) {
  const c = categorias.find(x => x.id === o.categoria)
  const hecha = o.estado === 'hecha', cerrada = !!o.estado
  const alta = o.prioridad === 'alta' && !cerrada
  const lugar = sitio(o.enlace)
  const pastilla = 'inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2.5 py-0.5 text-xs font-medium'
  return (
    <div style={{ viewTransitionName: `f-${o.actividad.id}-${o.fecha}` }}
      className={`group flex rounded-xl border transition-colors ${compacta && hecha ? 'border-marca bg-marca/20' : `bg-ficha hover:border-suave ${alta ? 'border-suave/60 max-md:border-linea max-md:border-l-4 max-md:border-l-[#f0676b]' : 'border-linea'}`}`}>
      <button role="checkbox" aria-checked={hecha} aria-label={`Completar ${o.titulo}`} onClick={alternar} className="grid h-12 w-11 shrink-0 place-items-center">
        {hecha ? (
          <span className={`tilde relative grid size-5 place-items-center ${compacta ? 'rounded-md' : 'rounded-full'} bg-marca text-white`}>
            <span className="onda absolute inset-0 rounded-full border-2 border-marca" />
            <svg {...trazo} strokeWidth={3.5} className="size-3.5"><path className="trazo" d="m5 12.5 5 5L19 7.5" /></svg>
          </span>
        ) : alta || (!compacta && emojiDe(c)) ? <span aria-hidden="true" className="text-xl leading-none">{alta ? '⚡' : emojiDe(c)}</span>
          : !compacta && o.hora ? <Icono de="agenda" className="size-5 text-suave" />
            : <span className="size-5 rounded-md border-2 border-suave/70" />}
      </button>
      <div className="min-w-0 flex-1 py-2.5 pr-3">
        <div className="flex items-start gap-2">
          <button onClick={abrir} aria-label={`Editar ${o.titulo}`} className="min-w-0 flex-1 text-left">
            <span className="block text-[0.95rem] leading-snug break-words"><span className={`tachable ${cerrada ? 'text-suave' : 'font-medium'} ${hecha ? 'tachado' : ''}`}>{compacta && !cerrada && emojiDe(c) && <span aria-hidden="true">{emojiDe(c)} </span>}{o.titulo}</span></span>
            {o.hora && <span className="mt-0.5 flex items-center gap-1.5 text-[0.8rem] leading-4.5 tabular-nums text-suave">{!compacta && <Icono de="reloj" className="size-3.5" />}{horario(o)}</span>}
          </button>
          {alta && <span className={`${pastilla} shrink-0 border-[#e5484d]/40 bg-[#e5484d]/20 text-alerta`}>⚡ Alta prioridad</span>}
        </div>
        {o.notas && <p className="mt-1 line-clamp-2 text-[0.8rem] leading-4.5 break-words whitespace-pre-line text-suave">{o.notas}</p>}
        {!!o.pasos?.length && (
          <details className="group/pasos mt-1.5">
            <summary className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-linea bg-fondo/40 px-2 py-1 text-xs text-suave hover:border-suave [&::-webkit-details-marker]:hidden">
              <Icono de="pasos" className="size-3.5" />{o.pasos.filter(p => p.hecho).length} de {o.pasos.length} {o.pasos.length === 1 ? 'paso' : 'pasos'}<span aria-hidden="true" className="transition-transform group-open/pasos:rotate-180">▾</span>
            </summary>
            <ul className="mt-1">
              {o.pasos.map((p, i) => (
                <li key={i}>
                  <button role="checkbox" aria-checked={!!p.hecho} onClick={() => tildar(i)} className="flex w-full items-start gap-2.5 py-1.5 text-left text-sm leading-5">
                    <span className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded border-2 ${p.hecho ? 'border-marca bg-marca text-white' : 'border-suave/70'}`}>{p.hecho && <Icono de="tilde" className="size-2.5" />}</span>
                    <span className={`min-w-0 break-words ${p.hecho ? 'text-suave line-through' : ''}`}>{p.texto}</span>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {lugar && <a href={o.enlace} target="_blank" rel="noopener noreferrer" className={`${pastilla} border-linea bg-fondo/40 hover:border-acento`}><span aria-hidden="true">🎥</span>{lugar}</a>}
          {c && <span className={pastilla} style={{ background: `color-mix(in oklab, ${c.color} 22%, transparent)`, borderColor: `color-mix(in oklab, ${c.color} 45%, transparent)`, color: `color-mix(in oklab, ${c.color} var(--tinta), var(--color-texto))` }}>{c.nombre}</span>}
          {seRepite(o.actividad) && <span className={`${pastilla} border-[#2fb5b5]/40 bg-[#2fb5b5]/20`}>{esHabito(o.actividad) ? 'Hábito' : 'Se repite'}</span>}
          {!c && !lugar && !seRepite(o.actividad) && !cerrada && <span className={`${pastilla} border-linea bg-linea/60`}>Pendiente</span>}
          <span className="ml-auto flex items-center gap-3 text-xs text-suave">
            {!cerrada && <button onClick={enfocar} aria-label={`Iniciar temporizador: ${o.titulo}`} className={`hover:text-acento ${compacta ? '-my-1.5 px-2 py-1.5 text-sm' : ''}`}>▶{!compacta && ' Enfocar'}</button>}
            {compacta ? null : hecha ? <span><span className="text-[#3fb57b]">✓</span> Hecha</span> : o.estado === 'sin-hacer' ? <span>Sin hacer</span>
              : <button onClick={alternar} aria-label={`Marcar como hecha: ${o.titulo}`} className="hover:text-acento">✓ Completar</button>}
          </span>
        </div>
      </div>
    </div>
  )
}
