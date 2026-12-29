import { perfilInicial, type Perfil } from './perfil.ts'
import { plannerInicial, type Actividad, type Categoria, type Planner, type Registro, type Sesion } from './datos.ts'

// La nube guarda filas sueltas (clave, datos). `datos` nulo = borrado.
export type Fila = { clave: string; datos: unknown; actualizado: string }
export type Cambio = { clave: string; datos: unknown }
export type Remoto = {
  traer: (desde: string | null) => Promise<Fila[]> // en orden de actualizado
  subir: (cambios: Cambio[]) => Promise<void>
}

/** Lo último que este dispositivo sabe de la nube: la huella de cada fila. */
export type Nube = { usuario: string; base: Record<string, string>; cursor: string | null; tipos?: string[] }

// Una versión vieja de la app ignora los tipos que no conoce, en vez de darlos por borrados
const tipos = ['actividad', 'registro', 'categoria', 'meta', 'entreno', 'perfil']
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
  for (const a of p.actividades) m[`actividad|${a.id}`] = a
  for (const [k, r] of Object.entries(p.registros)) if (r.estado || r.campos) m[`registro|${k}`] = r
  for (const c of p.categorias) m[`categoria|${c.id}`] = c
  for (const [k, n] of Object.entries(p.metas)) m[`meta|${k}`] = n
  for (const e of p.entrenos) m[`entreno|${e.id}`] = e
  m['perfil|yo'] = p.perfil
  return m
}

export function armar(m: Mapa): Planner {
  const p: Planner = { ...plannerInicial, actividades: [], registros: {}, categorias: [], metas: {}, entrenos: [] }
  for (const [clave, datos] of Object.entries(m)) {
    const corte = clave.indexOf('|')
    const id = clave.slice(corte + 1)
    switch (clave.slice(0, corte)) {
      case 'actividad': p.actividades.push(datos as Actividad); break
      case 'registro': p.registros[id] = datos as Registro; break
      case 'categoria': p.categorias.push(datos as Categoria); break
      case 'meta': p.metas[id] = datos as number; break
      case 'entreno': p.entrenos.push(datos as Sesion); break
      case 'perfil': p.perfil = { ...perfilInicial, ...(datos as Partial<Perfil>) }; break
    }
  }
  const orden = (a: { orden?: number; id: string }, b: { orden?: number; id: string }) =>
    (a.orden ?? 0) - (b.orden ?? 0) || (a.id < b.id ? -1 : 1)
  p.actividades.sort(orden)
  p.categorias.sort(orden)
  p.entrenos.sort((a, b) => b.id - a.id)
  return p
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
