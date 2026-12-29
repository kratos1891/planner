import { completar, largoNotas, largoPaso, maximoPasos, repeticionDe, seRepite, sumarDias, type Actividad, type Campos, type Estado, type Planner, type Registro, type Repeticion } from './datos'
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
    enlace: enlace(c.enlace), avisos: avisos(c.avisos), notas: texto(c.notas, largoNotas), pasos: pasos(c.pasos),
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
    entrenos: lista(p.entrenos).flatMap(e => esObjeto(e) && numero(e.id) !== undefined && dia(e.fecha) && texto(e.texto, 2000) ? [{ id: e.id as number, fecha: e.fecha as string, texto: e.texto as string }] : []),
    perfil: perfil(p.perfil),
  })
}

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
