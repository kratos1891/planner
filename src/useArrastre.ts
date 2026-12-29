import { useEffect, useRef, useState, type PointerEvent as PE, type RefObject } from 'react'
import { enHora, enMinutos, type Ocurrencia } from './datos'
import { PASO, SIN_DURACION } from './semana'

export type Destino = { fecha: string; hora?: string; minutos?: number }
export type Arrastre = { o: Ocurrencia; modo: 'mover' | 'estirar'; destino: Destino; x: number; y: number }

/** Minutos desde el inicio del día para un punto de la columna, mida lo que mida. */
const minutoEn = (col: Element | null, y: number) => {
  const r = col?.getBoundingClientRect()
  return r ? redondear(((y - r.top) / r.height) * 1440) : 0
}
const redondear = (n: number) => Math.round(n / PASO) * PASO

/**
 * Mover o estirar con el mouse, el dedo o un lápiz. Con el dedo hay que mantener apretado,
 * para que deslizar siga siendo deslizar. Los lugares donde se puede soltar llevan
 * `data-dia`, y los que además tienen horas, `data-horas`.
 */
export function useArrastre(caja: RefObject<HTMLElement>, soltar: (o: Ocurrencia, d: Destino) => void) {
  const [arrastre, setArrastre] = useState<Arrastre | null>(null)
  const recien = useRef(false) // el clic que sigue a un arrastre no abre nada
  const activo = useRef(false)
  const cortar = useRef<() => void>()
  const alSoltar = useRef(soltar)
  alSoltar.current = soltar

  useEffect(() => {
    // iOS solo deja frenar el desplazamiento desde un oyente no pasivo que ya estaba puesto
    const frenar = (e: TouchEvent) => { if (activo.current && e.cancelable) e.preventDefault() }
    document.addEventListener('touchmove', frenar, { passive: false })
    return () => { document.removeEventListener('touchmove', frenar); cortar.current?.() }
  }, [])

  const empezar = (e: PE, o: Ocurrencia, modo: Arrastre['modo']) => {
    if (e.button !== 0 || activo.current) return
    cortar.current?.()
    e.stopPropagation()
    const { pointerId, clientX: x0, clientY: y0 } = e
    const tactil = e.pointerType === 'touch'
    const agarre = o.hora && modo === 'mover' ? y0 - e.currentTarget.getBoundingClientRect().top : 0
    let x = x0, y = y0, cuadro = 0, espera = 0
    let actual: Arrastre | null = null

    const calcular = (): Destino => {
      if (modo === 'estirar') {
        const col = document.querySelector(`[data-horas][data-dia="${o.fecha}"]`)
        const inicio = enMinutos(o.hora!)
        const fin = minutoEn(col, y)
        return { fecha: o.fecha, hora: o.hora, minutos: Math.min(1440 - inicio, Math.max(PASO, fin - inicio)) }
      }
      const zona = document.elementsFromPoint(x, y).find((n): n is HTMLElement => n instanceof HTMLElement && n.dataset.dia !== undefined)
      if (!zona) return actual?.destino ?? { fecha: o.fecha, hora: o.hora, minutos: o.minutos }
      if (zona.dataset.conserva !== undefined && o.hora) return { fecha: zona.dataset.dia!, hora: o.hora, minutos: o.minutos }
      if (zona.dataset.horas === undefined) return { fecha: zona.dataset.dia!, minutos: o.minutos }
      const min = minutoEn(zona, y - agarre)
      return { fecha: zona.dataset.dia!, hora: enHora(Math.max(0, Math.min(1440 - Math.min(o.minutos ?? SIN_DURACION, 1440), min))), minutos: o.minutos }
    }
    const pintar = () => setArrastre((actual = { o, modo, destino: calcular(), x, y }))

    // Cerca de un borde, la grilla se desplaza sola
    const correr = () => {
      const r = caja.current?.getBoundingClientRect()
      if (r) {
        const cerca = (p: number, desde: number, hasta: number) => p < desde + 44 ? -9 : p > hasta - 44 ? 9 : 0
        const antes = [caja.current!.scrollLeft, caja.current!.scrollTop]
        // Arriba de la grilla están las zonas sin hora y la bandeja: ahí no se desplaza
        const dentro = y > r.top + 90
        caja.current!.scrollBy(modo === 'mover' && y > r.top ? cerca(x, r.left + 48, r.right) : 0, dentro ? cerca(y, r.top + 90, r.bottom) : 0)
        if (antes[0] !== caja.current!.scrollLeft || antes[1] !== caja.current!.scrollTop) pintar()
      }
      cuadro = requestAnimationFrame(correr)
    }
    const levantar = () => {
      activo.current = true
      if (tactil) navigator.vibrate?.(12)
      pintar()
      cuadro = requestAnimationFrame(correr)
    }
    const mover = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      x = ev.clientX; y = ev.clientY
      if (activo.current) return pintar()
      if (Math.hypot(x - x0, y - y0) < (tactil ? 10 : 4)) return
      if (tactil) terminar() // está deslizando, no arrastrando
      else levantar()
    }
    const terminar = () => {
      clearTimeout(espera)
      cancelAnimationFrame(cuadro)
      removeEventListener('pointermove', mover)
      removeEventListener('pointerup', arriba)
      removeEventListener('pointercancel', cancelar)
      removeEventListener('keydown', tecla, true)
      cortar.current = undefined
      if (!activo.current) return
      activo.current = false
      recien.current = true
      setTimeout(() => { recien.current = false }, 50)
      setArrastre(null)
    }
    const arriba = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      const d = activo.current ? actual?.destino : undefined
      terminar()
      if (d && (d.fecha !== o.fecha || d.hora !== o.hora || d.minutos !== o.minutos)) alSoltar.current(o, d)
    }
    const cancelar = (ev: PointerEvent) => { if (ev.pointerId === pointerId) terminar() }
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.stopPropagation(); terminar() } }

    cortar.current = terminar
    addEventListener('pointermove', mover)
    addEventListener('pointerup', arriba)
    addEventListener('pointercancel', cancelar)
    addEventListener('keydown', tecla, true)
    if (tactil) espera = window.setTimeout(levantar, modo === 'estirar' ? 120 : 320)
  }

  return { arrastre, empezar, recien }
}
