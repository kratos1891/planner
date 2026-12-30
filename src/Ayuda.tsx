import { useEffect, useRef } from 'react'
import { useMovil } from './useMovil'
import { edicion, pasosDe, temas } from './guia'
import type { Pantalla, Planner } from './datos'
import { claseHoja, useHoja } from './useHoja'

const atajos = [['N', 'Agregar algo'], ['Ctrl K', 'Buscar'], ['V', 'Hablarle al planner'], ['?', 'Abrir esta ayuda'], ['Esc', 'Cerrar lo que esté abierto']]

type Props = { plan: Planner; bienvenida: boolean; visto: number; vista: Pantalla; empezar: (tema?: string) => void; cerrar: () => void }

export default function Ayuda({ plan, bienvenida, visto, vista, empezar, cerrar }: Props) {
  const { hoja, salir } = useHoja(cerrar)
  const movil = useMovil()
  const nuevos = !bienvenida && visto < edicion ? pasosDe(movil, 'nuevo', visto, plan).length : 0
  const primero = useRef<HTMLButtonElement>(null)
  useEffect(() => primero.current?.focus(), []) // si no, el foco queda en la cruz
  return (
    <dialog {...hoja} aria-label="Ayuda" className={claseHoja}>
      <div className="flex items-start gap-3">
        <div className="mr-auto"><h2 className="text-xl font-bold">{bienvenida ? '¿Te muestro cómo se usa?' : 'Ayuda'}</h2>
          <p className="mt-1 text-sm text-suave">{bienvenida ? 'Hay un recorrido guiado por todas las funciones. Podés hacerlo ahora o cuando quieras.' : 'Elegí un tema o hacé el recorrido entero.'}</p></div>
        <button onClick={() => void salir()} aria-label="Cerrar ayuda" className="-mt-1.5 -mr-2 grid size-11 shrink-0 place-items-center text-2xl text-suave hover:text-texto">×</button>
      </div>
      {nuevos > 0 && <button ref={primero} onClick={() => empezar('nuevo')} className="boton-fuerte mt-4 w-full py-3">Ver lo nuevo <span className="font-normal opacity-85">· {nuevos} {nuevos === 1 ? 'paso' : 'pasos'}</span></button>}
      <button ref={nuevos ? undefined : primero} onClick={() => empezar()} className={`${nuevos ? 'boton mt-2.5' : 'boton-fuerte mt-4'} w-full py-3`}>Recorrido completo <span className="font-normal opacity-85">· {pasosDe(movil, undefined, 0, plan).length} pasos</span></button>
      <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {temas.filter(t => pasosDe(movil, t.id, 0, plan).length).map(t => {
          const aca = !bienvenida && t.id === vista
          return (
            <li key={t.id}>
              <button onClick={() => empezar(t.id)} className={`flex h-full w-full items-center gap-3 rounded-xl border bg-ficha px-3 py-2.5 text-left hover:border-acento ${aca ? 'border-acento' : 'border-linea'}`}>
                <span aria-hidden="true" className="text-xl">{t.icono}</span>
                <span className="min-w-0"><b className="block text-sm">{t.nombre}</b><span className="block text-xs text-suave">{aca ? 'Estás en esta pantalla' : t.resumen}</span></span>
              </button>
            </li>
          )
        })}
      </ul>
      <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm max-md:hidden">
        {atajos.map(([k, t]) => <div key={k} className="contents"><dt><kbd className="inline-block min-w-7 rounded-md border border-linea bg-ficha px-1.5 text-center font-sans">{k}</kbd></dt><dd className="text-suave">{t}</dd></div>)}
      </dl>
      {bienvenida && <button onClick={() => void salir()} className="mt-4 w-full py-2 text-sm text-suave">Ahora no</button>}
    </dialog>
  )
}
