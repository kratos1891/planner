import { useEffect, useState } from 'react'
import { Icono } from './iconos'
import type { Categoria, Ocurrencia } from './datos'

export type Modo = 'dia' | 'semana' | 'mes'
export type Filtro = { ocultas: string[]; sinHechas: boolean } // '' en ocultas = lo que no tiene categoría
export const sinFiltro: Filtro = { ocultas: [], sinHechas: false }
export const pasaFiltro = (f: Filtro) => (o: Ocurrencia) => !f.ocultas.includes(o.evento ? 'google' : o.categoria ?? '') && !(f.sinHechas && o.estado === 'hecha')

type Props = { modo: Modo; elegir: (m: Modo) => void; filtro: Filtro; filtrar: (f: Filtro) => void; categorias: Categoria[]; soloFiltro?: boolean; google?: boolean }

/** Día, Semana o Mes, y qué se muestra en cada uno. */
export default function Vistas({ modo, elegir, filtro, filtrar, categorias, soloFiltro, google }: Props) {
  const [abierto, setAbierto] = useState(false)
  const activos = filtro.ocultas.length + Number(filtro.sinHechas)
  useEffect(() => {
    if (!abierto) return
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false) }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [abierto])
  const opcion = 'flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-sm hover:bg-ficha'

  return (
    <div className={`flex items-center gap-2 md:ml-auto ${soloFiltro ? '' : 'max-md:w-full max-md:justify-between'}`}>
      {!soloFiltro && <div role="group" aria-label="Ver por" className="flex rounded-xl border border-linea bg-panel p-0.5 text-sm">
        {([['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']] as const).map(([m, t]) => (
          <button key={m} aria-pressed={modo === m} onClick={() => elegir(m)}
            className={`rounded-lg px-3 py-1.5 md:py-1 ${m === 'dia' ? 'max-md:hidden' : m === 'mes' ? 'max-md:-order-1' : ''} ${modo === m ? 'bg-linea font-bold' : 'text-suave hover:text-texto'}`}>{t}</button>
        ))}
      </div>}
      <div className="relative">
        <button aria-label="Filtros" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}
          className={soloFiltro ? `relative grid size-10 place-items-center ${activos ? 'text-acento' : 'text-suave'}` : `flex items-center gap-2 rounded-xl border bg-panel px-3 py-2 text-sm md:py-1.5 ${activos ? 'border-acento' : 'border-linea text-suave hover:text-texto'}`}>
          {soloFiltro ? <Icono de="ajustes" className="size-5.5" /> : <><Icono de="filtro" />Filtros</>}{activos > 0 && <span className={`rounded-full bg-marca px-1.5 text-xs ${soloFiltro ? 'absolute -top-0.5 -right-0.5' : ''} font-bold text-white`}>{activos}</span>}
        </button>
        {abierto && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setAbierto(false)} />
            <div className="entra absolute top-full right-0 z-50 mt-2 w-60 rounded-2xl border border-linea bg-panel p-2 shadow-2xl">
              {[...categorias, { id: '', nombre: 'Sin categoría', color: 'var(--color-marca)' }, ...(google ? [{ id: 'google', nombre: 'Google Calendar', color: '#5b9bff' }] : [])].map(c => (
                <label key={c.id} className={opcion}>
                  <input type="checkbox" className="size-4 accent-marca" checked={!filtro.ocultas.includes(c.id)}
                    onChange={e => filtrar({ ...filtro, ocultas: e.target.checked ? filtro.ocultas.filter(x => x !== c.id) : [...filtro.ocultas, c.id] })} />
                  <span className="size-2.5 rounded-full" style={{ background: c.color }} />{c.nombre}
                </label>
              ))}
              <label className={`${opcion} mt-1 border-t border-linea`}>
                <input type="checkbox" className="size-4 accent-marca" checked={!filtro.sinHechas} onChange={e => filtrar({ ...filtro, sinHechas: !e.target.checked })} />Mostrar lo ya hecho
              </label>
              {activos > 0 && <button onClick={() => filtrar(sinFiltro)} className="w-full rounded-lg py-2 text-sm text-acento hover:bg-ficha">Mostrar todo</button>}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export const Mover = ({ de, antes, hoy, despues }: { de: string; antes: () => void; hoy: () => void; despues: () => void }) => (
  <div className="flex gap-2 max-md:[&>button]:px-3 max-md:[&>button]:py-1.5">
    <button className="boton px-3.5" aria-label={`${de} anterior`} onClick={antes}>‹</button>
    <button className="boton" onClick={hoy}>Hoy</button>
    <button className="boton px-3.5" aria-label={`${de} siguiente`} onClick={despues}>›</button>
  </div>
)
