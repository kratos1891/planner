import { bandeja, clave, crear, delDia, hacerHoy, marcar, nombreDia, sumarDias, textoDias, type Ocurrencia, type Planner } from '../datos'
import { interpretar } from '../frase'
import { aplanar, armar } from '../sincronizar'

export type Fila = { clave: string; datos: unknown }

export const planDe = (filas: Fila[]) => armar(Object.fromEntries(filas.map(f => [f.clave, f.datos])))

/** Lo que falta de hoy y, después, lo que espera en la bandeja. */
export const tareas = (p: Planner, ahora = new Date()) => [...delDia(p, clave(ahora)).filter(o => !o.estado), ...bandeja(p)]

/** Solo lo que cambió, que es lo único que viaja. */
const cambios = (antes: Planner, despues: Planner): Fila[] => {
  const a = aplanar(antes), d = aplanar(despues)
  return Object.keys(d).filter(k => /^(actividad|registro)\|/.test(k) && JSON.stringify(a[k]) !== JSON.stringify(d[k])).map(k => ({ clave: k, datos: d[k] }))
}

/** Sin día queda en la bandeja; con hora o repetición y sin día, es de hoy. Igual que en la app. */
export function anotar(p: Planner, texto: string, ahora = new Date()) {
  const hoy = clave(ahora)
  const r = interpretar(texto, hoy, p.categorias)
  if (!r.titulo) return
  const fecha = r.fecha ?? (r.hora || r.dias?.length ? hoy : '')
  const dia = r.dias?.length ? textoDias(r.dias) : !fecha ? 'en la bandeja, sin día' : fecha === hoy ? 'hoy' : fecha === sumarDias(hoy, 1) ? 'mañana' : nombreDia(fecha)
  return { cambios: cambios(p, crear(p, { ...r, fecha })), dicho: `${r.titulo}: ${dia}${r.hora ? ` a las ${r.hora}` : ''}` }
}

export const completar = (p: Planner, o: Ocurrencia, ahora = new Date()) =>
  cambios(p, o.fecha ? marcar(p, o, 'hecha') : hacerHoy(p, o, clave(ahora)))
