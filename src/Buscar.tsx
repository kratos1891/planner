import { useMemo, useRef, useState } from 'react'
import { diaBuscado, encontrar, encontrarEnApartados, encontrarEventos, palabrasDe, resaltar, type Grupo } from './busqueda'
import { nombreDia, seRepite, sumarDias, textoRepeticion, type Ocurrencia, type Pantalla, type Planner } from './datos'
import { pasosDe } from './guia'
import { simple } from './frase'
import { Icono, IconoApartado } from './iconos'
import { useHoja } from './useHoja'
import { useMovil } from './useMovil'

type Props = {
  plan: Planner
  eventos: () => Ocurrencia[] // los de Google
  hoy: string
  abrir: (o: Ocurrencia) => void
  ir: (v: Pantalla) => void
  alternar: (o: Ocurrencia) => void
  verDia: (fecha: string) => void
  anotar: (texto: string) => void
  ayuda: (tema: string, paso: string) => void
  verCopias?: () => void
  cerrar: () => void
}

const grupos: Record<Grupo, string> = { proximas: 'Lo que viene', bandeja: 'En la bandeja', anteriores: 'Anteriores' }
const tope = 40

function cuando({ fecha, hora }: Ocurrencia, hoy: string) {
  const dia = !fecha ? 'sin día' : fecha === hoy ? 'hoy' : fecha === sumarDias(hoy, 1) ? 'mañana' : fecha === sumarDias(hoy, -1) ? 'ayer'
    : nombreDia(fecha, { weekday: 'short', day: 'numeric', month: 'short', year: fecha.slice(0, 4) === hoy.slice(0, 4) ? undefined : 'numeric' })
  return hora ? `${dia}, ${hora}` : dia
}

/** Todo lo cargado, los días y la ayuda, desde un solo lugar. */
export default function Buscar({ plan, eventos, hoy, abrir, ir, alternar, verDia, anotar, ayuda, verCopias, cerrar }: Props) {
  const { hoja, salir } = useHoja(cerrar)
  const movil = useMovil()
  const [texto, setTexto] = useState('')
  const campo = useRef<HTMLInputElement>(null)
  const palabras = palabrasDe(texto), buscado = texto.trim()
  const ajenos = useMemo(eventos, [eventos])
  const halladas = encontrar(plan, texto, hoy), deGoogle = encontrarEventos(ajenos, texto, hoy).slice(0, 8), enApartados = encontrarEnApartados(plan, texto, hoy), dia = diaBuscado(texto, hoy)
  const enAyuda = buscado.length < 3 ? [] : pasosDe(movil, undefined, 0, plan)
    .map(p => ({ p, en: [p.titulo, `${p.titulo} ${p.texto} ${p.porque ?? ''}`].findIndex(t => palabras.every(x => simple(t).includes(x))) }))
    .filter(x => x.en >= 0).sort((a, b) => a.en - b.en).slice(0, halladas.length || deGoogle.length ? 3 : 6)
  const cuantos = halladas.length + deGoogle.length + enApartados.length
  const marcado = (de: string) => resaltar(de, palabras).map((x, i) => x.si ? <mark key={i} className="rounded-sm bg-acento/30 text-inherit">{x.t}</mark> : x.t)

  const moverse = (e: React.KeyboardEvent<HTMLDialogElement>) => {
    const filas = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[data-fila]')), n = filas.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Enter' && document.activeElement === campo.current) { e.preventDefault(); filas[0]?.click() }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const va = n + (e.key === 'ArrowDown' ? 1 : -1)
    if (va < 0) campo.current?.focus()
    else filas[Math.min(va, filas.length - 1)]?.focus()
  }
  const fila = 'flex w-full min-w-0 items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-ficha focus:bg-ficha'
  const titulo = 'mt-3 mb-1 px-2 text-xs font-bold text-suave'

  return (
    <dialog {...hoja} aria-label="Buscar" onKeyDown={moverse}
      className="hoja mx-auto mt-[max(0.75rem,env(safe-area-inset-top))] mb-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-xl overflow-y-auto rounded-3xl border border-linea bg-panel text-texto shadow-2xl backdrop:bg-black/60 md:mt-[9dvh] md:max-h-[78dvh]">
      <div className="sticky top-0 z-10 flex items-center gap-2.5 border-b border-linea bg-panel px-4 py-2.5">
        <Icono de="lupa" className="size-5 text-suave" />
        <input ref={campo} autoFocus type="search" value={texto} onChange={e => setTexto(e.target.value)} maxLength={100} aria-label="Qué buscás" autoComplete="off" enterKeyHint="search"
          placeholder="Buscar en tu planner" className="min-w-0 flex-1 bg-transparent py-2 text-lg outline-none [&::-webkit-search-cancel-button]:hidden" />
        <button onClick={() => void salir()} aria-label="Cerrar el buscador" className="-mr-2 grid size-10 shrink-0 place-items-center text-2xl text-suave hover:text-texto">×</button>
      </div>
      <div className="px-2.5 pt-1 pb-3">
        <p role="status" className="sr-only">{buscado && `${cuantos} ${cuantos === 1 ? 'resultado' : 'resultados'}`}</p>
        {!buscado && <p className="px-2 py-4 text-sm text-suave">Escribí una palabra del título, de una nota, de un paso, de una categoría o de un apartado. También un día, como “5 de marzo”, o algo de la ayuda, como “widget”.</p>}

        {dia && (
          <button data-fila onClick={() => verDia(dia)} className={`${fila} mt-2`}>
            <span className="grid size-8 shrink-0 place-items-center"><Icono de="agenda" className="size-5 text-acento" /></span>
            <span>Ver el {nombreDia(dia, { weekday: 'long', day: 'numeric', month: 'long', year: dia.slice(0, 4) === hoy.slice(0, 4) ? undefined : 'numeric' })}</span>
          </button>
        )}

        {(Object.keys(grupos) as Grupo[]).map(g => {
          const suyas = halladas.slice(0, tope).filter(h => h.grupo === g)
          return suyas.length > 0 && (
            <section key={g}>
              <h2 className={titulo}>{grupos[g]}</h2>
              <ul>
                {suyas.map(({ o, trozo }) => {
                  const c = plan.categorias.find(x => x.id === o.categoria), hecha = o.estado === 'hecha'
                  const de = [seRepite(o.actividad) && textoRepeticion(o.actividad, o.actividad.desde), hecha ? 'hecha' : o.estado === 'sin-hacer' && 'sin hacer'].filter(Boolean).join(' · ')
                  return (
                    <li key={`${o.actividad.id}|${o.fecha}`} className="flex items-start rounded-xl hover:bg-ficha has-focus:bg-ficha">
                      <button role="checkbox" aria-checked={hecha} aria-label={`Completar ${o.titulo}`} onClick={() => alternar(o)} className="grid h-11 w-11 shrink-0 place-items-center">
                        <span className={`grid size-5 place-items-center rounded-md border-2 ${hecha ? 'border-marca bg-marca text-white' : 'border-suave/70'}`}>{hecha && <Icono de="tilde" className="size-3.5" />}</span>
                      </button>
                      <button data-fila onClick={() => abrir(o)} aria-label={`Editar ${o.titulo}, ${cuando(o, hoy)}`} className="min-w-0 flex-1 py-2.5 pr-2.5 text-left">
                        <span className="flex items-baseline gap-3">
                          <span className={`min-w-0 flex-1 leading-snug break-words ${hecha ? 'text-suave line-through' : 'font-medium'}`}>{marcado(o.titulo)}</span>
                          <span className="shrink-0 text-xs tabular-nums text-suave first-letter:uppercase">{cuando(o, hoy)}</span>
                        </span>
                        {trozo && <span className="mt-0.5 line-clamp-2 text-[0.8rem] leading-4.5 break-words text-suave">{marcado(trozo)}</span>}
                        {(c || de) && (
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-suave">
                            {c && <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-full" style={{ background: c.color }} /><span>{marcado(c.nombre)}</span></span>}
                            {de && <span className="first-letter:uppercase">{de}</span>}
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
        {halladas.length > tope && <p className="px-2 pt-3 text-sm text-suave">Hay {halladas.length - tope} más. Sumá otra palabra para acercarte.</p>}

        {enApartados.length > 0 && (
          <section>
            <h2 className={titulo}>En tus apartados</h2>
            {enApartados.map(x => (
              <button key={x.id} data-fila onClick={() => ir(x.ve)} className={`${fila} items-start`}>
                <span className="grid size-7 shrink-0 place-items-center text-suave"><IconoApartado a={{ id: x.ve, icono: plan.apartados.find(a => a.id === x.ve)?.icono }} className="size-5" /></span>
                <span className="min-w-0 flex-1"><span className="block leading-snug font-medium break-words">{marcado(x.titulo)}</span>{x.detalle && <span className="line-clamp-2 text-[0.8rem] leading-4.5 break-words text-suave">{marcado(x.detalle)}</span>}</span>
                <span className="shrink-0 text-xs text-suave">{x.de}</span>
              </button>
            ))}
          </section>
        )}

        {deGoogle.length > 0 && (
          <section>
            <h2 className={titulo}>En Google Calendar</h2>
            {deGoogle.map(({ o, trozo }) => (
              <button key={o.actividad.id} data-fila onClick={() => abrir(o)} aria-label={`Ver ${o.titulo}, ${cuando(o, hoy)}, de Google Calendar`} className={`${fila} items-start`}>
                <span className="grid size-7 shrink-0 place-items-center" style={{ color: o.evento!.color }}><Icono de="agenda" className="size-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-3"><span className="min-w-0 flex-1 leading-snug font-medium break-words">{marcado(o.titulo)}</span><span className="shrink-0 text-xs tabular-nums text-suave first-letter:uppercase">{cuando(o, hoy)}</span></span>
                  {trozo && <span className="mt-0.5 line-clamp-2 text-[0.8rem] leading-4.5 break-words text-suave">{marcado(trozo)}</span>}
                </span>
              </button>
            ))}
          </section>
        )}

        {buscado && !cuantos && !dia && (
          <div className="px-2 py-4">
            <p>No hay nada anotado con “{buscado}”.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button data-fila onClick={() => anotar(buscado)} className="boton py-2 text-sm">Anotarlo</button>
              {verCopias && <button onClick={verCopias} className="boton py-2 text-sm">Buscar en lo borrado</button>}
            </div>
          </div>
        )}

        {enAyuda.length > 0 && (
          <section>
            <h2 className={titulo}>En la ayuda</h2>
            {enAyuda.map(({ p }) => (
              <button key={p.titulo} data-fila onClick={() => ayuda(p.idTema, p.titulo)} className={fila}>
                <span className="grid size-7 shrink-0 place-items-center"><Icono de="ayuda" className="size-5 text-suave" /></span>
                <span className="min-w-0 flex-1 break-words">{marcado(p.titulo)}</span>
                <span className="shrink-0 text-xs text-suave">{p.tema}</span>
              </button>
            ))}
          </section>
        )}
      </div>
    </dialog>
  )
}
