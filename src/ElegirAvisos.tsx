import { useState } from 'react'
import { avisosPosibles, textoAviso } from './avisos'

type Props = { valor: number[]; elegir: (v: number[]) => void }
const unidades = [[1, 'minutos'], [60, 'horas'], [1440, 'días']] as const
const maximo = 10080 // una semana, lo que mira la base

/** Cuánto antes avisar: los habituales a un toque, y cualquier otro escribiéndolo. */
export default function ElegirAvisos({ valor, elegir }: Props) {
  const [otro, setOtro] = useState(false)
  const [n, setN] = useState('')
  const [unidad, setUnidad] = useState(1)
  const todos = [...new Set([...avisosPosibles, ...valor])].sort((a, b) => b - a)
  const minutos = Number(n) * unidad
  const vale = Number.isInteger(minutos) && minutos > 0 && minutos <= maximo
  const agregar = () => {
    if (!vale) return
    elegir([...new Set([...valor, minutos])])
    setN('')
    setOtro(false)
  }
  const chip = (activo: boolean) => `min-h-10 rounded-full border px-3.5 text-sm transition-colors ${activo ? 'border-acento bg-acento/15 font-bold' : 'border-linea text-suave hover:border-suave'}`
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {todos.map(m => (
          <button key={m} type="button" aria-pressed={valor.includes(m)} className={chip(valor.includes(m))}
            onClick={() => elegir(valor.includes(m) ? valor.filter(x => x !== m) : [...valor, m])}>{textoAviso(m)}{m > 0 && <span className="sr-only"> antes</span>}</button>
        ))}
        <button type="button" aria-expanded={otro} onClick={() => setOtro(!otro)} className={chip(false)}>Otro…</button>
      </div>
      {otro && (
        <div className="entra mt-3 flex items-center gap-2">
          <input type="number" inputMode="numeric" min="1" autoFocus value={n} onChange={e => setN(e.target.value)} aria-label="Cuánto antes" placeholder="45"
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); agregar() } }} className="campo w-24" />
          <select value={unidad} onChange={e => setUnidad(Number(e.target.value))} aria-label="Unidad" className="campo flex-1">
            {unidades.map(([v, t]) => <option key={v} value={v}>{t} antes</option>)}
          </select>
          <button type="button" disabled={!vale} onClick={agregar} className="boton-fuerte">Sumar</button>
        </div>
      )}
      {otro && minutos > maximo && <p role="alert" className="mt-2 text-sm">Hasta una semana antes.</p>}
    </>
  )
}
