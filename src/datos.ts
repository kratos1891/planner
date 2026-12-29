import { perfilInicial, type Perfil } from './perfil'

export type Categoria = { id: string; nombre: string; color: string; orden?: number }
export type Sesion = { id: number; fecha: string; texto: string }

export type Campos = {
  titulo: string
  categoria?: string // id de la categoría
  hora?: string      // "HH:MM"; sin hora = cuando puedas
  minutos?: number
  prioridad?: 'alta'
  enlace?: string    // de la videollamada o la página que haga falta
  avisos?: number[]  // minutos antes; sin esto, los del perfil
}

// Una actividad es de un solo día (sin `dias`) o una rutina que se repite.
export type Actividad = Campos & {
  id: string
  desde: string      // su día, o el primero de la rutina (AAAA-MM-DD); vacío = en la bandeja, todavía sin día
  dias?: number[]    // 0 = domingo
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
}

export type Ocurrencia = Campos & { actividad: Actividad; fecha: string; estado?: Estado }
export type Alcance = 'dia' | 'siguientes'
export type Datos = Campos & { fecha: string; dias?: number[] }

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
}

/** Rellena lo que le falte a datos guardados por una versión anterior. */
export const completar = (p: Partial<Planner>): Planner => ({
  actividades: (p.actividades ?? []).map((a, orden) => ({ orden, ...a })),
  registros: p.registros ?? {},
  categorias: (p.categorias ?? plannerInicial.categorias).map((c, orden) => ({ orden, ...c })),
  metas: p.metas ?? plannerInicial.metas,
  entrenos: p.entrenos ?? [],
  perfil: { ...perfilInicial, ...p.perfil },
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

export const enMinutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5))
export const enHora = (min: number) => `${dos(Math.floor(min / 60))}:${dos(min % 60)}`

const llave = (id: string, fecha: string) => `${id}|${fecha}`

const tocaEl = (a: Actividad, fecha: string) =>
  a.dias
    ? fecha >= a.desde && (!a.hasta || fecha <= a.hasta) && a.dias.includes(aFecha(fecha).getDay())
    : fecha === a.desde

export const camposDe = ({ titulo, categoria, hora, minutos, prioridad, enlace, avisos }: Campos): Campos => ({ titulo, categoria, hora, minutos, prioridad, enlace, avisos })

export function delDia(p: Planner, fecha: string): Ocurrencia[] {
  return p.actividades
    .filter(a => tocaEl(a, fecha))
    .map(a => {
      const r = p.registros[llave(a.id, fecha)]
      return { ...camposDe(r?.campos ?? a), actividad: a, fecha, estado: r?.estado }
    })
    .filter(o => o.estado !== 'movida' && o.estado !== 'borrada')
    .sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99') || (a.actividad.orden ?? 0) - (b.actividad.orden ?? 0))
}

/** Lo que todavía no tiene día, lo más nuevo primero. */
export const bandeja = (p: Planner): Ocurrencia[] => p.actividades
  .filter(a => !a.dias && !a.desde)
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

export const crear = (p: Planner, { fecha, dias, ...campos }: Datos): Planner => ({
  ...p,
  actividades: [...p.actividades, { ...camposDe(campos), id: nuevoId(), desde: fecha, dias: dias?.length ? dias : undefined, orden: Date.now() }],
})

const sinRegistros = (p: Planner, id: string, desde = '') =>
  Object.fromEntries(Object.entries(p.registros).filter(([k]) => {
    const [rid, f] = k.split('|')
    return rid !== id || f < desde
  }))

export function borrar(p: Planner, o: Ocurrencia, alcance: Alcance): Planner {
  const a = o.actividad
  if (a.dias && alcance === 'dia') return marcar(p, o, 'borrada')
  if (a.dias && o.fecha > a.desde) {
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
  if (a.dias && alcance === 'dia') {
    if (datos.fecha !== o.fecha) return crear(marcar(p, o, 'movida'), { ...datos, dias: undefined })
    const k = llave(a.id, o.fecha)
    return { ...p, registros: { ...p.registros, [k]: { ...p.registros[k], campos: camposDe(datos) } } }
  }
  // Se corta la rutina vieja en este día y la nueva sigue desde acá, conservando lo ya hecho.
  const cortada = borrar(p, o, 'siguientes')
  const nueva: Actividad = {
    ...camposDe(datos),
    id: cortada.actividades.some(x => x.id === a.id) ? nuevoId() : a.id,
    desde: datos.fecha,
    dias: datos.dias?.length ? datos.dias : undefined,
    hasta: datos.dias?.length ? a.hasta : undefined,
    orden: a.orden,
    ...(a.lugar !== undefined && { lugar: a.lugar }),
  }
  const registros = { ...cortada.registros }
  for (const [k, r] of Object.entries(p.registros)) {
    const [id, f] = k.split('|')
    if (id === a.id && f >= o.fecha && r.estado && tocaEl(nueva, f)) registros[llave(nueva.id, f)] = { estado: r.estado }
  }
  return { ...p, actividades: [...cortada.actividades, nueva], registros }
}

/** La rutina ya está ese día a la misma hora: pasarla no debe duplicarla. */
export const yaEsta = (p: Planner, o: Ocurrencia, destino: string, hora?: string) =>
  delDia(p, destino).some(x => x.actividad.id === o.actividad.id && x.hora === hora && !x.estado)

export function pasar(p: Planner, o: Ocurrencia, destino: string, hora?: string): Planner {
  const datos = { ...camposDe(o), hora, fecha: destino }
  if (!o.actividad.dias) return editar(p, o, datos, 'siguientes')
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
  return p.actividades.filter(a => a.dias && semana.some(f => porDia.get(f)!.some(o => o.actividad.id === a.id))).map(a => {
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
