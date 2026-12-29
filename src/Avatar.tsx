import { useState } from 'react'
import type { Perfil } from './perfil'

type Props = { perfil: Perfil; nombre: string; foto?: string; className?: string }

export default function Avatar({ perfil, nombre, foto, className = 'size-12 text-xl' }: Props) {
  const [rota, setRota] = useState('')
  const a = perfil.avatar
  const src = a.tipo === 'foto' ? a.valor : a.tipo === 'google' ? foto : undefined
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-acento/20 font-bold text-acento ${className}`}>
      {src && src !== rota
        ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setRota(src)} className="size-full object-cover" />
        : a.tipo === 'emoji' ? a.valor : (nombre.trim()[0] ?? '✦').toUpperCase()}
    </span>
  )
}
