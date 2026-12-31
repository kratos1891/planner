import type { Ocurrencia, Planner } from '../datos.ts'
import { aMano, cuandoEs, grupos } from './lista.ts'

const corto = (t: string) => t.length > 34 ? `${t.slice(0, 33).trimEnd()}…` : t

/** Los pendientes como texto suelto, para un widget que solo sabe mostrar letras. Lo de más abajo se resume en “y 4 más”. */
export function enRenglones(p: Planner, ahora = new Date(), deGoogle: Ocurrencia[] = [], entran = 8) {
  const armados = grupos(p, ahora, deGoogle), total = armados.reduce((n, g) => n + g.lista.length, 0)
  if (!total) return 'No queda nada pendiente.'
  let libres = entran
  const partes = armados.flatMap(g => {
    const van = g.lista.slice(0, libres)
    libres -= van.length
    // En su propio orden los días van mezclados: ahí cada tarea dice el suyo
    return van.length ? [[g.titulo.toUpperCase(), ...van.map(o => `${(aMano(p) ? cuandoEs(o, ahora) : o.hora) || '•'} ${corto(o.titulo)}`)].join('\n')] : []
  })
  return partes.join('\n\n') + (total > entran ? `\n\ny ${total - entran} más` : '')
}
