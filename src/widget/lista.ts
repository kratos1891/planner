import { bandeja, clave, crear, delDia, hacerHoy, marcar, nombreDia, sumarDias, textoDias, type Ocurrencia, type Planner } from '../datos'
import { interpretar } from '../frase'
import { aplanar, armar } from '../sincronizar'

export type Fila = { clave: string; datos: unknown }

export const planDe = (filas: Fila[]) => armar(Object.fromEntries(filas.map(f => [f.clave, f.datos])))

/** Lo que falta de hoy, lo que ya tiene fecha más adelante y lo que espera en la bandeja. */
export function tareas(p: Planner, ahora = new Date()) {
  const hoy = clave(ahora)
  // Las rutinas aparecen el día que tocan; si no, llenarían la lista
  const fechas = [...new Set(p.actividades.filter(a => !a.dias && a.desde > hoy).map(a => a.desde))].sort()
  return [
    ...delDia(p, hoy).filter(o => !o.estado),
    ...fechas.flatMap(f => delDia(p, f).filter(o => !o.estado && !o.actividad.dias)),
    ...bandeja(p),
  ]
}

/** "15:00" si es hoy, "mañana", "vie" dentro de la semana, "12/1" más adelante. */
export function cuandoEs(o: Ocurrencia, ahora = new Date(), conHora = true) {
  const hoy = clave(ahora)
  if (!o.fecha || o.fecha === hoy) return o.hora ?? ''
  const dia = o.fecha === sumarDias(hoy, 1) ? 'mañana' : o.fecha < sumarDias(hoy, 7) ? nombreDia(o.fecha, { weekday: 'short' }).replace('.', '') : `${Number(o.fecha.slice(8))}/${Number(o.fecha.slice(5, 7))}`
  return conHora && o.hora ? `${dia} ${o.hora}` : dia
}

/** Solo lo que cambió, que es lo único que viaja. */
const cambios = (antes: Planner, despues: Planner): Fila[] => {
  const a = aplanar(antes), d = aplanar(despues)
  return Object.keys(d).filter(k => /^(actividad|registro)\|/.test(k) && JSON.stringify(a[k]) !== JSON.stringify(d[k])).map(k => ({ clave: k, datos: d[k] }))
}

/** Sin día queda en la bandeja; con hora o repetición y sin día, es de hoy. Igual que en la app. */
export function anotar(p: Planner, textos: string[], ahora = new Date()) {
  const hoy = clave(ahora), dichos: string[] = []
  let q = p
  textos.map(t => interpretar(t, hoy, p.categorias)).filter(r => r.titulo).forEach((r, i) => {
    const fecha = r.fecha ?? (r.hora || r.dias?.length ? hoy : '')
    const dia = r.dias?.length ? textoDias(r.dias) : !fecha ? 'en la bandeja, sin día' : fecha === hoy ? 'hoy' : fecha === sumarDias(hoy, 1) ? 'mañana' : nombreDia(fecha)
    dichos.push(`${r.titulo}: ${dia}${r.hora ? ` a las ${r.hora}` : ''}`)
    q = crear(q, { ...r, fecha })
    // La bandeja muestra lo último primero: así la tanda queda en el orden en que se escribió
    q = { ...q, actividades: q.actividades.map((a, n) => n === q.actividades.length - 1 ? { ...a, orden: ahora.getTime() - i } : a) }
  })
  return { cambios: cambios(p, q), dichos }
}

export const completar = (p: Planner, o: Ocurrencia, ahora = new Date()) =>
  cambios(p, o.fecha ? marcar(p, o, 'hecha') : hacerHoy(p, o, clave(ahora)))
