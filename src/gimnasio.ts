import { borrar, clave, crear, delDia, editar, marcar, nuevoId, ocurrenciaDe, proxima, seRepite, sumarDias, textoRepeticion, type Actividad, type Ocurrencia, type Planner, type Sesion } from './datos.ts'
import { simple } from './frase.ts'
import type { Objetivo } from './salud.ts'

export type EnQue = 'seg' | 'min' // sin esto, repeticiones
export type Ejercicio = {
  nombre: string
  series: number
  reps: string // "8-10", o "40" si va por tiempo
  en?: EnQue
  peso?: number
  descanso?: number // segundos entre series
  nota?: string
}
/** `enlace`: el video o la página de donde salió. */
export type Rutina = { id: string; nombre: string; ejercicios: Ejercicio[]; orden?: number; enlace?: string }
/** Lo que se hizo en una serie: cuántas repeticiones, o cuánto tiempo, y con qué peso. */
export type Serie = { n: number; peso?: number }
export type Hecho = { nombre: string; en?: EnQue; series: Serie[] }
export type AjusteGimnasio = { unidad?: 'lb'; descanso?: number; meta?: number }

export const maximoEjercicios = 30, maximoSeries = 20

// ---- Los ejercicios más comunes, para escribirlos rápido y saber qué se trabaja ----

export const grupos = ['Piernas', 'Pecho', 'Espalda', 'Hombros', 'Brazos', 'Abdomen', 'Cardio'] as const
export type Grupo = (typeof grupos)[number]
const deCadaGrupo: Record<Grupo, string[]> = {
  Piernas: ['Sentadillas', 'Prensa', 'Peso muerto', 'Peso muerto rumano', 'Estocadas', 'Extensión de cuádriceps', 'Curl femoral', 'Hip thrust', 'Puente de glúteos', 'Elevación de gemelos', 'Sentadilla búlgara', 'Sentadilla goblet', 'Aductores', 'Abductores', 'Subidas al banco'],
  Pecho: ['Press de banca', 'Press inclinado', 'Press con mancuernas', 'Aperturas', 'Cruces en polea', 'Flexiones', 'Fondos', 'Pec deck'],
  Espalda: ['Remo con barra', 'Remo con mancuerna', 'Remo en polea', 'Jalón al pecho', 'Dominadas', 'Pullover', 'Superman', 'Hiperextensiones', 'Encogimientos'],
  Hombros: ['Press militar', 'Press de hombros con mancuernas', 'Vuelos laterales', 'Vuelos posteriores', 'Face pull', 'Remo al mentón'],
  Brazos: ['Curl de bíceps', 'Curl martillo', 'Curl con barra', 'Extensión de tríceps', 'Tríceps en polea', 'Press francés', 'Fondos en banco'],
  Abdomen: ['Plancha', 'Plancha lateral', 'Abdominales', 'Elevación de piernas', 'Giros rusos', 'Rueda abdominal', 'Escaladores'],
  Cardio: ['Caminata', 'Trote', 'Bicicleta', 'Elíptico', 'Remo ergómetro', 'Saltar la cuerda', 'Burpees', 'Natación'],
}
export const conocidos = grupos.flatMap(g => deCadaGrupo[g].map(nombre => ({ nombre, grupo: g })))
const porTiempo: Record<string, EnQue> = { plancha: 'seg', 'plancha lateral': 'seg', escaladores: 'seg', caminata: 'min', trote: 'min', bicicleta: 'min', eliptico: 'min', 'remo ergometro': 'min', 'saltar la cuerda': 'min', natacion: 'min' }

/** El mismo ejercicio, aunque esté escrito distinto o en singular. */
const igual = (nombre: string) => simple(nombre).replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean).map(x => x.length > 4 ? x.replace(/s$/, '') : x).join(' ')
const grupoPorNombre = new Map(conocidos.map(c => [igual(c.nombre), c.grupo]))
const señas: [RegExp, Grupo][] = [
  [/sentadilla|prensa|pierna|estocada|gemelo|glute|cuadricep|femoral|muerto|hip|aductor|abductor|isquio|zancada/, 'Piernas'],
  [/banca|pecho|apertura|flexion|lagartija|pec|inclinado|declinado/, 'Pecho'],
  [/remo|dominada|jalon|espalda|dorsal|pull|lumbar/, 'Espalda'],
  [/hombro|militar|lateral|posterior|deltoide|trapecio/, 'Hombros'],
  [/bicep|tricep|curl|martillo|frances|brazo|antebrazo/, 'Brazos'],
  [/abdominal|plancha|abdomen|core|oblicuo|crunch/, 'Abdomen'],
  [/cardio|correr|trote|bici|caminata|cinta|eliptico|cuerda|burpee|nata|spinning/, 'Cardio'],
]
export function grupoDe(nombre: string): Grupo | undefined {
  const n = igual(nombre)
  return grupoPorNombre.get(n) ?? señas.find(([re]) => re.test(n))?.[1]
}
export const enDe = (nombre: string): EnQue | undefined => porTiempo[simple(nombre).trim()]
export const gruposDe = (es: { nombre: string }[]) => {
  const estan = new Set(es.map(e => grupoDe(e.nombre)))
  return grupos.filter(g => estan.has(g))
}

// ---- Cómo se escribe ----

export const unidadDe = (p: Planner) => p.ajustes.gimnasio?.unidad ?? 'kg'
export const enPeso = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',')
const enQue = { seg: 's', min: 'min' }
export const cuantas = (n: number | string, en?: EnQue) => en ? `${n} ${enQue[en]}` : String(n)
/** "4 × 8-10", "3 × 40 s". */
export const textoSeries = ({ series, reps, en }: Pick<Ejercicio, 'series' | 'reps' | 'en'>) => `${series} × ${cuantas(reps, en)}`
export const textoSerie = ({ n, peso }: Serie, en: EnQue | undefined, unidad: string) => peso ? `${enPeso(peso)} ${unidad} × ${cuantas(n, en)}` : cuantas(n, en)
export const textoDescanso = (seg: number) => seg < 60 ? `${seg} s` : `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')} min`
/** De "8-10", el más alto: es al que hay que llegar. */
export const topeDe = (reps: string) => Math.max(0, ...[...reps.matchAll(/\d+/g)].map(m => Number(m[0])))
const pisoDe = (reps: string) => Number(/\d+/.exec(reps)?.[0] ?? 0)

export const volumen = (s: Pick<Sesion, 'ejercicios'>) => (s.ejercicios ?? []).reduce((n, e) => n + (e.en ? 0 : e.series.reduce((m, x) => m + x.n * (x.peso ?? 0), 0)), 0)
export const textoSesion = (nombre: string, es: Hecho[]) => {
  const series = es.reduce((n, e) => n + e.series.length, 0)
  return `${nombre}: ${es.length} ${es.length === 1 ? 'ejercicio' : 'ejercicios'}, ${series} ${series === 1 ? 'serie' : 'series'}`
}

// ---- Cuándo toca ----
// Los días y la hora de una rutina son los de una actividad que se repite, con `rutina`. Así aparece en Hoy y en la semana, avisa y la ve el widget.

/** La que sigue tocando: al cambiar los días, la anterior queda cortada con lo que ya se hizo. */
export const programada = (p: Planner, id: string, hoy: string) => p.actividades.find(a => a.rutina === id && seRepite(a) && proxima(a, hoy, 366))
export const textoProgramada = (a: Actividad) => `${textoRepeticion(a, a.desde)}${a.hora ? `, ${a.hora}` : ''}`

/** Los entrenamientos que tocan ese día y que todavía tienen su rutina. */
export const tocan = (p: Planner, fecha: string) => delDia(p, fecha).filter(o => o.rutina && p.rutinas.some(r => r.id === o.rutina))

/** Lo próximo que toca, desde ese día y hasta dos semanas después. */
export function proximoEntreno(p: Planner, desde: string): Ocurrencia | undefined {
  for (let n = 0; n < 14; n++) {
    const o = tocan(p, sumarDias(desde, n)).find(x => !x.estado)
    if (o) return o
  }
}

const categoriaDe = (p: Planner) => p.categorias.find(c => c.id === 'entreno')?.id
export type Horario = { dias: number[]; hora?: string; minutos?: number }
/** Cambia los días de una rutina desde hoy, sin tocar lo que ya se hizo. Sin días, deja de estar en el planner. */
export function programar(p: Planner, r: Rutina, { dias, hora, minutos }: Horario, hoy: string): Planner {
  const a = programada(p, r.id, hoy)
  const datos = { titulo: r.nombre, categoria: a?.categoria ?? categoriaDe(p), hora, minutos, rutina: r.id, dias }
  if (!a) return dias.length ? crear(p, { ...datos, fecha: hoy }) : p
  const desde = proxima(a, a.desde > hoy ? a.desde : hoy, 366)
  if (!desde) return dias.length ? crear(p, { ...datos, fecha: hoy }) : p
  const o = ocurrenciaDe(p, a, desde)
  if (!dias.length) return borrar(p, o, 'siguientes')
  if (a.titulo === r.nombre && a.hora === hora && a.minutos === minutos && String(a.dias) === String(dias)) return p
  return editar(p, o, { ...datos, prioridad: a.prioridad, avisos: a.avisos, notas: a.notas, enlace: a.enlace, pasos: a.pasos, ...(a.cadaSemanas && { cadaSemanas: a.cadaSemanas }), fecha: hoy }, 'siguientes')
}

export const guardarRutina = (p: Planner, r: Rutina): Planner => ({
  ...p, rutinas: p.rutinas.some(x => x.id === r.id) ? p.rutinas.map(x => x.id === r.id ? r : x) : [...p.rutinas, { orden: Date.now(), ...r }],
})
/** Lo entrenado queda en el historial. */
export const borrarRutina = (p: Planner, r: Rutina, hoy: string): Planner => {
  const q = programar(p, r, { dias: [] }, hoy)
  return { ...q, rutinas: q.rutinas.filter(x => x.id !== r.id) }
}

// ---- Entrenar ----

/** Un entrenamiento a medio hacer. Queda en el dispositivo hasta terminarlo. */
export type EnCurso = {
  empezo: number
  rutina?: string
  nombre: string
  fecha: string
  ejercicios: (Ejercicio & { hechas: { n: string; peso: string; lista: boolean }[] })[]
  descansa?: { hasta: number; total: number }
}

const parecido = (a: string, b: string) => igual(a) === igual(b)
/** La última vez que se hizo ese ejercicio. */
export function ultimaVez(p: Planner, nombre: string): (Hecho & { fecha: string }) | undefined {
  for (const s of [...p.entrenos].sort((a, b) => b.id - a.id)) {
    const e = s.ejercicios?.find(x => parecido(x.nombre, nombre) && x.series.length)
    if (e) return { ...e, fecha: s.fecha }
  }
}

/** Una fila por serie, con lo de la vez pasada ya escrito. */
export function filasDe(p: Planner, e: Ejercicio): EnCurso['ejercicios'][number] {
  const antes = ultimaVez(p, e.nombre), sube = siguiente(p, e)
  return {
    ...e,
    hechas: Array.from({ length: Math.max(1, e.series) }, (_, i) => {
      const s = antes?.series[Math.min(i, antes.series.length - 1)], peso = sube ?? s?.peso ?? e.peso
      return { n: String((sube ? pisoDe(e.reps) : s?.n) || pisoDe(e.reps) || ''), peso: peso === undefined ? '' : enPeso(peso), lista: false }
    }),
  }
}
export const empezar = (p: Planner, r: Rutina | undefined, ahora: Date): EnCurso => ({
  empezo: ahora.getTime(), rutina: r?.id, nombre: r?.nombre ?? 'Entrenamiento libre', fecha: clave(ahora), ejercicios: (r?.ejercicios ?? []).map(e => filasDe(p, e)),
})

export const aNumero = (t: string) => { const n = Number(t.trim().replace(',', '.')); return t.trim() && Number.isFinite(n) && n >= 0 && n < 10_000 ? Math.round(n * 100) / 100 : undefined }

/** Lo tildado, listo para guardar. */
export const hechosDe = (c: EnCurso): Hecho[] => c.ejercicios.map(({ nombre, en, hechas }): Hecho => ({
  nombre, ...(en && { en }),
  series: hechas.filter(h => h.lista).map(h => { const peso = aNumero(h.peso); return { n: aNumero(h.n) ?? 0, ...(peso && { peso }) } }),
})).filter(e => e.series.length)

/** Lo guarda en el historial y marca como hecho el entrenamiento de ese día, si estaba en el planner. */
export function terminar(p: Planner, c: EnCurso, ahora: Date): Planner {
  const ejercicios = hechosDe(c)
  if (!ejercicios.length) return p
  const minutos = Math.max(1, Math.min(600, Math.round((ahora.getTime() - c.empezo) / 60_000)))
  const sesion: Sesion = { id: ahora.getTime(), fecha: c.fecha, texto: textoSesion(c.nombre, ejercicios), ...(c.rutina && { rutina: c.rutina }), minutos, ejercicios }
  const o = c.rutina ? delDia(p, c.fecha).find(x => x.rutina === c.rutina && !x.estado) : undefined
  const q = { ...p, entrenos: [sesion, ...p.entrenos] }
  return o ? marcar(q, o, 'hecha') : q
}

// ---- Cómo viene ----

/** Los días de esa lista en que se entrenó: lo anotado, y lo que se marcó como hecho sin anotarlo. */
export const diasEntrenados = (p: Planner, fechas: string[]) => {
  const anotados = new Set(p.entrenos.map(s => s.fecha))
  return fechas.filter(f => anotados.has(f) || tocan(p, f).some(o => o.estado === 'hecha'))
}
/** Cuántas veces por semana: lo programado o, si no hay nada, la meta. */
export const metaSemanal = (p: Planner, semana: string[]) => p.ajustes.gimnasio?.meta ?? (semana.filter(f => tocan(p, f).length).length || p.metas.entreno || 3)

/** Qué serie vale más: la de más peso y, con el mismo, la de más repeticiones. */
const vale = (a: Serie, b: Serie) => (a.peso ?? 0) - (b.peso ?? 0) || a.n - b.n
export const mejorSerie = (ss: Serie[]) => ss.reduce((m, s) => vale(s, m) > 0 ? s : m)

export type Marca = { nombre: string; en?: EnQue; mejor: Serie; fecha: string; historia: { fecha: string; mejor: Serie }[] }
/** Lo mejor de cada ejercicio, primero lo que se hizo hace menos. */
export function marcas(p: Planner): Marca[] {
  const por = new Map<string, Marca>()
  for (const s of [...p.entrenos].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id)) for (const e of s.ejercicios ?? []) {
    if (!e.series.length) continue
    const mejor = mejorSerie(e.series), k = igual(e.nombre), m = por.get(k)
    por.delete(k) // vuelve a entrar al final: así queda en orden de la última vez
    const historia = [...(m?.historia ?? []).filter(h => h.fecha !== s.fecha), { fecha: s.fecha, mejor }]
    por.set(k, !m || vale(mejor, m.mejor) > 0 ? { nombre: e.nombre, en: e.en, mejor, fecha: s.fecha, historia } : { ...m, nombre: e.nombre, historia })
  }
  return [...por.values()].reverse()
}
/** Las que se superaron en este entrenamiento, comparadas con lo anterior. La primera vez no cuenta. */
export function superadas(p: Planner, hechos: Hecho[]) {
  const antes = new Map(marcas(p).map(m => [igual(m.nombre), m.mejor]))
  return hechos.filter(e => { const m = antes.get(igual(e.nombre)); return m && vale(mejorSerie(e.series), m) > 0 })
}

/** Cuánto sumar: entre un 2 y un 10 por ciento, en un salto que exista en un gimnasio. */
const salto = (peso: number, unidad: string) => unidad === 'lb' ? peso >= 50 ? 5 : peso >= 25 ? 2.5 : 1 : peso >= 125 ? 5 : peso >= 25 ? 2.5 : peso >= 10 ? 1 : 0.5
/** Si las dos últimas veces se llegó al tope en todas las series con el mismo peso, cuánto probar ahora. */
export function siguiente(p: Planner, e: Pick<Ejercicio, 'nombre' | 'series' | 'reps' | 'en'>): number | undefined {
  const tope = topeDe(e.reps)
  if (e.en || !tope) return
  const veces = [...p.entrenos].sort((a, b) => b.id - a.id).flatMap(s => s.ejercicios?.filter(x => parecido(x.nombre, e.nombre) && x.series.length) ?? []).slice(0, 2)
  const peso = veces[0]?.series[0].peso
  if (veces.length < 2 || !peso) return
  return veces.every(v => v.series.length >= e.series && v.series.every(s => s.peso === peso && s.n >= tope)) ? peso + salto(peso, unidadDe(p)) : undefined
}

/** Hace cuántos días que no se trabaja cada grupo que está en las rutinas. Lo que nunca se hizo no cuenta. */
export function sinTrabajar(p: Planner, hoy: string) {
  const usa = gruposDe(p.rutinas.flatMap(r => r.ejercicios)), ultima = new Map<Grupo, string>()
  for (const s of p.entrenos) for (const e of s.ejercicios ?? []) {
    const g = grupoDe(e.nombre)
    if (g && (ultima.get(g) ?? '') < s.fecha) ultima.set(g, s.fecha)
  }
  return usa.flatMap(grupo => { const f = ultima.get(grupo); return f ? [{ grupo, dias: Math.round((Date.parse(hoy) - Date.parse(f)) / 864e5) }] : [] }).sort((a, b) => b.dias - a.dias)
}

// ---- Para no empezar de cero ----

const ej = (nombre: string, series: number, reps: string, descanso = 90): Ejercicio => ({ nombre, series, reps, descanso, ...(enDe(nombre) && { en: enDe(nombre) }) })
/** `para`: los objetivos a los que mejor les va. */
export type Plantilla = { nombre: string; detalle: string; para?: Objetivo[]; rutinas: { nombre: string; dias: number[]; ejercicios: Ejercicio[] }[] }
export const plantillas: Plantilla[] = [
  { nombre: 'Cuerpo entero', para: ['bajar', 'mantener', 'bienestar'], detalle: '3 días por semana. Buena para empezar o retomar.', rutinas: [
    { nombre: 'Cuerpo entero', dias: [1, 3, 5], ejercicios: [ej('Sentadillas', 3, '8-10', 120), ej('Press de banca', 3, '8-10', 120), ej('Remo con barra', 3, '8-10', 120), ej('Press militar', 2, '10-12'), ej('Peso muerto rumano', 2, '10-12', 120), ej('Plancha', 3, '30', 60)] },
  ] },
  { nombre: 'Torso y piernas', para: ['musculo', 'subir'], detalle: '4 días por semana, cada mitad dos veces.', rutinas: [
    { nombre: 'Torso', dias: [1, 4], ejercicios: [ej('Press de banca', 4, '6-10', 120), ej('Remo con barra', 4, '6-10', 120), ej('Press militar', 3, '8-12'), ej('Jalón al pecho', 3, '8-12'), ej('Curl de bíceps', 2, '10-15', 60), ej('Tríceps en polea', 2, '10-15', 60)] },
    { nombre: 'Piernas', dias: [2, 5], ejercicios: [ej('Sentadillas', 4, '6-10', 150), ej('Peso muerto rumano', 3, '8-12', 120), ej('Prensa', 3, '10-12'), ej('Curl femoral', 3, '10-15', 60), ej('Elevación de gemelos', 4, '10-15', 60), ej('Plancha', 3, '40', 60)] },
  ] },
  { nombre: 'Empuje, tirón y piernas', para: ['musculo', 'subir'], detalle: '3 días por semana, un grupo distinto cada vez.', rutinas: [
    { nombre: 'Empuje', dias: [1], ejercicios: [ej('Press de banca', 4, '6-10', 120), ej('Press inclinado', 3, '8-12'), ej('Press militar', 3, '8-12'), ej('Vuelos laterales', 3, '12-15', 60), ej('Tríceps en polea', 3, '10-15', 60)] },
    { nombre: 'Tirón', dias: [3], ejercicios: [ej('Dominadas', 4, '5-10', 120), ej('Remo con barra', 3, '8-10', 120), ej('Remo en polea', 3, '10-12'), ej('Face pull', 3, '12-15', 60), ej('Curl de bíceps', 3, '10-12', 60)] },
    { nombre: 'Piernas', dias: [5], ejercicios: [ej('Sentadillas', 4, '6-10', 150), ej('Peso muerto rumano', 3, '8-12', 120), ej('Estocadas', 3, '10-12'), ej('Curl femoral', 3, '10-15', 60), ej('Elevación de gemelos', 4, '10-15', 60)] },
  ] },
  { nombre: 'En casa, sin equipo', detalle: '3 días por semana, con el peso del cuerpo.', rutinas: [
    { nombre: 'En casa', dias: [1, 3, 5], ejercicios: [ej('Sentadillas', 3, '12-15', 60), ej('Flexiones', 3, '8-12', 60), ej('Estocadas', 3, '10-12', 60), ej('Puente de glúteos', 3, '12-15', 60), ej('Superman', 3, '10-12', 60), ej('Plancha', 3, '30', 45), ej('Escaladores', 3, '30', 45)] },
  ] },
  { nombre: 'Cardio', para: ['bajar', 'mantener', 'bienestar'], detalle: '3 días por semana, media hora.', rutinas: [
    { nombre: 'Cardio', dias: [2, 4, 6], ejercicios: [ej('Bicicleta', 1, '30', 0)] },
  ] },
]
export const usarPlantilla = (p: Planner, t: Plantilla, hoy: string, ids = t.rutinas.map(() => nuevoId())): Planner => t.rutinas.reduce((q, r, i) => {
  const nueva: Rutina = { id: ids[i], nombre: r.nombre, ejercicios: r.ejercicios, orden: Date.now() + i }
  return programar(guardarRutina(q, nueva), nueva, { dias: r.dias, minutos: 60 }, hoy)
}, p)
