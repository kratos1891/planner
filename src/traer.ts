// Junta todo lo que se puede cargar: un enlace, un texto, una planilla, una foto o un video. Sale siempre lo mismo: rutinas o platos para revisar.
import type { Planner } from './datos'
import { platosDeHojas, platosDeTexto, revisarPlatos, revisarRutinas, rutinasDeHojas, rutinasDeTexto, type PlatoLeido, type RutinaLeida } from './importar'
import { leerArchivo, leerTabla, maximoArchivo, type Hoja } from './leerArchivo'
import { estilos, evitables, objetivoDe, saludDe, type Objetivo } from './salud'
import { pedir } from './useNube'
import { conGroq, transcribirConGroq } from './voz'

export type Que = 'rutina' | 'platos'
/** `video`: el enlace es de un video, y lo que falta puede estar dicho y no escrito. */
export type Traido = { rutinas: RutinaLeida[]; platos: PlatoLeido[]; enlace?: string; titulo?: string; video?: boolean }
type Paso = (texto: string) => void

const nada = { rutinas: [], platos: [] }
const deHojas = (que: Que, hojas: Hoja[]): Traido => que === 'rutina' ? { ...nada, rutinas: rutinasDeHojas(hojas) } : { ...nada, platos: platosDeHojas(hojas) }
const hay = (t: Traido) => t.rutinas.length + t.platos.length > 0
const enTexto = (hojas: Hoja[]) => hojas.map(h => [h.nombre, ...h.filas.map(f => f.filter(Boolean).join(' | '))].filter(Boolean).join('\n')).join('\n\n')

async function conServidor(que: Que, x: { enlace?: string; texto?: string; imagen?: string; inventar?: boolean }): Promise<Traido> {
  if (!conGroq()) throw new Error('sin-groq')
  const r = await pedir('importar', { que, ...x })
  if (!r) throw new Error('sin-sesion')
  const sale = { ...(typeof r.url === 'string' && { enlace: r.url }), ...(typeof r.titulo === 'string' && r.titulo && { titulo: r.titulo }), ...(r.video === true && { video: true }) }
  if (typeof r.tabla === 'string') {
    const hojas = [{ nombre: '', filas: leerTabla(r.tabla) }], t = deHojas(que, hojas)
    return { ...(hay(t) ? t : await conServidor(que, { texto: enTexto(hojas) })), ...sale }
  }
  return { ...sale, rutinas: revisarRutinas(r.rutinas), platos: revisarPlatos(r.platos) }
}

const deTexto = async (que: Que, texto: string): Promise<Traido> => {
  const { rutinas, claro } = que === 'rutina' ? rutinasDeTexto(texto) : { rutinas: [], claro: false }, p = que === 'platos' ? platosDeTexto(texto) : { platos: [], claro: false }
  const mio = { rutinas, platos: p.platos }
  if (claro || p.claro || (!conGroq() && hay(mio))) return mio
  // Si Groq no contesta, algo es mejor que nada
  return conServidor(que, { texto }).then(t => hay(t) ? t : mio).catch(e => { if (hay(mio)) return mio; throw e })
}

const direccion = /https?:\/\/[^\s<>"]+|\b(?:[\w-]+\.)*(?:tiktok|youtube|instagram)\.com\/[^\s<>"]+|\byoutu\.be\/[\w-]+\S*/i
/** Lo que se pegó: un enlace solo, o un texto que quizás trae el enlace de donde salió. */
export async function traerPegado(que: Que, pegado: string): Promise<Traido> {
  const t = pegado.trim(), enlace = direccion.exec(t)?.[0].replace(/[),.;]+$/, '')
  if (enlace && t.replace(enlace, '').trim().length < 60) return conServidor(que, { enlace })
  const r = await deTexto(que, t)
  return { ...r, ...(enlace && { enlace: /^https?:/i.test(enlace) ? enlace : `https://${enlace}` }) }
}

/** Achica la foto: así viaja rápido y entra en lo que acepta Groq. */
async function foto(f: Blob): Promise<string> {
  const m = await createImageBitmap(f), k = Math.min(1, 1500 / Math.max(m.width, m.height)), lienzo = document.createElement('canvas')
  lienzo.width = Math.round(m.width * k)
  lienzo.height = Math.round(m.height * k)
  const c = lienzo.getContext('2d')!
  c.fillStyle = '#fff'
  c.fillRect(0, 0, lienzo.width, lienzo.height)
  c.drawImage(m, 0, 0, lienzo.width, lienzo.height)
  m.close()
  for (const calidad of [0.85, 0.7, 0.5]) { const url = lienzo.toDataURL('image/jpeg', calidad); if (url.length < 3_500_000) return url }
  throw new Error('grande')
}

const HZ = 16_000, segundosPorParte = 140, partesMaximas = 5
/** Sonido sin comprimir, que es lo que se puede armar acá sin sumar nada. */
export function wav(muestras: Float32Array): Blob {
  const v = new DataView(new ArrayBuffer(44 + muestras.length * 2)), letras = (i: number, s: string) => [...s].forEach((c, n) => v.setUint8(i + n, c.charCodeAt(0)))
  letras(0, 'RIFF'); v.setUint32(4, 36 + muestras.length * 2, true); letras(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, HZ, true); v.setUint32(28, HZ * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); letras(36, 'data'); v.setUint32(40, muestras.length * 2, true)
  for (let i = 0; i < muestras.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, muestras[i])) * 0x7fff, true)
  return new Blob([v.buffer as ArrayBuffer], { type: 'audio/wav' })
}
async function escuchar(f: Blob, que: Que, paso: Paso): Promise<string> {
  if (!conGroq()) throw new Error('sin-groq')
  if (f.size > 150_000_000) throw new Error('video-grande')
  let sonido: AudioBuffer
  try { sonido = await new OfflineAudioContext(1, 1, HZ).decodeAudioData(await f.arrayBuffer()) } catch { throw new Error('sin-sonido') }
  const mono = sonido.getChannelData(0)
  if (sonido.numberOfChannels > 1) { const otro = sonido.getChannelData(1); for (let i = 0; i < mono.length; i++) mono[i] = (mono[i] + otro[i]) / 2 }
  const largo = HZ * segundosPorParte, partes = Math.min(partesMaximas, Math.ceil(mono.length / largo)), dichos: string[] = []
  for (let i = 0; i < partes; i++) {
    paso(partes > 1 ? `Escuchando el video, parte ${i + 1} de ${partes}…` : 'Escuchando el video…')
    dichos.push((await transcribirConGroq(wav(mono.slice(i * largo, (i + 1) * largo)), que === 'rutina' ? 'Rutina de gimnasio: series, repeticiones, descanso, sentadillas, press de banca, remo, hip thrust, mancuernas.' : 'Receta de cocina: ingredientes, cucharada, taza, horno, sartén, picar, mezclar.')).texto)
  }
  const t = dichos.join(' ').trim()
  if (t.length < 15) throw new Error('sin-sonido')
  return t
}

export async function traerArchivo(que: Que, f: File, paso: Paso): Promise<Traido> {
  if (f.type.startsWith('image/') || /\.(?:jpe?g|png|webp|heic|heif)$/i.test(f.name)) {
    paso('Mirando la foto…')
    let imagen: string
    try { imagen = await foto(f) } catch { throw new Error('foto') }
    return conServidor(que, { imagen })
  }
  if (/^(?:video|audio)\//.test(f.type) || /\.(?:mp4|mov|m4v|webm|m4a|mp3|wav)$/i.test(f.name)) {
    paso('Abriendo el video…')
    const texto = await escuchar(f, que, paso)
    paso('Ordenando lo que dice…')
    return conServidor(que, { texto })
  }
  if (f.size > maximoArchivo) throw new Error('grande')
  const { hojas, texto } = await leerArchivo(f.name, await f.arrayBuffer())
  if (texto !== undefined) return deTexto(que, texto)
  const t = deHojas(que, hojas!)
  return hay(t) || !conGroq() ? t : conServidor(que, { texto: enTexto(hojas!) })
}

/** Le pide a Groq platos a medida. Va solo cómo come: nada de su cuerpo. */
export function proponerPlatos(p: Planner, hoy: string): Promise<Traido> {
  const s = saludDe(p), o = s.cuidado ? undefined : objetivoDe(p, hoy)
  const como = [s.estilo && `Come así: ${estilos[s.estilo].nombre} (${estilos[s.estilo].detalle}).`, s.evita?.length && `No come: ${s.evita.map(e => evitables[e]).join(', ')}.`, s.noGusta?.length && `No le gusta: ${s.noGusta.join(', ')}.`, o && `Quiere ${objetivosEnPalabras[o]}.`, p.platos.length && `Ya tiene, no repetir: ${p.platos.slice(-40).map(x => x.nombre).join(', ')}.`]
  return conServidor('platos', { inventar: true, texto: como.filter(Boolean).join('\n') || 'Come de todo.' })
}
const objetivosEnPalabras: Record<Objetivo, string> = { musculo: 'ganar músculo: que cada plato tenga una buena fuente de proteína', subir: 'subir de peso con comida de calidad: platos completos y abundantes', bajar: 'bajar de peso sin pasar hambre: platos completos, con mucha verdura y con proteína', mantener: 'mantenerse: platos equilibrados', bienestar: 'sentirse mejor: platos equilibrados' }

const errores: Record<string, string> = {
  'sin-groq': 'Para leer enlaces, fotos y videos hace falta Groq, y ahora no está disponible. Un Excel o un texto con las series sí se pueden leer igual.',
  'sin-sesion': 'Entrá con tu cuenta para poder leer enlaces, fotos y videos.',
  'sin-permiso': 'Tu cuenta todavía no puede leer enlaces, fotos ni videos. Un Excel o un texto sí.',
  enlace: 'Ese enlace no se puede abrir. Fijate que esté completo.',
  'no-abre': 'Esa página no me dejó entrar. Probá copiando el texto y pegándolo acá, o subiendo una captura.',
  'no-es-texto': 'Ese enlace es un archivo, no una página. Bajalo y subilo acá.',
  privado: 'Esa planilla es privada. En Google, tocá Compartir y elegí "Cualquier persona con el enlace", o bajala como Excel y subila.',
  viejo: 'Es un Excel de los viejos (.xls). Abrilo y guardalo como .xlsx.',
  pdf: 'Los PDF todavía no los leo. Sacale una captura y subila como foto.',
  roto: 'El archivo está dañado y no lo pude abrir.', otro: 'Ese tipo de archivo no lo conozco. Sirven Excel, CSV, Word, texto, fotos y videos.',
  grande: 'El archivo es demasiado grande.', 'video-grande': 'El video pesa más de 150 MB. Recortalo y probá de nuevo.',
  foto: 'No pude abrir esa foto.', 'sin-sonido': 'No escuché que diga nada. Si la rutina está escrita en la pantalla, sacale una captura y subila como foto.',
  'sin-cupo': 'Llegamos al límite gratis de Groq por ahora. Probá en un rato.',
  'muy-largo': 'Es demasiado largo. Probá con una parte.',
}
export const queFallo = (e: unknown) => errores[(e as Error)?.message] ?? ((e as Error)?.name === 'TimeoutError' ? 'Tardó demasiado. Probá de nuevo en un rato.' : 'No se pudo leer. Probá de nuevo, o pegá el texto.')
