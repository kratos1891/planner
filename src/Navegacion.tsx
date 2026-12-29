import type { ReactNode } from 'react'

export const vistas = ['hoy', 'calendario', 'progreso', 'perfil'] as const
export type Vista = (typeof vistas)[number]

const iconos: Record<Vista, ReactNode> = {
  hoy: <><path d="M4 6h16M4 12h9M4 18h6" /><path d="m14 17 2.5 2.5L21 14" /></>,
  calendario: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  progreso: <path d="M5 20v-7M12 20V4M19 20v-11" />,
  perfil: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c.8-4 3.7-6 7.5-6s6.7 2 7.5 6" /></>,
}

type Props = { vista: Vista; ir: (v: Vista) => void; nueva: () => void; pie?: string }

/** Barra lateral en PC, barra inferior en celular. La marca se desliza hasta la pantalla elegida. */
export default function Navegacion({ vista, ir, nueva, pie }: Props) {
  return (
    <nav style={{ '--i': vistas.indexOf(vista) } as React.CSSProperties}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-linea bg-fondo/90 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:sticky md:top-0 md:flex md:h-dvh md:w-56 md:shrink-0 md:flex-col md:border-t-0 md:border-r md:p-4">
      <button onClick={nueva} className="boton-fuerte mb-4 hidden justify-between md:flex">
        Nueva actividad <kbd className="font-sans opacity-70">Q</kbd>
      </button>
      <div className="relative grid grid-cols-4 md:grid-cols-1">
        <span aria-hidden="true" className="absolute top-0 left-0 h-full w-1/4 translate-x-[calc(var(--i)*100%)] rounded-2xl bg-acento/15 transition-transform duration-300 ease-out md:h-1/4 md:w-full md:translate-x-0 md:translate-y-[calc(var(--i)*100%)]" />
        {vistas.map(v => (
          <button key={v} onClick={() => ir(v)} aria-current={vista === v ? 'page' : undefined}
            className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs capitalize md:flex-row md:justify-start md:gap-3 md:px-4 md:text-base ${vista === v ? 'font-bold text-acento' : 'text-suave hover:text-texto'}`}>
            <svg viewBox="0 0 24 24" className="size-5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconos[v]}</svg>
            {v}
          </button>
        ))}
      </div>
      {pie && <p className="mt-auto hidden px-4 text-sm text-suave md:block">{pie}</p>}
    </nav>
  )
}
