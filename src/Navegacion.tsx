import type { ReactNode } from 'react'
import { Icono } from './iconos'

export const vistas = ['hoy', 'semana', 'bandeja', 'calendario', 'progreso', 'perfil'] as const
export type Vista = (typeof vistas)[number]

const iconos: Record<Vista, ReactNode> = {
  hoy: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /><path d="m9 15 2 2 4-4" /></>,
  semana: <><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><path d="M9.2 4.5v15M14.8 4.5v15" /></>,
  bandeja: <><path d="M4 13.5 6.5 5h11L20 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><path d="M4 13.5h4.5l1.5 2.5h4l1.5-2.5H20" /></>,
  calendario: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  progreso: <path d="M5 20v-7M12 20V4M19 20v-11" />,
  perfil: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c.8-4 3.7-6 7.5-6s6.7 2 7.5 6" /></>,
}

const largos: Partial<Record<Vista, string>> = { progreso: 'Progreso & Estadísticas', perfil: 'Perfil & Ajustes' }

type Props = {
  vista: Vista
  ir: (v: Vista) => void
  nueva: () => void
  buscar: () => void
  hablar: () => void
  ayuda: () => void
  novedades: boolean // hay pasos del tutorial que no vio
  pie?: { texto: string; bien: boolean }
  cuentas: Partial<Record<Vista, number>> // lo que falta hacer en cada pantalla
}

/** Barra lateral en PC, barra inferior en celular. La marca se desliza hasta la pantalla elegida. */
export default function Navegacion({ vista, ir, nueva, buscar, hablar, ayuda, novedades, pie, cuentas }: Props) {
  const suave = ['calendario', 'progreso', 'perfil'].includes(vista)
  return (
    <nav style={{ '--i': vistas.indexOf(vista) } as React.CSSProperties}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-linea bg-[color-mix(in_oklab,var(--color-panel)_92%,transparent)] px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] backdrop-blur-md md:sticky md:top-0 md:flex md:h-dvh md:w-56 md:shrink-0 md:flex-col md:border-t-0 md:border-r md:bg-panel/45 md:p-0">
      <div className="md:p-3.5">
        <p className="mt-1 mb-5 hidden items-center gap-2 pl-1 text-xl font-bold md:flex">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" className="w-9" />Planner
          <span className="ml-auto rounded-full border border-linea bg-panel px-2 py-0.5 text-xs font-medium text-suave">v1.4</span>
        </p>
        <button data-guia="nueva" onClick={nueva} className="boton-fuerte mb-2 hidden w-full items-center gap-2 px-3 text-sm md:flex">
          <span aria-hidden="true" className="text-xl leading-none font-normal">+</span>Nueva actividad <kbd className="ml-auto rounded-md bg-white/20 px-1.5 py-0.5 font-sans text-xs">N</kbd>
        </button>
        <button data-guia="buscar" onClick={buscar} className="mb-4 hidden w-full items-center gap-2.5 rounded-xl border border-linea bg-ficha/60 px-3 py-2 text-sm text-suave hover:border-suave hover:text-texto md:flex">
          <Icono de="lupa" className="size-4.5" />Buscar <kbd className="ml-auto rounded-md border border-linea px-1.5 py-0.5 font-sans text-xs whitespace-nowrap">Ctrl K</kbd>
        </button>
        <div data-guia="menu" className="relative grid auto-rows-fr grid-cols-6 md:grid-cols-1">
          <span aria-hidden="true" className={`${suave ? 'md:bg-ficha' : 'md:bg-marca'} absolute top-0 left-0 h-full w-1/6 translate-x-[calc(var(--i)*100%)] rounded-xl max-md:h-0.5 max-md:rounded-none max-md:bg-acento transition-[transform,background-color] duration-300 ease-out md:h-1/6 md:w-full md:translate-x-0 md:translate-y-[calc(var(--i)*100%)]`} />
          {vistas.map(v => {
            const n = cuentas[v] ?? 0
            return (
              <button key={v} onClick={() => ir(v)} aria-current={vista === v ? 'page' : undefined}
                className={`relative flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-xl text-[0.65rem] md:min-h-10 md:flex-row md:justify-start md:gap-2.5 md:px-3 md:text-sm ${vista === v ? `max-md:text-acento ${suave ? 'md:font-medium md:text-texto' : 'md:font-bold md:text-white'}` : 'text-suave hover:text-texto'}`}>
                <svg viewBox="0 0 24 24" className={`size-5.5 shrink-0 md:size-4.5 ${vista === v ? 'max-md:fill-acento/25' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconos[v]}</svg>
                <span className={`capitalize ${largos[v] ? 'md:hidden' : ''}`}>{v}</span>
                {largos[v] && <span className="hidden text-left text-[0.82rem] whitespace-nowrap md:inline">{largos[v]}</span>}
                {n > 0 && (
                  <span className={`absolute top-0.5 left-[calc(50%+0.4rem)] min-w-4 rounded-full px-1 text-center font-bold md:static md:ml-auto md:min-w-6 md:py-0.5 md:text-xs ${vista === v ? 'bg-white text-[#24408f] max-md:bg-marca max-md:text-white' : 'bg-linea text-texto'}`}>
                    <span className="sr-only">, faltan </span>{n > 99 ? '99+' : n}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
      <button onClick={hablar} aria-label="Hablarle al planner" title="Hablar (V)"
        className="mx-auto mt-auto mb-4 hidden size-12 place-items-center rounded-full border border-marca text-acento shadow-[0_0_18px_-4px_var(--color-marca)] hover:bg-marca/20 md:grid"><Microfono /></button>
      <button data-guia="ayuda" onClick={ayuda} title="Ayuda (?)" className="mx-3.5 mb-3 hidden min-h-9 items-center gap-2.5 rounded-xl px-3 text-sm text-suave hover:bg-ficha hover:text-texto md:flex">
        <span aria-hidden="true" className="grid size-4.5 place-items-center rounded-full border-2 border-current text-[0.65rem] font-bold">?</span>Ayuda y tutorial
        {novedades && <span className="ml-auto size-2.5 rounded-full bg-acento"><span className="sr-only">, hay novedades</span></span>}
      </button>
      {pie && (
        <p className="hidden items-center gap-2 border-t border-linea px-4 py-3.5 text-xs text-suave md:flex">
          <span aria-hidden="true" className={`grid size-4 shrink-0 place-items-center rounded-full text-[0.6rem] font-bold text-[#08160f] ${pie.bien ? 'bg-[#3fc380]' : 'bg-[#e8b84a]'}`}>{pie.bien ? '✓' : '…'}</span>{pie.texto}
        </p>
      )}
    </nav>
  )
}

export const Microfono = () => (
  <svg viewBox="0 0 24 24" className="relative size-5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></svg>
)
