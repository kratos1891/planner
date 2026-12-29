import { useEffect, useState } from 'react'

export type Clima = { grados: number; texto: string; icono: string }
type Guardado = { lat: number; lon: number; clima?: Clima; hora?: number }
const nombre = 'planner-clima'

const cielo = (codigo: number, deDia: boolean): [string, string] =>
  codigo === 0 ? ['Despejado', deDia ? '☀️' : '🌙'] : codigo <= 2 ? ['Algo nublado', deDia ? '🌤️' : '☁️'] : codigo === 3 ? ['Nublado', '☁️']
    : codigo <= 48 ? ['Niebla', '🌫️'] : codigo <= 57 ? ['Llovizna', '🌦️'] : codigo <= 67 ? ['Lluvia', '🌧️'] : codigo <= 77 ? ['Nieve', '🌨️']
      : codigo <= 82 ? ['Chaparrones', '🌧️'] : codigo <= 86 ? ['Nieve', '🌨️'] : ['Tormenta', '⛈️']

const leer = (): Guardado | null => { try { return JSON.parse(localStorage.getItem(nombre) ?? 'null') } catch { return null } }

/** El clima se activa a pedido: hay que dar la ubicación, que se redondea y queda en este dispositivo. */
export function useClima() {
  const [g, setG] = useState(leer)
  const [fallo, setFallo] = useState(false)
  const lat = g?.lat, lon = g?.lon

  useEffect(() => {
    if (lat === undefined || lon === undefined) return
    const traer = async () => {
      const previo = leer()
      if (document.hidden || (previo?.hora && Date.now() - previo.hora < 30 * 60_000)) return
      try {
        const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,is_day`, { signal: AbortSignal.timeout(10_000) })
        if (!r.ok) return
        const { current: c } = await r.json()
        const [texto, icono] = cielo(c.weather_code, !!c.is_day)
        const n: Guardado = { lat, lon, hora: Date.now(), clima: { grados: Math.round(c.temperature_2m), texto, icono } }
        localStorage.setItem(nombre, JSON.stringify(n))
        setG(n)
      } catch { /* sin internet, queda el último */ }
    }
    void traer()
    const id = setInterval(traer, 10 * 60_000)
    document.addEventListener('visibilitychange', traer)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', traer) }
  }, [lat, lon])

  const activar = () => navigator.geolocation?.getCurrentPosition(({ coords }) => {
    const n = { lat: Math.round(coords.latitude * 10) / 10, lon: Math.round(coords.longitude * 10) / 10 }
    try { localStorage.setItem(nombre, JSON.stringify(n)) } catch { /* se pide de nuevo la próxima */ }
    setG(n)
  }, () => setFallo(true), { maximumAge: 3_600_000, timeout: 15_000 })

  const fresco = g?.hora && Date.now() - g.hora < 3 * 3_600_000 ? g.clima : undefined
  return { clima: fresco, activar: g || fallo || !navigator.geolocation ? undefined : activar }
}
