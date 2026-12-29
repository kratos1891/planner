import { pideTutorial, responder, type Ultima } from '../reglas'
import { bandeja, clave, crear, delDia, hacerHoy, marcar, nombreDia, sumarDias, textoDias, type Ocurrencia, type Planner } from '../datos'
import { interpretar } from '../frase'
import { aplanar, armar } from '../sincronizar'

export type Fila = { clave: string; datos: unknown }

export const planDe = (filas: Fila[]) => armar(Object.fromEntries(filas.map(f => [f.clave, f.datos])))

/**
 * Arriba lo que falta menos: lo de hoy con hora, lo de hoy sin hora, lo que viene y al final la bandeja.
 * Cada rutina aparece una sola vez, la próxima que toca; si ya se hizo hoy, vuelve mañana.
 */
function porTiempo(p: Planner, ahora: Date) {
  const hoy = clave(ahora), deHoy = delDia(p, hoy)
  const vistas = new Set(deHoy.map(o => o.actividad.id))
  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i + 1))
  const fechas = [...new Set([...semana, ...p.actividades.filter(a => !a.dias && a.desde > hoy).map(a => a.desde)])].sort()
  return [
    ...deHoy.filter(o => !o.estado),
    ...fechas.flatMap(f => delDia(p, f).filter(o => {
      if (o.estado || (o.actividad.dias && (vistas.has(o.actividad.id) || !semana.includes(f)))) return false
      vistas.add(o.actividad.id)
      return true
    })),
    ...bandeja(p),
  ]
}

export const aMano = (p: Planner) => p.actividades.some(a => a.lugar !== undefined)

/** Lo pendiente, en el orden en que lo muestra el widget. Ordenado a mano, lo nuevo aparece arriba. */
export function tareas(p: Planner, ahora = new Date()) {
  const lista = porTiempo(p, ahora)
  return aMano(p) ? lista.sort((a, b) => (a.actividad.lugar ?? -1) - (b.actividad.lugar ?? -1)) : lista
}

/** Guarda el orden elegido. Sin lista, vuelve a ordenarse por tiempo. */
export const ordenar = (p: Planner, ids?: string[]): Planner => ({
  ...p,
  actividades: p.actividades.map(a => {
    const lugar = ids?.indexOf(a.id) ?? -1
    if (lugar >= 0) return a.lugar === lugar ? a : { ...a, lugar }
    if (a.lugar === undefined) return a
    const { lugar: _, ...resto } = a
    return resto
  }),
})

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

/**
 * Un pedido hablado, con las mismas reglas que el asistente de la app. La clave del widget no
 * permite borrar, y desde acá tampoco llega a Groq ni a las pantallas: eso se manda al planner.
 * `corrige` es la actividad que se acaba de anotar mal: se reescribe en vez de sumar otra.
 */
export function atender(p: Planner, dicho: string, ahora = new Date(), ultima?: Ultima, corrige?: string) {
  const nada = (texto: string) => ({ texto, cambios: [] as Fila[], ultima, nueva: undefined as string | undefined })
  if (pideTutorial(dicho)) return nada('El tutorial está en el planner, en Ayuda.')
  const base = corrige ? { ...p, actividades: p.actividades.filter(a => a.id !== corrige) } : p
  const r = responder(dicho, base, ahora, clave(ahora), '', ultima)
  if (r.vista) return nada('Las pantallas se ven abriendo el planner.')
  if (r.deshacer) return nada('Para deshacer, abrí el planner.')
  if (r.dudosa && /^Eso todavía/.test(r.texto)) return nada('Eso no lo sé responder desde acá. Preguntáselo al asistente del planner.')
  // El widget solo recibe los últimos días, así que no puede contar rachas
  if (!r.cambio) return { ...nada(r.texto.replace(/ Llevás .*$/, '')), ultima: r.ultima ?? ultima }
  const q = r.cambio(base), quedan = aplanar(q)
  if (Object.keys(aplanar(base)).some(k => !(k in quedan))) return nada('Para borrar, abrí el planner.')
  let nuevos = cambios(base, q)
  const creadas = q.actividades.filter(a => !base.actividades.some(b => b.id === a.id))
  if (corrige) {
    if (creadas.length !== 1 || nuevos.length !== 1) return nada('Escribí solo la tarea, con su día y hora si tiene.')
    nuevos = [{ clave: `actividad|${corrige}`, datos: { ...creadas[0], id: corrige } }]
  }
  return { texto: r.texto, cambios: nuevos, ultima: r.ultima ?? ultima, nueva: corrige ?? (creadas.length === 1 && nuevos.length === 1 ? creadas[0].id : undefined) }
}

export const completar = (p: Planner, o: Ocurrencia, ahora = new Date()) =>
  cambios(p, o.fecha ? marcar(p, o, 'hecha') : hacerHoy(p, o, clave(ahora)))
