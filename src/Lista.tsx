import { useState } from 'react'
import type { Planner } from './datos'
import { Icono } from './iconos'
import { cambiarRenglon, largoRenglon, partirRenglones, renglonesDe, sacarHechos, sumarRenglones, tildarRenglon } from './listas'

type Props = { plan: Planner; lista: string; nombre: string; ejemplo?: string; cambiar: (f: (p: Planner) => Planner, aviso?: string) => void }

/** Una lista para tildar. Lo tachado baja y se saca junto. */
export default function Lista({ plan, lista, nombre, ejemplo = 'Agregar…', cambiar }: Props) {
  const [texto, setTexto] = useState('')
  const [editando, setEditando] = useState<string>()
  const rs = renglonesDe(plan, lista), hechos = rs.filter(r => r.hecho).length
  return (
    <>
      <form className="mt-2 flex gap-2" onSubmit={e => { e.preventDefault(); cambiar(p => sumarRenglones(p, lista, partirRenglones(texto))); setTexto('') }}>
        <input value={texto} onChange={e => setTexto(e.target.value)} maxLength={600} aria-label={`Agregar a ${nombre}`} placeholder={ejemplo} autoComplete="off" enterKeyHint="done" className="campo py-2" />
        <button aria-label={`Sumar a ${nombre}`} disabled={!texto.trim()} className="boton-fuerte px-4 py-2 text-lg leading-none">+</button>
      </form>
      <ul className="mt-2">
        {rs.map(r => (
          <li key={r.id} className="flex items-start">
            <button role="checkbox" aria-checked={!!r.hecho} aria-label={r.texto} onClick={() => cambiar(p => tildarRenglon(p, r.id))} className="grid size-10 shrink-0 place-items-center">
              <span className={`grid size-5 place-items-center rounded-md border-2 ${r.hecho ? 'border-marca bg-marca text-white' : 'border-suave/70'}`}>{r.hecho && <Icono de="tilde" className="size-3.5" />}</span>
            </button>
            {editando === r.id ? (
              <input autoFocus defaultValue={r.texto} maxLength={largoRenglon} aria-label={`Cambiar ${r.texto}`} className="campo my-0.5 py-1.5" onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
                onBlur={e => { const t = e.target.value; setEditando(undefined); if (t.trim() !== r.texto) cambiar(p => cambiarRenglon(p, r.id, t), t.trim() ? undefined : 'Sacado de la lista') }} />
            ) : <>
              <button onClick={() => setEditando(r.id)} title="Cambiar" className={`min-w-0 flex-1 py-2 text-left break-words ${r.hecho ? 'text-suave line-through' : ''}`}>{r.texto}</button>
              <button aria-label={`Sacar ${r.texto}`} onClick={() => cambiar(p => cambiarRenglon(p, r.id, ''), 'Sacado de la lista')} className="grid size-10 shrink-0 place-items-center text-suave hover:text-texto"><Icono de="cruz" /></button>
            </>}
          </li>
        ))}
      </ul>
      {!rs.length && <p className="mt-2 text-sm text-suave">Está vacía.</p>}
      {hechos > 0 && <button onClick={() => cambiar(p => sacarHechos(p, lista), 'Lista limpia')} className="mt-1 py-1.5 text-sm text-suave underline underline-offset-4 hover:text-texto">Sacar lo tachado ({hechos})</button>}
    </>
  )
}
