import { Icono } from './iconos'
import { juntar, type Eventos } from './eventos'
import { alternar, clave, delDia, nombreDia, numeroDeSemana, type Ocurrencia, type Planner } from './datos'
import { horario } from './Tarjeta'
import { TarjetaEvento } from './Evento'
import { useMovil } from './useMovil'
import Vistas, { Mover, pasaFiltro, type Filtro, type Modo } from './Vistas'

type Props = {
  plan: Planner
  eventos: Eventos
  google: boolean
  hoy: string
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  nueva: (fecha: string) => void
  abrir: (o: Ocurrencia) => void
  dia: Date
  setDia: (d: Date) => void
  elegir: (m: Modo) => void
  filtro: Filtro
  filtrar: (f: Filtro) => void
}

export default function Calendario({ plan, eventos, google, hoy, cambiar, nueva, abrir, dia, setDia, elegir, filtro, filtrar }: Props) {
  const movil = useMovil()
  const año = dia.getFullYear()
  const mes = dia.getMonth()
  const huecos = (new Date(año, mes, 1).getDay() + 6) % 7 // la semana empieza el lunes
  const total = new Date(año, mes + 1, 0).getDate()
  const filas = Math.ceil((huecos + total) / 7)
  const elegido = clave(dia)
  const ver = (f: string) => juntar(delDia(plan, f), eventos(f)).filter(pasaFiltro(filtro))
  const lista = ver(elegido), propias = lista.filter(o => !o.evento).length, ajenas = lista.length - propias
  const color = (o: Ocurrencia) => o.evento?.color ?? plan.categorias.find(c => c.id === o.categoria)?.color ?? 'var(--color-marca)'
  const hueco = (k: string) => <span key={k} aria-hidden="true" className="rounded-xl border border-linea/40 bg-panel/20" />

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b border-dashed border-linea pb-3">
        <h1 className="text-xl font-bold tracking-tight first-letter:uppercase md:text-2xl">{dia.toLocaleDateString('es-UY', { month: 'long', year: 'numeric' })}</h1>
        <span className="rounded-full border border-linea bg-panel px-2.5 py-0.5 text-xs text-suave max-sm:hidden">
          Semana {numeroDeSemana(clave(new Date(año, mes, 1)))} - {numeroDeSemana(clave(new Date(año, mes, total)))}
        </span>
        <div className="ml-auto"><Mover de="Mes" antes={() => setDia(new Date(año, mes - 1, 1))} hoy={() => setDia(new Date())} despues={() => setDia(new Date(año, mes + 1, 1))} /></div>
      </div>
      <div className="mt-2 flex"><Vistas modo="mes" elegir={elegir} filtro={filtro} filtrar={filtrar} categorias={plan.categorias} google={google} /></div>

      <div key={`${año}-${mes}`} data-guia="mes" style={{ '--filas': filas } as React.CSSProperties} className="entra mt-3 grid grid-cols-7 gap-1.5 md:gap-2">
        {['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map(d => <span key={d} className="text-center text-sm text-suave">{movil ? d[0].toUpperCase() : d}</span>)}
        {Array.from({ length: huecos }, (_, i) => hueco(`h${i}`))}
        {Array.from({ length: total }, (_, i) => {
          const f = clave(new Date(año, mes, i + 1))
          const os = ver(f)
          const puntos = [...new Set(os.map(color))].slice(0, 4)
          return (
            <button key={f} onClick={() => setDia(new Date(año, mes, i + 1))} aria-pressed={f === elegido} aria-current={f === hoy ? 'date' : undefined}
              aria-label={`${nombreDia(f)}, ${os.length} ${os.length === 1 ? 'actividad' : 'actividades'}`}
              className={`flex min-w-0 flex-col items-start justify-start overflow-hidden rounded-xl border p-1.5 md:px-2 text-left transition-colors max-md:h-14.5 md:h-[max(4.5rem,calc((100dvh-25rem)/var(--filas)))] ${f === elegido ? 'border-marca bg-marca/15 shadow-[0_0_16px_-6px_var(--color-marca)]' : 'border-linea bg-panel/70 hover:border-suave'}`}>
              <span className={`flex w-full items-center text-sm leading-4 font-medium max-md:justify-center ${f === hoy ? 'text-acento' : ''}`}>
                {f === hoy && <span>Hoy</span>}<span className={`tabular-nums md:ml-auto md:text-texto ${f === hoy ? 'max-md:hidden' : ''}`}>{i + 1}</span>
              </span>
              <span className={`mt-1.5 flex max-w-8 flex-wrap gap-1 ${f < hoy ? '' : 'md:hidden'}`}>
                {puntos.map(c => <span key={c} className="size-1.5 rounded-full md:size-2" style={{ background: c }} />)}
              </span>
              {f >= hoy && (
                <span className="mt-1 flex w-full flex-wrap gap-1 max-md:hidden">
                  {os.slice(0, 3).map(o => (
                    <span key={o.actividad.id} className={`flex max-w-full min-w-0 items-center gap-1 rounded-full px-1.5 text-[0.7rem] leading-4.5 ${o.estado ? 'line-through opacity-60' : ''}`}
                      style={{ background: `color-mix(in oklab, ${color(o)} 22%, transparent)`, color: `color-mix(in oklab, ${color(o)} var(--tinta), var(--color-texto))` }}>
                      <span className="size-1.5 shrink-0 rounded-full" style={o.evento ? { boxShadow: `inset 0 0 0 1.5px ${color(o)}` } : { background: color(o) }} /><span className="truncate">{o.titulo}</span>
                    </span>
                  ))}
                  {os.length > 3 && <span className="text-[0.7rem] leading-4.5 text-suave">+{os.length - 3}</span>}
                </span>
              )}
            </button>
          )
        })}
        {Array.from({ length: filas * 7 - huecos - total }, (_, i) => hueco(`f${i}`))}
      </div>

      <div data-guia="del-dia" className="mt-3 mb-3 flex flex-wrap items-center gap-3 border-t border-linea pt-3 max-md:-mx-4 max-md:px-4">
        <h2 className="text-lg font-bold first-letter:uppercase">{nombreDia(elegido)}</h2>
        <p className="mr-auto text-sm text-suave">{elegido === hoy && 'Hoy · '}{propias} {propias === 1 ? 'actividad' : 'actividades'}{ajenas > 0 && ` · ${ajenas} de Google`}</p>
        <button className="boton py-2 text-sm max-md:hidden" onClick={() => nueva(elegido)}>+ Agregar actividad</button>
      </div>
      {movil && (
        <ul key={`m${elegido}`} className="entra space-y-2.5">
          {lista.map(o => {
            if (o.evento) return <li key={o.actividad.id}><TarjetaEvento o={o} abrir={() => abrir(o)} /></li>
            const hecha = o.estado === 'hecha', c = plan.categorias.find(x => x.id === o.categoria)
            return (
              <li key={o.actividad.id} className="flex items-center rounded-xl border border-linea bg-panel pr-3.5">
                <button role="checkbox" aria-checked={hecha} aria-label={`Completar ${o.titulo}`} onClick={() => cambiar(p => alternar(p, o))} className="grid size-12 shrink-0 place-items-center">
                  <span className={`grid size-5 place-items-center rounded-full border-2 ${hecha ? 'border-marca bg-marca text-white' : 'border-suave/70'}`}>{hecha && <Icono de="tilde" className="size-3" />}</span>
                </button>
                <button onClick={() => abrir(o)} aria-label={`Editar ${o.titulo}`} className="flex min-w-0 flex-1 items-center gap-2.5 py-3 text-left">
                  <span className="shrink-0 text-sm tabular-nums text-suave">{o.hora ?? 'Libre'}</span>
                  <span className={`min-w-0 flex-1 truncate font-medium ${hecha ? 'text-suave line-through' : ''}`}>{o.titulo}</span>
                  {c && <span className="max-w-28 shrink-0 truncate rounded-full px-2.5 text-xs leading-6" style={{ background: `color-mix(in oklab, ${c.color} 24%, transparent)`, color: `color-mix(in oklab, ${c.color} var(--tinta), var(--color-texto))` }}>{c.nombre}</span>}
                </button>
              </li>
            )
          })}
          <li><button onClick={() => nueva(elegido)} className="w-full rounded-xl border border-linea bg-panel px-4 py-3 text-left text-sm text-suave">+ &nbsp;Agregar actividad</button></li>
        </ul>
      )}
      {!movil && <ul key={elegido} className="entra grid grid-cols-[repeat(auto-fill,minmax(13.5rem,1fr))] gap-3">
        {lista.map(o => {
          if (o.evento) return <li key={o.actividad.id} className="flex min-w-0"><TarjetaEvento o={o} abrir={() => abrir(o)} /></li>
          const hecha = o.estado === 'hecha'
          return (
            <li key={o.actividad.id} style={{ borderLeftColor: color(o) }} className="flex min-w-0 rounded-xl border border-l-3 border-linea bg-ficha hover:border-suave">
              <button onClick={() => abrir(o)} aria-label={`Editar ${o.titulo}`} className="min-w-0 flex-1 px-3 py-2.5 text-left">
                <span className="block text-xs tabular-nums text-suave">{horario(o) ?? 'Sin hora'}</span>
                <span className={`block truncate text-[0.95rem] font-medium ${hecha ? 'text-suave line-through' : ''}`}>{o.titulo}</span>
                <span className="block text-xs text-suave">{plan.categorias.find(c => c.id === o.categoria)?.nombre ?? 'Sin categoría'}</span>
              </button>
              <button role="checkbox" aria-checked={hecha} aria-label={`Completar ${o.titulo}`} onClick={() => cambiar(p => alternar(p, o))} className="grid w-11 shrink-0 place-items-center">
                <span className={`grid size-5 place-items-center rounded-full border-2 ${hecha ? 'border-marca bg-marca text-white' : 'border-suave/70'}`}>{hecha && <Icono de="tilde" className="size-3" />}</span>
              </button>
            </li>
          )
        })}
      </ul>}
      {!lista.length && <p className="text-suave">{delDia(plan, elegido).length + eventos(elegido).length ? 'Los filtros ocultan lo que hay este día.' : 'Día libre, sin actividades.'}</p>}
    </>
  )
}
