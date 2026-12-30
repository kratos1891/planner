import { ajustar } from './apartados.ts'
import { aFecha, clave, delDia, enHora, enMinutos, sumarDias, type Planner } from './datos.ts'

/** Una noche. Se guarda con el día en que te levantás: la del martes al miércoles es la del miércoles. */
export type Noche = { acosto?: string; desperto?: string; calidad?: number; siesta?: number; nota?: string }

export type AjusteSueño = {
  meta?: number // minutos por noche
  alarma?: boolean
  despertar?: (string | null)[] // a qué hora cada día de la semana, 0 = domingo; nulo = ese día no
  solo?: Record<string, string> // lo que cambia un solo día; vacío = ese día no
}

export const metaDe = (p: Planner) => p.ajustes.sueño?.meta ?? 480
/** Lo que se tarda en dormirse, para decir a qué hora acostarse. */
const dormirse = 15
/** Desde esta hora ya se habla de la noche que viene. */
const tarde = 18 * 60

const dia = 1440
const vuelta = (n: number) => ((n % dia) + dia) % dia
const ahoraEn = (d: Date) => d.getHours() * 60 + d.getMinutes()

/** Minutos dormidos de noche. Sin las dos horas, no se sabe. */
export const dormido = (n?: Noche) => n?.acosto && n.desperto ? vuelta(enMinutos(n.desperto) - enMinutos(n.acosto)) || undefined : undefined
/** Con la siesta de ese día. */
export const dormidoEnTotal = (n?: Noche) => { const d = dormido(n); return d === undefined ? n?.siesta : d + (n!.siesta ?? 0) }

/** A qué noche se refiere ahora: a la tarde ya es la que viene. */
export const nocheActual = (ahora: Date) => ahoraEn(ahora) >= tarde ? sumarDias(clave(ahora), 1) : clave(ahora)

/** Guarda una noche, o la borra si queda vacía. */
export function anotarNoche(p: Planner, fecha: string, n: Noche): Planner {
  const { [fecha]: _, ...noches } = p.noches
  const queda = Object.fromEntries(Object.entries(n).filter(([, v]) => v !== undefined && v !== '' && v !== 0)) as Noche
  return { ...p, noches: Object.keys(queda).length ? { ...noches, [fecha]: queda } : noches }
}
export const acostarse = (p: Planner, ahora: Date): Planner => {
  const f = nocheActual(ahora)
  return anotarNoche(p, f, { ...p.noches[f], acosto: enHora(ahoraEn(ahora)) })
}
export const levantarse = (p: Planner, ahora: Date): Planner => {
  const f = clave(ahora)
  return anotarNoche(p, f, { ...p.noches[f], desperto: enHora(ahoraEn(ahora)) })
}

// ---- A qué hora despertarse ----

/** Lo que pusiste para ese día, suene o no la alarma. */
export function despiertaEl(p: Planner, fecha: string): string | undefined {
  const { solo, despertar } = p.ajustes.sueño ?? {}
  return (solo && fecha in solo ? solo[fecha] : despertar?.[aFecha(fecha).getDay()]) || undefined
}
/** Para llegar a la meta despertándose a esa hora. */
export const paraAcostarse = (p: Planner, hora: string) => enHora(vuelta(enMinutos(hora) - metaDe(p) - dormirse))

export type Alarma = { fecha: string; hora: string }
/** La próxima vez que suena, desde ahora y hasta `dias` después. */
export function proximaAlarma(p: Planner, ahora: Date, dias = 8): Alarma | undefined {
  if (!p.ajustes.sueño?.alarma) return
  const hoy = clave(ahora), reloj = enHora(ahoraEn(ahora))
  for (let n = 0; n < dias; n++) {
    const fecha = sumarDias(hoy, n), hora = despiertaEl(p, fecha)
    if (hora && (n || hora > reloj)) return { fecha, hora }
  }
}
/** La que se pone en el iPhone, que no guarda fecha: suena la próxima vez que sea esa hora. */
export function alarmaParaPoner(p: Planner, ahora: Date): string | undefined {
  const a = proximaAlarma(p, ahora, 2)
  return a && (a.fecha === clave(ahora) || a.hora <= enHora(ahoraEn(ahora))) ? a.hora : undefined
}

export const semanaDeFabrica: (string | null)[] = [null, '07:00', '07:00', '07:00', '07:00', '07:00', null]

export function ponerDespertar(p: Planner, cambio: Partial<AjusteSueño>, hoy: string): Planner {
  const era = p.ajustes.sueño ?? {}, junto = { despertar: era.despertar ?? semanaDeFabrica, ...era, ...cambio }
  // Los cambios de un solo día sobran cuando ese día pasó
  const solo = Object.entries(junto.solo ?? {}).filter(([f]) => f >= hoy)
  const { solo: _, ...resto } = junto
  return ajustar(p, 'sueño', { ...resto, ...(solo.length && { solo: Object.fromEntries(solo) }) })
}
/** Solo ese día: otra hora, ninguna (vacío) o la de siempre (sin valor). */
export function despertarSolo(p: Planner, fecha: string, hora: string | undefined, hoy: string): Planner {
  const { [fecha]: _, ...otros } = p.ajustes.sueño?.solo ?? {}
  return ponerDespertar(p, { solo: hora === undefined ? otros : { ...otros, [fecha]: hora } }, hoy)
}

/** Lo primero con hora de ese día, si empieza antes de que te levantes o muy poco después. */
export function choque(p: Planner, fecha: string, hora: string, margen = 45) {
  const o = delDia(p, fecha).find(x => x.hora && !x.estado && x.hora >= '04:00')
  return o && enMinutos(o.hora!) < enMinutos(hora) + margen ? { titulo: o.titulo, hora: o.hora!, conviene: enHora(Math.max(0, enMinutos(o.hora!) - 60)) } : undefined
}

// ---- La semana ----

/** Minutos desde las 18: así las once de la noche va antes que la una de la mañana. */
export const desdeLaTarde = (hora: string) => vuelta(enMinutos(hora) - tarde)
const deVuelta = (n: number) => enHora(vuelta(Math.round(n) + tarde))
const promedio = (ns: number[]) => ns.reduce((a, b) => a + b, 0) / ns.length

export type SemanaDeSueño = {
  noches: number // cuántas se anotaron enteras
  promedio?: number // minutos por noche, con las siestas
  acosto?: string
  desperto?: string
  vaiven?: number // minutos entre la vez que te acostaste más temprano y la que más tarde
  bien: number // cuántas llegaron a la meta
}
export function resumenDeSueño(p: Planner, fechas: string[]): SemanaDeSueño {
  const ns = fechas.map(f => p.noches[f]).filter(n => dormido(n) !== undefined)
  if (!ns.length) return { noches: 0, bien: 0 }
  const acostadas = ns.map(n => desdeLaTarde(n.acosto!)), total = ns.map(n => dormidoEnTotal(n)!)
  return {
    noches: ns.length,
    promedio: Math.round(promedio(total)),
    acosto: deVuelta(promedio(acostadas)),
    desperto: deVuelta(promedio(ns.map((n, i) => acostadas[i] + dormido(n)!))),
    vaiven: ns.length > 2 ? Math.max(...acostadas) - Math.min(...acostadas) : undefined,
    bien: total.filter(t => t >= metaDe(p)).length,
  }
}

const medio = (ns: number[]) => [...ns].sort((a, b) => a - b)[Math.floor(ns.length / 2)]
/** Lo que se propone al anotar: lo de costumbre o, si todavía no hay, lo planeado. */
export function habitual(p: Planner, fecha: string): { acosto: string; desperto: string } {
  const previas = Array.from({ length: 21 }, (_, i) => p.noches[sumarDias(fecha, -i - 1)]).filter(n => dormido(n) !== undefined).slice(0, 7)
  const planeada = despiertaEl(p, fecha)
  const desperto = planeada ?? (previas.length ? deVuelta(medio(previas.map(n => desdeLaTarde(n.acosto!) + dormido(n)!))) : '07:00')
  return { acosto: previas.length ? deVuelta(medio(previas.map(n => desdeLaTarde(n.acosto!)))) : paraAcostarse(p, desperto), desperto }
}
