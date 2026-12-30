import type { AjusteComidas } from './comidas.ts'
import { nuevoId, vistas, type Pantalla, type Planner, type Vista } from './datos.ts'
import type { AjusteSueño } from './dormir.ts'
import type { AjusteGimnasio } from './gimnasio.ts'
import type { AjusteSalud } from './salud.ts'

/** Algo que se lleva en un apartado propio: una lista, un sí o no por día, una cantidad por día o un texto. */
export type Ficha = {
  id: string
  tipo: 'lista' | 'dia' | 'cantidad' | 'nota'
  nombre: string
  meta?: number // de `cantidad`, cuánto; de `dia`, cuántas veces por semana
  tope?: boolean // la meta es no pasarse, como en los gastos
  unidad?: string
  suma?: number // de a cuánto suma el botón +
  cada?: 'semana' | 'mes' // la meta es de toda la semana o el mes, y no de cada día
  sinHoy?: boolean // no mostrarla en Hoy
}

/** Un apartado del menú. De los de fábrica se guarda solo lo que se les cambió. */
export type Apartado = {
  id: Pantalla
  nombre?: string
  icono?: string // un emoji; sin esto, su dibujo
  orden?: number
  oculto?: boolean
  sinHoy?: boolean // no mostrar su resumen en Hoy
  fichas?: Ficha[] // solo los propios
}

/** Un renglón de una lista: la de las compras, o una de un apartado propio. */
export type Renglon = { id: string; lista: string; texto: string; hecho?: boolean; orden?: number }

export type AjusteHoy = { orden?: string[]; ocultos?: string[] }
/** Cada propiedad es una fila de la nube. Lo que falta vale lo de fábrica. */
export type Ajustes = { inicio?: Pantalla; hoy?: AjusteHoy; sueño?: AjusteSueño; gimnasio?: AjusteGimnasio; comidas?: AjusteComidas; salud?: AjusteSalud; consejos?: Record<string, string> }

const nombres: Record<Vista, string> = {
  hoy: 'Hoy', semana: 'Semana', bandeja: 'Bandeja', calendario: 'Calendario', progreso: 'Progreso', sueño: 'Sueño', gimnasio: 'Gimnasio', comidas: 'Comidas', salud: 'Salud', perfil: 'Perfil',
}
/** En la PC entran con el nombre completo. */
const largos: Partial<Record<Vista, string>> = { progreso: 'Progreso & Estadísticas', perfil: 'Perfil & Ajustes' }
/** Los que pueden contar algo en Hoy. */
export const enHoy: Vista[] = ['sueño', 'gimnasio', 'comidas', 'salud']

export const esPropio = (id: Pantalla): id is `mio-${string}` => id.startsWith('mio-')
/** Hoy y Perfil están siempre: sin Perfil no habría cómo volver a mostrar los demás. */
export const seOculta = (id: Pantalla) => id !== 'hoy' && id !== 'perfil'
export const largoNombre = 24

export type EnMenu = Apartado & { nombre: string; largo: string }

/** Todos los apartados con lo que se les cambió, en su orden. Los ocultos también vienen. */
export function apartadosDe(p: Pick<Planner, 'apartados'>): EnMenu[] {
  const suyos = new Map(p.apartados.map(a => [a.id, a]))
  const todos: Apartado[] = [...vistas.map((id, i): Apartado => ({ orden: i, ...suyos.get(id), id })), ...p.apartados.filter(a => esPropio(a.id))]
  return todos
    .map((a, i) => ({ a, i }))
    .sort((x, y) => (x.a.orden ?? 1e6) - (y.a.orden ?? 1e6) || x.i - y.i)
    .map(({ a }) => {
      const nombre = a.nombre || (esPropio(a.id) ? 'Sin nombre' : nombres[a.id])
      return { ...a, oculto: a.oculto && seOculta(a.id), nombre, largo: a.nombre || (esPropio(a.id) ? nombre : largos[a.id] ?? nombre) }
    })
}
export const menuDe = (p: Pick<Planner, 'apartados'>) => apartadosDe(p).filter(a => !a.oculto)
export const nombreDe = (p: Pick<Planner, 'apartados'>, id: Pantalla) => apartadosDe(p).find(a => a.id === id)?.largo ?? ''

/** Saca lo que quedó igual que de fábrica. */
const justo = (a: Apartado): Apartado => Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined && v !== false && v !== '')) as Apartado

export function cambiarApartado(p: Planner, id: Pantalla, cambio: Partial<Apartado>): Planner {
  const era = p.apartados.find(a => a.id === id)
  const queda = justo({ ...era, ...cambio, id })
  return { ...p, apartados: era ? p.apartados.map(a => a === era ? queda : a) : [...p.apartados, queda] }
}

export const ordenarApartados = (p: Planner, ids: string[]): Planner => {
  // El orden se guarda en todos: así uno nuevo de fábrica cae en su lugar, sin correr a los demás
  return ids.reduce((q, id, orden) => cambiarApartado(q, id as Pantalla, { orden }), p)
}

export function crearApartado(p: Planner, a: Omit<Apartado, 'id' | 'orden'>, id: Pantalla = `mio-${nuevoId()}`): Planner {
  // Antes de Perfil, que va siempre al final si nadie lo movió
  const ids = apartadosDe(p).map(x => x.id), fin = ids.at(-1) === 'perfil' ? ids.length - 1 : ids.length
  return ordenarApartados({ ...p, apartados: [...p.apartados, justo({ ...a, id })] }, [...ids.slice(0, fin), id, ...ids.slice(fin)])
}

const suelta = (clave: string) => clave.split('|')[0]
/** Se va con todo lo que se anotó en él. */
export function borrarApartado(p: Planner, id: Pantalla): Planner {
  const fichas = new Set(p.apartados.find(a => a.id === id)?.fichas?.map(f => f.id))
  return { ...sinFichas(p, fichas), apartados: p.apartados.filter(a => a.id !== id), ajustes: p.ajustes.inicio === id ? { ...p.ajustes, inicio: undefined } : p.ajustes }
}
const sinFichas = (p: Planner, fichas: Set<string>): Planner => !fichas.size ? p : {
  ...p,
  renglones: p.renglones.filter(r => !fichas.has(r.lista)),
  anotado: Object.fromEntries(Object.entries(p.anotado).filter(([k]) => !fichas.has(suelta(k)))),
}
/** Al sacar una ficha se borra lo que tenía. */
export function cambiarFichas(p: Planner, id: Pantalla, fichas: Ficha[]): Planner {
  const antes = p.apartados.find(a => a.id === id)?.fichas ?? [], quedan = new Set(fichas.map(f => f.id))
  return cambiarApartado(sinFichas(p, new Set(antes.map(f => f.id).filter(x => !quedan.has(x)))), id, { fichas })
}

// ---- Hoy ----

/** Las tarjetas de Hoy que se pueden mover o esconder, además de la lista del día. */
export const tarjetasDeHoy = { progreso: 'Progreso diario', apartados: 'También hoy', bandeja: 'Bandeja de entrada', habitos: 'Hábitos', horarios: 'Bloques de tiempo' } as const
export type TarjetaDeHoy = keyof typeof tarjetasDeHoy

/** En qué orden van. `horarios` tiene su lugar fijo, en el medio: solo se muestra o se esconde. */
export function tarjetas(p: Pick<Planner, 'ajustes'>): { id: TarjetaDeHoy; oculta: boolean }[] {
  const { orden = [], ocultos = [] } = p.ajustes.hoy ?? {}, todas = Object.keys(tarjetasDeHoy) as TarjetaDeHoy[]
  const lugar = (id: string) => { const n = orden.indexOf(id); return n < 0 ? orden.length + todas.indexOf(id as TarjetaDeHoy) : n }
  return [...todas].sort((a, b) => lugar(a) - lugar(b)).map(id => ({ id, oculta: ocultos.includes(id) }))
}
export const verTarjeta = (p: Pick<Planner, 'ajustes'>, id: TarjetaDeHoy) => !p.ajustes.hoy?.ocultos?.includes(id)
export const alternarTarjeta = (p: Planner, id: TarjetaDeHoy): Planner => {
  const { ocultos = [], ...hoy } = p.ajustes.hoy ?? {}
  return ajustar(p, 'hoy', { ...hoy, ocultos: ocultos.includes(id) ? ocultos.filter(x => x !== id) : [...ocultos, id] })
}

export const ajustar = <K extends keyof Ajustes>(p: Planner, cual: K, valor: Ajustes[K]): Planner => ({ ...p, ajustes: { ...p.ajustes, [cual]: valor } })

/** Con qué se abre el planner, si ese apartado sigue a la vista. */
export const inicioDe = (p: Planner): Pantalla => menuDe(p).find(a => a.id === p.ajustes.inicio)?.id ?? 'hoy'
