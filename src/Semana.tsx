import { useEffect, useRef } from 'react'
import { bandeja, clave, delDia, enHora, enMinutos, nombreDia, textoMinutos, type Ocurrencia, type Planner } from './datos'
import { acomodar, lunesDe, SIN_DURACION } from './semana'
import { useArrastre, type Destino } from './useArrastre'

type Props = {
  plan: Planner
  ahora: Date
  dia: Date
  setDia: (d: Date) => void
  nueva: (fecha: string, hora?: string) => void
  abrir: (o: Ocurrencia) => void
  mover: (o: Ocurrencia, d: Destino) => void
}

/** Un minuto mide un píxel: 24 horas son 1440 de alto. */
export default function Semana({ plan, ahora, dia, setDia, nueva, abrir, mover }: Props) {
  const caja = useRef<HTMLDivElement>(null)
  const { arrastre, empezar, recien } = useArrastre(caja, mover)
  const hoy = clave(ahora)
  const lunes = lunesDe(dia)
  const mas = (n: number) => new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + n)
  const dias = Array.from({ length: 7 }, (_, i) => clave(mas(i)))
  const semana = dias[0]
  const esperando = bandeja(plan)
  const minuto = ahora.getHours() * 60 + ahora.getMinutes()
  const destino = arrastre?.destino

  // Al abrir, la grilla queda en el día elegido y cerca de la hora actual
  useEffect(() => {
    const c = caja.current
    if (!c) return
    const columna = c.querySelector<HTMLElement>(`[data-horas][data-dia="${dias.includes(hoy) ? hoy : semana}"]`)
    c.scrollTo({ top: Math.max(0, (dias.includes(hoy) ? minuto : 480) - 90), left: columna ? columna.offsetLeft - 48 : 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semana])

  const color = (o: Ocurrencia) => plan.categorias.find(c => c.id === o.categoria)?.color ?? 'var(--color-suave)'
  const tinte = (o: Ocurrencia) => ({ background: `color-mix(in oklab, ${color(o)} 24%, var(--color-panel))`, borderColor: color(o) })
  const es = (o: Ocurrencia) => arrastre?.o.actividad.id === o.actividad.id && arrastre.o.fecha === o.fecha
  const tocar = (f: () => void) => () => { if (!recien.current) f() }
  const comun = 'arrastrable overflow-hidden rounded-lg border-l-4 px-1.5 text-left text-sm leading-tight select-none'
  const apagada = (o: Ocurrencia) => es(o) ? 'opacity-30' : o.estado ? 'opacity-55' : ''

  const ficha = (o: Ocurrencia, clase = '') => (
    <button key={o.actividad.id} onPointerDown={e => empezar(e, o, 'mover')} onClick={tocar(() => abrir(o))} style={tinte(o)}
      aria-label={`Editar ${o.titulo}`} className={`${comun} block truncate py-1 ${o.estado === 'hecha' ? 'line-through' : ''} ${apagada(o)} ${clase}`}>{o.titulo}</button>
  )
  const sobre = (fecha: string) => destino && arrastre.modo === 'mover' && destino.fecha === fecha && !destino.hora ? 'bg-acento/25' : ''

  return (
    <div className="flex h-[calc(100dvh-8.5rem-env(safe-area-inset-bottom))] min-h-100 flex-col md:h-[calc(100dvh-4rem)]" onContextMenu={e => { if (arrastre) e.preventDefault() }}>
      <div className="flex items-center gap-2">
        <h1 className="mr-auto text-xl font-bold sm:text-2xl">
          {nombreDia(dias[0], { day: 'numeric', month: 'short' })} al {nombreDia(dias[6], { day: 'numeric', month: 'short' })}
        </h1>
        <button className="boton" aria-label="Semana anterior" onClick={() => setDia(mas(-7))}>‹</button>
        <button className="boton" onClick={() => setDia(new Date())}>Hoy</button>
        <button className="boton" aria-label="Semana siguiente" onClick={() => setDia(mas(7))}>›</button>
      </div>

      <section data-dia="" aria-label="Bandeja" className={`mt-3 flex min-h-11 items-center gap-2 overflow-x-auto rounded-2xl border border-dashed border-linea px-3 py-1.5 transition-colors ${sobre('')}`}>
        <h2 className="shrink-0 text-sm font-bold text-suave">Bandeja</h2>
        {esperando.map(o => ficha(o, 'max-w-44 shrink-0'))}
        {!esperando.length && <p className="truncate text-sm text-suave">Arrastrá acá lo que todavía no tiene día.</p>}
      </section>

      <div ref={caja} className="relative mt-3 flex-1 overflow-auto overscroll-contain rounded-2xl border border-linea bg-panel">
        <div className="grid w-max min-w-full grid-cols-[3rem_repeat(7,minmax(6.6rem,1fr))]">
          <div className="sticky top-0 left-0 z-30 border-b border-linea bg-panel" />
          {dias.map(f => (
            <div key={f} data-dia={f} className="sticky top-0 z-20 min-w-0 border-b border-l border-linea bg-panel">
              <div className={`h-full space-y-1 p-1 transition-colors ${sobre(f)}`}>
                <button onClick={() => nueva(f)} aria-label={`Agregar el ${nombreDia(f)}`} aria-current={f === hoy ? 'date' : undefined}
                  className={`w-full rounded-lg py-1 text-sm first-letter:uppercase ${f === hoy ? 'bg-acento font-bold text-fondo' : 'text-suave hover:text-texto'}`}>
                  {nombreDia(f, { weekday: 'short' }).replace('.', '')} {Number(f.slice(8))}
                </button>
                <div className="max-h-22 space-y-1 overflow-y-auto">{delDia(plan, f).filter(o => !o.hora).map(o => ficha(o, 'w-full'))}</div>
              </div>
            </div>
          ))}

          <div className="sticky left-0 z-10 h-[1440px] border-r border-linea bg-panel text-right text-xs text-suave tabular-nums">
            {Array.from({ length: 23 }, (_, i) => <span key={i} className="absolute right-1.5 -translate-y-1/2" style={{ top: (i + 1) * 60 }}>{enHora((i + 1) * 60)}</span>)}
          </div>
          {dias.map(f => {
            const viene = destino?.fecha === f && destino.hora ? destino : undefined
            return (
              <div key={f} data-dia={f} data-horas="" className={`horas relative h-[1440px] min-w-0 border-l border-linea ${f === hoy ? 'bg-acento/5' : ''}`}
                onClick={e => {
                  if (e.target !== e.currentTarget || recien.current) return
                  nueva(f, enHora(Math.floor((e.clientY - e.currentTarget.getBoundingClientRect().top) / 30) * 30))
                }}>
                {acomodar(delDia(plan, f)).map(({ o, inicio, fin, columna, columnas }) => (
                  <div key={o.actividad.id} className={`absolute p-px ${apagada(o)}`}
                    style={{ top: inicio, height: fin - inicio, left: `${(columna / columnas) * 100}%`, width: `${100 / columnas}%` }}>
                    <button onPointerDown={e => empezar(e, o, 'mover')} onClick={tocar(() => abrir(o))} style={tinte(o)}
                      aria-label={`Editar ${o.titulo}, ${o.hora}`} className={`${comun} flex size-full cursor-grab flex-col justify-start pt-0.5`}>
                      <span className={`w-full shrink-0 font-medium break-words ${fin - inicio < 40 ? 'truncate' : ''} ${o.estado === 'hecha' ? 'line-through' : ''}`}>{o.titulo}</span>
                      {fin - inicio >= 40 && <span className="text-xs tabular-nums opacity-80">{o.hora}{o.minutos && ` · ${textoMinutos(o.minutos)}`}</span>}
                    </button>
                    <span aria-hidden="true" onPointerDown={e => empezar(e, o, 'estirar')}
                      className="arrastrable absolute inset-x-0 bottom-0 grid h-2.5 cursor-ns-resize touch-none place-items-center">
                      <span className="h-0.5 w-6 rounded-full bg-texto/45" />
                    </span>
                  </div>
                ))}
                {viene && arrastre && (
                  <div className="pointer-events-none absolute inset-x-0 z-10 rounded-lg border-2 border-acento bg-acento/25"
                    style={{ top: enMinutos(viene.hora!), height: viene.minutos ?? SIN_DURACION }} />
                )}
                {f === hoy && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-acento" style={{ top: minuto }}><span className="absolute -top-1 -left-1 size-2.5 rounded-full bg-acento" /></div>}
              </div>
            )
          })}
        </div>
      </div>

      {arrastre && destino && (
        <div aria-hidden="true" className="pointer-events-none fixed z-40 max-w-56 -translate-x-1/2 -translate-y-full rounded-xl border border-acento bg-panel px-3 py-2 text-sm shadow-xl"
          style={{ left: Math.min(innerWidth - 90, Math.max(90, arrastre.x)), top: Math.max(70, arrastre.y - 28) }}>
          <b className="block truncate">{arrastre.o.titulo}</b>
          {textoDestino(destino)}
        </div>
      )}
    </div>
  )
}

export const textoDestino = ({ fecha, hora, minutos }: Destino) => !fecha ? 'Bandeja, sin día'
  : [nombreDia(fecha, { weekday: 'long', day: 'numeric' }), hora ?? 'sin hora', hora && minutos && textoMinutos(minutos)].filter(Boolean).join(' · ')
