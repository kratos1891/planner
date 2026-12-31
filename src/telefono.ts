import { useSyncExternalStore } from 'react'

export type Telefono = 'iphone' | 'android'

// El iPad se presenta como una Mac, pero con pantalla táctil
const n = globalThis.navigator as Navigator | undefined
export const esIphone = /iPhone|iPad|iPod/.test(n?.userAgent ?? '') || (n?.platform === 'MacIntel' && n.maxTouchPoints > 1)
export const esAndroid = !esIphone && /Android/.test(n?.userAgent ?? '')
/** Sin valor, es una computadora: ahí se explican los dos. */
export const telefono: Telefono | undefined = esIphone ? 'iphone' : esAndroid ? 'android' : undefined

type Oferta = Event & { prompt: () => Promise<unknown> }
let oferta: Oferta | undefined
const oyentes = new Set<() => void>()
const poner = (o?: Oferta) => { oferta = o; oyentes.forEach(f => f()) }
// Chrome avisa una sola vez, apenas abre, que la página se puede instalar
globalThis.addEventListener?.('beforeinstallprompt', e => { if (esAndroid) { e.preventDefault(); poner(e as Oferta) } })
globalThis.addEventListener?.('appinstalled', () => poner())

/** Abre el cartel de Chrome para instalar el planner, si Chrome lo ofrece. */
export const useInstalar = () => {
  const o = useSyncExternalStore(f => { oyentes.add(f); return () => { oyentes.delete(f) } }, () => oferta)
  return o && (() => { poner(); void o.prompt() })
}
