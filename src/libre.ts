import { alternar, bandeja, borrar, camposDe, crear, delDia, editar, hacerHoy, nombreDia, sumarDias, type Ocurrencia, type Planner } from './datos'
import { vistas, type Vista } from './Navegacion'

/** Lo que devuelve el modelo. Nada de esto se da por bueno sin revisarlo. */
export type Accion = Partial<Record<'tipo' | 'id' | 'titulo' | 'fecha' | 'hora' | 'categoria' | 'vista', string | null> & { minutos: number | null; dias: number[] | null }>

/** La agenda en pocas palabras, con ids cortos para que el modelo pueda nombrar cada cosa. */
export function agenda(p: Planner, ahora: Date, hoy: string, nombre: string) {
  const filas = [...Array.from({ length: 18 }, (_, i) => sumarDias(hoy, i - 3)).flatMap(f => delDia(p, f)), ...bandeja(p)].slice(0, 90)
  const refs = new Map(filas.map((o, i) => [`a${i + 1}`, o]))
  const texto = [
    `Ahora: ${nombreDia(hoy, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} (${hoy}), ${ahora.toTimeString().slice(0, 5)}.${nombre && ` La persona se llama ${nombre}.`}`,
    `Próximos días: ${Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i)).map(f => `${nombreDia(f, { weekday: 'long' })} ${f}`).join(', ')}.`,
    `Categorías: ${p.categorias.map(c => `${c.id} = ${c.nombre}`).join(', ')}.`,
    'Agenda:',
    ...[...refs].map(([id, o]) => [id, o.fecha, o.hora ?? '', o.minutos ?? '', o.titulo.replace(/[|\n]/g, ' ').slice(0, 80), o.estado ?? (o.actividad.dias ? 'pendiente, se repite' : 'pendiente')].join(' | ')),
    ...(refs.size ? [] : ['(vacía)']),
  ].join('\n')
  return { texto, refs }
}

const dia = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && sumarDias(s, 0) === s ? s : undefined
const hora = (s: unknown) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : undefined
const minutos = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 1440 ? n : undefined
const titulo = (s: unknown) => typeof s === 'string' ? s.trim().slice(0, 200) || undefined : undefined

/** Revisa lo que pidió el modelo y arma un solo cambio, que se deshace de una vez. */
export function preparar(acciones: unknown, refs: Map<string, Ocurrencia>, p: Planner, hoy: string) {
  const pasos: ((q: Planner) => Planner)[] = []
  const usadas = new Set<string>()
  let vista: Vista | undefined
  for (const a of (Array.isArray(acciones) ? acciones : []).slice(0, 15) as Accion[]) {
    if (!a || typeof a !== 'object') continue
    if (a.tipo === 'abrir') { vista = vistas.find(v => v === a.vista) ?? vista; continue }
    const categoria = p.categorias.find(c => c.id === a.categoria)?.id
    if (a.tipo === 'anotar') {
      const t = titulo(a.titulo)
      if (!t) continue
      const dias = Array.isArray(a.dias) ? [...new Set(a.dias.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))] : []
      const h = hora(a.hora)
      pasos.push(q => crear(q, { titulo: t, categoria, hora: h, minutos: minutos(a.minutos), dias, fecha: dia(a.fecha) ?? (h || dias.length ? hoy : '') }))
      continue
    }
    const o = a.id ? refs.get(a.id) : undefined
    if (!o || usadas.has(a.id!)) continue // una sola acción por actividad: la segunda partiría de datos viejos
    if (a.tipo === 'completar') pasos.push(q => o.estado === 'hecha' ? q : o.fecha ? alternar(q, o) : hacerHoy(q, o, hoy))
    else if (a.tipo === 'borrar') pasos.push(q => borrar(q, o, 'dia'))
    else if (a.tipo === 'cambiar') {
      const h = hora(a.hora) ?? o.hora
      pasos.push(q => editar(q, o, {
        ...camposDe(o), titulo: titulo(a.titulo) ?? o.titulo, categoria: categoria ?? o.categoria, hora: h, minutos: minutos(a.minutos) ?? o.minutos,
        fecha: dia(a.fecha) ?? (o.fecha || (h ? hoy : '')),
      }, 'dia'))
    } else continue
    usadas.add(a.id!)
  }
  return { vista, cuantos: pasos.length, cambio: pasos.length ? (q: Planner) => pasos.reduce((x, f) => f(x), q) : undefined }
}
