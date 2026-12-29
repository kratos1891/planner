import { bandeja, ocurrenciaDe, proxima, seRepite, sumarDias, tocaEl, type Actividad, type Campos, type Ocurrencia, type Planner } from './datos.ts'
import { serieDe } from './eventos.ts'
import { interpretar, simple } from './frase.ts'

export type Grupo = 'proximas' | 'bandeja' | 'anteriores'
/** `trozo`: el renglón de las notas o de los pasos donde está lo buscado, si no está en el título. */
export type Hallazgo = { o: Ocurrencia; grupo: Grupo; trozo?: string }

/** Las palabras buscadas, sin tildes ni mayúsculas. "#estudio" es lo mismo que "estudio". */
export const palabrasDe = (texto: string) => simple(texto).split(/[\s,;“”"]+/).map(x => x.replace(/^#/, '')).filter(Boolean)

// Lo cargado no se modifica, se reemplaza: lo ya pasado en limpio sirve hasta que cambie
const limpias = new WeakMap<Campos, { titulo: string; renglones: string[]; resto: string }>()
const renglonesDe = (c: Campos) => [...(c.notas ?? '').split('\n'), ...(c.pasos ?? []).map(p => p.texto)]
function limpia(c: Campos) {
  let x = limpias.get(c)
  if (!x) {
    const renglones = renglonesDe(c).map(simple)
    limpias.set(c, x = { titulo: simple(c.titulo), renglones, resto: renglones.join('\n') })
  }
  return x
}

const quedaEn = (p: Planner, a: Actividad, f: string) => !['movida', 'borrada'].includes(ocurrenciaDe(p, a, f).estado ?? '')

/** La vez que conviene mostrar de algo que se repite: la próxima que sigue en pie o, si ya terminó, la última. */
function vezDe(p: Planner, a: Actividad, hoy: string) {
  const alcance = Math.max(366, (a.cadaMeses ?? 0) * 31 + 31, a.cadaDias ?? 0)
  const desde = a.desde > hoy ? a.desde : hoy
  for (let f = proxima(a, desde, alcance); f; f = proxima(a, sumarDias(f, 1), alcance)) if (quedaEn(p, a, f)) return f
  for (let n = 0, f = a.hasta && a.hasta < hoy ? a.hasta : sumarDias(hoy, -1); n <= alcance && f >= a.desde; n++, f = sumarDias(f, -1))
    if (tocaEl(a, f) && quedaEn(p, a, f)) return f
}

/** Todo lo que tiene esas palabras en el título, las notas, los pasos o la categoría, en cualquier orden. */
export function encontrar(p: Planner, texto: string, hoy: string): Hallazgo[] {
  const palabras = palabrasDe(texto)
  if (!palabras.length) return []
  const categorias = new Map(p.categorias.map(c => [c.id, simple(c.nombre)]))
  const buscarlas = (buscadas: string[]) => {
    const lista: (Hallazgo & { puntos: number })[] = []
    /** 0 si cada palabra empieza una del título, 1 si están en el título, 2 si hay que ir a las notas. */
    const puntaje = (c: Campos) => {
      const { titulo, resto } = limpia(c), categoria = categorias.get(c.categoria ?? '') ?? ''
      if (!buscadas.every(x => titulo.includes(x) || resto.includes(x) || categoria.includes(x))) return
      return buscadas.every(x => ` ${titulo}`.replace(/[^a-z0-9]/g, ' ').includes(` ${x}`)) ? 0 : buscadas.every(x => titulo.includes(x)) ? 1 : 2
    }
    const sumar = (o: Ocurrencia, puntos: number, c: Campos) => {
      const { titulo, renglones } = limpia(c), fuera = buscadas.filter(x => !titulo.includes(x))
      const n = fuera.length ? renglones.findIndex(r => fuera.some(x => r.includes(x))) : -1
      lista.push({ o, puntos, grupo: !o.fecha ? 'bandeja' : o.fecha >= hoy ? 'proximas' : 'anteriores', trozo: n < 0 ? undefined : renglonesDe(c)[n].trim() })
    }
    const siguen = new Map<string, Actividad>() // las que se repiten y no coinciden: puede coincidir un día cambiado
    for (const a of p.actividades) {
      if (seRepite(a)) {
        const n = puntaje(a), f = n === undefined ? undefined : vezDe(p, a, hoy)
        if (n === undefined) siguen.set(a.id, a)
        if (f) sumar(ocurrenciaDe(p, a, f), n!, a)
      } else if (a.desde) {
        const o = ocurrenciaDe(p, a, a.desde), n = o.estado === 'movida' || o.estado === 'borrada' ? undefined : puntaje(p.registros[`${a.id}|${a.desde}`]?.campos ?? a)
        if (n !== undefined) sumar(o, n, p.registros[`${a.id}|${a.desde}`]?.campos ?? a)
      }
    }
    for (const o of bandeja(p)) {
      const n = puntaje(o.actividad)
      if (n !== undefined) sumar(o, n, o.actividad)
    }
    for (const [k, r] of Object.entries(p.registros)) {
      if (!r.campos || r.estado === 'movida' || r.estado === 'borrada') continue
      const [id, f] = k.split('|'), a = siguen.get(id), n = a && tocaEl(a, f) ? puntaje(r.campos) : undefined
      if (a && n !== undefined) sumar(ocurrenciaDe(p, a, f), n, r.campos)
    }
    return lista
  }
  let lista = buscarlas(palabras)
  // "compras" también encuentra "compra"
  if (!lista.length && palabras.some(x => /[a-z]{3}s$/.test(x))) lista = buscarlas(palabras.map(x => x.replace(/([a-z]{3})(?:es|s)$/, '$1')))
  const orden: Grupo[] = ['proximas', 'bandeja', 'anteriores']
  return lista
    .sort((x, y) => orden.indexOf(x.grupo) - orden.indexOf(y.grupo) || x.puntos - y.puntos
      || (x.grupo === 'anteriores' ? y.o.fecha.localeCompare(x.o.fecha) : x.o.fecha.localeCompare(y.o.fecha)) || (x.o.hora ?? '99').localeCompare(y.o.hora ?? '99'))
    .map(({ o, grupo, trozo }) => ({ o, grupo, ...(trozo && { trozo }) }))
}

/** Los eventos de Google que coinciden, primero lo que viene. De uno que se repite, solo la vez más cercana. */
export function encontrarEventos(eventos: Ocurrencia[], texto: string, hoy: string): Hallazgo[] {
  const palabras = palabrasDe(texto)
  if (!palabras.length) return []
  const series = new Map<string, Hallazgo>()
  for (const o of eventos) {
    const titulo = simple(o.titulo), renglones = [o.evento?.lugar ?? '', ...(o.notas ?? '').split('\n')], n = palabras.filter(x => !titulo.includes(x))
    if (!n.every(x => renglones.some(r => simple(r).includes(x)))) continue
    const serie = serieDe(o), otra = series.get(serie), viene = o.evento!.hasta >= hoy
    // Llegan en orden: de lo que viene queda el primero, de lo que pasó el último
    if (otra?.grupo === 'proximas') continue
    series.set(serie, { o, grupo: viene ? 'proximas' : 'anteriores', trozo: n.length ? renglones.find(r => n.some(x => simple(r).includes(x)))?.trim() : undefined })
  }
  const orden = (h: Hallazgo) => h.grupo === 'proximas' ? 0 : 1
  return [...series.values()].sort((x, y) => orden(x) - orden(y) || (orden(x) ? -1 : 1) * x.o.fecha.localeCompare(y.o.fecha))
}

/** "5 de marzo" o "el viernes": si lo escrito es solo un día, cuál. */
export function diaBuscado(texto: string, hoy: string, ahora = new Date()) {
  if (!texto.trim()) return
  const r = interpretar(`zzz ${texto}`, hoy, [], ahora)
  return simple(r.titulo) === 'zzz' && !seRepite(r) && !r.minutos ? r.fecha : undefined
}

/** Parte el texto en trozos, marcados los que coinciden con lo buscado. */
export function resaltar(texto: string, palabras: string[]) {
  const s = simple(texto), si = new Array<boolean>(texto.length).fill(false)
  for (const x of palabras) for (let i = s.indexOf(x); x && i >= 0; i = s.indexOf(x, i + x.length)) si.fill(true, i, i + x.length)
  const trozos: { t: string; si: boolean }[] = []
  texto.split('').forEach((c, i) => {
    const u = trozos.at(-1)
    if (u && u.si === si[i]) u.t += c
    else trozos.push({ t: c, si: si[i] })
  })
  return trozos
}
