import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'

type Arrastre = { id: string; desde: number; hasta: number; y0: number; alto: number; corrido: number }

/** Para ordenar una lista arrastrando cada fila desde ⠿, o con las flechas del teclado. */
export function useOrden(ids: string[], guardar: (ids: string[]) => void) {
  const [arrastre, setArrastre] = useState<Arrastre>()
  const lista = useRef<HTMLUListElement>(null)
  // Dentro de un cartel se desplaza el cartel, no la página
  const cartel = () => lista.current?.closest('dialog')
  const marco = () => cartel() ?? document.scrollingElement!
  const altura = (e: PointerEvent) => e.clientY + marco().scrollTop

  const llevar = (desde: number, hasta: number) => {
    if (desde === hasta || hasta < 0 || hasta >= ids.length) return
    const n = [...ids]
    n.splice(hasta, 0, ...n.splice(desde, 1))
    guardar(n)
  }
  const mover = (e: PointerEvent) => {
    if (!arrastre) return
    const r = cartel()?.getBoundingClientRect(), arriba = r ? r.top + 50 : 90, abajo = r ? r.bottom - 60 : innerHeight - 110
    if (e.clientY < arriba) marco().scrollBy(0, -12)
    else if (e.clientY > abajo) marco().scrollBy(0, 12)
    const corrido = altura(e) - arrastre.y0
    setArrastre({ ...arrastre, corrido, hasta: Math.max(0, Math.min(ids.length - 1, arrastre.desde + Math.round(corrido / arrastre.alto))) })
  }

  /** Dónde se ve cada fila mientras se arrastra una. */
  const fila = (id: string, i: number): CSSProperties | undefined => {
    if (!arrastre) return
    const { desde, hasta, alto, corrido } = arrastre
    if (id === arrastre.id) return { transform: `translateY(${corrido}px)`, zIndex: 1, position: 'relative' }
    return { transition: 'transform .15s', transform: `translateY(${i > desde && i <= hasta ? -alto : i < desde && i >= hasta ? alto : 0}px)` }
  }
  const asa = (id: string, i: number, nombre: string) => ({
    type: 'button' as const,
    'aria-label': `Mover ${nombre}, lugar ${i + 1} de ${ids.length}. Usá las flechas arriba y abajo`,
    className: 'grid size-11 shrink-0 cursor-grab touch-none place-items-center text-lg text-suave select-none active:cursor-grabbing',
    children: '⠿',
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button) return
      e.currentTarget.setPointerCapture(e.pointerId)
      const [a, b] = Array.from(lista.current!.children) as HTMLElement[]
      setArrastre({ id, desde: i, hasta: i, y0: altura(e), alto: b ? b.offsetTop - a.offsetTop : a.offsetHeight, corrido: 0 })
    },
    onPointerMove: mover,
    onPointerUp: () => { if (arrastre) llevar(arrastre.desde, arrastre.hasta); setArrastre(undefined) },
    onPointerCancel: () => setArrastre(undefined),
    onKeyDown: (e: KeyboardEvent) => {
      const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
      if (d) { e.preventDefault(); llevar(i, i + d) }
    },
  })
  return { lista, fila, asa, mueve: arrastre?.id }
}
