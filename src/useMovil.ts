import { useSyncExternalStore } from 'react'

const consulta = matchMedia('(width < 48rem)') // el mismo corte que `max-md`
const avisar = (f: () => void) => { consulta.addEventListener('change', f); return () => consulta.removeEventListener('change', f) }
export const useMovil = () => useSyncExternalStore(avisar, () => consulta.matches)
