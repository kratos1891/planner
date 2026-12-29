import { seRepite, textoMinutos, type Categoria, type Ocurrencia } from './datos'

type Props = {
  o: Ocurrencia
  categorias: Categoria[]
  alternar: () => void
  abrir: () => void
  enfocar?: () => void
}

export default function Fila({ o, categorias, alternar, abrir, enfocar }: Props) {
  const c = categorias.find(x => x.id === o.categoria)
  const hecha = o.estado === 'hecha'
  const detalle = [
    c?.nombre,
    o.minutos && textoMinutos(o.minutos),
    seRepite(o.actividad) && 'se repite',
    o.estado === 'sin-hacer' && 'sin hacer',
  ].filter(Boolean).join(' · ')
  return (
    <div style={{ viewTransitionName: `f-${o.actividad.id}-${o.fecha}` }} className="flex min-h-15 min-w-0 flex-1 items-center rounded-2xl border border-linea bg-panel transition-colors hover:border-suave">
      <span className="ml-1.5 h-9 w-1 shrink-0 rounded-full" style={{ background: c?.color ?? 'var(--color-linea)' }} />
      <button role="checkbox" aria-checked={hecha} aria-label={`Completar ${o.titulo}`} onClick={alternar}
        className="grid size-12 shrink-0 place-items-center">
        <span key={String(hecha)} className={`relative grid size-6 place-items-center rounded-lg border-2 ${hecha ? 'tilde border-acento bg-acento text-fondo' : 'border-suave'}`}>
          {hecha && (
            <>
              <span className="onda absolute inset-0 rounded-lg border-2 border-acento" />
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path className="trazo" d="m5 12.5 5 5L19 7.5" /></svg>
            </>
          )}
        </span>
      </button>
      <button onClick={abrir} aria-label={`Editar ${o.titulo}`} className="min-w-0 flex-1 self-stretch py-2.5 pr-2 text-left">
        <span className="block break-words"><span className={`tachable ${o.estado ? 'text-suave' : 'font-medium'} ${hecha ? 'tachado' : ''}`}>{o.titulo}</span></span>
        {detalle && <span className="block text-sm text-suave">{detalle}</span>}
      </button>
      {enfocar && !hecha && (
        <button onClick={enfocar} aria-label={`Iniciar temporizador: ${o.titulo}`}
          className="mr-1 grid size-11 shrink-0 place-items-center rounded-xl text-acento hover:bg-fondo">▶</button>
      )}
    </div>
  )
}
