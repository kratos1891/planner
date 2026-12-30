import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useMovil } from './useMovil'
import { pasosDe } from './guia'
import type { Pantalla, Planner } from './datos'
import type { Seccion } from './PantallaPerfil'

type Caja = { x: number; y: number; ancho: number; alto: number }
type Props = { plan: Planner; tema?: string; inicio?: string; visto: number; ir: (v: Pantalla) => void; setSeccion: (s: Seccion) => void; cerrar: () => void; temas: () => void }

const aire = 8, borde = 12

const buscar = (en: string[] = []) => {
  for (const s of en) for (const e of Array.from(document.querySelectorAll<HTMLElement>(s))) if (e.getClientRects().length) return e
}

/** Oscurece todo menos lo que se explica. Es un <dialog>, así que lo de atrás no se puede tocar por error. */
export default function Recorrido({ plan, tema, inicio, visto, ir, setSeccion, cerrar, temas }: Props) {
  const movil = useMovil()
  const pasos = pasosDe(movil, tema, visto, plan)
  const [i, setI] = useState(() => Math.max(0, pasos.findIndex(p => p.titulo === inicio)))
  const [caja, setCaja] = useState<Caja>()
  const [lugar, setLugar] = useState<{ left: number; top: number }>()
  const hoja = useRef<HTMLDialogElement>(null)
  const cartel = useRef<HTMLDivElement>(null)
  const siguiente = useRef<HTMLButtonElement>(null)
  const n = Math.min(i, pasos.length - 1), paso = pasos[n], ultimo = n === pasos.length - 1

  useLayoutEffect(() => { if (!hoja.current?.open) hoja.current?.showModal(); siguiente.current?.focus() }, [])

  // Con lugar de sobra abajo, lo último de una pantalla también puede subir y quedar por encima del cartel
  useLayoutEffect(() => {
    if (!movil) return
    const e = document.body.style, previo = e.paddingBottom
    e.paddingBottom = '70vh'
    return () => { e.paddingBottom = previo }
  }, [movil])

  // La pantalla puede estar cambiando o animándose: se sigue al elemento cuadro a cuadro
  useEffect(() => {
    if (paso.seccion) setSeccion(paso.seccion)
    if (paso.vista) ir(paso.vista)
    let cuadro = 0, previo = '', centrado: HTMLElement | undefined, hasta = 0
    const seguir = () => {
      cuadro = requestAnimationFrame(seguir)
      const e = buscar(paso.en)
      if (e && e !== centrado) { centrado = e; hasta = Date.now() + 900 }
      // Un rato más, por si lo de arriba todavía está cargando y lo corre
      if (e && Date.now() < hasta) {
        // Lo que está fijo en la pantalla no necesita desplazarse
        // Al medio, salvo que ahí no quede lugar para el cartel: entonces arriba, con el cartel debajo
        const arriba = (innerHeight - e.offsetHeight) / 2 < cartel.current!.offsetHeight + aire + 2 * borde
        e.scrollIntoView({ block: arriba ? 'start' : 'center', behavior: 'instant' })
        if (arriba) document.scrollingElement!.scrollTop -= aire + borde
      }
      const r = e?.getBoundingClientRect()
      const x = r && Math.max(4, r.left - aire), y = r && Math.max(4, r.top - aire)
      const c = r && { x: x!, y: y!, ancho: Math.min(innerWidth - 4, r.right + aire) - x!, alto: Math.min(innerHeight - 4, r.bottom + aire) - y! }
      const ahora = JSON.stringify([c, innerWidth, innerHeight])
      if (ahora !== previo) { previo = ahora; setCaja(c && c.alto > 0 && c.ancho > 0 ? c : undefined) }
    }
    seguir()
    return () => cancelAnimationFrame(cuadro)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, tema, movil])

  // El cartel va donde entre sin tapar lo señalado; si es muy grande, encima y abajo
  useLayoutEffect(() => {
    const { offsetWidth: w, offsetHeight: h } = cartel.current!
    const tope = innerHeight - h - borde, fin = innerWidth - w - borde
    const centrar = (v: number, max: number) => Math.max(borde, Math.min(max, v))
    if (!caja) return setLugar({ left: (innerWidth - w) / 2, top: (innerHeight - h) / 2 })
    const { x, y, ancho, alto } = caja
    const enX = centrar(x + ancho / 2 - w / 2, fin), enY = centrar(y + alto / 2 - h / 2, tope)
    setLugar(
      y + alto + borde <= tope ? { left: enX, top: y + alto + borde }
        : y - h - borde >= borde ? { left: enX, top: y - h - borde }
          : x + ancho + borde <= fin ? { left: x + ancho + borde, top: enY }
            : x - w - borde >= borde ? { left: x - w - borde, top: enY }
              : { left: enX, top: tope })
  }, [caja, n])

  const mover = (d: number) => {
    if (d > 0 && ultimo) return cerrar()
    setI(Math.max(0, n + d))
    siguiente.current?.focus()
  }

  return (
    <dialog ref={hoja} aria-label="Recorrido guiado" onCancel={e => { e.preventDefault(); cerrar() }} onClose={cerrar}
      onKeyDown={e => { if (e.key === 'ArrowRight') mover(1); if (e.key === 'ArrowLeft') mover(-1) }}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-transparent text-texto backdrop:bg-transparent">
      <div aria-hidden="true" className={`foco pointer-events-none fixed rounded-2xl ${caja ? 'border-2 border-acento' : ''}`}
        style={caja ? { left: caja.x, top: caja.y, width: caja.ancho, height: caja.alto } : { left: '50%', top: '50%', width: 0, height: 0 }} />
      <div ref={cartel} className="foco-cartel fixed w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl border border-acento bg-panel p-4 shadow-2xl" style={lugar ?? { visibility: 'hidden' }}>
        <div className="flex items-center gap-2 text-xs text-suave">
          <span className="mr-auto">{paso.tema} · {n + 1} de {pasos.length}</span>
          <button onClick={temas} className="py-1.5 font-medium hover:text-texto">Ver temas</button>
          <button onClick={cerrar} aria-label="Salir del recorrido" className="-my-2 -mr-2 grid size-10 place-items-center text-xl hover:text-texto">×</button>
        </div>
        <div aria-live="polite">
          <h2 className="mt-1 text-lg font-bold">{paso.titulo}</h2>
          <p className="mt-1 leading-snug">{paso.texto}</p>
          {paso.porque && <p className="mt-2.5 border-l-2 border-acento pl-2.5 text-sm leading-snug text-suave"><b className="text-texto">Por qué:</b> {paso.porque}</p>}
          {paso.enlace && <a href={paso.enlace.url} target="_blank" rel="noopener noreferrer" className="mt-2.5 inline-block py-1 text-sm font-bold text-acento underline underline-offset-4">{paso.enlace.texto}</a>}
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-linea"><div className="degrade h-full transition-[width] duration-300" style={{ width: `${((n + 1) / pasos.length) * 100}%` }} /></div>
        <div className="mt-3 flex justify-between gap-2">
          <button onClick={() => mover(-1)} disabled={!n} className="boton py-2 disabled:invisible">Anterior</button>
          <button ref={siguiente} onClick={() => mover(1)} className="boton-fuerte py-2">{ultimo ? 'Listo' : 'Siguiente'}</button>
        </div>
      </div>
    </dialog>
  )
}
