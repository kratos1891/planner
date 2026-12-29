import { useState } from 'react'
import { nombreDia, sumarDias, textoDias, textoMinutos, type Categoria, type Datos } from './datos'
import { interpretar } from './frase'
import { claseHoja, useHoja } from './useHoja'

type Props = {
  fecha: string // el día que se supone si no se escribe otro; vacío = bandeja
  hora?: string
  hoy: string
  categorias: Categoria[]
  guardar: (d: Datos) => void
  masOpciones: (d: Datos) => void
  cerrar: () => void
}

const cuando = (f: string, hoy: string) =>
  f === hoy ? 'hoy' : f === sumarDias(hoy, 1) ? 'mañana'
    : nombreDia(f, { weekday: 'long', day: 'numeric', month: 'short', year: f.slice(0, 4) === hoy.slice(0, 4) ? undefined : 'numeric' })

/** Una sola línea: "estudiar mañana 15:00 1h". Abajo se ve cómo se entendió, antes de guardar. */
export default function CargaRapida({ fecha, hora, hoy, categorias, guardar, masOpciones, cerrar }: Props) {
  const { hoja, salir } = useHoja(cerrar)
  const [texto, setTexto] = useState('')
  const [supuesta, setSupuesta] = useState(fecha)

  const r = interpretar(texto, hoy, categorias)
  const conHora = r.hora ?? hora
  const d: Datos = { ...r, hora: conHora, fecha: r.fecha ?? (supuesta || (conHora || r.dias ? hoy : '')) }
  const c = categorias.find(x => x.id === r.categoria)
  const elegible = !r.fecha && !r.dias && !conHora
  const dato = 'rounded-full border border-acento bg-acento/15 px-3 py-1.5 text-sm first-letter:uppercase'

  return (
    <dialog {...hoja} aria-label="Nueva actividad" className={claseHoja}>
      <form onSubmit={e => { e.preventDefault(); if (r.titulo) guardar(d) }}>
        <input autoFocus value={texto} onChange={e => setTexto(e.target.value)} maxLength={200} aria-label="¿Qué querés hacer?" enterKeyHint="done" autoComplete="off"
          placeholder="Estudiar mañana 15:00 1h" className="campo py-3.5 text-lg" />
        <div className="mt-3 flex min-h-9 flex-wrap items-center gap-2" aria-live="polite">
          {r.dias && <span className={dato}>{textoDias(r.dias)}{r.fecha && `, desde ${cuando(r.fecha, hoy)}`}</span>}
          {!r.dias && (elegible ? (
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
          {texto.trim() ? <>Se guarda como <b className="break-words text-texto">{r.titulo}</b></> : 'Podés sumar el día, la hora, cuánto dura, “los martes y jueves” o #estudio.'}
        </p>
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={() => masOpciones({ ...d, titulo: r.titulo })} className="boton mr-auto">Más opciones</button>
          <button type="button" onClick={() => void salir()} className="boton max-sm:hidden">Cancelar</button>
          <button className="boton-fuerte">Guardar</button>
        </div>
      </form>
    </dialog>
  )
}
