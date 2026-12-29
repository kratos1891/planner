import { sinMovimiento } from './movimiento'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Alcance, Categoria, Datos, Ocurrencia } from './datos'

const semana = [[1, 'L', 'lunes'], [2, 'M', 'martes'], [3, 'X', 'miércoles'], [4, 'J', 'jueves'], [5, 'V', 'viernes'], [6, 'S', 'sábado'], [0, 'D', 'domingo']] as const

type Props = {
  o?: Ocurrencia // sin ocurrencia = actividad nueva
  fecha: string
  categorias: Categoria[]
  guardar: (d: Datos, alcance: Alcance) => void
  borrar: (alcance: Alcance) => void
  cerrar: () => void
}

export default function Editor({ o, fecha, categorias, guardar, borrar, cerrar }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [categoria, setCategoria] = useState(o?.categoria)
  const [dias, setDias] = useState<number[]>(o?.actividad.dias ?? [])
  const [alcance, setAlcance] = useState<Alcance>('dia')
  const esRutina = !!o?.actividad.dias
  const soloDia = esRutina && alcance === 'dia'

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])

  const salir = async () => {
    if (!sinMovimiento()) {
      await ref.current?.animate({ opacity: 0, transform: 'translateY(30px) scale(.97)' }, { duration: 140, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {})
    }
    cerrar()
  }

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const titulo = String(d.get('titulo')).trim()
    if (!titulo) return
    guardar({
      titulo,
      categoria,
      fecha: String(d.get('fecha')),
      hora: String(d.get('hora')) || undefined,
      minutos: Number(d.get('minutos')) || undefined,
      dias: soloDia ? undefined : dias,
    }, alcance)
  }

  const chip = (activo: boolean) =>
    `rounded-full border px-3 py-1.5 text-sm transition-colors ${activo ? 'border-acento bg-acento/15 font-bold' : 'border-linea text-suave hover:border-suave'}`

  return (
    <dialog ref={ref} onClose={cerrar} onCancel={e => { e.preventDefault(); void salir() }} aria-label={o ? 'Editar actividad' : 'Nueva actividad'}
      className="hoja mx-auto mt-auto mb-4 md:mb-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl border border-linea bg-panel p-5 text-texto shadow-2xl backdrop:bg-black/60">
      <form onSubmit={enviar} className="space-y-4">
        <h2 className="text-xl font-bold">{o ? 'Editar actividad' : 'Nueva actividad'}</h2>
        <input name="titulo" required autoFocus={!o} maxLength={200} defaultValue={o?.titulo} aria-label="Título"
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
          <label className="col-span-2 text-sm text-suave">{dias.length && !soloDia ? 'Empieza el' : 'Día'}
            <input name="fecha" type="date" required defaultValue={fecha} className="campo mt-1 text-texto" />
          </label>
          <label className="text-sm text-suave">Hora (opcional)
            <input name="hora" type="time" defaultValue={o?.hora} className="campo mt-1 text-texto" />
          </label>
          <label className="text-sm text-suave">Minutos (opcional)
            <input name="minutos" type="number" inputMode="numeric" min="1" max="1440" defaultValue={o?.minutos} className="campo mt-1 text-texto" />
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

        <div className="flex gap-2 pt-1">
          {o && <button type="button" onClick={() => borrar(alcance)} className="boton">Borrar</button>}
          <button type="button" onClick={() => void salir()} className="boton ml-auto">Cancelar</button>
          <button className="boton-fuerte">Guardar</button>
        </div>
      </form>
    </dialog>
  )
}
