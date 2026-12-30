import { useEffect, useRef } from 'react'
import { useMovil } from './useMovil'
import { useClima } from './clima'
import { Icono } from './iconos'
import Vistas, { Mover, pasaFiltro, type Filtro, type Modo } from './Vistas'
import { aFecha, bandeja, clave, delDia, enHora, enMinutos, horario, nombreDia, numeroDeSemana, semanaDe, seRepite, sumarDias, textoMinutos, type Ocurrencia, type Planner } from './datos'
import { juntar, type Eventos } from './eventos'
import { acomodar, lunesDe, SIN_DURACION } from './semana'
import { useArrastre, type Destino } from './useArrastre'

type Props = {
  titulo: string
  plan: Planner
  eventos: Eventos
  google: boolean
  ahora: Date
  dia: Date
  setDia: (d: Date) => void
  nueva: (fecha: string, hora?: string) => void
  abrir: (o: Ocurrencia) => void
  mover: (o: Ocurrencia, d: Destino) => void
  modo: 'dia' | 'semana'
  elegir: (m: Modo) => void
  filtro: Filtro
  filtrar: (f: Filtro) => void
}

const parte = (min: number) => `${(min / 1440) * 100}%`

/** La columna tiene las 24 horas. En PC se estira para que de 8 a 24 entre en la pantalla. */
export default function Semana({ titulo, plan, eventos, google, ahora, dia, setDia, nueva, abrir, mover, modo: pedido, elegir, filtro, filtrar }: Props) {
  const movil = useMovil()
  const modo = movil ? 'dia' : pedido // en el celular, un día por vez y los siete arriba
  const caja = useRef<HTMLDivElement>(null)
  const { arrastre, empezar, recien } = useArrastre(caja, mover)
  const enHueco = useRef(true) // apretar sobre algo y soltar al lado no es tocar un hueco
  const { clima } = useClima()
  const hoy = clave(ahora)
  const salto = modo === 'dia' ? 1 : 7
  const inicioVista = modo === 'dia' ? dia : lunesDe(dia)
  const mas = (n: number) => new Date(inicioVista.getFullYear(), inicioVista.getMonth(), inicioVista.getDate() + n)
  const dias = Array.from({ length: salto }, (_, i) => clave(mas(i)))
  const primero = dias[0]
  const esperando = bandeja(plan)
  const minuto = ahora.getHours() * 60 + ahora.getMinutes()
  const destino = arrastre?.destino
  const ver = (f: string) => juntar(delDia(plan, f), eventos(f)).filter(pasaFiltro(filtro))
  const siete = movil ? semanaDe(primero) : []
  const irA = (f: string) => setDia(aFecha(f))
  const todas = dias.flatMap(ver).filter(o => !o.evento)
  const faltan = todas.filter(o => !o.estado).length

  // Al abrir se ve desde las 8; más tarde solo si la hora actual quedaría afuera
  useEffect(() => {
    const c = caja.current
    const columna = c?.querySelector<HTMLElement>(`[data-horas][data-dia="${dias.includes(hoy) ? hoy : primero}"]`)
    if (!c || !columna) return
    const porMinuto = columna.offsetHeight / 1440, visibles = (c.clientHeight - 60) / porMinuto
    const lejos = dias.includes(hoy) && (minuto < 480 || minuto > 450 + visibles - 45)
    c.scrollTo({ top: Math.max(0, (lejos ? minuto - visibles / 2 : 450) * porMinuto), left: columna.offsetLeft - 48 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primero, modo])

  const tono = (o: Ocurrencia) => ({ '--tono': o.evento?.color ?? plan.categorias.find(c => c.id === o.categoria)?.color ?? 'var(--color-marca)' }) as React.CSSProperties
  const es = (o: Ocurrencia) => arrastre?.o.actividad.id === o.actividad.id && arrastre.o.fecha === o.fecha
  const tocar = (f: () => void) => () => { if (!recien.current) f() }
  const comun = (o: Ocurrencia) => `${o.evento ? 'ajeno border' : 'bloque arrastrable text-white'} overflow-hidden rounded-lg border-l-4 px-1.5 text-left select-none`
  const nombrar = (o: Ocurrencia) => `${o.evento ? 'Ver' : 'Editar'} ${o.titulo}`
  const apagada = (o: Ocurrencia) => es(o) ? 'opacity-30' : o.estado ? 'opacity-55' : ''

  const ficha = (o: Ocurrencia, clase = '') => (
    <button key={o.actividad.id} onPointerDown={e => { if (!o.evento) empezar(e, o, 'mover') }} onClick={tocar(() => abrir(o))} style={tono(o)}
      aria-label={nombrar(o)} className={`${comun(o)} block truncate py-1 text-xs ${o.estado === 'hecha' ? 'line-through' : ''} ${apagada(o)} ${clase}`}>{o.titulo}</button>
  )
  const sobre = (fecha: string) => destino && arrastre.modo === 'mover' && destino.fecha === fecha && !destino.hora ? 'bg-acento/25' : ''
  const señal = (o: Ocurrencia) => o.estado === 'hecha' ? 'tilde' : o.enlace ? 'camara' : o.prioridad ? 'bandera' : seRepite(o.actividad) ? 'repetir' : undefined
  const chip = 'rounded-full border border-linea bg-panel px-2.5 py-0.5 text-xs text-suave'

  return (
    <div className="flex h-[calc(100dvh-4.6rem-env(safe-area-inset-bottom)-env(safe-area-inset-top))] min-h-110 flex-col md:h-[calc(100dvh-2.5rem)]" onContextMenu={e => { if (arrastre) e.preventDefault() }}>
      {movil ? (
        <>
          <div className="flex items-center gap-1">
            <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" className="w-9" />
            <h1 className="mr-auto ml-1 text-xl font-bold">{titulo}</h1>
            <button aria-label="Semana anterior" onClick={() => irA(sumarDias(primero, -7))} className="grid h-10 w-8 place-items-center text-2xl text-suave">‹</button>
            <button onClick={() => setDia(new Date())} aria-label="Volver a hoy" className="text-[0.95rem] font-medium whitespace-nowrap">{nombreDia(siete[0], { day: 'numeric', month: 'short' })} - {nombreDia(siete[6], { day: 'numeric', month: 'short' })}</button>
            <button aria-label="Semana siguiente" onClick={() => irA(sumarDias(primero, 7))} className="grid h-10 w-8 place-items-center text-2xl text-suave">›</button>
            <Vistas soloFiltro modo={modo} elegir={elegir} filtro={filtro} filtrar={filtrar} categorias={plan.categorias} google={google} />
          </div>
          <section data-dia="" aria-label="Bandeja" className={`mt-2 flex min-h-10 max-w-full items-center gap-2 self-start overflow-x-auto rounded-xl border border-linea bg-ficha px-3 py-1.5 text-sm transition-colors ${sobre('')}`}>
            <Icono de="bandeja" className="size-4 text-suave" /><h2 className="shrink-0 text-suave">{esperando.length ? `${esperando.length} en bandeja:` : 'Bandeja vacía'}</h2>
            {esperando.map(o => ficha(o, 'max-w-44 shrink-0'))}
          </section>
          <div data-guia="siete" className="-mx-4 mt-3 grid grid-cols-7 border-y border-linea bg-panel pl-12">
            {siete.map(f => (
              <button key={f} data-dia={f} data-conserva="" onClick={() => irA(f)} aria-pressed={f === primero} aria-current={f === hoy ? 'date' : undefined} aria-label={nombreDia(f)}
                className={`flex min-h-15 flex-col items-center justify-center gap-1 transition-colors ${destino?.fecha === f && f !== primero ? 'bg-acento/25' : f === primero ? 'bg-marca/20' : ''}`}>
                <span className={`text-xs first-letter:uppercase ${f === primero ? 'font-bold' : 'text-suave'}`}>{nombreDia(f, { weekday: 'short' }).replace('.', '')}{f === hoy && ` ${Number(f.slice(8))}`}</span>
                {f === hoy ? <span className="rounded-full bg-marca px-2 text-xs leading-5 font-bold text-white">Hoy</span>
                  : <span className={`text-sm leading-5 font-bold ${f === primero ? 'text-acento' : ''}`}>{Number(f.slice(8))}</span>}
              </button>
            ))}
          </div>
        </>
      ) : <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-dashed border-linea pb-3">
        <h1 className="text-xl font-bold tracking-tight first-letter:uppercase md:text-2xl">
          {modo === 'dia' ? nombreDia(primero) : `${nombreDia(dias[0], { day: 'numeric', month: 'short' })} al ${nombreDia(dias[6], { day: 'numeric', month: 'short' })}`}
        </h1>
        <span className={`${chip} max-sm:hidden`}>Semana {numeroDeSemana(primero)}</span>
        {clima && <span className={`${chip} max-lg:hidden`}>{clima.icono} {clima.texto} · {clima.grados}°C</span>}
        <section data-dia="" aria-label="Bandeja" className={`mx-auto flex min-h-10 min-w-0 items-center gap-2 overflow-x-auto rounded-xl border border-linea bg-ficha px-3 py-1 text-sm transition-colors max-xl:order-last max-xl:w-full ${sobre('')}`}>
          <Icono de="bandeja" />
          <h2 className="shrink-0">{esperando.length ? `${esperando.length} ${esperando.length === 1 ? 'tarea' : 'tareas'} en Bandeja:` : 'Bandeja vacía'}</h2>
          {esperando.map(o => ficha(o, 'max-w-44 shrink-0'))}
          <p className="shrink-0 text-suave">· {esperando.length ? 'Arrastrar a la semana' : 'Soltá acá lo que no tenga día'}</p>
        </section>
        <div className="max-xl:ml-auto"><Mover de={modo === 'dia' ? 'Día' : 'Semana'} antes={() => setDia(mas(-salto))} hoy={() => setDia(new Date())} despues={() => setDia(mas(salto))} /></div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <p className="text-sm text-suave max-md:hidden">{todas.length} {todas.length === 1 ? 'actividad programada' : 'actividades programadas'} · {faltan} {faltan === 1 ? 'pendiente' : 'pendientes'}</p>
        <Vistas modo={modo} elegir={elegir} filtro={filtro} filtrar={filtrar} categorias={plan.categorias} google={google} />
      </div>
      </>}

      <div data-guia="semana" ref={caja} className="relative flex-1 overflow-auto overscroll-contain border-linea bg-panel/60 max-md:-mx-4 md:mt-2 md:rounded-2xl md:border [container-type:size]">
        <div className="grid w-max min-w-full" style={{ gridTemplateColumns: `3rem repeat(${salto}, minmax(6.6rem, 1fr))` }}>
          <div className={`sticky top-0 left-0 z-30 border-linea bg-panel ${movil && !ver(primero).some(o => !o.hora) ? '' : 'border-b'}`} />
          {dias.map(f => {
            const todo = ver(f), sinHora = todo.filter(o => !o.hora), os = todo.filter(o => !o.evento), min = os.reduce((n, o) => n + (o.minutos ?? 0), 0)
            return (
              <div key={f} data-dia={f} className={`sticky top-0 z-20 min-w-0 border-linea bg-panel ${movil && !sinHora.length ? '' : 'border-b border-l'}`}>
                <div className={`h-full space-y-1 transition-colors ${movil && !sinHora.length ? '' : 'p-1'} ${sobre(f)}`}>
                  {!movil && <button onClick={() => nueva(f)} aria-label={`Agregar el ${nombreDia(f)}`} aria-current={f === hoy ? 'date' : undefined}
                    className={`relative w-full rounded-lg border-2 py-1 ${f === hoy ? 'border-marca bg-marca/15' : 'border-transparent hover:bg-ficha'}`}>
                    {f === hoy && <span className="absolute top-1.5 left-2 flex items-center gap-1 text-xs text-acento max-xl:hidden"><span className="size-1.5 rounded-full bg-acento" />Hoy</span>}
                    <span className="block text-sm leading-5 font-bold first-letter:uppercase">{nombreDia(f, { weekday: 'short' }).replace('.', '')} {Number(f.slice(8))}</span>
                    <span className="block text-xs text-suave">{os.length ? `${min ? `${(min / 60).toFixed(1).replace('.0', '')} h · ` : ''}${os.length} tar` : todo.length ? `${todo.length} de Google` : 'Libre'}</span>
                  </button>}
                  {sinHora.length > 0 && <div className="max-h-16 space-y-1 overflow-y-auto">{sinHora.map(o => ficha(o, 'w-full'))}</div>}
                </div>
              </div>
            )
          })}

          <div className="alto-dia sticky left-0 z-10 border-r border-linea bg-panel text-right text-xs text-suave tabular-nums">
            {Array.from({ length: 23 }, (_, i) => <span key={i} className="absolute right-1.5 -translate-y-1/2" style={{ top: parte((i + 1) * 60) }}>{enHora((i + 1) * 60)}</span>)}
          </div>
          {dias.map((f, i) => {
            const viene = destino?.fecha === f && destino.hora ? destino : undefined
            return (
              <div key={f} data-dia={f} data-horas="" className={`horas alto-dia relative min-w-0 border-l border-linea ${f === hoy ? 'bg-marca/8' : ''}`}
                onPointerDown={e => { enHueco.current = e.target === e.currentTarget }}
                onClick={e => {
                  if (e.target !== e.currentTarget || !enHueco.current || recien.current) return
                  const r = e.currentTarget.getBoundingClientRect()
                  nueva(f, enHora(Math.min(1410, Math.floor((e.clientY - r.top) / r.height * 48) * 30)))
                }}>
                {acomodar(ver(f)).map(({ o, inicio, fin, columna, columnas }) => {
                  const s = columnas === 1 ? señal(o) : undefined, largo = fin - inicio
                  return (
                    <div key={o.actividad.id} className={`absolute p-px md:px-1 ${apagada(o)}`}
                      style={{ top: parte(inicio), height: parte(largo), left: `${(columna / columnas) * 100}%`, paddingRight: movil && columna === columnas - 1 ? 16 : undefined, width: `${100 / columnas}%` }}>
                      <button onPointerDown={e => { if (!o.evento) empezar(e, o, 'mover') }} onClick={tocar(() => abrir(o))} style={tono(o)}
                        aria-label={`${nombrar(o)}, ${o.hora}`} className={`${comun(o)} flex size-full ${o.evento ? '' : 'cursor-grab'} flex-col justify-start leading-4 md:px-2 ${largo >= 75 ? 'py-1' : ''}`}>
                        {largo >= 50 && <span className="flex w-full shrink-0 items-center text-[0.7rem] leading-3.5 tabular-nums opacity-85"><span className="truncate">{horario(o)}</span>{s && <span className="ml-auto max-xl:hidden max-md:block"><Icono de={s} className="size-3.5" /></span>}</span>}
                        <span className={`w-full text-[0.82rem] font-medium ${largo < 100 ? 'shrink-0 truncate' : 'break-words'} ${o.estado === 'hecha' ? 'line-through' : ''}`}>{o.titulo}</span>
                        {largo >= (movil ? 60 : 100) && <span className="w-full truncate text-[0.7rem] opacity-85">{o.evento ? o.evento.lugar : plan.categorias.find(c => c.id === o.categoria)?.nombre}</span>}
                      </button>
                      {!o.evento && <span aria-hidden="true" onPointerDown={e => empezar(e, o, 'estirar')}
                        className="arrastrable group/borde absolute inset-x-0 bottom-0 grid h-2 cursor-ns-resize touch-none place-items-center">
                        <span className="h-0.5 w-6 rounded-full bg-white/50 md:opacity-0 md:group-hover/borde:opacity-100" />
                      </span>}
                    </div>
                  )
                })}
                {viene && arrastre && (
                  <div className="pointer-events-none absolute inset-x-0 z-10 rounded-lg border-2 border-acento bg-acento/25"
                    style={{ top: parte(enMinutos(viene.hora!)), height: parte(viene.minutos ?? SIN_DURACION) }} />
                )}
                {dias.includes(hoy) && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-acento" style={{ top: parte(minuto) }}>
                    {(salto === 1 || i === 3) && <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-md bg-marca px-2 text-xs leading-5 font-bold whitespace-nowrap text-white shadow-lg">Ahora {enHora(minuto)}</span>}
                  </div>
                )}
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
