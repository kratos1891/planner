import { perfilInicial, type Perfil } from './perfil.ts'
import { plannerInicial, type Planner } from './datos.ts'

// La nube guarda filas sueltas (clave, datos). `datos` nulo = borrado.
export type Fila = { clave: string; datos: unknown; actualizado: string }
export type Cambio = { clave: string; datos: unknown }
export type Remoto = {
  traer: (desde: string | null) => Promise<Fila[]> // en orden de actualizado
  subir: (cambios: Cambio[]) => Promise<void>
}

/** Lo último que este dispositivo sabe de la nube: la huella de cada fila. */
export type Nube = { usuario: string; base: Record<string, string>; cursor: string | null; tipos?: string[] }

/** De qué parte del plan es cada tipo de fila: cosas con su id, y valores sueltos con su nombre. El perfil es una sola. */
const cosas = { actividad: 'actividades', categoria: 'categorias', entreno: 'entrenos', apartado: 'apartados', rutina: 'rutinas', plato: 'platos', renglon: 'renglones' } as const
const valores = { registro: 'registros', meta: 'metas', ajuste: 'ajustes', noche: 'noches', comida: 'comidas', dato: 'anotado', medida: 'medidas' } as const

// Una versión vieja de la app ignora los tipos que no conoce, en vez de darlos por borrados. Los nuevos van al final.
const tipos = ['actividad', 'registro', 'categoria', 'meta', 'entreno', 'perfil', 'apartado', 'ajuste', 'noche', 'rutina', 'comida', 'plato', 'renglon', 'dato', 'medida']
const deEsteTipo = (lista: string[]) => (clave: string) => lista.includes(clave.split('|')[0])
const conocida = deEsteTipo(tipos)

/** Al sumar un tipo nuevo se vuelve a bajar todo, y para ese tipo manda la nube. */
const alDia = (n: Nube): Nube => {
  const antes = n.tipos ?? tipos.slice(0, 5)
  if (tipos.every(t => antes.includes(t))) return n
  const conocidaAntes = deEsteTipo(antes)
  return { ...n, tipos, cursor: null, base: Object.fromEntries(Object.entries(n.base).filter(([k]) => conocidaAntes(k))) }
}
export type Guardado = { plan: Planner; nube?: Nube }

/**
 * Una pestaña que quedó abierta con una versión vieja guarda el plan sin las partes que no conoce. Eso no es
 * haberlas borrado: se olvida lo que se sabía de ellas, y vuelven de la nube. `g` es lo guardado, sin completar.
 */
export function sinPerder(g: Guardado): Guardado {
  const faltan = Object.entries({ ...cosas, ...valores }).filter(([, parte]) => !(parte in g.plan)).map(([tipo]) => tipo)
  if (!g.nube || !faltan.length) return g
  const quedan = (g.nube.tipos ?? tipos.slice(0, 5)).filter(t => !faltan.includes(t)), suya = deEsteTipo(quedan)
  return { ...g, nube: { ...g.nube, tipos: quedan, cursor: null, base: Object.fromEntries(Object.entries(g.nube.base).filter(([k]) => suya(k))) } }
}

type Mapa = Record<string, unknown>

/** Texto igual para datos iguales, sin importar el orden de las propiedades. */
const canon = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(canon)}]`
    : v && typeof v === 'object'
      ? `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${canon(x)}`)}}`
      : JSON.stringify(v)

const borrada = 'x'
const huella = (v: unknown) => {
  if (v === undefined || v === null) return borrada
  const s = canon(v)
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}

export function aplanar(p: Planner): Mapa {
  const m: Mapa = {}
  for (const [tipo, parte] of Object.entries(cosas)) for (const x of p[parte]) m[`${tipo}|${x.id}`] = x
  for (const [tipo, parte] of Object.entries(valores)) for (const [k, v] of Object.entries(p[parte])) if (v !== undefined) m[`${tipo}|${k}`] = v
  for (const [k, r] of Object.entries(p.registros)) if (!r.estado && !r.campos) delete m[`registro|${k}`]
  m['perfil|yo'] = p.perfil
  return m
}

const deACosas = new Map<string, string>(Object.entries(cosas)), deAValores = new Map<string, string>(Object.entries(valores))
export function armar(m: Mapa): Planner {
  const p = { ...plannerInicial } as unknown as Record<string, unknown[] & Record<string, unknown>>
  for (const parte of Object.values(cosas)) p[parte] = [] as never
  for (const parte of Object.values(valores)) p[parte] = {} as never
  for (const [clave, datos] of Object.entries(m)) {
    const corte = clave.indexOf('|'), tipo = clave.slice(0, corte), id = clave.slice(corte + 1)
    if (deACosas.has(tipo)) p[deACosas.get(tipo)!].push(datos)
    else if (deAValores.has(tipo)) p[deAValores.get(tipo)!][id] = datos
    else if (tipo === 'perfil') p.perfil = { ...perfilInicial, ...(datos as Partial<Perfil>) } as never
  }
  const q = p as unknown as Planner
  const orden = (a: { orden?: number; id: string }, b: { orden?: number; id: string }) =>
    (a.orden ?? 0) - (b.orden ?? 0) || (a.id < b.id ? -1 : 1)
  for (const l of [q.actividades, q.categorias, q.apartados, q.rutinas, q.platos, q.renglones]) (l as { orden?: number; id: string }[]).sort(orden)
  q.entrenos.sort((a, b) => b.id - a.id)
  return q
}

/** Suma lo que llegó de la nube. Un cambio local todavía sin subir gana. */
export function mezclar(g: Guardado, filas: Fila[]): Guardado {
  if (!g.nube || !filas.length) return g
  const mapa = aplanar(g.plan)
  const base = { ...g.nube.base }
  let cambio = false
  for (const { clave, datos } of filas) {
    if (!conocida(clave)) continue
    const remota = huella(datos)
    if (remota === base[clave]) continue
    const sinTocar = base[clave] === undefined || huella(mapa[clave]) === base[clave]
    base[clave] = remota
    if (!sinTocar || remota === huella(mapa[clave])) continue
    cambio = true
    if (remota === borrada) delete mapa[clave]
    else mapa[clave] = datos
  }
  return {
    plan: cambio ? armar(mapa) : g.plan,
    nube: { ...g.nube, base, cursor: filas[filas.length - 1].actualizado },
  }
}

export function pendientes(g: Guardado): Cambio[] {
  if (!g.nube) return []
  const { base } = g.nube
  const mapa = aplanar(g.plan)
  return [...new Set([...Object.keys(mapa), ...Object.keys(base)])]
    .filter(k => conocida(k) && huella(mapa[k]) !== (base[k] ?? borrada))
    .map(clave => ({ clave, datos: mapa[clave] ?? null }))
}

type Almacen = { leer: () => Guardado; cambiar: (f: (g: Guardado) => Guardado) => void }

export async function sincronizar(almacen: Almacen, remoto: Remoto, usuario: string) {
  almacen.cambiar(g => {
    if (g.nube?.usuario === usuario) {
      const nube = alDia(g.nube)
      return nube === g.nube ? g : { ...g, nube }
    }
    // Si había otra cuenta en este dispositivo, sus datos no pasan a esta
    return { plan: g.nube ? plannerInicial : g.plan, nube: { usuario, base: {}, cursor: null, tipos } }
  })
  const cursor = almacen.leer().nube!.cursor
  // Se repasan los últimos segundos por si algo se guardó a destiempo
  const filas = await remoto.traer(cursor && new Date(Date.parse(cursor) - 10_000).toISOString())
  almacen.cambiar(g => mezclar(g, filas))

  const cambios = pendientes(almacen.leer())
  for (let i = 0; i < cambios.length; i += 300) {
    const parte = cambios.slice(i, i + 300)
    await remoto.subir(parte)
    almacen.cambiar(g => g.nube?.usuario !== usuario ? g : {
      ...g,
      nube: { ...g.nube, base: { ...g.nube.base, ...Object.fromEntries(parte.map(c => [c.clave, huella(c.datos)])) } },
    })
  }
}
