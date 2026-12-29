import { useRef, useState } from 'react'
import { nombreDia, seRepite, sumarDias, textoMinutos, textoPlan, type Categoria, type Datos } from './datos'
import { interpretar } from './frase'
import { claseHoja, useHoja } from './useHoja'

type Props = {
  fecha: string // el día que se supone si no se escribe otro; vacío = bandeja
  hora?: string
  texto?: string // con esto ya escrito
  hoy: string
  categorias: Categoria[]
  guardar: (d: Datos) => void
  sumar: (d: Datos) => void // guarda y deja abierto para seguir anotando
  masOpciones: (d: Datos) => void
  cerrar: () => void
}

const cuando = (f: string, hoy: string) =>
  f === hoy ? 'hoy' : f === sumarDias(hoy, 1) ? 'mañana'
    : nombreDia(f, { weekday: 'long', day: 'numeric', month: 'short', year: f.slice(0, 4) === hoy.slice(0, 4) ? undefined : 'numeric' })

/** Una sola línea: "estudiar mañana 15:00 1h". Abajo se ve cómo se entendió, antes de guardar. */
export default function CargaRapida({ fecha, hora, texto: escrito = '', hoy, categorias, guardar, sumar, masOpciones, cerrar }: Props) {
  const { hoja, salir } = useHoja(cerrar)
  const [texto, setTexto] = useState(escrito)
  const [guardadas, setGuardadas] = useState<string[]>([])
  const campo = useRef<HTMLInputElement>(null)
  const [supuesta, setSupuesta] = useState(fecha)

  const r = interpretar(texto, hoy, categorias, new Date(), supuesta || hoy), repite = seRepite(r)
  const conHora = r.hora ?? hora
  const d: Datos = { ...r, hora: conHora, fecha: r.fecha ?? (supuesta || (conHora || repite ? hoy : '')) }
  const c = categorias.find(x => x.id === r.categoria)
  const elegible = !r.fecha && !repite && !conHora
  const dato = 'rounded-full border border-acento bg-acento/15 px-3 py-1.5 text-sm first-letter:uppercase'

  const seguir = () => {
    if (r.titulo) {
      sumar(d)
      setGuardadas([...guardadas, r.titulo])
      setTexto('')
    }
    campo.current?.focus()
  }

  return (
    <dialog {...hoja} aria-label="Nueva actividad" className={claseHoja}>
      <form onSubmit={e => { e.preventDefault(); if (r.titulo) guardar(d) }}>
        <input ref={campo} autoFocus value={texto} onChange={e => setTexto(e.target.value)} maxLength={200} aria-label="¿Qué querés hacer?" enterKeyHint="done" autoComplete="off"
          placeholder="Estudiar mañana 15:00 1h" className="campo py-3.5 text-lg" />
        <div className="mt-3 flex min-h-9 flex-wrap items-center gap-2" aria-live="polite">
          {repite && <span className={dato}>{textoPlan(d, hoy)}</span>}
          {!repite && (elegible ? (
            <>
              {[...new Set([fecha || hoy, ''])].map(f => (
                <button key={f} type="button" aria-pressed={supuesta === f} onClick={() => setSupuesta(f)}
                  className={supuesta === f ? `${dato} font-bold` : 'rounded-full border border-linea px-3 py-1.5 text-sm text-suave first-letter:uppercase'}>
                  {f ? cuando(f, hoy) : 'Bandeja, sin día'}
                </button>
              ))}
            </>
          ) : <span className={dato}>{cuando(d.fecha, hoy)}</span>)}
          {conHora && <span className={dato}>{conHora}</span>}
          {r.minutos && <span className={dato}>{textoMinutos(r.minutos)}</span>}
          {r.prioridad && <span className={dato}>⚡ Alta prioridad</span>}
          {r.enlace && <span className={`${dato} max-w-60 truncate first-letter:lowercase`}>{r.enlace}</span>}
          {c && <span className={dato}><span className="mr-1.5 inline-block size-2.5 rounded-full" style={{ background: c.color }} />{c.nombre}</span>}
        </div>
        <p className="mt-3 text-sm text-suave">
          {texto.trim() ? <>Se guarda como <b className="break-words text-texto">{r.titulo}</b></> : 'Podés sumar el día, la hora, cuánto dura, “los martes y jueves”, “el 10 de cada mes” o #estudio.'}
        </p>
        {guardadas.length > 0 && <p role="status" className="mt-3 text-sm break-words"><span className="text-[#3fc380]">✓</span> {guardadas.length === 1 ? 'Guardada' : `${guardadas.length} guardadas`}: {guardadas.slice(-3).join(', ')}</p>}
        <button type="button" onClick={seguir} className="boton mt-5 w-full">Guardar y sumar otra</button>
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={() => masOpciones({ ...d, titulo: r.titulo })} className="boton mr-auto">Más opciones</button>
          <button type="button" onClick={() => void salir()} className="boton max-sm:hidden">{guardadas.length ? 'Cerrar' : 'Cancelar'}</button>
          <button className="boton-fuerte">Guardar</button>
        </div>
      </form>
    </dialog>
  )
}
