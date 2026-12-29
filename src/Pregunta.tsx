import { useState } from 'react'
import { nombreDia, sumarDias, yaEsta, type Ocurrencia, type Planner } from './datos'

type Props = {
  o: Ocurrencia
  plan: Planner
  hoy: string
  destino: string
  pasar: (hora?: string) => void
  dejar: () => void
}

/** Pregunta qué hacer con algo que no se cumplió. Nunca lo mueve sola. */
export default function Pregunta({ o, plan, hoy, destino, pasar, dejar }: Props) {
  const [eligiendo, setEligiendo] = useState(false)
  const [hora, setHora] = useState(o.hora ?? '')
  const cuando = destino === hoy ? 'hoy' : 'mañana'
  const era = o.fecha === hoy ? 'hoy' : o.fecha === sumarDias(hoy, -1) ? 'ayer' : nombreDia(o.fecha, { weekday: 'long', day: 'numeric' })
  return (
    <li className="rounded-2xl border border-linea bg-panel p-4">
      <p className="break-words font-medium">{o.titulo}</p>
      <p className="text-sm text-suave">Era para {era}{o.hora && ` a las ${o.hora}`}</p>
      {eligiendo ? (
        <form className="entra mt-3 space-y-2" onSubmit={e => { e.preventDefault(); pasar(hora || undefined) }}>
          <label className="block text-sm text-suave">¿A qué hora {cuando}? Vacío = sin hora
            <input type="time" autoFocus value={hora} onChange={e => setHora(e.target.value)} className="campo mt-1 text-texto" />
          </label>
          {yaEsta(plan, o, destino, hora || undefined) &&
            <p className="text-sm text-suave">Tu rutina ya la tiene {cuando} {hora ? 'a esa hora' : 'sin hora'}, así que no se duplica.</p>}
          <div className="flex gap-2">
            <button className="boton-fuerte">Pasar a {cuando}</button>
            <button type="button" onClick={() => setEligiendo(false)} className="boton">Volver</button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={() => setEligiendo(true)} className="boton border-acento">Pasar a {cuando}</button>
          <button onClick={dejar} className="boton">Dejar sin hacer</button>
        </div>
      )}
    </li>
  )
}
