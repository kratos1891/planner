// Baja un enlace y saca el texto que sirve: una receta, la descripción de un video o lo que dice la página.

/** `video`: es de un sitio de videos, y puede que lo importante se diga y no esté escrito. */
export type Leido = { url: string; titulo: string; autor?: string; texto: string; video?: boolean; tabla?: string; receta?: Receta }
export type Receta = { nombre: string; ingredientes: string[]; preparacion: string }

export const maximoTexto = 14_000
const maximoPagina = 4_000_000

/** Un enlace de internet de verdad. Nada de direcciones internas: quien pide es el servidor, no la persona. */
export function enlaceBueno(s: string): URL | undefined {
  let u: URL
  try { u = new URL(/^https?:\/\//i.test(s.trim()) ? s.trim() : `https://${s.trim()}`) } catch { return }
  const h = u.hostname.toLowerCase()
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || (u.port && u.port !== '443' && u.port !== '80')) return
  // Ni números de IP, ni nombres sin punto, ni los que se usan puertas adentro
  if (!/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(h) || /(?:^|\.)(?:localhost|local|internal|intranet|lan|home|corp|arpa|test|invalid|example|onion)$|(?:nip|sslip|xip)\.io$|localtest\.me$|lvh\.me$/.test(h)) return
  u.protocol = 'https:'
  u.port = ''
  return u
}

const privada = (ip: string) => /^(?:0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(?:1[6-9]|2\d|3[01])\.|^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^(?:22[4-9]|2[3-5]\d)\.|^(?:::1?$|f[cd]|fe[89ab]|ff|::ffff:)/i.test(ip)
type Resolver = (nombre: string, tipo: 'A' | 'AAAA') => Promise<string[]>
/** Un nombre común puede apuntar a una dirección interna. Si no se puede averiguar, sigue: ya pasó lo de arriba. */
async function interna(h: string, resolver?: Resolver) {
  if (!resolver) return false
  const ips = await Promise.all((['A', 'AAAA'] as const).map(t => resolver(h, t).catch(() => [])))
  return ips.flat().some(privada)
}

const navegador = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36', 'Accept-Language': 'es-UY,es;q=0.9,en;q=0.5', Accept: 'text/html,text/csv,text/plain,application/json;q=0.9' }

/** Sigue las redirecciones a mano, para revisar cada una, y corta lo que es demasiado grande. */
export async function bajar(u: URL, resolver?: Resolver, ir: typeof fetch = fetch): Promise<{ url: URL; tipo: string; texto: string }> {
  for (let i = 0; i < 5; i++) {
    if (await interna(u.hostname, resolver)) throw new Error('enlace')
    const r = await ir(u, { redirect: 'manual', headers: navegador, signal: AbortSignal.timeout(12_000) }), a = r.headers.get('location')
    if (r.status >= 300 && r.status < 400 && a) {
      await r.body?.cancel()
      const otra = enlaceBueno(new URL(a, u).href)
      if (!otra) throw new Error('enlace')
      u = otra
      continue
    }
    const tipo = r.headers.get('content-type') ?? ''
    if (!r.ok || !/text\/|json|xml/.test(tipo)) { await r.body?.cancel(); throw new Error(r.ok ? 'no-es-texto' : 'no-abre') }
    const partes: Uint8Array[] = []
    let largo = 0
    for await (const p of r.body as unknown as AsyncIterable<Uint8Array>) { partes.push(p); largo += p.length; if (largo > maximoPagina) break }
    const junto = new Uint8Array(largo)
    partes.reduce((n, p) => { junto.set(p, n); return n + p.length }, 0)
    return { url: u, tipo, texto: new TextDecoder().decode(junto) }
  }
  throw new Error('no-abre')
}

const signos: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ntilde: 'ñ', Ntilde: 'Ñ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', uuml: 'ü', iquest: '¿', iexcl: '¡', deg: '°', ordm: 'º', ordf: 'ª', frac12: '½', frac14: '¼', frac34: '¾', hellip: '…', ndash: '–', mdash: '—', times: '×', bull: '•', middot: '·' }
export const sinSignos = (s: string) => s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w{2,8}));/gi, (t, hex, dec, nombre) => {
  const n = hex ? parseInt(hex, 16) : dec ? Number(dec) : 0
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : signos[nombre] ?? t
})

/** El texto de una página, con un renglón por párrafo, punto de lista o fila de tabla. */
export function aTexto(html: string): string {
  const cuerpo = /<(main|article)\b[\s\S]*<\/\1>/i.exec(html)?.[0]
  const limpio = (s: string) => sinSignos(s
    .replace(/<!--[\s\S]*?-->|<(script|style|noscript|svg|nav|footer|header|aside|form|iframe|button)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/\s+/g, ' ').replace(/<\/(?:td|th)>/gi, '\t').replace(/<(?:br|hr)\b[^>]*>|<\/?(?:p|div|li|tr|h[1-6]|ul|ol|table|section|article|dt|dd|blockquote)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, ''))
    .split('\n').map(l => l.replace(/[ \u00a0]+/g, ' ').replace(/ ?\t ?/g, '\t').trim()).filter(Boolean).join('\n')
  const deCuerpo = cuerpo ? limpio(cuerpo) : ''
  return deCuerpo.length > 400 ? deCuerpo : limpio(html.replace(/^[\s\S]*?<body\b[^>]*>/i, ''))
}

type Json = Record<string, unknown>
const objeto = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v)
const hojas = (v: unknown): Json[] => Array.isArray(v) ? v.flatMap(hojas) : objeto(v) ? [v, ...hojas(v['@graph'])] : []
const enTexto = (v: unknown): string => typeof v === 'string' ? aTexto(v) : Array.isArray(v) ? v.map(enTexto).filter(Boolean).join('\n') : objeto(v) ? enTexto(v.itemListElement ?? v.text ?? v.name) : ''

/** Las páginas de recetas suelen llevarla ordenada para los buscadores. */
export function recetaDe(html: string): Receta | undefined {
  for (const [, t] of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let datos: unknown
    try { datos = JSON.parse(t.trim().replace(/[\u0000-\u001f]+/g, ' ')) } catch { continue }
    const r = hojas(datos).find(x => [x['@type']].flat().includes('Recipe'))
    const ingredientes = r ? [r.recipeIngredient ?? r.ingredients].flat().map(enTexto).filter(Boolean) : []
    if (r && ingredientes.length) return { nombre: enTexto(r.name).slice(0, 120), ingredientes: ingredientes.slice(0, 40), preparacion: enTexto(r.recipeInstructions).slice(0, 4000) }
  }
}

const meta = (html: string, cual: string) => {
  const m = [...html.matchAll(/<meta\b[^>]*>/gi)].map(x => x[0]).find(x => new RegExp(`(?:property|name)=["']${cual}["']`, 'i').test(x))
  return sinSignos(/content=(["'])([\s\S]*?)\1/i.exec(m ?? '')?.[2] ?? '').trim()
}
/** El texto que sigue a esa clave en el JSON que trae la página. */
const trasClave = (html: string, clave: string) => { const m = new RegExp(`"${clave}"\\s*:\\s*("(?:[^"\\\\]|\\\\.)*")`).exec(html); try { return m ? String(JSON.parse(m[1])) : '' } catch { return '' } }

/** Lo que se dice en un video, sin los tiempos. */
export const deSubtitulos = (vtt: string) => vtt.replace(/\r/g, '').split('\n').filter(l => l.trim() && !/^WEBVTT|-->|^\d+$|^(?:NOTE|STYLE|Kind|Language)\b/.test(l)).map(l => l.replace(/<[^>]+>/g, '').trim()).filter((l, i, t) => l !== t[i - 1]).join(' ')

const esDe = (h: string, sitio: string) => h === sitio || h.endsWith(`.${sitio}`)

export async function leer(dicho: string, resolver?: Resolver, ir: typeof fetch = fetch): Promise<Leido> {
  let u = enlaceBueno(dicho)
  if (!u) throw new Error('enlace')
  const de = (sitio: string) => esDe(u!.hostname, sitio)

  const planilla = de('docs.google.com') && /^\/spreadsheets\/d\/([\w-]{20,})/.exec(u.pathname), documento = de('docs.google.com') && /^\/document\/d\/([\w-]{20,})/.exec(u.pathname)
  if (planilla || documento) {
    const gid = /[#&?]gid=(\d+)/.exec(u.href)?.[1]
    const { url, texto } = await bajar(new URL(planilla ? `https://docs.google.com/spreadsheets/d/${planilla[1]}/export?format=csv${gid ? `&gid=${gid}` : ''}` : `https://docs.google.com/document/d/${(documento as RegExpExecArray)[1]}/export?format=txt`), resolver, ir)
    if (esDe(url.hostname, 'accounts.google.com') || /^\s*<(?:!doctype|html)/i.test(texto)) throw new Error('privado')
    return { url: u.href, titulo: '', texto: texto.slice(0, maximoTexto), ...(planilla && { tabla: texto.slice(0, 200_000) }) }
  }

  const idYt = de('youtu.be') ? u.pathname.slice(1, 12) : de('youtube.com') ? u.searchParams.get('v') ?? /^\/(?:shorts|live|embed)\/([\w-]{11})/.exec(u.pathname)?.[1] : undefined
  if (idYt && /^[\w-]{11}$/.test(idYt)) u = new URL(`https://www.youtube.com/watch?v=${idYt}&hl=es`)
  const { url, texto: html, tipo } = await bajar(u, resolver, ir)
  u = url
  if (!/html/.test(tipo)) return { url: u.href, titulo: '', texto: html.slice(0, maximoTexto), ...(/csv/.test(tipo) && { tabla: html.slice(0, 200_000) }) }

  const titulo = (meta(html, 'og:title') || sinSignos(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '')).replace(/\s+/g, ' ').trim().slice(0, 200)
  if (idYt) {
    const que = /"attributedDescription"\s*:\s*\{\s*"content"\s*:\s*("(?:[^"\\]|\\.)*")/.exec(html), dice = que ? String(JSON.parse(que[1])) : trasClave(html, 'shortDescription') || meta(html, 'og:description')
    return { url: `https://www.youtube.com/watch?v=${idYt}`, titulo: titulo.replace(/(?:^| )- YouTube$/, ''), texto: dice.slice(0, maximoTexto), video: true }
  }
  if (de('tiktok.com')) {
    const subs = /"subtitleInfos"\s*:\s*(\[[^\]]*\])/.exec(html)
    let dice = ''
    try {
      const lista = subs ? JSON.parse(subs[1]) as { LanguageCodeName?: string; Url?: string }[] : [], cual = lista.find(s => s.LanguageCodeName?.startsWith('spa')) ?? lista[0], donde = cual?.Url && enlaceBueno(cual.Url)
      if (donde && /(?:^|\.)tiktok(?:cdn(?:-\w+)?|v)?\.com$/.test(donde.hostname)) dice = deSubtitulos((await bajar(donde, resolver, ir)).texto)
    } catch { /* sin lo hablado queda la descripción */ }
    const escrito = trasClave(html, 'desc') || meta(html, 'og:description')
    return { url: `https://www.tiktok.com${u.pathname}`, titulo: escrito.split('\n')[0].slice(0, 200), autor: trasClave(html, 'uniqueId') || undefined, texto: [escrito, dice && `Lo que dice en el video: ${dice}`].filter(Boolean).join('\n').slice(0, maximoTexto), video: true }
  }
  if (de('instagram.com') || de('facebook.com') || de('fb.watch')) return { url: u.href, titulo, texto: (meta(html, 'og:description') || meta(html, 'description')).slice(0, maximoTexto), video: true }
  const receta = recetaDe(html)
  return { url: u.href, titulo, texto: aTexto(html).slice(0, maximoTexto), ...(receta && { receta }) }
}
