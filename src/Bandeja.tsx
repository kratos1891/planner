import { useRef, useState } from 'react'
import { interpretar, simple } from './frase'
import { Icono } from './iconos'
import { bandeja, borrar, camposDe, clave, editar, enMinutos, hacerHoy, nombreDia, pasar, sumarDias, type Datos, type Ocurrencia, type Planner } from './datos'
import { useMovil } from './useMovil'
import Vistas, { pasaFiltro, sinFiltro } from './Vistas'
import Preguntar from './Preguntar'

type Props = {
  titulo: string
  plan: Planner
  ahora: Date
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  agregar: (d: Datos) => void
  abrir: (o: Ocurrencia) => void
  verSemana: () => void
  preguntar: (texto: string) => void
  hablar: () => void
}

function hace(ms: number, ahora: number) {
  const min = Math.max(0, Math.round((ahora - ms) / 60_000))
  const f = new Intl.RelativeTimeFormat('es')
  return min < 1 ? 'recién' : min < 60 ? f.format(-min, 'minute') : min < 1440 ? f.format(-Math.floor(min / 60), 'hour') : f.format(-Math.floor(min / 1440), 'day')
}

export default function Bandeja({ titulo, plan, ahora, cambiar, agregar, abrir, verSemana, preguntar, hablar }: Props) {
  const [texto, setTexto] = useState('')
  const [asignadas, setAsignadas] = useState(0)
  const campo = useRef<HTMLInputElement>(null)
  const movil = useMovil()
  const [filtro, setFiltro] = useState(sinFiltro)
  const [busqueda, setBusqueda] = useState<string>()
  const todas = bandeja(plan)
  const lista = todas.filter(o => pasaFiltro(filtro)(o) && simple(o.titulo).includes(simple(busqueda?.trim() ?? '')))
  const hoy = clave(ahora), mañana = sumarDias(hoy, 1)
  const chico = 'relative inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-linea bg-ficha px-2 py-2 text-sm hover:border-suave focus-within:border-acento md:py-1'
  const nativo = 'absolute inset-0 size-full cursor-pointer opacity-0'
  const desplegar = (e: React.MouseEvent<HTMLInputElement>) => { try { e.currentTarget.showPicker() } catch { /* ya se abre solo */ } }
  const asignar = (o: Ocurrencia, fecha: string, hora: string | undefined, aviso: string) => {
    setAsignadas(n => n + 1)
    cambiar(p => pasar(p, o, fecha, hora), aviso)
  }

  return (
    <>
      {movil ? (
        <header>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{titulo}</h1>
            <span className="mr-auto truncate rounded-full border border-linea bg-ficha px-2.5 py-0.5 text-xs text-suave">{todas.length} {todas.length === 1 ? 'pendiente' : 'pendientes'}</span>
            <button aria-label="Buscar en la bandeja" aria-expanded={busqueda !== undefined} onClick={() => setBusqueda(busqueda === undefined ? '' : undefined)} className={`grid size-10 place-items-center ${busqueda === undefined ? 'text-suave' : 'text-acento'}`}><Icono de="lupa" className="size-5.5" /></button>
            <Vistas soloFiltro modo="semana" elegir={() => {}} filtro={filtro} filtrar={setFiltro} categorias={plan.categorias} />
          </div>
          <p className="mt-1 text-sm text-suave">Lo que querés hacer pero todavía no tiene fecha ni hora.</p>
          {busqueda !== undefined && <input type="search" autoFocus value={busqueda} onChange={e => setBusqueda(e.target.value)} aria-label="Buscar" placeholder="Buscar en la bandeja" className="campo entra mt-3" />}
        </header>
      ) : (
      <header className="flex flex-wrap items-start gap-4">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold tracking-tight">{titulo}</h1>
          <p className="mt-1 text-sm text-suave">Lo que querés hacer pero todavía no tiene fecha ni hora.</p>
        </div>
        <p className="flex flex-wrap items-center gap-x-2 rounded-xl border border-linea bg-panel px-3 py-2 text-sm">
          {todas.length} {todas.length === 1 ? 'actividad pendiente' : 'actividades pendientes'} <span className="text-suave">·</span> {asignadas} {asignadas === 1 ? 'asignada' : 'asignadas'} <span className="text-suave">·</span>
          <button onClick={verSemana} className="hover:text-acento">Organizar rápido</button>
        </p>
      </header>
      )}
      <div className="mx-auto mt-6 max-w-160 space-y-5">
        <form data-guia="idea" className="tarjeta flex gap-3 p-3" onSubmit={e => {
          e.preventDefault()
          const r = interpretar(texto, hoy, plan.categorias)
          if (!r.titulo) return
          agregar({ ...r, fecha: r.fecha ?? '' })
          setTexto('')
        }}>
          <label className="campo flex min-w-0 flex-1 items-center gap-2.5 py-0 focus-within:border-acento">
            <Icono de="bandeja" className="size-4.5 text-suave" />
            <input ref={campo} value={texto} onChange={e => setTexto(e.target.value)} maxLength={200} aria-label="Nueva idea o tarea" autoComplete="off" enterKeyHint="done"
              placeholder={movil ? 'Agregar nueva idea o tarea…' : 'Agregar nueva idea o tarea… (Presioná Enter)'} className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none md:text-sm" />
            <button aria-label="Guardar en la bandeja" className={`grid h-11 w-9 place-items-center md:hidden ${texto.trim() ? 'text-acento' : 'text-suave'}`}><Icono de="mas" className="size-5.5" /></button>
          </label>
          <button className={`max-md:hidden shrink-0 rounded-xl border px-4 text-sm font-medium ${texto.trim() ? 'boton-fuerte border-transparent' : 'border-linea bg-ficha text-suave'}`}>+ Guardar en bandeja</button>
        </form>

        {lista.length === 0 && (
          <div className="rounded-2xl border border-dashed border-linea p-8 text-center">
            <p className="text-lg font-bold">{todas.length ? 'Nada coincide con lo que buscás' : 'No hay nada esperando'}</p>
            <p className={`mt-1 text-suave ${todas.length ? 'hidden' : ''}`}>Anotá algo apenas se te ocurra y dale un día después.</p>
          </div>
        )}
        <ul className="space-y-3">
          {lista.map((o, i) => {
            const c = plan.categorias.find(x => x.id === o.categoria)
            const creada = o.actividad.orden ?? 0
            const alta = o.prioridad === 'alta'
            const poner = (x: Partial<Datos>, aviso?: string) => cambiar(p => editar(p, o, { ...camposDe(o), ...x, fecha: '' }, 'siguientes'), aviso)
            return (
              <li key={o.actividad.id} data-guia={i ? undefined : 'ordenar'} style={{ viewTransitionName: `f-${o.actividad.id}-` }} className={`entra rounded-2xl p-4 ${i ? 'tarjeta' : 'destacada'}`}>
                <div className="flex items-center gap-2.5">
                  <button role="checkbox" aria-checked={false} aria-label={`Completar ${o.titulo}`} onClick={() => cambiar(p => hacerHoy(p, o, hoy), 'Hecha. Quedó en el día de hoy')}
                    className="-m-2.5 grid size-10 shrink-0 place-items-center"><span className="size-4.5 rounded-full border-2 border-suave hover:border-acento" /></button>
                  <button onClick={() => abrir(o)} aria-label={`Editar ${o.titulo}`} className="min-w-0 text-left text-[1.05rem] font-bold break-words">{o.titulo}</button>
                  <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs ${alta ? 'border-[#e5484d]/40 bg-[#e5484d]/20 text-alerta' : 'border-linea bg-ficha'}`}>{alta ? '⚡ Alta prioridad' : 'Pendiente'}</span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button className={chico} onClick={() => asignar(o, hoy, undefined, 'Pasada a hoy')}><Icono de="agenda" />Hoy</button>
                  <button className={chico} onClick={() => asignar(o, mañana, undefined, 'Pasada a mañana')}><span aria-hidden="true">🌅</span>Mañana</button>
                  <label className={chico}><Icono de="agenda" />Elegir día
                    <input type="date" aria-label={`Elegir día para ${o.titulo}`} className={nativo} onClick={desplegar}
                      onChange={e => { const f = e.target.value; if (f >= '2000') asignar(o, f, undefined, `Pasada al ${nombreDia(f)}`) }} />
                  </label>
                  <AsignarHora titulo={o.titulo} className={chico} nativo={nativo} desplegar={desplegar} elegir={hora => {
                    const f = enMinutos(hora) > ahora.getHours() * 60 + ahora.getMinutes() ? hoy : mañana
                    asignar(o, f, hora, `Pasada a ${f === hoy ? 'hoy' : 'mañana'} a las ${hora}`)
                  }} />
                  <label className={chico}>{c ? <span className="size-2.5 rounded-full" style={{ background: c.color }} /> : <Icono de="etiqueta" />}{c?.nombre ?? 'Categoría'}
                    <select aria-label={`Categoría de ${o.titulo}`} value={o.categoria ?? ''} onChange={e => poner({ categoria: e.target.value || undefined })} className={`${nativo} text-texto`}>
                      <option value="">Sin categoría</option>
                      {plan.categorias.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                    </select>
                  </label>
                  <span className="ml-auto flex">
                    <button aria-label={`Borrar ${o.titulo}`} title="Borrar" onClick={() => cambiar(p => borrar(p, o, 'siguientes'), 'Actividad borrada')} className="grid size-9 md:size-7.5 place-items-center text-suave hover:text-alerta"><Icono de="borrar" className="size-4.5" /></button>
                    <button aria-label={`Alta prioridad: ${o.titulo}`} title="Alta prioridad" aria-pressed={alta} onClick={() => poner({ prioridad: alta ? undefined : 'alta' })} className={`grid size-9 md:size-7.5 place-items-center ${alta ? 'text-alerta' : 'text-suave hover:text-texto'}`}><Icono de="bandera" className="size-4.5" /></button>
                  </span>
                </div>
                <p className="mt-3 text-xs text-suave">{creada > 1e12 && `Creada ${hace(creada, ahora.getTime())} · `}Sin fecha asignada</p>
              </li>
            )
          })}
        </ul>

        <button onClick={verSemana} className="tarjeta flex w-full items-center gap-5 text-left hover:border-suave">
          <svg viewBox="0 0 96 60" className="w-22 shrink-0 text-suave" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinejoin="round" aria-hidden="true">
            <g transform="rotate(-9 24 28)" fill="var(--color-linea)"><rect x="4" y="6" width="38" height="46" rx="4" fill="var(--color-ficha)" /><rect x="8" y="11" width="30" height="9" rx="2" fill="var(--color-marca)" fillOpacity=".5" /><rect x="8" y="24" width="30" height="9" rx="2" /><rect x="8" y="37" width="30" height="9" rx="2" /></g>
            <path d="M50 10c12-3 18 3 18 14m-4-4 4 5 4-5" strokeDasharray="3 2.500" /><path d="m52 40 6-12h24l6 12v15H52zM52 40h11l3 5h8l3-5h11" fill="var(--color-ficha)" />
          </svg>
          <span><b className="block">💡 Consejo:</b><span className="mt-1 block text-suave">Arrastrá o programá tus tareas de la bandeja en el calendario semanal para reservar tu tiempo.</span></span>
        </button>
        <p data-guia="etiquetas" className="flex gap-x-4 gap-y-1 text-sm text-suave max-md:-mx-4 max-md:gap-x-2.5 max-md:overflow-x-auto max-md:px-4 max-md:[scrollbar-width:none] md:flex-wrap">
          {plan.categorias.map(c => <button key={c.id} className="shrink-0 py-1 hover:text-texto max-md:rounded-full max-md:border max-md:border-linea max-md:bg-panel max-md:px-3" aria-label={`Anotar en ${c.nombre}`}
            onClick={() => { setTexto(t => `${t.replace(/\s*#\S*/g, '').trim()} #${c.nombre.split(' ')[0].toLowerCase()} `.trimStart()); campo.current?.focus() }}>#{c.nombre.split(' ')[0]}</button>)}
        </p>
      </div>
      <Preguntar preguntar={preguntar} hablar={hablar} className="fixed right-6 bottom-4 z-20 w-68" />
    </>
  )
}

/** La hora se confirma al salir del campo o con Enter: mientras se escribe pasa por horas que nadie eligió. */
function AsignarHora({ titulo, className, nativo, desplegar, elegir }: { titulo: string; className: string; nativo: string; desplegar: (e: React.MouseEvent<HTMLInputElement>) => void; elegir: (hora: string) => void }) {
  const [hora, setHora] = useState('')
  const listo = () => { if (hora) elegir(hora) }
  return (
    <span className="inline-flex gap-1">
      <label className={className}><Icono de="reloj" />{hora || <span><span className="max-md:hidden">Asignar </span><span className="max-md:capitalize">hora</span></span>}
        <input type="time" aria-label={`Asignar hora a ${titulo}`} value={hora} className={nativo} onClick={desplegar}
          onChange={e => setHora(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); listo() } }} />
      </label>
      {hora && <button onClick={listo} className="boton-fuerte rounded-lg px-3 py-1 text-sm">Listo</button>}
    </span>
  )
}
