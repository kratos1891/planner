import type { Evento } from '../supabase/functions/calendario/leer.ts'
import { clave, enHora, enMinutos, horario, nombreDia, porHora, sumarDias, type Ocurrencia } from './datos.ts'
import { simple } from './frase.ts'

/** Un calendario de Google conectado. `fallo`: por qué no se pudo leer la última vez. */
export type Calendario = { id: string; nombre: string; fallo?: string }
export type Leido = Calendario & { eventos?: Evento[] }
/** Los eventos de Google de un día. */
export type Eventos = (fecha: string) => Ocurrencia[]

const colores = ['#5b9bff', '#f2b84b', '#5fc6a0', '#d48cf0', '#f28b82']

/** Pone cada evento en sus días y en la hora de acá. El que pasa de medianoche o dura varios días aparece en todos. */
export function repartir(calendarios: Leido[]) {
  const dias = new Map<string, Ocurrencia[]>()
  calendarios.forEach((c, i) => c.eventos?.forEach(e => {
    const cada = (desde: string, hasta: string, horas: (fecha: string) => { hora?: string; minutos?: number }) => {
      for (let f = desde, n = 0; f <= hasta && n < 370; f = sumarDias(f, 1), n++) {
        const o: Ocurrencia = {
          titulo: e.titulo, enlace: e.enlace, notas: e.notas, ...horas(f), fecha: f, actividad: { id: `google|${c.id}|${e.id}`, titulo: e.titulo, desde },
          evento: { calendario: c.nombre, color: colores[i % colores.length], lugar: e.lugar, libre: e.libre, desde, hasta },
        }
        dias.set(f, [...(dias.get(f) ?? []), o])
      }
    }
    if ('dia' in e) return cada(e.dia, sumarDias(e.hasta, -1), () => ({}))
    const a = new Date(e.inicio), b = new Date(Math.max(new Date(e.fin).getTime(), a.getTime()))
    const primero = clave(a), minuto = (d: Date) => d.getHours() * 60 + d.getMinutes()
    cada(primero, clave(new Date(Math.max(a.getTime(), b.getTime() - 1))), f => {
      const ini = f === primero ? minuto(a) : 0, fin = f === clave(b) ? minuto(b) : 1440
      return ini === 0 && fin === 1440 ? {} : { hora: enHora(ini), minutos: fin - ini || undefined }
    })
  }))
  for (const os of dias.values()) os.sort(porHora)
  return dias
}

/** Si uno no se pudo leer, sigue mostrando lo último que se supo de él. */
export const conLoDeAntes = (nuevos: Leido[], antes: Leido[] = []) =>
  nuevos.map(c => c.fallo ? { ...c, eventos: antes.find(x => x.id === c.id)?.eventos } : c)

/** Si ya copiaste ese evento a tu planner, no hace falta verlo dos veces. */
export const copiado = (propias: Ocurrencia[], e: Ocurrencia) => propias.some(o => o.hora === e.hora && simple(o.titulo) === simple(e.titulo))
/** Lo tuyo y lo de Google de un mismo día, en orden. */
export const juntar = (propias: Ocurrencia[], ajenas: Ocurrencia[]) => !ajenas.length ? propias
  : [...propias, ...ajenas.filter(e => !copiado(propias, e))].sort(porHora)

/** De qué serie es una vez de un evento: su identificador, sin el momento. */
export const serieDe = (o: Ocurrencia) => o.actividad.id.replace(/\|[^|]*$/, '')
/** Los de hoy que ya terminaron no cuentan: no hay forma de marcarlos como hechos. */
export const queSiguen = (eventos: Eventos, ahora: Date): Eventos => {
  const hoy = clave(ahora), minuto = ahora.getHours() * 60 + ahora.getMinutes()
  return f => eventos(f).filter(o => f !== hoy || !o.hora || termina(o) > minuto)
}
export const termina = (o: Ocurrencia) => enMinutos(o.hora!) + (o.minutos ?? 30)
/** Cuándo es, dicho completo. El que dura varios días lleva el primero y el último. */
export function cuandoDe(o: Ocurrencia) {
  const { desde, hasta } = o.evento!, corto = (f: string) => nombreDia(f, { day: 'numeric', month: 'long' })
  return desde === hasta ? `${nombreDia(o.fecha)} · ${horario(o) ?? 'Todo el día'}` : `${corto(desde)} al ${corto(hasta)}${o.hora ? ` · Este día, ${horario(o)}` : ''}`
}
/** El enlace de la reunión, si trae uno. */
export const reunion = (o: Ocurrencia) => /^https:\/\//.test(o.enlace ?? '') ? o.enlace : undefined
/** Para abrir ese día en Google Calendar. */
export const enGoogle = (o: Ocurrencia) => `https://calendar.google.com/calendar/r/day/${o.fecha.split('-').map(Number).join('/')}`

/** Los de esos días, cada uno una sola vez aunque dure varios. */
export function seguidos(eventos: Eventos, desde: string, dias: number) {
  const vistos = new Set<string>()
  return Array.from({ length: dias }, (_, i) => eventos(sumarDias(desde, i))).flat().filter(o => !vistos.has(o.actividad.id) && vistos.add(o.actividad.id))
}
