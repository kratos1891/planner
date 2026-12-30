import { ajustar } from './apartados.ts'
import { nuevoId, sumarDias, type Planner } from './datos.ts'
import { simple } from './frase.ts'
import { compras, renglonesDe, sumarRenglones } from './listas.ts'

/** Lo que se come en un momento de un día. */
export type Comida = { texto: string; plato?: string }
export type Plato = { id: string; nombre: string; ingredientes?: string[]; nota?: string; momentos?: string[]; orden?: number }
export type Momento = { id: string; nombre: string; hora?: string }
export type AjusteComidas = { momentos?: Momento[] }

export const largoComida = 120, maximoIngredientes = 40, maximoMomentos = 8

export const momentosDeFabrica: Momento[] = [
  { id: 'desayuno', nombre: 'Desayuno', hora: '08:00' },
  { id: 'almuerzo', nombre: 'Almuerzo', hora: '12:30' },
  { id: 'merienda', nombre: 'Merienda', hora: '17:00' },
  { id: 'cena', nombre: 'Cena', hora: '21:00' },
]
export const momentosDe = (p: Pick<Planner, 'ajustes'>) => p.ajustes.comidas?.momentos ?? momentosDeFabrica
export const cambiarMomentos = (p: Planner, momentos: Momento[]) => ajustar(p, 'comidas', { ...p.ajustes.comidas, momentos })

const lugar = (fecha: string, momento: string) => `${fecha}|${momento}`
export const comidaDe = (p: Planner, fecha: string, momento: string): Comida | undefined => p.comidas[lugar(fecha, momento)]

/** Sin texto, queda libre. */
export function ponerComida(p: Planner, fecha: string, momento: string, texto: string, plato?: string): Planner {
  const { [lugar(fecha, momento)]: _, ...comidas } = p.comidas, t = texto.trim().slice(0, largoComida)
  const suyo = plato ?? p.platos.find(x => simple(x.nombre) === simple(t))?.id
  return { ...p, comidas: t ? { ...comidas, [lugar(fecha, momento)]: { texto: t, ...(suyo && { plato: suyo }) } } : comidas }
}

export type DelDia = Momento & { comida?: Comida }
export const comidasDel = (p: Planner, fecha: string): DelDia[] => momentosDe(p).map(m => ({ ...m, comida: comidaDe(p, fecha, m.id) }))

/** La que viene: la primera de hoy que no pasó hace más de una hora. */
export function comidaQueViene(p: Planner, fecha: string, reloj: string): DelDia | undefined {
  const [h, m] = reloj.split(':').map(Number), hace = h * 60 + m - 60
  return comidasDel(p, fecha).filter(x => x.hora && Number(x.hora.slice(0, 2)) * 60 + Number(x.hora.slice(3)) >= hace).sort((a, b) => a.hora!.localeCompare(b.hora!))[0]
}

// ---- Los platos ----

type Idea = { nombre: string; ingredientes: string[]; momentos: string[] }
const idea = (nombre: string, ingredientes: string, ...momentos: string[]): Idea => ({ nombre, ingredientes: ingredientes.split(', '), momentos })
const principales = ['almuerzo', 'cena']
/** Para no empezar de cero. Son comidas comunes de acá, y de lo que recomienda la guía alimentaria: caseras, con verduras y con pescado. */
export const ideas: Idea[] = [
  idea('Tostadas con queso y fruta', 'Pan integral, Queso, Fruta', 'desayuno', 'merienda'),
  idea('Avena con leche y banana', 'Avena, Leche, Banana', 'desayuno'),
  idea('Yogur con granola y fruta', 'Yogur, Granola, Fruta', 'desayuno', 'merienda'),
  idea('Huevos revueltos con tostadas', 'Huevos, Pan integral, Tomate', 'desayuno'),
  idea('Café con leche, tostadas y ricota', 'Leche, Pan integral, Ricota', 'desayuno', 'merienda'),
  idea('Licuado de banana', 'Banana, Leche', 'merienda'),
  idea('Fruta y un puñado de frutos secos', 'Fruta, Frutos secos', 'merienda'),
  idea('Pollo al horno con verduras', 'Pollo, Papa, Zanahoria, Cebolla', ...principales),
  idea('Milanesas al horno con ensalada', 'Milanesas, Lechuga, Tomate', ...principales),
  idea('Tarta de zapallitos', 'Zapallitos, Huevos, Queso, Masa de tarta', ...principales),
  idea('Guiso de lentejas', 'Lentejas, Zanahoria, Cebolla, Morrón, Papa', ...principales),
  idea('Pescado al horno con papas y ensalada', 'Merluza, Papa, Limón, Lechuga', ...principales),
  idea('Ensalada completa con atún', 'Atún, Lechuga, Tomate, Huevos, Choclo', ...principales),
  idea('Fideos con salsa de tomate y verduras', 'Fideos, Salsa de tomate, Cebolla, Morrón', ...principales),
  idea('Arroz con verduras y huevo', 'Arroz, Zanahoria, Arvejas, Huevos', ...principales),
  idea('Tortilla de papas con ensalada', 'Papa, Huevos, Cebolla, Lechuga, Tomate', ...principales),
  idea('Carne a la plancha con puré de calabaza', 'Bifes, Calabaza', ...principales),
  idea('Salteado de pollo y verduras', 'Pollo, Morrón, Cebolla, Zanahoria, Arroz', ...principales),
  idea('Hamburguesas caseras con ensalada', 'Carne picada, Cebolla, Lechuga, Tomate', ...principales),
  idea('Revuelto de zapallitos con arroz', 'Zapallitos, Huevos, Cebolla, Arroz', ...principales),
  idea('Canelones de verdura', 'Espinaca, Ricota, Panqueques, Salsa de tomate', ...principales),
  idea('Polenta con salsa y queso', 'Polenta, Salsa de tomate, Queso', ...principales),
  idea('Pastel de carne', 'Carne picada, Papa, Cebolla, Morrón', ...principales),
  idea('Sopa de verduras con arroz', 'Calabaza, Zanahoria, Puerro, Papa, Arroz', 'cena'),
  idea('Omelette de queso y tomate con ensalada', 'Huevos, Queso, Tomate, Lechuga', 'cena'),
  idea('Tarta de atún', 'Atún, Cebolla, Huevos, Masa de tarta', ...principales),
  idea('Garbanzos con espinaca', 'Garbanzos, Espinaca, Cebolla, Tomate', ...principales),
  idea('Pizza casera de verduras', 'Harina, Queso, Salsa de tomate, Morrón', 'cena'),
]

/** Con el nombre alcanza: escribir "guiso de lentejas" ya sabe qué lleva. */
export const queLleva = (p: Planner, c: Comida): string[] => {
  const suyo = p.platos.find(x => x.id === c.plato) ?? p.platos.find(x => simple(x.nombre) === simple(c.texto))
  return suyo ? suyo.ingredientes ?? [] : ideas.find(i => simple(i.nombre) === simple(c.texto))?.ingredientes ?? []
}

export const guardarPlato = (p: Planner, x: Plato): Planner => {
  const era = p.platos.find(y => y.id === x.id)
  if (!era) return { ...p, platos: [...p.platos, { orden: Date.now(), ...x }] }
  // Lo planeado con ese plato cambia de nombre con él
  const comidas = era.nombre === x.nombre ? p.comidas : Object.fromEntries(Object.entries(p.comidas).map(([k, c]) => [k, c.plato === x.id && c.texto === era.nombre ? { ...c, texto: x.nombre } : c]))
  return { ...p, comidas, platos: p.platos.map(y => y === era ? x : y) }
}
export const borrarPlato = (p: Planner, id: string): Planner => ({ ...p, platos: p.platos.filter(x => x.id !== id) })
export const platoNuevo = (nombre: string): Plato => ({ id: nuevoId(), nombre })

type Opcion = { nombre: string; plato?: string; suyo: boolean }
const sirve = (momentos: string[] | undefined, m: Momento, todos: Momento[]) => {
  if (momentos?.length) return momentos.includes(m.id)
  return principales.includes(m.id) || !principales.some(x => todos.some(t => t.id === x)) // sin decir cuándo, es almuerzo o cena
}
/** Lo que se puede poner en ese momento: lo tuyo primero, y después las ideas. */
export function opciones(p: Planner, m: Momento): Opcion[] {
  const todos = momentosDe(p)
  const suyos = [...p.platos].sort((a, b) => a.nombre.localeCompare(b.nombre)).filter(x => sirve(x.momentos, m, todos)).map((x): Opcion => ({ nombre: x.nombre, plato: x.id, suyo: true }))
  const ya = new Set(p.platos.map(x => simple(x.nombre)))
  // En un momento que inventó la persona no se sabe qué va: cualquiera
  const deFabrica = momentosDeFabrica.some(x => x.id === m.id)
  return [...suyos, ...ideas.filter(i => !ya.has(simple(i.nombre)) && (!deFabrica || i.momentos.includes(m.id))).map((i): Opcion => ({ nombre: i.nombre, suyo: false }))]
}

/** Llena lo que está libre, sin repetir lo de esos días ni lo de la semana anterior mientras alcance. */
export function proponer(p: Planner, fechas: string[], azar: () => number = Math.random): Planner {
  if (!fechas.length) return p
  const usadas = new Map<string, number>(), desde = sumarDias(fechas[0], -7), hasta = fechas.at(-1)!
  for (const [k, c] of Object.entries(p.comidas)) if (k >= desde && k.slice(0, 10) <= hasta) usadas.set(simple(c.texto), (usadas.get(simple(c.texto)) ?? 0) + 1)
  let q = p
  for (const fecha of fechas) for (const m of momentosDe(p)) {
    if (comidaDe(q, fecha, m.id)) continue
    const todas = opciones(p, m), suyas = todas.filter(o => o.suyo)
    // Con cinco propios ya hay variedad sin sumar ideas
    const entre = suyas.length >= 5 ? suyas : todas
    const menos = Math.min(...entre.map(o => usadas.get(simple(o.nombre)) ?? 0))
    const libres = entre.filter(o => (usadas.get(simple(o.nombre)) ?? 0) === menos)
    const o = libres[Math.min(libres.length - 1, Math.floor(azar() * libres.length))]
    if (!o) continue
    usadas.set(simple(o.nombre), menos + 1)
    q = ponerComida(q, fecha, m.id, o.nombre, o.plato)
  }
  return q
}

/** Trae lo de otra semana a los lugares libres de esta. */
export const copiarSemana = (p: Planner, de: string[], a: string[]): Planner => a.reduce((q, fecha, i) => momentosDe(p).reduce((r, m) => {
  const c = comidaDe(p, de[i], m.id)
  return c && !comidaDe(r, fecha, m.id) ? ponerComida(r, fecha, m.id, c.texto, c.plato) : r
}, q), p)
export const vaciarSemana = (p: Planner, fechas: string[]): Planner => ({ ...p, comidas: Object.fromEntries(Object.entries(p.comidas).filter(([k]) => !fechas.includes(k.slice(0, 10)))) })
export const cuantasComidas = (p: Planner, fechas: string[]) => fechas.reduce((n, f) => n + comidasDel(p, f).filter(m => m.comida).length, 0)

// ---- Las compras ----

/** Lo que llevan las comidas de esos días y todavía no está anotado en las compras, tachado o no. */
export function faltaComprar(p: Planner, fechas: string[]): string[] {
  const estan = new Set(renglonesDe(p, compras).map(r => simple(r.texto))), faltan = new Map<string, string>()
  for (const f of fechas) for (const { comida } of comidasDel(p, f)) for (const i of comida ? queLleva(p, comida) : []) if (!estan.has(simple(i)) && !faltan.has(simple(i))) faltan.set(simple(i), i)
  return [...faltan.values()]
}
export const anotarCompras = (p: Planner, textos: string[]) => sumarRenglones(p, compras, textos)

// ---- Qué hay en lo planeado, para las recomendaciones ----

const verdes = /verdura|vegetal|ensalada|tomate|lechuga|zapall|calabaza|zanahoria|espinaca|acelga|morron|brocoli|berenjena|choclo|remolacha|repollo|coliflor|cebolla|puerro|arveja|chaucha|palta|fruta|banana|manzana|naranja|pera|frutilla|durazno|uva|kiwi|mandarina|melon|sandia|anana|limon|lenteja|garbanzo|sopa|guiso|wok|tarta|budin de/
const pescados = /pescad|merluza|atun|salmon|sardina|corvina|brotola|lenguado|cazon|trucha|marisco|calamar|caballa|palometa|lisa\b/
const contiene = (re: RegExp) => (p: Planner, c: Comida) => re.test([c.texto, ...queLleva(p, c)].map(simple).join(' '))
export const conVerdura = contiene(verdes), conPescado = contiene(pescados)
