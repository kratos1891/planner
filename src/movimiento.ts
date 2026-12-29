import { flushSync } from 'react-dom'

export const sinMovimiento = () =>
  document.documentElement.dataset.animaciones === 'no' || matchMedia('(prefers-reduced-motion: reduce)').matches

/** Las filas que quedan se deslizan a su lugar; las que se van se desvanecen. */
export function conTransicion(f: () => void) {
  if (!document.startViewTransition || document.hidden || sinMovimiento()) return f()
  const t = document.startViewTransition(() => flushSync(f))
  // Si otra transición la interrumpe, el cambio ya quedó hecho igual
  t.ready.catch(() => {})
  t.finished.catch(() => {})
}

export function festejar(colores: string[]) {
  if (sinMovimiento()) return
  const capa = document.createElement('div')
  capa.setAttribute('aria-hidden', 'true')
  capa.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:50'
  const caidas = Array.from({ length: 70 }, (_, i) => {
    const p = document.createElement('i')
    const lado = 6 + Math.random() * 7
    p.style.cssText = `position:absolute;left:50%;top:35%;width:${lado}px;height:${lado * (i % 3 ? 0.5 : 1)}px;border-radius:${i % 3 ? 2 : 99}px;background:${colores[i % colores.length]}`
    capa.append(p)
    const x = (Math.random() - 0.5) * Math.min(innerWidth, 900)
    const alto = -80 - Math.random() * 220
    return [p, x, alto] as const
  })
  document.body.append(capa)
  void Promise.all(caidas.map(([p, x, alto]) => p.animate([
    { transform: 'translate(0,0) scale(.4)', opacity: 1 },
    { transform: `translate(${x * 0.7}px,${alto}px) rotate(${x}deg)`, opacity: 1, offset: 0.35, easing: 'ease-in' },
    { transform: `translate(${x}px,${innerHeight * 0.7}px) rotate(${x * 4}deg)`, opacity: 0 },
  ], { duration: 1500 + Math.random() * 900, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'forwards' }).finished))
    .finally(() => capa.remove())
}
