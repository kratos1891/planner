import { ajustar } from './apartados.ts'
import { type Planner } from './datos.ts'

// Lo de salud. Las cuentas son orientativas y para adultos sanos: a los menores, y a quien avisa que tiene algo que cuidar,
// no se les muestra ninguna. Las fuentes de cada número están en `fuentes`, en consejos.ts.

export const objetivos = {
  musculo: { nombre: 'Ganar músculo', icono: '💪' },
  subir: { nombre: 'Subir de peso', icono: '📈' },
  bajar: { nombre: 'Bajar de peso', icono: '📉' },
  mantener: { nombre: 'Mantenerme', icono: '⚖️' },
  bienestar: { nombre: 'Sentirme mejor', icono: '🌿' },
} as const
export type Objetivo = keyof typeof objetivos

export const estilos = {
  variada: { nombre: 'De todo', detalle: 'Casera y variada' },
  mediterranea: { nombre: 'Mediterránea', detalle: 'Verduras, legumbres, pescado y aceite de oliva' },
  proteica: { nombre: 'Con más proteína', detalle: 'Carnes, huevos, legumbres y lácteos' },
  vegetariana: { nombre: 'Vegetariana', detalle: 'Sin carne ni pescado' },
  vegana: { nombre: 'Vegana', detalle: 'Nada de origen animal' },
  economica: { nombre: 'Económica', detalle: 'Rinde y sale poco' },
  rapida: { nombre: 'Rápida', detalle: 'Lista en 20 minutos' },
} as const
export type Estilo = keyof typeof estilos

export const evitables = { gluten: 'Gluten', lactosa: 'Lácteos', huevo: 'Huevo', carne: 'Carne roja', cerdo: 'Cerdo', pescado: 'Pescado', 'frutos-secos': 'Frutos secos' } as const
export type Evitable = keyof typeof evitables

export const actividades = {
  poco: { nombre: 'Poco', detalle: 'Casi todo el día sentado', factor: 1.2 },
  algo: { nombre: 'Algo', detalle: 'Camino o entreno 1 a 3 días', factor: 1.375 },
  bastante: { nombre: 'Bastante', detalle: 'Entreno 3 a 5 días', factor: 1.55 },
  mucho: { nombre: 'Mucho', detalle: 'Todos los días, o trabajo físico', factor: 1.725 },
} as const
export type Movimiento = keyof typeof actividades

/** Lo que se puede anotar cada día. `suma`: de a cuánto va el botón +. */
export const medibles = {
  peso: { nombre: 'Peso', icono: '⚖️', unidad: 'kg', desde: 20, hasta: 400 },
  agua: { nombre: 'Agua', icono: '💧', unidad: 'vasos', desde: 0, hasta: 40, suma: 1, meta: 8 },
  pasos: { nombre: 'Pasos', icono: '👟', unidad: 'pasos', desde: 0, hasta: 100_000, suma: 1000, meta: 7000 },
  animo: { nombre: 'Ánimo', icono: '🙂', unidad: '', desde: 1, hasta: 5 },
  energia: { nombre: 'Energía', icono: '⚡', unidad: '', desde: 1, hasta: 5 },
  cafe: { nombre: 'Café', icono: '☕', unidad: 'tazas', desde: 0, hasta: 20, suma: 1 },
  respirar: { nombre: 'Pausa para respirar', icono: '🌬️', unidad: 'min', desde: 0, hasta: 300, suma: 1 },
  cintura: { nombre: 'Cintura', icono: '📏', unidad: 'cm', desde: 30, hasta: 250 },
  pulso: { nombre: 'Pulso en reposo', icono: '❤️', unidad: 'por minuto', desde: 25, hasta: 220 },
} as const satisfies Record<string, { nombre: string; icono: string; unidad: string; desde: number; hasta: number; suma?: number; meta?: number }>
export type Medible = keyof typeof medibles
export const todoMedible = Object.keys(medibles) as Medible[]
/** Lo de cada día se puede repetir; lo del cuerpo cambia de a poco y se mira en el tiempo. */
export const delCuerpo: Medible[] = ['peso', 'cintura', 'pulso']
export type Medida = Partial<Record<Medible, number>>

export type AjusteSalud = {
  edad?: number
  edadEl?: string // cuándo la dijo: con eso cumple años sola
  altura?: number // en centímetros
  sexo?: 'm' | 'f' // solo para la cuenta de la energía
  mueve?: Movimiento
  objetivo?: Objetivo
  pesoMeta?: number
  estilo?: Estilo
  evita?: Evitable[]
  noGusta?: string[]
  cuidado?: boolean // embarazo, lactancia o una condición de salud: sin cuentas
  sigue?: Medible[]
  metas?: Partial<Record<Medible, number>>
}

export const saludDe = (p: Pick<Planner, 'ajustes'>): AjusteSalud => p.ajustes.salud ?? {}
export function ponerSalud(p: Planner, x: Partial<AjusteSalud>): Planner {
  const junto = { ...saludDe(p), ...x }
  return ajustar(p, 'salud', Object.fromEntries(Object.entries(junto).filter(([, v]) => v !== undefined && v !== false && !(Array.isArray(v) && !v.length))) as AjusteSalud)
}
export const deFabrica: Medible[] = ['agua', 'pasos', 'animo', 'peso']
export const sigueDe = (p: Planner) => saludDe(p).sigue ?? deFabrica
export const metaDeMedible = (p: Planner, m: Medible): number | undefined => saludDe(p).metas?.[m] ?? (medibles[m] as { meta?: number }).meta

/** Sin valor, se borra lo de ese día. */
export function medir(p: Planner, fecha: string, m: Medible, valor?: number): Planner {
  const { [fecha]: era, ...medidas } = p.medidas, { [m]: _, ...resto } = era ?? {}, { desde, hasta } = medibles[m]
  const v = valor === undefined || !Number.isFinite(valor) ? undefined : Math.round(Math.min(hasta, Math.max(desde, valor)) * 10) / 10
  const queda: Medida = { ...resto, ...(v !== undefined && !(v === 0 && desde === 0) && { [m]: v }) }
  return { ...p, medidas: Object.keys(queda).length ? { ...medidas, [fecha]: queda } : medidas }
}
export const medidaDe = (p: Planner, fecha: string, m: Medible): number | undefined => p.medidas[fecha]?.[m]
export type Punto = { fecha: string; valor: number }
export const historiaDe = (p: Planner, m: Medible): Punto[] =>
  Object.entries(p.medidas).flatMap(([fecha, x]) => x[m] === undefined ? [] : [{ fecha, valor: x[m]! }]).sort((a, b) => a.fecha.localeCompare(b.fecha))
export const ultimaDe = (p: Planner, m: Medible): Punto | undefined => historiaDe(p, m).at(-1)

/** Los años de hoy: los que dijo, más los que pasaron desde entonces. */
export function edadDe(p: Planner, hoy: string): number | undefined {
  const { edad, edadEl } = saludDe(p)
  if (!edad) return
  const años = edadEl ? Number(hoy.slice(0, 4)) - Number(edadEl.slice(0, 4)) - (hoy.slice(5) < edadEl.slice(5) ? 1 : 0) : 0
  return edad + Math.max(0, años)
}

export const objetivosPara = (edad: number | undefined): Objetivo[] => (Object.keys(objetivos) as Objetivo[]).filter(o => !(edad !== undefined && edad < 18 && (o === 'subir' || o === 'bajar')))
/** Quiere bajar y ya está por debajo de lo saludable: ahí el planner no lo acompaña. */
export function bajarDeMas(p: Planner): boolean {
  const { altura, objetivo } = saludDe(p), peso = ultimaDe(p, 'peso')?.valor
  return objetivo === 'bajar' && !!altura && !!peso && peso / (altura / 100) ** 2 < 18.5
}
/** El que vale: a un menor no se le sigue un objetivo de peso aunque haya quedado puesto. */
export const objetivoDe = (p: Planner, hoy: string): Objetivo | undefined => { const o = saludDe(p).objetivo; return o && !bajarDeMas(p) && objetivosPara(edadDe(p, hoy)).includes(o) ? o : undefined }

export type Rango = [number, number]
export type Cuentas = {
  /** Por qué no hay números. */
  sin?: 'menor' | 'cuidado' | 'faltan'
  faltan: string[]
  imc?: number
  banda?: 'bajo' | 'saludable' | 'alto' | 'muy-alto'
  /** Entre qué pesos queda la franja saludable de esa altura. */
  saludable?: Rango
  proteina?: Rango
  energia?: Rango
  /** Cuánto conviene que cambie el peso por semana, en gramos. */
  ritmo?: Rango
}

const cerca = (n: number, de: number) => Math.round(n / de) * de
export const bandaDe = (imc: number) => imc < 18.5 ? 'bajo' : imc < 25 ? 'saludable' : imc < 30 ? 'alto' : 'muy-alto'

export function cuentasDe(p: Planner, hoy: string): Cuentas {
  const { altura, sexo, mueve, cuidado } = saludDe(p), edad = edadDe(p, hoy), peso = ultimaDe(p, 'peso')?.valor, objetivo = objetivoDe(p, hoy)
  const faltan = [!edad && 'edad', !altura && 'altura', !peso && 'peso'].filter((x): x is string => !!x)
  if (edad !== undefined && edad < 18) return { sin: 'menor', faltan }
  if (cuidado) return { sin: 'cuidado', faltan }
  if (!edad || !altura || !peso) return { sin: 'faltan', faltan }
  const m2 = (altura / 100) ** 2, imc = Math.round((peso / m2) * 10) / 10, banda = bandaDe(imc)
  const c: Cuentas = { faltan, imc, banda, saludable: [Math.ceil(18.5 * m2), Math.floor(24.9 * m2)] }
  // Con mucho peso de más, por kilo da de más: se cuenta desde el tope de la franja saludable
  const magro = banda === 'muy-alto' ? 25 * m2 : peso, entrena = p.rutinas.length > 0 || objetivo === 'musculo' || objetivo === 'subir'
  if (entrena) c.proteina = [cerca(magro * 1.4, 5), cerca(magro * 2, 5)]
  if (mueve) {
    // Mifflin y St Jeor. Sin decir el sexo, el medio de las dos
    const reposo = 10 * peso + 6.25 * altura - 5 * edad + (sexo === 'm' ? 5 : sexo === 'f' ? -161 : -78), gasta = reposo * actividades[mueve].factor
    const suma = objetivo === 'musculo' || objetivo === 'subir' ? 1.1 : 1
    c.energia = [cerca(gasta * suma * 0.95, 50), cerca(gasta * suma * 1.05, 50)]
  }
  if (objetivo === 'musculo' || objetivo === 'subir') c.ritmo = [cerca(peso * 2.5, 50), cerca(peso * 5, 50)]
  if (objetivo === 'bajar' && imc >= 20) c.ritmo = [225, 500]
  return c
}

/** Un peso al que no conviene apuntar, dicho para mostrar. */
export function reparoDeMeta(p: Planner, meta: number, hoy: string): string | undefined {
  const { altura } = saludDe(p), edad = edadDe(p, hoy)
  if (edad !== undefined && edad < 18) return 'Todavía estás creciendo: el peso conviene verlo con tu médico.'
  if (altura && meta / (altura / 100) ** 2 < 18.5) return `Para tu altura ese peso queda por debajo de lo saludable. Lo mínimo recomendado son ${Math.ceil(18.5 * (altura / 100) ** 2)} kg.`
}

/** Cuánto cambió el peso por semana en el último mes, en gramos. Hacen falta dos semanas de datos. */
export function ritmoReal(p: Planner): number | undefined {
  const h = historiaDe(p, 'peso'), fin = h.at(-1)
  if (!fin) return
  const van = h.filter(x => Date.parse(fin.fecha) - Date.parse(x.fecha) <= 28 * 864e5), dias = (Date.parse(fin.fecha) - Date.parse(van[0].fecha)) / 864e5
  if (van.length < 3 || dias < 13) return
  // La recta que mejor pasa por todos: un día suelto no cambia la cuenta
  const x = van.map(v => Date.parse(v.fecha) / 6048e5), mx = x.reduce((a, b) => a + b, 0) / x.length, my = van.reduce((a, b) => a + b.valor, 0) / van.length
  const arriba = van.reduce((s, v, i) => s + (x[i] - mx) * (v.valor - my), 0), abajo = x.reduce((s, v) => s + (v - mx) ** 2, 0)
  return Math.round((arriba / abajo) * 1000)
}
