import type { Ajustes, Apartado, Renglon } from './apartados.ts'
import type { Comida, Plato } from './comidas.ts'
import type { Medida } from './salud.ts'
import type { Noche } from './dormir.ts'
import type { Hecho, Rutina } from './gimnasio.ts'
import { perfilInicial, type Perfil } from './perfil.ts'

/** Los apartados de fábrica, en el orden del menú. Cada uno los acomoda como quiere: ver apartados.ts. */
export const vistas = ['hoy', 'semana', 'bandeja', 'calendario', 'progreso', 'sueño', 'gimnasio', 'comidas', 'salud', 'perfil'] as const
export type Vista = (typeof vistas)[number]
/** Cualquiera del menú: uno de fábrica, o uno que creó la persona. */
export type Pantalla = Vista | `mio-${string}`

export type Categoria = { id: string; nombre: string; color: string; orden?: number }
/** Un entrenamiento. Los anotados a mano tienen solo el texto. */
export type Sesion = { id: number; fecha: string; texto: string; rutina?: string; minutos?: number; ejercicios?: Hecho[] }

export type Campos = {
  titulo: string
  categoria?: string // id de la categoría
  hora?: string      // "HH:MM"; sin hora = cuando puedas
  minutos?: number
  prioridad?: 'alta'
  enlace?: string    // de la videollamada o la página que haga falta
  avisos?: number[]  // minutos antes; sin esto, los del perfil
  notas?: string
  pasos?: Paso[]
  rutina?: string    // la del gimnasio que toca ese día
}
export type Paso = { texto: string; hecho?: boolean }
export const largoNotas = 2000, largoPaso = 100, maximoPasos = 20 // una fila de la nube no puede pasar de 20.000 bytes

// Cada cuánto se repite, contando desde el primer día. Es una sola forma: por semana, cada tantos días
// o por mes. Si cambian estas reglas, cambiarlas también en privado.ocurrencias (supabase/migrations).
export type Repeticion = {
  dias?: number[]      // por semana: 0 = domingo
  cadaSemanas?: number // con `dias`: semana por medio = 2
  cadaDias?: number
  cadaMeses?: number   // 12 = todos los años
  puesto?: number      // con `cadaMeses`: 1 = el primer lunes (o el día que sea el primero), -1 = el último
  delMes?: number      // con `cadaMeses`: el día 31, si el primero cayó en un mes más corto
}

// Una actividad es de un solo día, o una rutina si se repite.
export type Actividad = Campos & Repeticion & {
  id: string
  desde: string      // su día, o el primero de la rutina (AAAA-MM-DD); vacío = en la bandeja, todavía sin día
  hasta?: string
  orden?: number
  lugar?: number     // puesto elegido a mano en la lista del widget; si nadie tiene, va por tiempo
}

// Lo que pasó con una actividad en un día puntual, sin tocar los demás días.
export type Estado = 'hecha' | 'sin-hacer' | 'movida' | 'borrada'
export type Registro = { estado?: Estado; campos?: Campos }

export type Planner = {
  actividades: Actividad[]
  registros: Record<string, Registro> // "id|fecha"
  categorias: Categoria[]
  metas: Record<string, number> // veces por semana, por categoría
  entrenos: Sesion[]
  perfil: Perfil
  apartados: Apartado[] // los propios, y lo que se cambió de los de fábrica
  ajustes: Ajustes
  noches: Record<string, Noche> // por el día en que te levantás
  rutinas: Rutina[]
  comidas: Record<string, Comida> // "fecha|momento"
  medidas: Record<string, Medida> // lo de salud de cada día
  platos: Plato[]
  renglones: Renglon[] // los de las listas: las compras y las de los apartados propios
  anotado: Record<string, number | string> // "ficha|fecha", lo de cada día; "ficha", su texto
}

// `evento`: viene de Google Calendar. Se ve junto a lo tuyo, pero no se completa ni se cambia desde acá.
export type Ocurrencia = Campos & { actividad: Actividad; fecha: string; estado?: Estado; evento?: EventoAjeno }
export type EventoAjeno = { calendario: string; color: string; lugar?: string; libre?: boolean; desde: string; hasta: string } // primer y último día
export type Alcance = 'dia' | 'siguientes'
export type Datos = Campos & Repeticion & { fecha: string; hasta?: string }

export const paleta = [
  '#7fb4e8', '#7fd1a8', '#b7a0f0', '#e8b87a', '#f09a8c',
  '#6fd0d6', '#ec9ac8', '#d8cf6e', '#a5b0c4', '#9bcb6b',
]

export const plannerInicial: Planner = {
  actividades: [],
  registros: {},
  categorias: [
    { id: 'estudio', nombre: 'Estudio', color: paleta[0] },
    { id: 'entreno', nombre: 'Entreno', color: paleta[1] },
    { id: 'proyectos', nombre: 'Proyectos', color: paleta[2] },
    { id: 'ocio', nombre: 'Ocio', color: paleta[3] },
    { id: 'casa', nombre: 'Casa y trámites', color: paleta[4] },
    { id: 'salud', nombre: 'Salud', color: paleta[5] },
    { id: 'social', nombre: 'Social', color: paleta[6] },
  ].map((c, orden) => ({ ...c, orden })),
  metas: { entreno: 3, estudio: 5, proyectos: 5 },
  entrenos: [],
  perfil: perfilInicial,
  apartados: [],
  ajustes: {},
  noches: {},
  rutinas: [],
  comidas: {},
  medidas: {},
  platos: [],
  renglones: [],
  anotado: {},
}

/** Rellena lo que le falte a datos guardados por una versión anterior. */
export const completar = (p: Partial<Planner>): Planner => ({
  actividades: (p.actividades ?? []).map((a, orden) => ({ orden, ...a })),
  registros: p.registros ?? {},
  categorias: (p.categorias ?? plannerInicial.categorias).map((c, orden) => ({ orden, ...c })),
  metas: p.metas ?? plannerInicial.metas,
  entrenos: p.entrenos ?? [],
  perfil: { ...perfilInicial, ...p.perfil },
  apartados: p.apartados ?? [],
  ajustes: p.ajustes ?? {},
  noches: p.noches ?? {},
  rutinas: p.rutinas ?? [],
  comidas: p.comidas ?? {},
  medidas: p.medidas ?? {},
  platos: p.platos ?? [],
  renglones: p.renglones ?? [],
  anotado: p.anotado ?? {},
})

// crypto.randomUUID no existe al abrir la app por http desde el celular
export const nuevoId = () => {
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 15) | 64
  b[8] = (b[8] & 63) | 128
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

const dos = (n: number) => String(n).padStart(2, '0')
export const clave = (f: Date) => `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`
export const aFecha = (c: string) => {
  const [a, m, d] = c.split('-').map(Number)
  return new Date(a, m - 1, d)
}
export const sumarDias = (c: string, n: number) => {
  const f = aFecha(c)
  return clave(new Date(f.getFullYear(), f.getMonth(), f.getDate() + n))
}
export const nombreDia = (c: string, opciones: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  aFecha(c).toLocaleDateString('es-UY', opciones)

export const textoMinutos = (n: number) =>
  [n >= 60 && `${Math.floor(n / 60)} h`, n % 60 > 0 && `${n % 60} min`].filter(Boolean).join(' ')

const nombres = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados']
export function textoDias(dias: number[]) {
  const d = [1, 2, 3, 4, 5, 6, 0].filter(x => dias.includes(x))
  if (d.length === 7) return 'todos los días'
  if (d.join() === '1,2,3,4,5') return 'lunes a viernes'
  return `los ${d.map(x => nombres[x]).join(', ').replace(/, ([^,]*)$/, ' y $1')}`
}

export const seRepite = (r: Repeticion) => !!(r.dias?.length || r.cadaDias || r.cadaMeses)
/** Lo que se hace seguido. El alquiler o un cumpleaños se repiten, pero no son un hábito. */
export const esHabito = (r: Repeticion) => !!r.dias?.length || (!!r.cadaDias && r.cadaDias <= 7)

/** Una sola forma de repetir, sin restos de las otras. Con el primer día, cada 7 o 14 días pasa a ser por semana. */
export function repeticionDe({ dias, cadaSemanas, cadaDias, cadaMeses, puesto, delMes }: Repeticion, desde = ''): Repeticion {
  if (dias?.length) return cadaSemanas && cadaSemanas > 1 ? { dias, cadaSemanas } : { dias }
  if (cadaDias && cadaDias % 7 === 0 && desde) return repeticionDe({ dias: [aFecha(desde).getDay()], cadaSemanas: cadaDias / 7 })
  if (cadaDias) return { cadaDias }
  if (cadaMeses) return puesto ? { cadaMeses, puesto } : delMes ? { cadaMeses, delMes } : { cadaMeses }
  return {}
}

const puestos: Record<number, string> = { 1: 'primer', 2: 'segundo', 3: 'tercer', 4: 'cuarto', [-1]: 'último' }
const diasDelMes = (f: Date) => new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate()
/** Cuántos lunes (o el día que sea) van en el mes con ese, si es el último, y si es el último día del mes. */
export function puestoDe(fecha: string) {
  const f = aFecha(fecha), n = Math.ceil(f.getDate() / 7), largo = diasDelMes(f)
  return { puesto: n > 4 ? -1 : n, ultimo: f.getDate() + 7 > largo, cierra: f.getDate() === largo }
}
/** "el 10", "el último día", "el segundo martes", y de qué mes si es por año. */
export function textoCual({ cadaMeses = 1, puesto, delMes }: Repeticion, desde: string) {
  const dia = delMes ?? aFecha(desde).getDate(), porAño = cadaMeses % 12 === 0
  const cual = puesto ? `el ${puestos[puesto]} ${nombreDia(desde, { weekday: 'long' }).toLowerCase()}` : dia === 31 && !porAño ? 'el último día' : `el ${dia}`
  return porAño ? `${cual} de ${nombreDia(desde, { month: 'long' }).toLowerCase()}` : cual
}

/** "los martes y jueves", "cada 3 días", "todos los meses, el 10". Para las que son por mes hace falta el primer día. */
export function textoRepeticion(de: Repeticion, desde = '') {
  const r = repeticionDe(de, desde)
  if (r.dias?.length) return `${r.cadaSemanas ? r.cadaSemanas === 2 ? 'semana por medio, ' : `cada ${r.cadaSemanas} semanas, ` : ''}${textoDias(r.dias)}`
  if (r.cadaDias) return r.cadaDias === 1 ? 'todos los días' : r.cadaDias === 2 ? 'día por medio' : `cada ${r.cadaDias} días`
  if (!r.cadaMeses) return ''
  const años = r.cadaMeses % 12 === 0 ? r.cadaMeses / 12 : 0
  const cada = años ? años === 1 ? 'todos los años' : `cada ${años} años` : r.cadaMeses === 1 ? 'todos los meses' : `cada ${r.cadaMeses} meses`
  return desde ? `${cada}, ${textoCual(r, desde)}` : cada
}

/** Lo mismo, con desde cuándo si no se cae de maduro y hasta cuándo si termina. */
export function textoPlan(d: Repeticion & { fecha: string; hasta?: string }, hoy: string) {
  const r = repeticionDe(d, d.fecha), empieza = primerDia({ ...r, fecha: d.fecha })
  const claro = r.dias ? !r.cadaSemanas && d.fecha <= hoy : r.cadaMeses === 1 || r.cadaMeses === 12
  const desde = empieza === hoy ? 'hoy' : empieza === sumarDias(hoy, 1) ? 'mañana' : `el ${nombreDia(empieza)}`
  return [
    textoRepeticion(r, d.fecha), !claro && `desde ${desde}`,
    d.hasta && `hasta el ${nombreDia(d.hasta, { day: 'numeric', month: 'long', year: d.hasta.slice(0, 4) === hoy.slice(0, 4) ? undefined : 'numeric' })}`,
  ].filter(Boolean).join(', ')
}

export const enMinutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5))
export const enHora = (min: number) => `${dos(Math.floor(min / 60))}:${dos(min % 60)}`
/** "18:00 - 19:30", o solo la hora si no se sabe cuánto dura. */
export const horario = (o: Ocurrencia) => o.hora && (o.minutos ? `${o.hora} - ${enHora(Math.min(1439, enMinutos(o.hora) + o.minutos))}` : o.hora)

const llave = (id: string, fecha: string) => `${id}|${fecha}`

const diasEntre = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 864e5) // redondeado: hay días de 23 y 25 horas
const lunesDe = (f: Date) => new Date(f.getFullYear(), f.getMonth(), f.getDate() - ((f.getDay() + 6) % 7))

export function tocaEl(a: Repeticion & { desde: string; hasta?: string }, fecha: string) {
  if (!seRepite(a)) return fecha === a.desde
  if (fecha < a.desde || (a.hasta && fecha > a.hasta)) return false
  const f = aFecha(fecha)
  if (a.dias?.length) return a.dias.includes(f.getDay()) && (!a.cadaSemanas || diasEntre(lunesDe(aFecha(a.desde)), lunesDe(f)) / 7 % a.cadaSemanas === 0)
  const d = aFecha(a.desde)
  if (a.cadaDias) return diasEntre(d, f) % a.cadaDias === 0
  if (((f.getFullYear() - d.getFullYear()) * 12 + f.getMonth() - d.getMonth()) % a.cadaMeses!) return false
  if (a.puesto) return f.getDay() === d.getDay() && (a.puesto < 0 ? f.getDate() + 7 > diasDelMes(f) : Math.ceil(f.getDate() / 7) === a.puesto)
  return f.getDate() === Math.min(a.delMes ?? d.getDate(), diasDelMes(f))
}

/** La próxima vez que toca, desde ese día inclusive. Lo que no se repite puede estar a cualquier distancia. */
export function proxima(a: Actividad, desde: string, hasta: number) {
  if (!seRepite(a)) return a.desde >= desde ? a.desde : undefined
  for (let n = 0, f = desde; n <= hasta; f = sumarDias(desde, ++n)) if (tocaEl(a, f)) return f
}

export const camposDe = ({ titulo, categoria, hora, minutos, prioridad, enlace, avisos, notas, pasos, rutina }: Campos): Campos =>
  ({ titulo, categoria, hora, minutos, prioridad, enlace, avisos, notas, pasos, ...(rutina && { rutina }) })

/** Cómo quedó una actividad en un día, con lo que se haya cambiado solo para ese. */
export function ocurrenciaDe(p: Planner, a: Actividad, fecha: string): Ocurrencia {
  const r = p.registros[llave(a.id, fecha)]
  return { ...camposDe(r?.campos ?? a), actividad: a, fecha, estado: r?.estado }
}

/** Primero lo que tiene hora. */
export const porHora = (a: Ocurrencia, b: Ocurrencia) => (a.hora ?? '99').localeCompare(b.hora ?? '99')

export function delDia(p: Planner, fecha: string): Ocurrencia[] {
  return p.actividades
    .filter(a => tocaEl(a, fecha))
    .map(a => ocurrenciaDe(p, a, fecha))
    .filter(o => o.estado !== 'movida' && o.estado !== 'borrada')
    .sort((a, b) => porHora(a, b) || (a.actividad.orden ?? 0) - (b.actividad.orden ?? 0))
}

/** Lo que todavía no tiene día, lo más nuevo primero. */
export const bandeja = (p: Planner): Ocurrencia[] => p.actividades
  .filter(a => !a.desde && !seRepite(a))
  .map(a => ({ ...camposDe(a), actividad: a, fecha: '' }))
  .sort((a, b) => (b.actividad.orden ?? 0) - (a.actividad.orden ?? 0))

/** Lo que quedó sin respuesta en la última semana. Lo más viejo ya no se pregunta. */
export const sinResolver = (p: Planner, hoy: string) =>
  [7, 6, 5, 4, 3, 2, 1].flatMap(n => delDia(p, sumarDias(hoy, -n)).filter(o => !o.estado))

export function marcar(p: Planner, o: Ocurrencia, estado?: Estado): Planner {
  const k = llave(o.actividad.id, o.fecha)
  return { ...p, registros: { ...p.registros, [k]: { ...p.registros[k], estado } } }
}

export const alternar = (p: Planner, o: Ocurrencia) => marcar(p, o, o.estado === 'hecha' ? undefined : 'hecha')

/** Algo de la bandeja que ya se hizo cuenta para hoy. */
export const hacerHoy = (p: Planner, o: Ocurrencia, hoy: string) => marcar(pasar(p, o, hoy), { ...o, fecha: hoy }, 'hecha')

/** Semana por medio se cuenta desde la primera vez que toca: la de los lunes, anotada un martes, empieza el lunes que viene. */
export const primerDia = ({ fecha, dias, cadaSemanas }: Repeticion & { fecha: string }) => !fecha || !dias?.length || !cadaSemanas ? fecha
  : [0, 1, 2, 3, 4, 5, 6].map(n => sumarDias(fecha, n)).find(f => dias.includes(aFecha(f).getDay())) ?? fecha

/** Los pasos de una rutina empiezan sin tildar cada vez: lo tildado es de un día. */
const plantilla = (d: Datos): Campos & Repeticion =>
  ({ ...camposDe(d), ...(seRepite(d) && d.pasos && { pasos: d.pasos.map(({ texto }) => ({ texto })) }), ...repeticionDe(d, d.fecha) })

export const crear = (p: Planner, d: Datos, id = nuevoId()): Planner => ({
  ...p,
  actividades: [...p.actividades, { ...plantilla(d), id, desde: primerDia(d), ...(seRepite(d) && d.hasta && { hasta: d.hasta }), orden: Date.now() }],
})

export function tildar(p: Planner, o: Ocurrencia, paso: number): Planner {
  const pasos = o.pasos?.map((x, i): Paso => i !== paso ? x : x.hecho ? { texto: x.texto } : { ...x, hecho: true })
  const a = o.actividad, k = llave(a.id, o.fecha)
  // Con datos propios de ese día, son los que se ven, aunque no se repita
  return seRepite(a) || p.registros[k]?.campos
    ? { ...p, registros: { ...p.registros, [k]: { ...p.registros[k], campos: { ...camposDe(o), pasos } } } }
    : { ...p, actividades: p.actividades.map(x => x.id === a.id ? { ...x, pasos } : x) }
}

const sinRegistros = (p: Planner, id: string, desde = '') =>
  Object.fromEntries(Object.entries(p.registros).filter(([k]) => {
    const [rid, f] = k.split('|')
    return rid !== id || f < desde
  }))

export function borrar(p: Planner, o: Ocurrencia, alcance: Alcance): Planner {
  const a = o.actividad
  if (seRepite(a) && alcance === 'dia') return marcar(p, o, 'borrada')
  if (seRepite(a) && o.fecha > a.desde) {
    return {
      ...p,
      actividades: p.actividades.map(x => x.id === a.id ? { ...x, hasta: sumarDias(o.fecha, -1) } : x),
      registros: sinRegistros(p, a.id, o.fecha),
    }
  }
  return { ...p, actividades: p.actividades.filter(x => x.id !== a.id), registros: sinRegistros(p, a.id) }
}

export function editar(p: Planner, o: Ocurrencia, datos: Datos, alcance: Alcance): Planner {
  const a = o.actividad
  if (seRepite(a) && alcance === 'dia') {
    if (datos.fecha !== o.fecha) return crear(marcar(p, o, 'movida'), { ...camposDe(datos), fecha: datos.fecha })
    const k = llave(a.id, o.fecha)
    return { ...p, registros: { ...p.registros, [k]: { ...p.registros[k], campos: camposDe(datos) } } }
  }
  // Se corta la rutina vieja en este día y la nueva sigue desde acá, conservando lo ya hecho.
  const cortada = borrar(p, o, 'siguientes')
  const base = plantilla(datos), diaDe = (f: string) => Number(f.slice(8))
  // Lo del 31 sigue siendo del 31 aunque se cambie desde un mes más corto
  const numero = a.cadaMeses && datos.fecha === o.fecha ? a.delMes ?? diaDe(a.desde) : 0
  if (base.cadaMeses && !base.puesto && !base.delMes && numero > diaDe(datos.fecha)) base.delMes = numero
  const nueva: Actividad = {
    ...base,
    id: cortada.actividades.some(x => x.id === a.id) ? nuevoId() : a.id,
    desde: primerDia(datos),
    hasta: !seRepite(datos) ? undefined : 'hasta' in datos ? datos.hasta : a.hasta,
    orden: a.orden,
    ...(a.lugar !== undefined && { lugar: a.lugar }),
  }
  const registros = { ...cortada.registros }
  for (const [k, r] of Object.entries(p.registros)) {
    const [id, f] = k.split('|')
    if (id === a.id && f >= o.fecha && r.estado && tocaEl(nueva, f)) registros[llave(nueva.id, f)] = { estado: r.estado }
  }
  if (seRepite(datos) && datos.pasos?.some(x => x.hecho) && tocaEl(nueva, datos.fecha)) {
    const k = llave(nueva.id, datos.fecha)
    registros[k] = { ...registros[k], campos: camposDe(datos) }
  }
  return { ...p, actividades: [...cortada.actividades, nueva], registros }
}

/** La rutina ya está ese día a la misma hora: pasarla no debe duplicarla. */
export const yaEsta = (p: Planner, o: Ocurrencia, destino: string, hora?: string) =>
  delDia(p, destino).some(x => x.actividad.id === o.actividad.id && x.hora === hora && !x.estado)

export function pasar(p: Planner, o: Ocurrencia, destino: string, hora?: string): Planner {
  const datos = { ...camposDe(o), hora, fecha: destino }
  if (!seRepite(o.actividad)) return editar(p, o, datos, 'siguientes')
  const movida = marcar(p, o, 'movida')
  return yaEsta(p, o, destino, hora) ? movida : crear(movida, datos)
}

export const semanaDe = (hoy: string) => {
  const lunes = sumarDias(hoy, -((aFecha(hoy).getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i))
}

/** Número de semana ISO: la 1 es la que tiene el primer jueves del año. */
export function numeroDeSemana(hoy: string) {
  const jueves = aFecha(semanaDe(hoy)[3])
  return 1 + Math.floor((Math.round((jueves.getTime() - new Date(jueves.getFullYear(), 0, 1).getTime()) / 864e5)) / 7)
}

export type Dia = { fecha: string; o?: Ocurrencia; enRacha: boolean }
/** Las rutinas de esta semana, día por día. Un día está en racha si la vez anterior también se hizo. */
export function habitos(p: Planner, hoy: string) {
  const semana = semanaDe(hoy)
  const antes = Array.from({ length: 7 }, (_, i) => sumarDias(semana[0], i - 7))
  const porDia = new Map([...antes, ...semana].map(f => [f, delDia(p, f)]))
  return p.actividades.filter(a => esHabito(a) && semana.some(f => porDia.get(f)!.some(o => o.actividad.id === a.id))).map(a => {
    let previa = false
    const dias = [...antes, ...semana].map((fecha): Dia => {
      const o = porDia.get(fecha)!.find(x => x.actividad.id === a.id)
      const enRacha = o?.estado === 'hecha' && previa
      if (o) previa = o.estado === 'hecha'
      return { fecha, o, enRacha }
    }).slice(7)
    return { actividad: a, dias }
  })
}

/** Días seguidos con al menos una actividad hecha. Hoy no corta la racha: todavía hay tiempo. */
export function numeros(p: Planner, hoy: string) {
  const hechas = Object.entries(p.registros).filter(([, r]) => r.estado === 'hecha').map(([k]) => k.split('|')[1])
  const dias = [...new Set(hechas)].sort()
  let seguidos = 0, mejor = 0, anterior = ''
  for (const d of dias) {
    seguidos = anterior && sumarDias(anterior, 1) === d ? seguidos + 1 : 1
    mejor = Math.max(mejor, seguidos)
    anterior = d
  }
  return { racha: anterior >= sumarDias(hoy, -1) ? seguidos : 0, mejor, total: hechas.length }
}

export const borrarCategoria = (p: Planner, id: string): Planner => ({
  ...p,
  categorias: p.categorias.filter(c => c.id !== id),
  metas: Object.fromEntries(Object.entries(p.metas).filter(([k]) => k !== id)),
  actividades: p.actividades.map(a => a.categoria === id ? { ...a, categoria: undefined } : a),
  registros: Object.fromEntries(Object.entries(p.registros).map(([k, r]) =>
    [k, r.campos?.categoria === id ? { ...r, campos: { ...r.campos, categoria: undefined } } : r])),
})

type TareaVieja = Campos & { id: number; hechas?: string[]; fecha?: string; saltadas?: string[]; dias?: number[] }

/** Trae lo cargado en la primera versión de la app. */
export function migrar(viejas: TareaVieja[], hoy: string): Planner {
  const p: Planner = { ...plannerInicial, actividades: [], registros: {} }
  for (const t of viejas) {
    const id = nuevoId()
    p.actividades.push({
      ...camposDe(t), id,
      desde: t.fecha ?? [...(t.hechas ?? []), ...(t.saltadas ?? []), hoy].sort()[0],
      dias: t.fecha ? undefined : t.dias ?? [0, 1, 2, 3, 4, 5, 6],
      orden: p.actividades.length,
    })
    for (const f of t.saltadas ?? []) p.registros[llave(id, f)] = { estado: 'movida' }
    for (const f of t.hechas ?? []) p.registros[llave(id, f)] = { estado: 'hecha' }
  }
  return p
}
