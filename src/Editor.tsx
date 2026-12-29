import { useState, type FormEvent } from 'react'
import { textoAvisos } from './avisos'
import ElegirAvisos from './ElegirAvisos'
import { claseHoja, useHoja } from './useHoja'
import type { Alcance, Categoria, Datos, Ocurrencia } from './datos'

const semana = [[1, 'L', 'lunes'], [2, 'M', 'martes'], [3, 'X', 'miércoles'], [4, 'J', 'jueves'], [5, 'V', 'viernes'], [6, 'S', 'sábado'], [0, 'D', 'domingo']] as const

type Props = {
  o?: Ocurrencia // sin ocurrencia = actividad nueva
  inicial?: Datos // lo que ya se escribió en la carga rápida
  fecha: string // vacía = bandeja
  categorias: Categoria[]
  avisosDeSiempre: number[]
  guardar: (d: Datos, alcance: Alcance) => void
  borrar: (alcance: Alcance) => void
  cerrar: () => void
}

export default function Editor({ o, inicial, fecha, categorias, avisosDeSiempre, guardar, borrar, cerrar }: Props) {
  const { hoja, salir } = useHoja(cerrar)
  const [categoria, setCategoria] = useState((o ?? inicial)?.categoria)
  const [dias, setDias] = useState<number[]>(o?.actividad.dias ?? inicial?.dias ?? [])
  const [prioridad, setPrioridad] = useState((o ?? inicial)?.prioridad)
  const [avisos, setAvisos] = useState((o ?? inicial)?.avisos) // sin definir = los de siempre
  const [alcance, setAlcance] = useState<Alcance>('dia')
  const esRutina = !!o?.actividad.dias
  const soloDia = esRutina && alcance === 'dia'

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const titulo = String(d.get('titulo')).trim()
    if (!titulo) return
    guardar({
      titulo,
      categoria,
      prioridad,
      avisos,
      enlace: String(d.get('enlace')).trim() || undefined,
      fecha: String(d.get('fecha')),
      hora: String(d.get('hora')) || undefined,
      minutos: Number(d.get('minutos')) || undefined,
      dias: soloDia ? undefined : dias,
    }, alcance)
  }

  const chip = (activo: boolean) =>
    `rounded-full border px-3 py-1.5 text-sm transition-colors ${activo ? 'border-acento bg-acento/15 font-bold' : 'border-linea text-suave hover:border-suave'}`

  return (
    <dialog {...hoja} aria-label={o ? 'Editar actividad' : 'Nueva actividad'} className={claseHoja}>
      <form onSubmit={enviar} className="space-y-4">
        <h2 className="text-xl font-bold">{o ? 'Editar actividad' : 'Nueva actividad'}</h2>
        <input name="titulo" required autoFocus={!o} maxLength={200} defaultValue={(o ?? inicial)?.titulo} aria-label="Título"
          placeholder="¿Qué querés hacer?" className="campo" />

        {esRutina && (
          <fieldset>
            <legend className="mb-2 text-sm text-suave">El cambio vale para</legend>
            <div className="flex gap-2">
              <button type="button" aria-pressed={alcance === 'dia'} onClick={() => setAlcance('dia')} className={chip(alcance === 'dia')}>Solo este día</button>
              <button type="button" aria-pressed={alcance === 'siguientes'} onClick={() => setAlcance('siguientes')} className={chip(alcance === 'siguientes')}>Este y los siguientes</button>
            </div>
          </fieldset>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="col-span-2 text-sm text-suave">{dias.length && !soloDia ? 'Empieza el' : esRutina ? 'Día' : 'Día (vacío: queda en la bandeja)'}
            <input name="fecha" type="date" required={esRutina} defaultValue={fecha} className="campo mt-1 text-texto" />
          </label>
          <label className="text-sm text-suave">Hora (opcional)
            <input name="hora" type="time" defaultValue={(o ?? inicial)?.hora} className="campo mt-1 text-texto" />
          </label>
          <label className="text-sm text-suave">Minutos (opcional)
            <input name="minutos" type="number" inputMode="numeric" min="1" max="1440" defaultValue={(o ?? inicial)?.minutos} className="campo mt-1 text-texto" />
          </label>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm text-suave">Categoría</legend>
          <div className="flex flex-wrap gap-2">
            {categorias.map(c => (
              <button key={c.id} type="button" aria-pressed={categoria === c.id} className={chip(categoria === c.id)}
                onClick={() => setCategoria(categoria === c.id ? undefined : c.id)}>
                <span className="mr-1.5 inline-block size-2.5 rounded-full" style={{ background: c.color }} />{c.nombre}
              </button>
            ))}
          </div>
        </fieldset>

        <button type="button" aria-pressed={prioridad === 'alta'} onClick={() => setPrioridad(prioridad ? undefined : 'alta')} className={chip(prioridad === 'alta')}>⚡ Alta prioridad</button>
        <details>
          <summary className="cursor-pointer py-1 text-sm text-suave">🔔 Avisos: <span className="text-texto">{textoAvisos(avisos ?? avisosDeSiempre)}</span></summary>
          <div className="mt-3">
            <ElegirAvisos valor={avisos ?? avisosDeSiempre} elegir={setAvisos} />
            {avisos && <button type="button" onClick={() => setAvisos(undefined)} className="mt-3 text-sm font-bold text-acento">Volver a los de siempre</button>}
            <p className="mt-2 text-sm text-suave">Hace falta que la actividad tenga hora.</p>
          </div>
        </details>
        <label className="block text-sm text-suave">Enlace (opcional)
          <input name="enlace" type="url" pattern="https?://.+" maxLength={500} defaultValue={(o ?? inicial)?.enlace} placeholder="https://meet.google.com/…" className="campo mt-1 text-texto" />
        </label>

        {!soloDia && (
          <fieldset>
            <legend className="mb-2 text-sm text-suave">Se repite (opcional)</legend>
            <div className="flex justify-between gap-1">
              {semana.map(([n, letra, nombre]) => (
                <button key={n} type="button" aria-label={nombre} aria-pressed={dias.includes(n)}
                  onClick={() => setDias(dias.includes(n) ? dias.filter(x => x !== n) : [...dias, n])}
                  className={`size-10 rounded-full border font-bold transition-colors ${dias.includes(n) ? 'border-acento bg-acento text-fondo' : 'border-linea text-suave'}`}>
                  {letra}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div className="sticky -bottom-5 -mx-5 -mb-5 flex gap-2 border-t border-linea bg-panel px-5 py-3">
          {o && <button type="button" onClick={() => borrar(alcance)} className="boton">Borrar</button>}
          <button type="button" onClick={() => void salir()} className="boton ml-auto">Cancelar</button>
          <button className="boton-fuerte">Guardar</button>
        </div>
      </form>
    </dialog>
  )
}
