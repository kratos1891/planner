import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { achicarFoto } from './perfil'
import { claseHoja, useHoja } from './useHoja'

const LADO = 264
const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

type Props = { archivo: File; guardar: (url: string) => void; fallar: () => void; cerrar: () => void }

/** Elegir qué parte de la foto se ve: se arrastra con el dedo o el mouse y se acerca. */
export default function EncuadrarFoto({ archivo, guardar, fallar, cerrar }: Props) {
  const { hoja, salir } = useHoja(cerrar)
  const img = useRef<HTMLImageElement>(null)
  const dedos = useRef(new Map<number, { x: number; y: number }>())
  const [src, setSrc] = useState<string>()
  const [t, setT] = useState({ ancho: 0, alto: 0 })
  const [v, setV] = useState({ zoom: 1, x: 0.5, y: 0.5 }) // centro, de 0 a 1

  useEffect(() => {
    const url = URL.createObjectURL(archivo)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [archivo])

  const menor = Math.min(t.ancho, t.alto) || 1
  const ajustar = (n: typeof v) => {
    const zoom = limitar(n.zoom, 1, 5)
    const mx = menor / zoom / 2 / (t.ancho || 1), my = menor / zoom / 2 / (t.alto || 1)
    return { zoom, x: limitar(n.x, mx, 1 - mx), y: limitar(n.y, my, 1 - my) }
  }
  const escala = (LADO / menor) * v.zoom // píxeles en pantalla por píxel de la foto

  const mover = (e: PointerEvent) => {
    const antes = dedos.current.get(e.pointerId)
    if (!antes) return
    const otro = [...dedos.current].find(([id]) => id !== e.pointerId)?.[1]
    const ahora = { x: e.clientX, y: e.clientY }
    dedos.current.set(e.pointerId, ahora)
    const n = dedos.current.size
    const acercar = otro ? Math.hypot(ahora.x - otro.x, ahora.y - otro.y) / (Math.hypot(antes.x - otro.x, antes.y - otro.y) || 1) : 1
    setV(p => {
      const k = (LADO / menor) * p.zoom * n
      return ajustar({ zoom: p.zoom * acercar, x: p.x - (ahora.x - antes.x) / k / t.ancho, y: p.y - (ahora.y - antes.y) / k / t.alto })
    })
  }
  const soltar = (e: PointerEvent) => dedos.current.delete(e.pointerId)

  const listo = () => {
    const lado = menor / v.zoom
    try { guardar(achicarFoto(img.current!, { x: v.x * t.ancho - lado / 2, y: v.y * t.alto - lado / 2, lado })) } catch { fallar() }
  }

  return (
    <dialog {...hoja} aria-label="Encuadrar foto" className={claseHoja}>
      <h2 className="text-xl font-bold">Encuadrá tu foto</h2>
      <p className="mt-1 text-suave">Arrastrala hasta que quede bien.</p>
      <div className="relative mx-auto mt-4 cursor-grab touch-none overflow-hidden rounded-full bg-fondo select-none active:cursor-grabbing" style={{ width: LADO, height: LADO }}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY }) }}
        onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}
        onWheel={e => setV(p => ajustar({ ...p, zoom: p.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1) }))}>
        {src && <img ref={img} src={src} alt="" draggable={false} onError={fallar}
          onLoad={e => setT({ ancho: e.currentTarget.naturalWidth, alto: e.currentTarget.naturalHeight })}
          className="absolute max-w-none origin-top-left"
          style={{ width: t.ancho * escala || undefined, left: LADO / 2 - v.x * t.ancho * escala, top: LADO / 2 - v.y * t.alto * escala, opacity: t.ancho ? 1 : 0 }} />}
      </div>
      <label className="mt-5 block text-sm text-suave">Acercar
        <input type="range" min="1" max="5" step="0.01" value={v.zoom} className="mt-2 w-full accent-acento"
          onChange={e => { const zoom = Number(e.target.value); setV(p => ajustar({ ...p, zoom })) }} />
      </label>
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={() => void salir()} className="boton">Cancelar</button>
        <button onClick={listo} disabled={!t.ancho} className="boton-fuerte">Usar foto</button>
      </div>
    </dialog>
  )
}
