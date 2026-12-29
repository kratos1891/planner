import { alternar, bandeja, borrar, camposDe, crear, delDia, editar, hacerHoy, largoNotas, largoPaso, maximoPasos, nombreDia, puestoDe, seRepite, sumarDias, type Ocurrencia, type Planner, type Repeticion } from './datos'
import { seguidos, type Eventos } from './eventos'
import { vistas, type Vista } from './Navegacion'

/** Lo que devuelve el modelo. Nada de esto se da por bueno sin revisarlo. */
export type Accion = Partial<Record<'tipo' | 'id' | 'titulo' | 'fecha' | 'hora' | 'categoria' | 'vista' | 'unidad' | 'hasta' | 'notas', string | null> & { minutos: number | null; cada: number | null; puesto: number | null; dias: number[] | null; pasos: string[] | null }>

/** La agenda en pocas palabras, con ids cortos para que el modelo pueda nombrar cada cosa. */
export function agenda(p: Planner, ahora: Date, hoy: string, nombre: string, eventos: Eventos = () => []) {
  const ajenos = seguidos(eventos, hoy, 15).slice(0, 40)
  const filas = [...Array.from({ length: 18 }, (_, i) => sumarDias(hoy, i - 3)).flatMap(f => delDia(p, f)), ...bandeja(p)].slice(0, 90 - ajenos.length)
  const refs = new Map(filas.map((o, i) => [`a${i + 1}`, o]))
  const corto = (s: string, n: number) => s.replace(/[|\n]/g, ' ').slice(0, n)
  const texto = [
    `Ahora: ${nombreDia(hoy, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} (${hoy}), ${ahora.toTimeString().slice(0, 5)}.${nombre && ` La persona se llama ${nombre}.`}`,
    `Próximos días: ${Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i)).map(f => `${nombreDia(f, { weekday: 'long' })} ${f}`).join(', ')}.`,
    `Categorías: ${p.categorias.map(c => `${c.id} = ${c.nombre}`).join(', ')}.`,
    'Agenda:',
    ...[...refs].map(([id, o]) => [id, o.fecha, o.hora ?? '', o.minutos ?? '', corto(o.titulo, 80), o.estado ?? (seRepite(o.actividad) ? 'pendiente, se repite' : 'pendiente'),
      ...(o.notas || o.pasos ? [corto(o.notas ?? '', 120)] : []), ...(o.pasos ? [corto(o.pasos.filter(p => !p.hecho).map(p => p.texto).join(', '), 160)] : [])].join(' | ')),
    ...(refs.size ? [] : ['(vacía)']),
    ...(ajenos.length ? ['Eventos de Google Calendar (fecha | hora | minutos | título | lugar). Solo para leer, no se pueden cambiar:',
      ...ajenos.map(o => [o.fecha, o.hora ?? 'todo el día', o.minutos ?? '', corto(o.titulo, 80), corto(o.evento?.lugar ?? '', 60)].join(' | '))] : []),
  ].join('\n')
  return { texto, refs }
}

const dia = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && sumarDias(s, 0) === s ? s : undefined
const hora = (s: unknown) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : undefined
const minutos = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 1440 ? n : undefined
const titulo = (s: unknown) => typeof s === 'string' ? s.trim().slice(0, 200) || undefined : undefined
const notas = (s: unknown) => typeof s === 'string' ? s.trim().slice(0, largoNotas) || undefined : undefined
const pasos = (x: unknown) => Array.isArray(x) ? x.flatMap(t => typeof t === 'string' && t.trim() ? [{ texto: t.trim().slice(0, largoPaso) }] : []) : []

/** Cada cuánto se repite, si lo que mandó tiene sentido para esa fecha. */
function repeticion(a: Accion, fecha: string): Repeticion {
  const dias = Array.isArray(a.dias) ? [...new Set(a.dias.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))] : []
  const u = typeof a.unidad === 'string' ? /^(?:d[ií]a|semana|mes|a[ñn]o)(?:s|es)?$/i.exec(a.unidad)?.[0][0].toLowerCase() : undefined // "días" vale igual que "dia"
  const cada = typeof a.cada === 'number' && Number.isInteger(a.cada) && a.cada >= 1 ? a.cada : undefined
  if (dias.length) return { dias, cadaSemanas: u === 's' && cada && cada <= 52 ? cada : undefined }
  if (!cada) return {}
  if (u === 'd' && cada <= 366) return { cadaDias: cada }
  if (u === 's' && cada <= 52) return { cadaDias: cada * 7 }
  const meses = u === 'm' ? cada : u === 'a' ? cada * 12 : 0
  if (!meses || meses > 240) return {}
  // El puesto lo dice la fecha: el modelo solo aclara si es "el segundo martes" o "el 12"
  const { puesto, ultimo } = puestoDe(fecha)
  return { cadaMeses: meses, puesto: a.puesto === -1 && ultimo ? -1 : a.puesto && a.puesto > 0 ? puesto : undefined }
}

/** Revisa lo que pidió el modelo y arma un solo cambio, que se deshace de una vez. */
export function preparar(acciones: unknown, refs: Map<string, Ocurrencia>, p: Planner, hoy: string) {
  const cambios: ((q: Planner) => Planner)[] = []
  const usadas = new Set<string>()
  let vista: Vista | undefined
  for (const a of (Array.isArray(acciones) ? acciones : []).slice(0, 15) as Accion[]) {
    if (!a || typeof a !== 'object') continue
    if (a.tipo === 'abrir') { vista = vistas.find(v => v === a.vista) ?? vista; continue }
    const categoria = p.categorias.find(c => c.id === a.categoria)?.id
    if (a.tipo === 'anotar') {
      const t = titulo(a.titulo)
      if (!t) continue
      const h = hora(a.hora), f = dia(a.fecha) ?? hoy, repite = repeticion(a, f), listado = pasos(a.pasos).slice(0, maximoPasos)
      cambios.push(q => crear(q, {
        titulo: t, categoria, hora: h, minutos: minutos(a.minutos), notas: notas(a.notas), pasos: listado.length ? listado : undefined,
        ...repite, hasta: dia(a.hasta), fecha: dia(a.fecha) ?? (h || seRepite(repite) ? hoy : ''),
      }))
      continue
    }
    const o = a.id ? refs.get(a.id) : undefined
    if (!o || usadas.has(a.id!)) continue // una sola acción por actividad: la segunda partiría de datos viejos
    if (a.tipo === 'completar') cambios.push(q => o.estado === 'hecha' ? q : o.fecha ? alternar(q, o) : hacerHoy(q, o, hoy))
    else if (a.tipo === 'borrar') cambios.push(q => borrar(q, o, 'dia'))
    else if (a.tipo === 'cambiar') {
      const h = hora(a.hora) ?? o.hora, todos = [...(o.pasos ?? []), ...pasos(a.pasos).filter(x => !o.pasos?.some(y => y.texto === x.texto))].slice(0, maximoPasos)
      cambios.push(q => editar(q, o, {
        ...camposDe(o), notas: notas(a.notas) ?? o.notas, pasos: todos.length ? todos : undefined, titulo: titulo(a.titulo) ?? o.titulo, categoria: categoria ?? o.categoria, hora: h, minutos: minutos(a.minutos) ?? o.minutos,
        fecha: dia(a.fecha) ?? (o.fecha || (h ? hoy : '')),
      }, 'dia'))
    } else continue
    usadas.add(a.id!)
  }
  return { vista, cuantos: cambios.length, cambio: cambios.length ? (q: Planner) => cambios.reduce((x, f) => f(x), q) : undefined }
}
