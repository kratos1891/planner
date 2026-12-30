import { apartadosDe, esPropio, menuDe } from './apartados.ts'
import { anotarCompras, comidasDel, momentosDe, ponerComida } from './comidas.ts'
import { alternar, bandeja, borrar, camposDe, crear, delDia, editar, hacerHoy, largoNotas, largoPaso, maximoPasos, nombreDia, puestoDe, seRepite, sumarDias, type Ocurrencia, type Pantalla, type Planner, type Repeticion } from './datos.ts'
import { despertarSolo, dormido, metaDe, ponerDespertar, proximaAlarma } from './dormir.ts'
import { simple } from './frase.ts'
import { textoProgramada, programada, textoSerie, mejorSerie, unidadDe } from './gimnasio.ts'
import { compras, renglonesDe } from './listas.ts'
import { textoAvance } from './propios.ts'
import { estilos, evitables, objetivoDe, objetivos, saludDe } from './salud.ts'
import { seguidos, type Eventos } from './eventos.ts'

/** Lo que devuelve el modelo. Nada de esto se da por bueno sin revisarlo. */
export type Accion = Partial<Record<'tipo' | 'id' | 'titulo' | 'fecha' | 'hora' | 'categoria' | 'vista' | 'unidad' | 'hasta' | 'notas' | 'momento', string | null> & { minutos: number | null; cada: number | null; puesto: number | null; dias: number[] | null; pasos: string[] | null }>

const corto = (s: string, n: number) => s.replace(/[|\n]/g, ' ').slice(0, n)

/** Lo de los apartados a la vista, en un renglón cada uno. */
function apartados(p: Planner, ahora: Date, hoy: string): string[] {
  const menu = menuDe(p), ve = new Set(menu.map(a => a.id)), van: (string | false | undefined)[] = [`Pantallas: ${menu.map(a => a.nombre).join(', ')}.`]
  if (ve.has('sueño')) {
    const noches = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, -i)).flatMap(f => { const n = p.noches[f], d = dormido(n); return d ? [`${f} de ${n.acosto} a ${n.desperto}`] : [] }), a = proximaAlarma(p, ahora)
    van.push(`Sueño (meta ${metaDe(p) / 60} h): ${noches.join(', ') || 'sin anotar'}. Alarma: ${a ? `${a.fecha} ${a.hora}` : 'ninguna'}.`)
  }
  if (ve.has('gimnasio') && (p.rutinas.length || p.entrenos.length)) van.push(
    ...p.rutinas.slice(0, 6).map(r => { const a = programada(p, r.id, hoy); return `Rutina ${corto(r.nombre, 40)}${a ? ` (${textoProgramada(a)})` : ''}: ${corto(r.ejercicios.map(e => `${e.nombre} ${e.series}x${e.reps}`).join(', '), 300)}.` }),
    p.entrenos.length > 0 && `Últimos entrenamientos: ${[...p.entrenos].sort((a, b) => b.id - a.id).slice(0, 4).map(s => `${s.fecha} ${corto(s.ejercicios?.map(e => `${e.nombre} ${textoSerie(mejorSerie(e.series), e.en, unidadDe(p))}`).join(', ') ?? s.texto, 160)}`).join('; ')}.`)
  if (ve.has('comidas')) {
    const dias = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i)).flatMap(f => { const c = comidasDel(p, f).filter(m => m.comida); return c.length ? [`${f} ${c.map(m => `${m.nombre} ${corto(m.comida!.texto, 50)}`).join(', ')}`] : [] })
    const falta = renglonesDe(p, compras).filter(r => !r.hecho)
    van.push(`Momentos de comida: ${momentosDe(p).map(m => m.nombre).join(', ')}. Planeadas: ${dias.join('; ') || 'ninguna'}.`, falta.length > 0 && `Lista de compras: ${corto(falta.map(r => r.texto).join(', '), 300)}.`)
  }
  const s = saludDe(p), objetivo = ve.has('salud') && objetivoDe(p, hoy)
  // Solo el objetivo y qué come: la edad, el peso y lo que anota de su cuerpo no salen de acá
  if (objetivo) van.push(`Objetivo de salud: ${objetivos[objetivo].nombre.toLowerCase()}.`)
  if (s.estilo || s.evita || s.noGusta) van.push(`Come: ${[s.estilo && estilos[s.estilo].nombre.toLowerCase(), ...(s.evita ?? []).map(e => `sin ${evitables[e].toLowerCase()}`), ...(s.noGusta?.length ? [`no le gusta ${corto(s.noGusta.join(', '), 120)}`] : [])].filter(Boolean).join(', ')}. Respetalo siempre al proponer comidas.`)
  for (const a of menu) if (esPropio(a.id) && a.fichas?.length) van.push(`${a.nombre}: ${corto(a.fichas.filter(f => f.tipo !== 'nota').map(f => `${f.nombre} ${corto(textoAvance(p, f, hoy), 60)}`).join('; '), 300)}.`)
  return van.filter((x): x is string => !!x)
}

/** Lo que recibe la función `asistente`. Lo que no entra se corta por renglones enteros, desde lo más lejano. */
const maximoAgenda = 7000
const queEntren = <T>(xs: T[], renglon: (x: T) => string, lugar: number) => { const n = xs.findIndex(x => (lugar -= renglon(x).length + 1) < 0); return n < 0 ? xs : xs.slice(0, n) }

/** La agenda en pocas palabras, con ids cortos para que el modelo pueda nombrar cada cosa. */
export function agenda(p: Planner, ahora: Date, hoy: string, nombre: string, eventos: Eventos = () => []) {
  const cabeza = [
    `Ahora: ${nombreDia(hoy, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} (${hoy}), ${ahora.toTimeString().slice(0, 5)}.${nombre && ` La persona se llama ${nombre}.`}`,
    `Próximos días: ${Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i)).map(f => `${nombreDia(f, { weekday: 'long' })} ${f}`).join(', ')}.`,
    `Categorías: ${p.categorias.map(c => `${c.id} = ${c.nombre}`).join(', ')}.`,
    ...apartados(p, ahora, hoy),
  ].join('\n').slice(0, 3500)
  const ajeno = (o: Ocurrencia) => [o.fecha, o.hora ?? 'todo el día', o.minutos ?? '', corto(o.titulo, 80), corto(o.evento?.lugar ?? '', 60)].join(' | ')
  const ajenos = queEntren(seguidos(eventos, hoy, 15).slice(0, 40), ajeno, 1200)
  const deGoogle = ajenos.length ? ['Eventos de Google Calendar (fecha | hora | minutos | título | lugar). Solo para leer, no se pueden cambiar:', ...ajenos.map(ajeno)].join('\n') : ''
  const fila = (o: Ocurrencia) => [o.fecha, o.hora ?? '', o.minutos ?? '', corto(o.titulo, 80), o.estado ?? (seRepite(o.actividad) ? 'pendiente, se repite' : 'pendiente'),
    ...(o.notas || o.pasos ? [corto(o.notas ?? '', 120)] : []), ...(o.pasos ? [corto(o.pasos.filter(p => !p.hecho).map(p => p.texto).join(', '), 160)] : [])].join(' | ')
  // Primero lo de hoy en adelante y la bandeja: si algo no entra, que sea lo que ya pasó
  const orden = [...Array.from({ length: 15 }, (_, i) => i), -1, -2, -3], delDias = (n: number) => delDia(p, sumarDias(hoy, n))
  const filas = queEntren([...orden.slice(0, 3).flatMap(delDias), ...bandeja(p).slice(0, 30), ...orden.slice(3).flatMap(delDias)].slice(0, 90), o => `a00 | ${fila(o)}`, maximoAgenda - cabeza.length - deGoogle.length - 20)
  const refs = new Map(filas.map((o, i) => [`a${i + 1}`, o]))
  return { texto: [cabeza, 'Agenda:', ...[...refs].map(([id, o]) => `${id} | ${fila(o)}`), ...(refs.size ? [] : ['(vacía)']), deGoogle].filter(Boolean).join('\n'), refs }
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
  let vista: Pantalla | undefined
  for (const a of (Array.isArray(acciones) ? acciones : []).slice(0, 40) as Accion[]) {
    if (!a || typeof a !== 'object') continue
    if (a.tipo === 'abrir') { const v = simple(String(a.vista ?? '')); vista = apartadosDe(p).find(x => simple(x.id) === v || simple(x.nombre) === v)?.id ?? vista; continue }
    if (a.tipo === 'comprar') {
      const cosas = pasos(a.pasos).map(x => x.texto)
      if (cosas.length) cambios.push(q => anotarCompras(q, cosas))
      continue
    }
    if (a.tipo === 'comida') {
      const m = momentosDe(p).find(x => simple(x.nombre) === simple(String(a.momento ?? ''))), t = titulo(a.titulo), f = dia(a.fecha)
      if (m && t && f) cambios.push(q => ponerComida(q, f, m.id, t))
      continue
    }
    if (a.tipo === 'despertar') {
      const h = hora(a.hora), f = dia(a.fecha)
      if (h && f && f >= hoy) cambios.push(q => { const con = despertarSolo(q, f, h, hoy); return q.ajustes.sueño?.alarma ? con : ponerDespertar(con, { alarma: true, despertar: q.ajustes.sueño?.despertar ?? Array<null>(7).fill(null) }, hoy) })
      continue
    }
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
