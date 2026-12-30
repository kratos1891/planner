import { esPropio, largoNombre, tarjetasDeHoy, type Ajustes, type Apartado, type Ficha } from './apartados'
import { largoComida, maximoIngredientes, maximoMomentos } from './comidas'
import { completar, largoNotas, largoPaso, maximoPasos, repeticionDe, seRepite, sumarDias, vistas, type Actividad, type Campos, type Estado, type Pantalla, type Planner, type Registro, type Repeticion, type Sesion, type Vista } from './datos'
import type { Noche } from './dormir'
import { maximoEjercicios, maximoSeries, type EnQue, type Hecho, type Rutina } from './gimnasio'
import { largoRenglon } from './listas'
import { actividades, estilos, evitables, medibles, objetivos, todoMedible, type AjusteSalud, type Medida } from './salud'
import { acentos, emojis, esquinas, fondos, letras, perfilInicial, tamaños, temas, type Perfil } from './perfil'

// Una copia puede venir rota, editada a mano o armada por otro. De lo que trae pasa solo lo que tiene la
// forma correcta: un dato mal hecho dejaría la app sin poder abrirse en todos los dispositivos.

type Suelto = Record<string, unknown>
const esObjeto = (v: unknown): v is Suelto => !!v && typeof v === 'object' && !Array.isArray(v)
const lista = (v: unknown) => Array.isArray(v) ? v as unknown[] : []
const texto = (v: unknown, largo: number) => typeof v === 'string' && v.trim() ? v.slice(0, largo) : undefined
const segun = (forma: RegExp) => (v: unknown) => typeof v === 'string' && forma.test(v) ? v : undefined
const entero = (v: unknown, desde: number, hasta: number) => typeof v === 'number' && Number.isInteger(v) && v >= desde && v <= hasta ? v : undefined
const numero = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? v : undefined
const positivo = (v: unknown, hasta: number) => { const n = numero(v); return n !== undefined && n > 0 && n <= hasta ? n : undefined }
const cierto = (v: unknown) => v === true || undefined
const uno = <K extends string>(v: unknown, opciones: readonly K[]) => opciones.find(o => o === v)
/** De un objeto suelto, las propiedades que pasan las dos pruebas: la del nombre y la del valor. */
const pares = <T>(v: unknown, nombre: (k: string) => unknown, valor: (v: unknown) => T | undefined): Record<string, T> =>
  Object.fromEntries(Object.entries(esObjeto(v) ? v : {}).flatMap(([k, x]) => { const bien = nombre(k) ? valor(x) : undefined; return bien === undefined ? [] : [[k, bien]] }))

const id = segun(/^[\w-]{1,60}$/)
const dia = segun(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
const hora = segun(/^([01]\d|2[0-3]):[0-5]\d$/)
const color = segun(/^#[0-9a-f]{6}$/i)
const enlace = segun(/^https?:\/\/.{1,492}$/i)
const estados: Estado[] = ['hecha', 'sin-hacer', 'movida', 'borrada']

/** Saca lo que quedó sin valor, para no guardar propiedades vacías. */
const limpio = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
const avisos = (v: unknown) => Array.isArray(v) ? [...new Set(v)].filter((n): n is number => entero(n, 0, 10080) !== undefined).slice(0, 20) : undefined

function campos(c: unknown): Campos | undefined {
  const titulo = esObjeto(c) && texto(c.titulo, 1000)
  if (!titulo) return
  return limpio({
    titulo, categoria: id(c.categoria), hora: hora(c.hora), minutos: entero(c.minutos, 1, 1440), prioridad: c.prioridad === 'alta' ? 'alta' as const : undefined,
    enlace: enlace(c.enlace), avisos: avisos(c.avisos), notas: texto(c.notas, largoNotas), pasos: pasos(c.pasos), rutina: id(c.rutina),
  })
}

function pasos(v: unknown) {
  const bien = lista(v).flatMap(p => { const t = esObjeto(p) && texto(p.texto, largoPaso); return t ? [limpio({ texto: t, hecho: p.hecho === true || undefined })] : [] }).slice(0, maximoPasos)
  return bien.length ? bien : undefined
}

function repeticion(a: Suelto): Repeticion {
  const dias = [...new Set(lista(a.dias))].filter((d): d is number => entero(d, 0, 6) !== undefined)
  return repeticionDe({
    dias, cadaSemanas: entero(a.cadaSemanas, 2, 52), cadaDias: entero(a.cadaDias, 1, 366), cadaMeses: entero(a.cadaMeses, 1, 240),
    puesto: entero(a.puesto, -1, 4) || undefined, delMes: entero(a.delMes, 1, 31),
  })
}

function actividad(a: unknown): Actividad[] {
  const c = campos(a)
  if (!c || !esObjeto(a) || !id(a.id) || (a.desde !== '' && !dia(a.desde))) return []
  const repite = repeticion(a)
  if (seRepite(repite) && !a.desde) return []
  return [limpio({ ...c, ...repite, id: a.id as string, desde: a.desde as string, hasta: dia(a.hasta), orden: numero(a.orden), lugar: numero(a.lugar) })]
}

function perfil(p: unknown): Perfil {
  if (!esObjeto(p)) return perfilInicial
  const uno = <K extends string>(v: unknown, opciones: Record<K, unknown>, si: K) => typeof v === 'string' && Object.hasOwn(opciones, v) ? v as K : si
  const si = (v: unknown, de: boolean) => typeof v === 'boolean' ? v : de
  const a = esObjeto(p.avatar) ? p.avatar : {}, f = perfilInicial, s = p.silencio
  const foto = segun(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]{1,20000}$/)(a.valor)
  return {
    nombre: texto(p.nombre, 40) ?? '', frase: texto(p.frase, 120) ?? '',
    avatar: a.tipo === 'foto' && foto ? { tipo: 'foto', valor: foto } : a.tipo === 'emoji' && emojis.includes(String(a.valor)) ? { tipo: 'emoji', valor: String(a.valor) } : { tipo: a.tipo === 'inicial' ? 'inicial' : 'google' },
    tema: uno(p.tema, temas, f.tema), acento: color(p.acento) ?? acentos[0], fondo: uno(p.fondo, fondos, f.fondo), letra: uno(p.letra, letras, f.letra),
    tamaño: uno(p.tamaño, tamaños, f.tamaño), esquinas: uno(p.esquinas, esquinas, f.esquinas),
    animaciones: si(p.animaciones, f.animaciones), festejo: si(p.festejo, f.festejo),
    avisos: avisos(p.avisos) ?? f.avisos,
    silencio: s === null ? null : esObjeto(s) && hora(s.desde) && hora(s.hasta) ? { desde: s.desde as string, hasta: s.hasta as string } : f.silencio,
    resumen: p.resumen === null ? null : hora(p.resumen) ?? f.resumen,
    guiaVista: si(p.guiaVista, f.guiaVista), guiaEdicion: entero(p.guiaEdicion, 1, 1000) ?? f.guiaEdicion,
  }
}

// ---- Los apartados y lo que se anota en ellos ----

const pantalla = (v: unknown) => typeof v === 'string' && (vistas.includes(v as Vista) || /^mio-[\w-]{1,50}$/.test(v)) ? v as Pantalla : undefined
/** Un valor de cada día, "algo|fecha". */
const deUnDia = (k: string) => { const [de, fecha, sobra] = k.split('|'); return id(de) && dia(fecha) && sobra === undefined }

function ficha(f: unknown): Ficha[] {
  const nombre = esObjeto(f) && texto(f.nombre, 60), tipo = esObjeto(f) && uno(f.tipo, ['lista', 'dia', 'cantidad', 'nota'])
  if (!esObjeto(f) || !nombre || !tipo || !id(f.id)) return []
  return [limpio({
    id: f.id as string, tipo, nombre, meta: positivo(f.meta, 1e9), tope: cierto(f.tope), unidad: texto(f.unidad, 12), suma: positivo(f.suma, 1e9),
    cada: uno(f.cada, ['semana', 'mes']), sinHoy: cierto(f.sinHoy),
  })]
}
function apartado(a: unknown): Apartado[] {
  const cual = esObjeto(a) && pantalla(a.id)
  if (!esObjeto(a) || !cual) return []
  return [limpio({
    id: cual, nombre: texto(a.nombre, largoNombre), icono: texto(a.icono, 16), orden: numero(a.orden), oculto: cierto(a.oculto), sinHoy: cierto(a.sinHoy),
    fichas: esPropio(cual) && Array.isArray(a.fichas) ? a.fichas.flatMap(ficha).slice(0, 30) : undefined,
  })]
}

function ajustes(a: unknown): Ajustes {
  if (!esObjeto(a)) return {}
  const { hoy: h, sueño: s, gimnasio: g, comidas: c, salud: sa } = a, cartas = Object.keys(tarjetasDeHoy)
  const deHoy = (v: unknown) => Array.isArray(v) ? cartas.filter(x => v.includes(x)).sort((x, y) => v.indexOf(x) - v.indexOf(y)) : undefined
  const despertar = esObjeto(s) && Array.isArray(s.despertar) && s.despertar.length === 7 ? s.despertar.map(x => hora(x) ?? null) : undefined
  const momentos = esObjeto(c) && Array.isArray(c.momentos) ? c.momentos.flatMap(m => {
    const nombre = esObjeto(m) && texto(m.nombre, 30)
    return nombre && id(m.id) ? [limpio({ id: m.id as string, nombre, hora: hora(m.hora) })] : []
  }).slice(0, maximoMomentos) : undefined
  return limpio({
    inicio: pantalla(a.inicio),
    hoy: esObjeto(h) ? limpio({ orden: deHoy(h.orden), ocultos: deHoy(h.ocultos) }) : undefined,
    sueño: esObjeto(s) ? limpio({ meta: entero(s.meta, 180, 900), alarma: typeof s.alarma === 'boolean' ? s.alarma : undefined, despertar, solo: esObjeto(s.solo) ? pares(s.solo, dia, v => v === '' ? '' : hora(v)) : undefined }) : undefined,
    gimnasio: esObjeto(g) ? limpio({ unidad: uno(g.unidad, ['lb']), descanso: entero(g.descanso, 0, 900), meta: entero(g.meta, 1, 14) }) : undefined,
    comidas: momentos?.length ? { momentos } : undefined,
    salud: esObjeto(sa) ? salud(sa) : undefined,
    consejos: esObjeto(a.consejos) ? pares(a.consejos, k => /^[\wñ-]{1,60}$/.test(k), v => v === 'nunca' ? v : dia(v)) : undefined,
  })
}

const medida = (v: unknown): Medida | undefined => {
  const bien = esObjeto(v) ? limpio(Object.fromEntries(todoMedible.map(m => { const n = numero(v[m]); return [m, n !== undefined && n >= medibles[m].desde && n <= medibles[m].hasta ? n : undefined] }))) : {}
  return Object.keys(bien).length ? bien : undefined
}
const claves = <K extends string>(de: Record<K, unknown>) => Object.keys(de) as K[]
const varios = <K extends string>(v: unknown, de: readonly K[]) => { const van = de.filter(k => lista(v).includes(k)); return van.length ? van : undefined }
function salud(s: Suelto): AjusteSalud {
  const metas = pares(s.metas, k => todoMedible.includes(k as never), v => positivo(v, 1e6)), noGusta = lista(s.noGusta).flatMap(t => texto(t, 40) ?? []).slice(0, 40)
  return limpio({
    edad: entero(s.edad, 5, 120), edadEl: dia(s.edadEl), altura: entero(s.altura, 80, 250), sexo: uno(s.sexo, ['m', 'f']), mueve: uno(s.mueve, claves(actividades)), objetivo: uno(s.objetivo, claves(objetivos)),
    pesoMeta: numero(s.pesoMeta) !== undefined && (s.pesoMeta as number) >= 20 && (s.pesoMeta as number) <= 400 ? s.pesoMeta as number : undefined, estilo: uno(s.estilo, claves(estilos)), evita: varios(s.evita, claves(evitables)),
    noGusta: noGusta.length ? noGusta : undefined, cuidado: cierto(s.cuidado), sigue: varios(s.sigue, todoMedible), metas: Object.keys(metas).length ? metas : undefined,
  })
}

const noche = (n: unknown): Noche | undefined => {
  const bien = esObjeto(n) ? limpio({ acosto: hora(n.acosto), desperto: hora(n.desperto), calidad: entero(n.calidad, 1, 5), siesta: entero(n.siesta, 1, 720), nota: texto(n.nota, 300) }) : {}
  return Object.keys(bien).length ? bien : undefined
}

const enQue = (v: unknown): EnQue | undefined => uno(v, ['seg', 'min'])
function rutina(r: unknown): Rutina[] {
  const nombre = esObjeto(r) && texto(r.nombre, 60)
  if (!esObjeto(r) || !nombre || !id(r.id)) return []
  const ejercicios = lista(r.ejercicios).flatMap(e => {
    const n = esObjeto(e) && texto(e.nombre, 60), reps = esObjeto(e) && segun(/^\d{1,4}(-\d{1,4})?$/)(e.reps), series = esObjeto(e) && entero(e.series, 1, maximoSeries)
    return esObjeto(e) && n && reps && series ? [limpio({ nombre: n, series, reps, en: enQue(e.en), peso: positivo(e.peso, 10_000), descanso: entero(e.descanso, 0, 900), nota: texto(e.nota, 120) })] : []
  }).slice(0, maximoEjercicios)
  return [limpio({ id: r.id as string, nombre, ejercicios, orden: numero(r.orden), enlace: enlace(r.enlace) })]
}
function entreno(e: unknown): Sesion[] {
  const t = esObjeto(e) && texto(e.texto, 2000)
  if (!esObjeto(e) || !t || numero(e.id) === undefined || !dia(e.fecha)) return []
  const hechos = lista(e.ejercicios).flatMap((h): Hecho[] => {
    const nombre = esObjeto(h) && texto(h.nombre, 60)
    const series = esObjeto(h) ? lista(h.series).flatMap(s => esObjeto(s) && numero(s.n) !== undefined && (s.n as number) >= 0 && (s.n as number) < 10_000 ? [limpio({ n: s.n as number, peso: positivo(s.peso, 10_000) })] : []).slice(0, maximoSeries) : []
    return nombre && series.length ? [limpio({ nombre, en: enQue((h as Suelto).en), series })] : []
  }).slice(0, maximoEjercicios)
  return [limpio({ id: e.id as number, fecha: e.fecha as string, texto: t, rutina: id(e.rutina), minutos: entero(e.minutos, 1, 1440), ejercicios: hechos.length ? hechos : undefined })]
}

const comida = (c: unknown) => { const t = esObjeto(c) && texto(c.texto, largoComida); return t ? limpio({ texto: t, plato: id((c as Suelto).plato) }) : undefined }
const plato = (x: unknown) => {
  const nombre = esObjeto(x) && texto(x.nombre, largoComida)
  const textos = (v: unknown, bien: (t: unknown) => string | undefined, hasta: number) => { const l = lista(v).flatMap(t => bien(t) ?? []).slice(0, hasta); return l.length ? l : undefined }
  return esObjeto(x) && nombre && id(x.id) ? [limpio({ id: x.id as string, nombre, ingredientes: textos(x.ingredientes, t => texto(t, 60), maximoIngredientes), nota: texto(x.nota, 1000), momentos: textos(x.momentos, id, maximoMomentos), orden: numero(x.orden), enlace: enlace(x.enlace) })] : []
}
const renglon = (r: unknown) => {
  const t = esObjeto(r) && texto(r.texto, largoRenglon)
  return esObjeto(r) && t && id(r.id) && id(r.lista) ? [limpio({ id: r.id as string, lista: r.lista as string, texto: t, hecho: cierto(r.hecho), orden: numero(r.orden) })] : []
}
const anotado = (a: unknown): Record<string, number | string> => ({
  ...pares(a, id, v => texto(v, largoNotas * 2)),
  ...pares(a, deUnDia, v => { const n = numero(v); return n !== undefined && Math.abs(n) <= 1e9 ? n : undefined }),
})

/** Lee una copia descargada. Sin respuesta, el archivo no es del planner. */
export function leerCopia(contenido: string): Planner | undefined {
  let p: unknown
  try { p = JSON.parse(contenido) } catch { return }
  if (!esObjeto(p) || !Array.isArray(p.actividades) || !Array.isArray(p.categorias) || !esObjeto(p.registros)) return
  const actividades = [...new Map(p.actividades.flatMap(actividad).map(a => [a.id, a])).values()]
  const registros = Object.entries(p.registros).flatMap(([k, r]): [string, Registro][] => {
    const [de, fecha, sobra] = k.split('|')
    if (!esObjeto(r) || !id(de) || !dia(fecha) || sobra !== undefined) return []
    const nuevo: Registro = limpio({ estado: estados.find(e => e === r.estado), campos: campos(r.campos) })
    return nuevo.estado || nuevo.campos ? [[k, nuevo]] : []
  })
  const categorias = p.categorias.flatMap(c => {
    const nombre = esObjeto(c) && texto(c.nombre, 40)
    return nombre && id(c.id) && color(c.color) ? [limpio({ id: c.id as string, nombre, color: c.color as string, orden: numero(c.orden) })] : []
  })
  return completar({
    actividades, registros: Object.fromEntries(registros), categorias,
    metas: Object.fromEntries(Object.entries(esObjeto(p.metas) ? p.metas : {}).filter((m): m is [string, number] => !!id(m[0]) && numero(m[1]) !== undefined)),
    entrenos: lista(p.entrenos).flatMap(entreno),
    perfil: perfil(p.perfil),
    apartados: [...new Map(lista(p.apartados).flatMap(apartado).map(a => [a.id, a])).values()],
    ajustes: ajustes(p.ajustes),
    noches: pares(p.noches, dia, noche),
    rutinas: lista(p.rutinas).flatMap(rutina),
    comidas: pares(p.comidas, k => { const [f, m, sobra] = k.split('|'); return dia(f) && id(m) && sobra === undefined }, comida),
    platos: lista(p.platos).flatMap(plato),
    medidas: pares(p.medidas, dia, medida),
    renglones: lista(p.renglones).flatMap(renglon),
    anotado: anotado(p.anotado),
  })
}

// ---- Traer de vuelta ----

/** Con `dia`, falta solo esa fecha de una rutina. */
export type Faltante = { actividad: Actividad; dia?: string }

/** Lo que estaba en la copia y se borró después. Lo que se cambió no cuenta: sigue estando, de otra manera. */
export function faltantes(p: Planner, copia: Planner): Faltante[] {
  const ahora = new Map(p.actividades.map(a => [a.id, a])), antes = new Set(copia.actividades.map(a => a.id))
  const borradas = copia.actividades.filter(a => {
    const x = ahora.get(a.id)
    if (!x) return true
    if (!seRepite(a) || !x.hasta || (a.hasta && a.hasta <= x.hasta)) return false
    // Una rutina cortada: si sigue otra desde el día siguiente, no se borró, se editó
    const sigue = sumarDias(x.hasta, 1)
    return !p.actividades.some(n => n.desde === sigue && !antes.has(n.id))
  })
  const sueltas = Object.entries(p.registros).flatMap(([k, r]): Faltante[] => {
    const [id, dia] = k.split('|'), actividad = r.estado === 'borrada' && copia.registros[k]?.estado !== 'borrada' && copia.actividades.find(a => a.id === id)
    return actividad && ahora.has(id) && !borradas.includes(actividad) ? [{ actividad, dia }] : []
  })
  return [...borradas.map(actividad => ({ actividad })), ...sueltas]
}

/** La trae de la copia como estaba, con lo que se marcó cada día y su categoría si ya no existe. */
export function recuperar(p: Planner, copia: Planner, { actividad: a, dia }: Faltante): Planner {
  const suyos = (r: Planner['registros']) => Object.entries(r).filter(([k]) => k.startsWith(`${a.id}|`))
  if (dia) {
    const { [`${a.id}|${dia}`]: _, ...registros } = p.registros
    const previo = copia.registros[`${a.id}|${dia}`]
    return { ...p, registros: previo ? { ...registros, [`${a.id}|${dia}`]: previo } : registros }
  }
  const vuelven = suyos(copia.registros), usa = new Set([a.categoria, ...vuelven.map(([, r]) => r.campos?.categoria)])
  return {
    ...p,
    actividades: [...p.actividades.filter(x => x.id !== a.id), a],
    registros: { ...Object.fromEntries(vuelven), ...p.registros },
    categorias: [...p.categorias, ...copia.categorias.filter(c => usa.has(c.id) && !p.categorias.some(x => x.id === c.id))],
  }
}

/** Lo demás que se puede borrar entero: un apartado propio, una rutina del gimnasio, un plato. */
export type Perdida = { tipo: 'apartado' | 'rutina' | 'plato'; id: string; nombre: string }
export function perdidas(p: Planner, copia: Planner): Perdida[] {
  const falta = <T extends { id: string; nombre?: string }>(tipo: Perdida['tipo'], antes: T[], ahora: T[]) =>
    antes.filter(x => !ahora.some(y => y.id === x.id)).map((x): Perdida => ({ tipo, id: x.id, nombre: x.nombre ?? '' }))
  return [
    ...falta('apartado', copia.apartados.filter(a => esPropio(a.id)), p.apartados),
    ...falta('rutina', copia.rutinas, p.rutinas),
    ...falta('plato', copia.platos, p.platos),
  ]
}
/** Un apartado vuelve con lo que tenía anotado. */
export function recuperarCosa(p: Planner, copia: Planner, { tipo, id }: Perdida): Planner {
  if (tipo === 'rutina') return { ...p, rutinas: [...p.rutinas, ...copia.rutinas.filter(r => r.id === id)] }
  if (tipo === 'plato') return { ...p, platos: [...p.platos, ...copia.platos.filter(x => x.id === id)] }
  const suyo = copia.apartados.find(a => a.id === id), fichas = new Set(suyo?.fichas?.map(f => f.id))
  return !suyo ? p : {
    ...p,
    apartados: [...p.apartados, suyo],
    renglones: [...p.renglones, ...copia.renglones.filter(r => fichas.has(r.lista) && !p.renglones.some(x => x.id === r.id))],
    anotado: { ...Object.fromEntries(Object.entries(copia.anotado).filter(([k]) => fichas.has(k.split('|')[0]))), ...p.anotado },
  }
}
