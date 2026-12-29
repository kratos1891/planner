import { useRef } from 'react'
import { largoPaso, maximoPasos, type Paso } from './datos'
import { Icono } from './iconos'

type Props = { pasos: Paso[]; cambiar: (p: Paso[]) => void; conTilde: boolean }

/** Los pasos de una tarea. Siempre hay un renglón libre al final: se escribe y con Enter sigue el próximo. */
export default function Pasos({ pasos, cambiar, conTilde }: Props) {
  const lista = useRef<HTMLUListElement>(null)
  const renglones = pasos.length < maximoPasos ? [...pasos, { texto: '' }] : pasos
  const enfocar = (i: number) => setTimeout(() => lista.current?.querySelectorAll<HTMLInputElement>('input[type=text]')[i]?.focus())
  const escribir = (i: number, texto: string) => cambiar(i < pasos.length ? pasos.map((p, n) => n === i ? { ...p, texto } : p) : [...pasos, { texto }])
  const quitar = (i: number) => cambiar(pasos.filter((_, n) => n !== i))
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-suave">Pasos (opcional)</legend>
      <ul ref={lista} className="space-y-1.5">
        {renglones.map((p, i) => {
          const libre = i === pasos.length
          return (
            <li key={i} className="flex items-center gap-2">
              {conTilde && <input type="checkbox" checked={!!p.hecho} disabled={libre} aria-label={`Hecho: ${p.texto || `paso ${i + 1}`}`} className="size-5 shrink-0 accent-acento disabled:opacity-30"
                onChange={() => cambiar(pasos.map((x, n) => n !== i ? x : x.hecho ? { texto: x.texto } : { ...x, hecho: true }))} />}
              <input type="text" value={p.texto} maxLength={largoPaso} enterKeyHint="next" autoComplete="off" aria-label={libre ? 'Agregar un paso' : `Paso ${i + 1}`} placeholder={libre ? 'Agregar un paso' : ''}
                onChange={e => escribir(i, e.target.value)}
                onKeyDown={e => {
                  if (e.nativeEvent.isComposing) return
                  if (e.key === 'Enter') { e.preventDefault(); if (!libre) enfocar(i + 1) }
                  if (e.key === 'Backspace' && !p.texto && i > 0) { e.preventDefault(); if (!libre) quitar(i); enfocar(i - 1) }
                }}
                onPaste={e => {
                  // Una lista pegada, de una nota o de un mensaje, queda en un paso por renglón
                  const varios = e.clipboardData.getData('text').split(/\r?\n/).map(t => t.replace(/^\s*(?:[-*•·]|\d+[.)]|\[[ x]?\])\s*/i, '').trim().slice(0, largoPaso)).filter(Boolean)
                  if (varios.length < 2) return
                  e.preventDefault()
                  cambiar([...pasos.slice(0, i), ...(p.texto ? [p] : []), ...varios.map(texto => ({ texto })), ...pasos.slice(i + 1)].slice(0, maximoPasos))
                }}
                className={`campo py-2 ${p.hecho ? 'text-suave line-through' : ''}`} />
              <button type="button" onClick={() => quitar(i)} disabled={libre} aria-label={`Quitar ${p.texto || 'el paso'}`} className="grid size-9 shrink-0 place-items-center rounded-lg text-suave hover:text-texto disabled:invisible"><Icono de="cruz" className="size-4" /></button>
            </li>
          )
        })}
      </ul>
    </fieldset>
  )
}

/** Lo que se guarda: sin renglones vacíos. */
export const sinVacios = (pasos: Paso[]) => {
  const llenos = pasos.flatMap(({ texto, hecho }): Paso[] => texto.trim() ? [{ texto: texto.trim(), ...(hecho && { hecho }) }] : [])
  return llenos.length ? llenos : undefined
}
