import { useEffect, useState } from 'react'

const abiertaA = performance.now()

/**
 * El service worker nuevo reemplaza al anterior, pero la página abierta sigue siendo la vieja.
 * Recién abierta y sin usar, se recarga sola; si no, avisa para no cortar lo que se está haciendo.
 */
export default function Actualizacion() {
  const [hay, setHay] = useState(false)

  useEffect(() => {
    const sw = navigator.serviceWorker
    if (!sw) return
    let habia = !!sw.controller // la primera instalación no es una actualización
    const cambio = () => {
      if (!habia) { habia = true; return }
      const sinUsar = performance.now() - abiertaA < 15_000 && !navigator.userActivation?.hasBeenActive && !/[?&#](code|error|access_token)=/.test(location.href)
      if (sinUsar) location.reload()
      else setHay(true)
    }
    const buscar = () => { if (!document.hidden) void sw.getRegistration().then(r => r?.update()).catch(() => { /* sin internet */ }) }
    const contestar = (e: MessageEvent) => { if (e.data === 'se-actualiza-sola') e.ports[0]?.postMessage(true) } // ver public/recargar.js
    sw.addEventListener('message', contestar)
    sw.startMessages()
    sw.addEventListener('controllerchange', cambio)
    document.addEventListener('visibilitychange', buscar)
    const id = setInterval(buscar, 10 * 60_000)
    return () => { sw.removeEventListener('message', contestar); sw.removeEventListener('controllerchange', cambio); document.removeEventListener('visibilitychange', buscar); clearInterval(id) }
  }, [])

  if (!hay) return null
  return (
    <div role="status" className="entra fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-40 mx-auto flex max-w-sm items-center justify-between gap-3 rounded-2xl border border-acento bg-panel py-2 pr-2 pl-4 shadow-2xl">
      Hay una versión nueva
      <button onClick={() => location.reload()} className="boton-fuerte">Actualizar</button>
    </div>
  )
}
