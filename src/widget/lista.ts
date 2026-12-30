import { pideTutorial, responder, type Ultima } from '../reglas.ts'
import { bandeja, camposDe, clave, crear, delDia, esHabito, hacerHoy, marcar, nombreDia, porHora, seRepite, sumarDias, textoPlan, tildar, type Actividad, type Ocurrencia, type Planner } from '../datos.ts'
import { copiado, queSiguen, seguidos, serieDe, type Eventos } from '../eventos.ts'
import { interpretar } from '../frase.ts'
import { aplanar, armar } from '../sincronizar.ts'

export type Fila = { clave: string; datos: unknown }

export const planDe = (filas: Fila[]) => armar(Object.fromEntries(filas.map(f => [f.clave, f.datos])))

/**
 * Arriba lo que falta menos: lo de hoy con hora, lo de hoy sin hora, lo que viene y al final la bandeja.
 * Cada rutina aparece una sola vez, la próxima que toca; si ya se hizo hoy, vuelve mañana.
 */
function porTiempo(p: Planner, ahora: Date) {
  const hoy = clave(ahora), deHoy = delDia(p, hoy)
  const vistas = new Set(deHoy.map(o => o.actividad.id))
  const mes = Array.from({ length: 31 }, (_, i) => sumarDias(hoy, i + 1)) // el cumpleaños de dentro de un año, todavía no
  const fechas = [...new Set([...mes, ...p.actividades.filter(a => !seRepite(a) && a.desde > hoy).map(a => a.desde)])].sort()
  return [
    ...deHoy.filter(o => !o.estado),
    ...fechas.flatMap(f => delDia(p, f).filter(o => {
      if (o.estado || (seRepite(o.actividad) && (vistas.has(o.actividad.id) || !mes.includes(f)))) return false
      vistas.add(o.actividad.id)
      return true
    })),
    ...bandeja(p),
  ]
}

/** Lo de Google de hoy y los siete días que siguen: cada serie una sola vez, y sin lo que ya copiaste a tu planner. */
export function ajenos(p: Planner, eventos: Eventos, ahora = new Date()) {
  const vistas = new Set<string>()
  return seguidos(queSiguen(eventos, ahora), clave(ahora), 8).filter(o => !copiado(delDia(p, o.fecha), o) && !vistas.has(serieDe(o)) && vistas.add(serieDe(o)))
}

export const aMano = (p: Planner) => p.actividades.some(a => a.lugar !== undefined)

/** Lo pendiente, en el orden en que lo muestra el widget. Ordenado a mano, lo nuevo aparece arriba y lo de Google al final. */
export function tareas(p: Planner, ahora = new Date(), deGoogle: Ocurrencia[] = []) {
  const lista = porTiempo(p, ahora)
  if (aMano(p)) return [...lista.sort((a, b) => (a.actividad.lugar ?? -1) - (b.actividad.lugar ?? -1)), ...deGoogle]
  return deGoogle.length ? [...lista, ...deGoogle].sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9') || porHora(a, b)) : lista
}

export type Grupo = { titulo: string; lista: Ocurrencia[] }

/** Lo mismo que muestra el widget, completo y separado por día, más lo que quedó de ayer. Un hábito no: vuelve a tocar enseguida. */
export function grupos(p: Planner, ahora = new Date(), deGoogle: Ocurrencia[] = []): Grupo[] {
  const hoy = clave(ahora)
  // De antes de ayer no hay seguridad: el widget no recibe si se hizo
  const ayer = delDia(p, sumarDias(hoy, -1)).filter(o => !o.estado && !esHabito(o.actividad))
  const armados: Grupo[] = ayer.length ? [{ titulo: 'Quedó de ayer', lista: ayer }] : []
  const titulo = (f: string) => !f ? 'Sin día' : f === hoy ? 'Hoy' : f === sumarDias(hoy, 1) ? 'Mañana' : nombreDia(f).replace(/^./, l => l.toUpperCase())
  if (aMano(p)) return [...armados, { titulo: 'En tu orden', lista: tareas(p, ahora) }, { titulo: 'En Google Calendar', lista: deGoogle }].filter(g => g.lista.length)
  for (const o of tareas(p, ahora, deGoogle)) {
    const t = titulo(o.fecha), ultimo = armados[armados.length - 1]
    if (ultimo?.titulo === t) ultimo.lista.push(o)
    else armados.push({ titulo: t, lista: [o] })
  }
  return armados
}

export const hechasHoy = (p: Planner, ahora = new Date()) => delDia(p, clave(ahora)).filter(o => o.estado === 'hecha')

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
/** Lo que cambió. El widget solo puede guardar actividades y registros; `todo`, también lo de los apartados. */
export const cambios = (antes: Planner, despues: Planner, todo = false): Fila[] => {
  const a = aplanar(antes), d = aplanar(despues)
  return Object.keys(d).filter(k => (todo || /^(actividad|registro)\|/.test(k)) && JSON.stringify(a[k]) !== JSON.stringify(d[k])).map(k => ({ clave: k, datos: d[k] }))
}

/** Sin día queda en la bandeja; con hora o repetición y sin día, es de hoy. Igual que en la app. */
export function anotar(p: Planner, textos: string[], ahora = new Date()) {
  const hoy = clave(ahora), dichos: string[] = []
  let q = p
  textos.map(t => interpretar(t, hoy, p.categorias)).filter(r => r.titulo).forEach((r, i) => {
    const repite = seRepite(r), fecha = r.fecha ?? (r.hora || repite ? hoy : '')
    const dia = repite ? textoPlan({ ...r, fecha }, hoy) : !fecha ? 'en la bandeja, sin día' : fecha === hoy ? 'hoy' : fecha === sumarDias(hoy, 1) ? 'mañana' : nombreDia(fecha)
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
 */
export function atender(p: Planner, dicho: string, ahora = new Date(), ultima?: Ultima, eventos?: Eventos) {
  const nada = (texto: string) => ({ texto, cambios: [] as Fila[], ultima, nueva: undefined as string | undefined, duda: false })
  if (pideTutorial(dicho)) return nada('El tutorial está en el planner, en Ayuda.')
  const r = responder(dicho, p, ahora, clave(ahora), '', ultima, eventos)
  // Al widget le llegan solo las actividades: del sueño, las comidas y lo demás no sabe nada
  if (r.apartado) return nada('Eso está en los apartados. Pedíselo al asistente del planner o a Siri.')
  if (r.vista) return nada('Las pantallas se ven abriendo el planner.')
  if (r.deshacer) return nada('Para deshacer, abrí el planner.')
  if (r.dudosa && /^Eso todavía/.test(r.texto)) return nada('Eso no lo sé responder desde acá. Preguntáselo al asistente del planner.')
  // El widget solo recibe los últimos días, así que no puede contar rachas. Tampoco puede borrar
  if (!r.cambio) return { ...nada(r.texto.replace(/ (?:Llevás|Para sacar) .*$/, '')), ultima: r.ultima ?? ultima }
  const q = r.cambio(p), quedan = aplanar(q)
  if (Object.keys(aplanar(p)).some(k => !(k in quedan))) return nada('Para borrar, abrí el planner.')
  const nuevos = cambios(p, q), creadas = q.actividades.filter(a => !p.actividades.some(b => b.id === a.id))
  // `duda`: no dijo cuándo ni pidió anotar. Puede ser una tarea suelta, o algo que el dictado oyó mal
  return { texto: r.texto, cambios: nuevos, ultima: r.ultima ?? ultima, nueva: creadas.length === 1 && nuevos.length === 1 ? creadas[0].id : undefined, duda: !!r.dudosa && creadas.length > 0 }
}

export const completar = (p: Planner, o: Ocurrencia, ahora = new Date()) =>
  cambios(p, o.fecha ? marcar(p, o, 'hecha') : hacerHoy(p, o, clave(ahora)))

/** Un paso, si sigue siendo el mismo: pudo cambiar en el planner. */
export const tildarPaso = (p: Planner, o: Ocurrencia, i: number, texto = o.pasos?.[i]?.texto) =>
  o.pasos?.[i] && o.pasos[i].texto === texto ? cambios(p, tildar(p, o, i)) : []

/** La misma tarea en lo último que se leyó: pudo cambiar de nombre o de hora, o ya no estar. */
export const buscar = (p: Planner, id: string, fecha: string) =>
  (fecha ? delDia(p, fecha) : bandeja(p)).find(o => o.actividad.id === id)

export const desmarcar = (p: Planner, o: Ocurrencia): Fila[] => {
  const k = `registro|${o.actividad.id}|${o.fecha}`
  // La clave del widget no permite borrar filas: queda un registro vacío, que es lo mismo que no tener
  return [{ clave: k, datos: { ...p.registros[k.slice(9)], estado: undefined } }]
}

/** Deja como estaban las filas que se acaban de cambiar. */
export const volverAtras = (antes: Planner, hechos: Fila[]): Fila[] => {
  const previas = aplanar(antes)
  return hechos.filter(f => f.clave in previas || f.clave.startsWith('registro|')).map(f => ({ clave: f.clave, datos: previas[f.clave] ?? {} }))
}

/** Cómo se escribe cuándo es, para poder cambiarlo. De un día que ya pasó no se sugiere nada. */
export function cuandoEscrito(o: Ocurrencia, ahora = new Date()) {
  const hoy = clave(ahora)
  if (seRepite(o.actividad)) return o.hora ?? ''
  if (!o.fecha || o.fecha < hoy) return ''
  const dia = o.fecha === hoy ? 'hoy' : o.fecha === sumarDias(hoy, 1) ? 'mañana' : `${Number(o.fecha.slice(8))}/${Number(o.fecha.slice(5, 7))}`
  return [dia, o.hora].filter(Boolean).join(' ')
}

/** Lo contrario: "viernes a las 6", "18:00" (sigue en su día) o nada, que es sin día. Sin respuesta, no se entendió. */
export function leerCuando(texto: string, o: Ocurrencia, ahora = new Date()): { fecha: string; hora?: string } | undefined {
  const hoy = clave(ahora), t = texto.trim()
  if (t === cuandoEscrito(o, ahora)) return { fecha: o.fecha, hora: o.hora }
  if (!t) return { fecha: seRepite(o.actividad) ? o.fecha : '' }
  const r = interpretar(`zzz ${t}`, hoy, [], ahora, seRepite(o.actividad) ? '' : o.fecha > hoy ? o.fecha : hoy)
  if (r.titulo.toLowerCase() !== 'zzz' || seRepite(r) || (!r.fecha && !r.hora) || (seRepite(o.actividad) && !r.hora)) return
  return { fecha: seRepite(o.actividad) ? o.fecha : r.fecha ?? (o.fecha > hoy ? o.fecha : hoy), hora: r.hora }
}

/** El nombre y la hora de una rutina cambian en todos sus días; el día, solo en lo que no se repite. */
export function reescribir(p: Planner, o: Ocurrencia, nuevo: { titulo: string; fecha: string; hora?: string }, ahora = new Date()): Fila[] {
  const titulo = nuevo.titulo.trim(), hora = nuevo.hora || undefined
  if (!titulo) return []
  const a = p.actividades.find(x => x.id === o.actividad.id)
  if (!a) return []
  const k = `${a.id}|${o.fecha}`, r = p.registros[k]
  const cambiada: Actividad = seRepite(a) ? { ...a, titulo, hora } : { ...a, titulo, hora, desde: nuevo.fecha || (hora ? clave(ahora) : '') }
  const q = {
    ...p,
    actividades: p.actividades.map(x => x === a ? cambiada : x),
    // Si ese día tenía datos propios, son los que se ven: también cambian
    registros: r?.campos ? { ...p.registros, [k]: { ...r, campos: { ...camposDe(r.campos), titulo, hora } } } : p.registros,
  }
  return cambios(p, q)
}
