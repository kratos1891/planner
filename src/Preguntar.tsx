import type { FormEvent } from 'react'
import { Microfono } from './Navegacion'

type Props = { preguntar: (texto: string) => void; hablar: () => void; className?: string }

export default function Preguntar({ preguntar, hablar, className = '' }: Props) {
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const campo = e.currentTarget.elements.namedItem('pregunta') as HTMLInputElement
    if (!campo.value.trim()) return
    preguntar(campo.value.trim())
    campo.value = ''
  }
  return (
    <form onSubmit={enviar} className={`pregunta flex shrink-0 items-center gap-2 rounded-full pl-4 max-md:hidden ${className}`}>
      <svg viewBox="0 0 24 24" className="size-4.5 shrink-0 text-suave" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11.5a7.500 7.500 0 0 1-11 6.700L4 19.500l1.400-4.500A7.500 7.500 0 1 1 20 11.500z" /><path d="M9 11.500h.01M12.500 11.500h.01M16 11.500h.01" /></svg>
      <input name="pregunta" aria-label="Preguntar a Planner AI" placeholder="Preguntar a Planner AI…" autoComplete="off" maxLength={300} className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none" />
      <button type="button" onClick={hablar} aria-label="Preguntar con la voz" className="grid size-10 place-items-center rounded-full text-suave hover:text-acento"><Microfono /></button>
    </form>
  )
}
