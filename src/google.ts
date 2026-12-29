import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { aFecha, clave, sumarDias } from './datos'
import { conLoDeAntes, repartir, seguidos, type Calendario, type Eventos, type Leido } from './eventos'
import { nube, pedir } from './useNube'

type Tramo = { desde: string; hasta: string; calendarios: Leido[] }
type Guardado = Tramo & { usuario: string; leido: number }

const nombre = 'planner-google', fresco = 15 * 60_000
const antes = 40, despues = 130 // días que se traen de una vez, alrededor de hoy

const leer = (usuario?: string): Guardado | undefined => {
  try {
    const g: Guardado | null = JSON.parse(localStorage.getItem(nombre) ?? 'null')
    return g && usuario && g.usuario === usuario && Array.isArray(g.calendarios) ? g : undefined
  } catch { return undefined }
}
const guardar = (g?: Guardado) => {
  try {
    const t = g && JSON.stringify(g)
    // Muy grande le sacaría lugar a lo que importa, que es el planner: se vuelve a traer la próxima vez
    if (t && t.length < 700_000) localStorage.setItem(nombre, t)
    else localStorage.removeItem(nombre)
  } catch { /* se vuelve a traer la próxima vez */ }
}

async function traer(desde: string, hasta: string): Promise<Tramo | undefined> {
  const r = await pedir(`calendario?desde=${desde}&hasta=${hasta}`)
  return Array.isArray(r?.calendarios) ? { desde, hasta, calendarios: r.calendarios as Leido[] } : undefined
}

/** Los eventos de Google que conectó esta cuenta. `dia` es el que se está mirando, que puede quedar lejos de hoy. */
export function useGoogle(usuario: string | undefined, hoy: string, dia: string) {
  const [cerca, setCerca] = useState(() => leer(usuario))
  const [lejos, setLejos] = useState<Tramo>()
  const actual = useRef(cerca)
  const revisado = useRef(0)
  const vigente = useRef(usuario)
  vigente.current = usuario
  const poner = (g?: Guardado) => { actual.current = g; setCerca(g) }

  /** Con `ya`, aunque se haya revisado hace poco. Devuelve cómo quedó cada calendario, o nada si no se pudo. */
  const actualizar = useCallback(async (ya = false): Promise<Calendario[] | undefined> => {
    if (!usuario || !nube || (!ya && document.hidden)) return
    const guardado = leer(usuario) // puede ser más nuevo, de otra pestaña
    if (guardado && guardado.leido > (actual.current?.leido ?? 0)) poner(guardado)
    const previo = actual.current
    if (!ya && Date.now() - Math.max(revisado.current, previo?.leido ?? 0) < fresco) return previo?.calendarios ?? []
    revisado.current = Date.now()
    try {
      // Casi nadie tiene calendarios conectados: antes de pedirlos se mira si hay alguno
      if (!previo) {
        const { data, error } = await nube.from('calendarios_google').select('id').limit(1)
        if (error) throw error
        if (!data.length) return []
      }
      const desde = sumarDias(hoy, -antes), hasta = sumarDias(hoy, despues), t = await traer(desde, hasta)
      if (!t || vigente.current !== usuario) return // salió de la cuenta mientras se traían
      const g = t.calendarios.length ? { ...t, calendarios: conLoDeAntes(t.calendarios, previo?.calendarios), usuario, leido: Date.now() } : undefined
      guardar(g)
      poner(g)
      setLejos(undefined)
      return t.calendarios
    } catch (e) {
      revisado.current = Date.now() - fresco + 2 * 60_000 // en dos minutos se prueba otra vez
      console.warn('No se pudo leer Google Calendar', (e as Error).message)
    }
  }, [usuario, hoy])

  useEffect(() => {
    revisado.current = 0
    poner(leer(usuario))
    setLejos(undefined)
  }, [usuario])

  useEffect(() => {
    const mirar = () => void actualizar()
    mirar()
    const id = setInterval(mirar, 60_000)
    document.addEventListener('visibilitychange', mirar)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', mirar) }
  }, [actualizar])

  // El mes que se mira, con la semana de cada punta
  const f = aFecha(dia), ini = clave(new Date(f.getFullYear(), f.getMonth(), -6)), fin = clave(new Date(f.getFullYear(), f.getMonth() + 1, 7))
  const cubre = (t?: Tramo) => !!t && t.desde <= ini && t.hasta >= fin
  const falta = !!cerca && !cubre(cerca) && !cubre(lejos)
  useEffect(() => {
    if (!falta) return
    let vale = true
    void traer(sumarDias(ini, -31), sumarDias(fin, 31)).then(t => { if (vale && t) setLejos(t) }).catch(() => {})
    return () => { vale = false }
  }, [falta, ini, fin])

  const deCerca = useMemo(() => repartir(cerca?.calendarios ?? []), [cerca]), deLejos = useMemo(() => repartir(lejos?.calendarios ?? []), [lejos])
  const eventos: Eventos = useCallback(d => {
    const es = (t?: Tramo) => !!t && d >= t.desde && d <= t.hasta
    return (es(cerca) ? deCerca : es(lejos) ? deLejos : undefined)?.get(d) ?? []
  }, [cerca, lejos, deCerca, deLejos])
  /** Todos los que se trajeron alrededor de hoy, para buscar. */
  const todos = useCallback(() => cerca ? seguidos(eventos, cerca.desde, antes + despues + 1) : [], [cerca, eventos])

  return { hay: !!cerca, calendarios: cerca?.calendarios, eventos, todos, actualizar }
}
export type Google = ReturnType<typeof useGoogle>
