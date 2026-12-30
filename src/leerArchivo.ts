// Lee planillas y documentos acá mismo, sin mandarlos a ningún lado. Un .xlsx y un .docx son un zip con textos adentro.

export type Hoja = { nombre: string; filas: string[][] }

export const maximoArchivo = 5_000_000
const maximoAbierto = 30_000_000, maximoFilas = 2000, maximoColumnas = 60

/** Los archivos de un zip, para abrir solo los que hacen falta. */
export async function abrirZip(datos: ArrayBuffer): Promise<{ nombres: string[]; texto: (nombre: string) => Promise<string> }> {
  const v = new DataView(datos), nombres = new Map<string, { metodo: number; largo: number; lugar: number }>()
  let fin = datos.byteLength - 22
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--
  if (fin < 0) throw new Error('roto')
  let i = v.getUint32(fin + 16, true)
  for (let n = v.getUint16(fin + 10, true); n > 0; n--) {
    if (v.getUint32(i, true) !== 0x02014b50) throw new Error('roto')
    const largoNombre = v.getUint16(i + 28, true)
    nombres.set(new TextDecoder().decode(new Uint8Array(datos, i + 46, largoNombre)), { metodo: v.getUint16(i + 10, true), largo: v.getUint32(i + 20, true), lugar: v.getUint32(i + 42, true) })
    i += 46 + largoNombre + v.getUint16(i + 30, true) + v.getUint16(i + 32, true)
  }
  let abierto = 0
  return {
    nombres: [...nombres.keys()],
    async texto(nombre) {
      const e = nombres.get(nombre)
      if (!e) return ''
      const crudo = new Uint8Array(datos, e.lugar + 30 + v.getUint16(e.lugar + 26, true) + v.getUint16(e.lugar + 28, true), e.largo)
      if (e.metodo === 0) return new TextDecoder().decode(crudo)
      if (e.metodo !== 8) throw new Error('roto')
      const lector = new Blob([crudo]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), d = new TextDecoder()
      let t = ''
      for (;;) {
        const { done, value } = await lector.read()
        if (done) return t + d.decode()
        // Un archivo chico puede inflarse hasta llenar la memoria
        if ((abierto += value.length) > maximoAbierto) { await lector.cancel(); throw new Error('grande') }
        t += d.decode(value, { stream: true })
      }
    },
  }
}

const signos: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const sinSignos = (s: string) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (t, hex, dec, n) => hex || dec ? String.fromCodePoint(Math.min(0x10ffff, parseInt(hex ?? dec, hex ? 16 : 10))) : signos[n] ?? t)
/** Algunos programas escriben `<x:row>` en vez de `<row>`. */
const sinPrefijo = (xml: string) => xml.replace(/<(\/?)[a-z]\w*:(?=(?:row|c|v|t|is|si|sheet|p|tr|tc|tab|br|rPh)\b)/gi, '<$1')
const textos = (xml: string) => sinSignos([...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => m[1]).join(''))
const atributo = (s: string, cual: string) => new RegExp(`(?:^|\\s)${cual}="([^"]*)"`).exec(s)?.[1]
const columna = (ref: string) => [...ref.replace(/\d+$/, '')].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1

async function leerExcel(datos: ArrayBuffer): Promise<Hoja[]> {
  const zip = await abrirZip(datos), libro = sinPrefijo(await zip.texto('xl/workbook.xml'))
  const comunes = [...sinPrefijo(await zip.texto('xl/sharedStrings.xml')).matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>|<si\/>/g)].map(m => textos(m[1] ?? ''))
  const lugares = new Map([...(await zip.texto('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\b([^>]*)>/g)].map(m => [atributo(m[1], 'Id'), atributo(m[1], 'Target') ?? '']))
  const hojas: Hoja[] = []
  for (const [, a] of libro.matchAll(/<sheet\b([^>]*)>/g)) {
    if (/hidden/i.test(atributo(a, 'state') ?? '')) continue
    const donde = (lugares.get(atributo(a, '\\w+:id')) ?? '').replace(/^\//, ''), xml = sinPrefijo(await zip.texto(donde.startsWith('xl/') ? donde : `xl/${donde}`)), filas: string[][] = []
    for (const [, fila] of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const celdas: string[] = []
      for (const [, at, dentro = ''] of (fila ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = atributo(at, 'r'), en = ref ? columna(ref) : celdas.length, tipo = atributo(at, 't'), v = /<v[^>]*>([\s\S]*?)<\/v>/.exec(dentro)?.[1] ?? ''
        if (en >= maximoColumnas) continue
        celdas[en] = (tipo === 's' ? comunes[Number(v)] ?? '' : tipo === 'inlineStr' ? textos(dentro) : tipo === 'e' ? '' : sinSignos(v)).trim()
      }
      filas.push(Array.from(celdas, c => c ?? ''))
      if (filas.length >= maximoFilas) break
    }
    hojas.push({ nombre: sinSignos(atributo(a, 'name') ?? ''), filas })
  }
  return hojas
}

async function leerWord(datos: ArrayBuffer): Promise<string> {
  const xml = sinPrefijo(await (await abrirZip(datos)).texto('word/document.xml'))
  // Las celdas de una fila quedan en un renglón
  const filas = xml.replace(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g, (_, f: string) => `<p><t>${[...f.matchAll(/<tc\b[^>]*>([\s\S]*?)<\/tc>/g)].map(c => [...c[1].matchAll(/<p\b[\s\S]*?<\/p>/g)].map(p => textos(p[0])).join(' ').trim()).join('\t').replace(/&/g, '&amp;').replace(/</g, '&lt;')}</t></p>`)
  return [...filas.replace(/<(?:br|tab)\b[^>]*\/>/g, '<t> </t>').matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(p => textos(p[1])).join('\n')
}

/** Separada por comas, punto y coma o tabulaciones: se mira cuál aparece más. */
export function leerTabla(t: string): string[][] {
  const cabeza = t.slice(0, 3000), sep = ['\t', ';', ','].map(s => [s, cabeza.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0], filas: string[][] = [[]]
  let celda = '', entre = false
  const cerrar = () => { filas.at(-1)!.push(celda.trim()); celda = '' }
  for (let i = 0; i < t.length && filas.length <= maximoFilas; i++) {
    const c = t[i]
    if (entre) { if (c !== '"') celda += c; else if (t[i + 1] === '"') { celda += c; i++ } else entre = false }
    else if (c === '"' && !celda.trim()) { entre = true; celda = '' }
    else if (c === sep) cerrar()
    else if (c === '\n') { cerrar(); filas.push([]) }
    else if (c !== '\r') celda += c
  }
  cerrar()
  return filas.filter(f => f.some(Boolean))
}

/** Excel en español guarda los .csv con otra codificación. */
const enTexto = (datos: ArrayBuffer) => { try { return new TextDecoder('utf-8', { fatal: true }).decode(datos) } catch { return new TextDecoder('windows-1252').decode(datos) } }

/** `hojas` si es una planilla; `texto` si es un documento. Los errores dicen qué hacer. */
export async function leerArchivo(nombre: string, datos: ArrayBuffer): Promise<{ hojas?: Hoja[]; texto?: string }> {
  const cabeza = new Uint8Array(datos, 0, Math.min(4, datos.byteLength)), esZip = cabeza[0] === 0x50 && cabeza[1] === 0x4b
  if (esZip) {
    const { nombres } = await abrirZip(datos)
    if (nombres.includes('xl/workbook.xml')) return { hojas: await leerExcel(datos) }
    if (nombres.includes('word/document.xml')) return { texto: await leerWord(datos) }
    throw new Error('otro')
  }
  if (cabeza[0] === 0xd0 && cabeza[1] === 0xcf) throw new Error('viejo')
  if (cabeza[0] === 0x25 && cabeza[1] === 0x50) throw new Error('pdf')
  const t = enTexto(datos)
  if (t.slice(0, 2000).includes('\0')) throw new Error('otro')
  return /\.(?:csv|tsv)$/i.test(nombre) ? { hojas: [{ nombre: '', filas: leerTabla(t) }] } : { texto: t }
}
