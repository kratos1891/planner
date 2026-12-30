import { useState } from 'react'
import type { EnMenu } from './apartados'
import type { Pantalla } from './datos'
import { Icono, IconoApartado } from './iconos'
import { claseHoja, useHoja } from './useHoja'
import { useMovil } from './useMovil'

type Props = {
  menu: EnMenu[]
  vista: Pantalla
  ir: (v: Pantalla) => void
  personalizar: () => void
  nueva: () => void
  buscar: () => void
  hablar: () => void
  ayuda: () => void
  novedades: boolean // hay pasos del tutorial que no vio
  pie?: { texto: string; bien: boolean }
  cuentas: Partial<Record<Pantalla, number>> // lo que falta hacer en cada pantalla
}

/** Cuántos entran cómodos abajo en el celular. Si hay más, el último lugar es “Más”. */
const lugares = 6
const conColor: Pantalla[] = ['hoy', 'semana', 'bandeja']

/** Barra lateral en PC, barra inferior en celular. La marca se desliza hasta la pantalla elegida. */
export default function Navegacion({ menu, vista, ir, personalizar, nueva, buscar, hablar, ayuda, novedades, pie, cuentas }: Props) {
  const movil = useMovil()
  const [mas, setMas] = useState(false)
  const entran = movil && menu.length > lugares ? menu.slice(0, lugares - 1) : menu, resto = menu.slice(entran.length)
  const enMas = resto.some(a => a.id === vista), i = enMas ? entran.length : entran.findIndex(a => a.id === vista)
  const suave = !conColor.includes(vista)
  const cuenta = (n: number, elegido: boolean) => n > 0 && (
    <span className={`absolute top-0.5 left-[calc(50%+0.4rem)] min-w-4 rounded-full px-1 text-center font-bold md:static md:ml-auto md:min-w-6 md:py-0.5 md:text-xs ${elegido ? 'bg-white text-[#24408f] max-md:bg-marca max-md:text-white' : 'bg-linea text-texto'}`}>
      <span className="sr-only">, faltan </span>{n > 99 ? '99+' : n}
    </span>
  )
  const boton = (elegido: boolean) => `relative flex min-h-13 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl text-[0.65rem] md:min-h-10 md:flex-row md:justify-start md:gap-2.5 md:px-3 md:text-sm ${elegido ? `max-md:text-acento ${suave ? 'md:font-medium md:text-texto' : 'md:font-bold md:text-white'}` : 'text-suave hover:text-texto'}`
  const icono = (elegido: boolean) => `size-5.5 md:size-4.5 ${elegido ? 'max-md:fill-acento/25' : ''}`
  return (
    <nav style={{ '--i': i, '--n': entran.length + (resto.length ? 1 : 0) } as React.CSSProperties}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-linea bg-[color-mix(in_oklab,var(--color-panel)_92%,transparent)] px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] backdrop-blur-md md:sticky md:top-0 md:flex md:h-dvh md:w-56 md:shrink-0 md:flex-col md:border-t-0 md:border-r md:bg-panel/45 md:p-0">
      <div className="md:flex md:min-h-0 md:flex-col md:p-3.5">
        <p className="mt-1 mb-5 hidden items-center gap-2 pl-1 text-xl font-bold md:flex">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" className="w-9" />Planner
          <span className="ml-auto rounded-full border border-linea bg-panel px-2 py-0.5 text-xs font-medium text-suave">v1.5</span>
        </p>
        <button data-guia="nueva" onClick={nueva} className="boton-fuerte mb-2 hidden w-full shrink-0 items-center gap-2 px-3 text-sm md:flex">
          <span aria-hidden="true" className="text-xl leading-none font-normal">+</span>Nueva actividad <kbd className="ml-auto rounded-md bg-white/20 px-1.5 py-0.5 font-sans text-xs">N</kbd>
        </button>
        <button data-guia="buscar" onClick={buscar} className="mb-4 hidden w-full shrink-0 items-center gap-2.5 rounded-xl border border-linea bg-ficha/60 px-3 py-2 text-sm text-suave hover:border-suave hover:text-texto md:flex">
          <Icono de="lupa" className="size-4.5" />Buscar <kbd className="ml-auto rounded-md border border-linea px-1.5 py-0.5 font-sans text-xs whitespace-nowrap">Ctrl K</kbd>
        </button>
        <div data-guia="menu" className="relative grid auto-rows-fr max-md:grid-cols-[repeat(var(--n),minmax(0,1fr))] md:min-h-0 md:overflow-y-auto [scrollbar-width:thin]">
          {i >= 0 && <span aria-hidden="true" className={`${suave ? 'md:bg-ficha' : 'md:bg-marca'} absolute top-0 left-0 h-full w-[calc(100%/var(--n))] translate-x-[calc(var(--i)*100%)] rounded-xl max-md:h-0.5 max-md:rounded-none max-md:bg-acento transition-[transform,background-color] duration-300 ease-out md:h-[calc(100%/var(--n))] md:w-full md:translate-x-0 md:translate-y-[calc(var(--i)*100%)]`} />}
          {entran.map(a => {
            const elegido = vista === a.id
            return (
              <button key={a.id} onClick={() => ir(a.id)} aria-current={elegido ? 'page' : undefined} className={boton(elegido)}>
                <IconoApartado a={a} className={icono(elegido)} />
                <span className="max-w-full truncate max-md:px-0.5 md:hidden">{a.nombre}</span>
                <span className={`hidden min-w-0 truncate text-left md:inline ${a.largo.length > 14 ? 'text-[0.82rem]' : ''}`}>{a.largo}</span>
                {cuenta(cuentas[a.id] ?? 0, elegido)}
              </button>
            )
          })}
          {resto.length > 0 && (
            <button data-guia="mas" onClick={() => setMas(true)} aria-haspopup="dialog" aria-current={enMas ? 'page' : undefined} className={boton(enMas)}>
              <Icono de="puntos" className="size-5.5" /><span>Más</span>
            </button>
          )}
        </div>
      </div>
      {mas && <Mas resto={resto} vista={vista} ir={ir} personalizar={personalizar} cerrar={() => setMas(false)} />}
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

/** En el celular, lo que no entró en la barra. */
function Mas({ resto, vista, ir, personalizar, cerrar }: Pick<Props, 'vista' | 'ir' | 'personalizar'> & { resto: EnMenu[]; cerrar: () => void }) {
  const { hoja, salir } = useHoja(cerrar)
  return (
    <dialog {...hoja} aria-label="Más apartados" className={claseHoja}>
      <h2 className="text-lg font-bold">Más apartados</h2>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {resto.map(a => (
          <li key={a.id}>
            <button onClick={() => { ir(a.id); void salir() }} aria-current={vista === a.id ? 'page' : undefined}
              className={`flex h-full min-h-22 w-full flex-col items-center justify-center gap-1.5 rounded-2xl border bg-ficha px-1.5 py-2 text-sm ${vista === a.id ? 'border-acento text-acento' : 'border-linea'}`}>
              <IconoApartado a={a} className="size-7 text-2xl" /><span className="max-w-full text-center leading-tight break-words">{a.nombre}</span>
            </button>
          </li>
        ))}
      </ul>
      <button onClick={() => { personalizar(); void salir() }} className="boton mt-4 flex w-full items-center justify-center gap-2"><Icono de="ajustes" className="size-4.5" />Personalizar el menú</button>
      <button onClick={() => void salir()} className="mt-2 w-full py-2.5 text-sm text-suave">Cerrar</button>
    </dialog>
  )
}

export const Microfono = () => (
  <svg viewBox="0 0 24 24" className="relative size-5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></svg>
)
