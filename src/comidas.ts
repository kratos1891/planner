import { ajustar } from './apartados.ts'
import { nuevoId, sumarDias, type Planner } from './datos.ts'
import { simple } from './frase.ts'
import { compras, renglonesDe, sumarRenglones } from './listas.ts'
import { saludDe, type Evitable } from './salud.ts'

/** Lo que se come en un momento de un día. */
export type Comida = { texto: string; plato?: string }
export type Plato = { id: string; nombre: string; ingredientes?: string[]; nota?: string; momentos?: string[]; orden?: number; enlace?: string }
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
  // Para otros gustos y objetivos
  idea('Tostadas con palta y tomate', 'Pan integral, Palta, Tomate', 'desayuno', 'merienda'),
  idea('Avena con bebida de soja y fruta', 'Avena, Bebida de soja, Fruta', 'desayuno', 'merienda'),
  idea('Fruta con semillas y pasta de maní', 'Fruta, Semillas, Pasta de maní', 'desayuno', 'merienda'),
  idea('Huevos revueltos con tomate y fruta', 'Huevos, Tomate, Fruta', 'desayuno'),
  idea('Yogur con fruta y nueces', 'Yogur, Fruta, Nueces', 'desayuno', 'merienda'),
  idea('Galletas de arroz con hummus', 'Galletas de arroz, Garbanzos, Limón', 'desayuno', 'merienda'),
  idea('Licuado de avena, banana y pasta de maní', 'Avena, Banana, Leche, Pasta de maní', 'desayuno', 'merienda'),
  idea('Sándwich de pollo y tomate', 'Pan integral, Pollo, Tomate', 'merienda'),
  idea('Ensalada de garbanzos, tomate y aceitunas', 'Garbanzos, Tomate, Cebolla, Aceitunas, Aceite de oliva', ...principales),
  idea('Hamburguesas de lentejas con ensalada', 'Lentejas, Zanahoria, Cebolla, Lechuga, Tomate', ...principales),
  idea('Curry de garbanzos con arroz', 'Garbanzos, Leche de coco, Cebolla, Tomate, Arroz', ...principales),
  idea('Tofu salteado con verduras y arroz', 'Tofu, Morrón, Zanahoria, Brócoli, Arroz', ...principales),
  idea('Wok de verduras con fideos de arroz', 'Fideos de arroz, Zanahoria, Morrón, Repollo, Maní', ...principales),
  idea('Porotos guisados con calabaza', 'Porotos, Calabaza, Cebolla, Morrón', ...principales),
  idea('Quinoa con verduras asadas', 'Quinoa, Berenjena, Zapallitos, Morrón, Aceite de oliva', ...principales),
  idea('Pollo a la plancha con arroz y brócoli', 'Pollo, Arroz, Brócoli', ...principales),
  idea('Carne magra con boniato y ensalada', 'Bifes, Boniato, Lechuga, Tomate', ...principales),
  idea('Tortilla de atún y papa', 'Huevos, Atún, Papa, Cebolla', ...principales),
  idea('Merluza con verduras y aceite de oliva', 'Merluza, Tomate, Zapallitos, Aceite de oliva', ...principales),
  idea('Sardinas con ensalada y pan integral', 'Sardinas, Tomate, Cebolla, Pan integral, Aceite de oliva', 'cena'),
  idea('Fideos con brócoli y aceite de oliva', 'Fideos, Brócoli, Ajo, Aceite de oliva', ...principales),
  idea('Arroz con lentejas', 'Arroz, Lentejas, Cebolla, Zanahoria', ...principales),
  idea('Ensalada tibia de papa, huevo y chauchas', 'Papa, Huevos, Chauchas, Aceite de oliva', ...principales),
  idea('Sopa crema de calabaza y lentejas', 'Calabaza, Lentejas, Cebolla', 'cena'),
]

// ---- Qué va con cada persona ----

const conCarne = /\bcarne|\bbife|milanesa|hamburguesas caseras|vacio|asado|chorizo|jamon|panceta|cerdo|bondiola|salame/, conAve = /pollo|pavo|gallina/
const conLacteos = /\bleche(?! de (?:coco|almendra|soja|avena))|queso|yogur|ricota|manteca|crema de leche|dulce de leche/
const conHuevo = /huevo|omelette|tortilla|panqueque|mayonesa|masa de tarta|milanesa/
const conGluten = /\bpan\b|tostada|harina|fideos(?! de arroz)|\bmasa\b|avena|granola|panqueque|milanesa|galletita|canelones|noqui|ravioles|pizza|hamburguesas caseras|cebada|trigo|cuscus/
const tiene: Record<Evitable, RegExp> = {
  gluten: conGluten, lactosa: conLacteos, huevo: conHuevo, carne: conCarne, cerdo: /cerdo|jamon|panceta|bondiola|chorizo|salame/,
  pescado: /pescad|merluza|atun|salmon|sardina|corvina|brotola|lenguado|cazon|trucha|marisco|calamar|caballa/, 'frutos-secos': /nuez|nueces|almendra|mani\b|frutos secos|castana|avellana|pistacho|granola/,
}
const proteicos = /pollo|pavo|\bcarne|bife|huevo|atun|merluza|sardina|salmon|lentejas|garbanzos|porotos|tofu|yogur|ricota|leche|pasta de mani/
const energeticos = /arroz|avena|papa\b|boniato|fideos|quinoa|\bpan\b|pasta de mani|nueces|frutos secos|palta|polenta/
const baratos = /lentejas|garbanzos|porotos|arroz|fideos|polenta|huevos|papa\b|calabaza|avena/, caros = /salmon|merluza|bifes|carne|quinoa|tofu|nueces|frutos secos/
const mediterraneos = /aceite de oliva|merluza|atun|sardina|garbanzos|lentejas|porotos|tomate|berenjena|frutos secos|nueces/
const lentos = /horno|guiso|guisado|pastel|tarta|canelones|pizza|milanesa|asadas|curry|hamburguesas/

/** Si una idea va con lo que la persona come. Lo que anotó ella misma siempre va. */
export function leSirve(p: Pick<Planner, 'ajustes'>, i: Pick<Idea, 'nombre' | 'ingredientes'>): boolean {
  const { estilo, evita = [], noGusta = [] } = saludDe(p), todo = simple([i.nombre, ...i.ingredientes].join(', '))
  if ((estilo === 'vegetariana' || estilo === 'vegana') && (conCarne.test(todo) || conAve.test(todo) || tiene.pescado.test(todo))) return false
  if (estilo === 'vegana' && (conLacteos.test(todo) || conHuevo.test(todo))) return false
  return !evita.some(e => tiene[e].test(todo)) && !noGusta.some(x => { const n = simple(x).trim().replace(/s$/, ''); return n.length > 1 && todo.includes(n) })
}
/** Cuánto va con su estilo y su objetivo. Sin nada elegido, todas valen igual. */
export function leGusta(p: Pick<Planner, 'ajustes'>, i: Pick<Idea, 'nombre' | 'ingredientes'>): number {
  const { estilo, objetivo } = saludDe(p), todo = simple([i.nombre, ...i.ingredientes].join(', ')), va = (re: RegExp) => (re.test(todo) ? 1 : 0)
  return (estilo === 'mediterranea' ? va(mediterraneos) * 2 : estilo === 'proteica' ? va(proteicos) * 2 : estilo === 'economica' ? va(baratos) * 2 - va(caros) : estilo === 'rapida' ? 2 - va(lentos) * 2 : 0)
    + (objetivo === 'musculo' ? va(proteicos) + va(energeticos) * 0.5 : objetivo === 'subir' ? va(energeticos) + va(proteicos) * 0.5 : objetivo === 'bajar' ? va(verdes) : 0)
}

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

type Opcion = { nombre: string; plato?: string; suyo: boolean; n?: number }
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
  const van = ideas.filter(i => !ya.has(simple(i.nombre)) && (!deFabrica || i.momentos.includes(m.id)) && leSirve(p, i))
  // Primero lo que más va con su estilo y su objetivo; a igual puntaje, el orden de siempre
  return [...suyos, ...van.map(i => ({ i, n: leGusta(p, i) })).sort((a, b) => b.n - a.n).map(({ i, n }): Opcion => ({ nombre: i.nombre, suyo: false, n }))]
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
    const sinUsar = entre.filter(o => (usadas.get(simple(o.nombre)) ?? 0) === menos), mejor = Math.max(...sinUsar.map(o => o.n ?? 9))
    const libres = sinUsar.filter(o => (o.n ?? 9) > mejor - 1)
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
