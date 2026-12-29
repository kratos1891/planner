// PLANNER-WIDGET. Corre en la app Scriptable del iPhone. El código que se pega ahí (ver codigo.ts)
// baja este archivo cada vez, así que el widget se actualiza junto con el planner.
import { anotar, atender, buscar, completar, cuandoEs, planDe, tareas, type Fila } from './lista'
import { conectar, explicar, type Arranque, type Aviso, type Conexion } from './nube'
import type { Ultima } from '../reglas'
import type { Ocurrencia, Planner } from '../datos'

/* eslint-disable @typescript-eslint/no-explicit-any */
declare const Request: any, FileManager: any, ListWidget: any, Font: any, Color: any, LinearGradient: any, Point: any, Alert: any, URLScheme: any, Script: any, App: any, UUID: any, Dictation: any, Speech: any, SFSymbol: any, Size: any, WebView: any, Timer: any, config: any, args: any

declare const __VERSION__: string // la pone vite.config.ts

// Scriptable no trae WebCrypto, que es de donde salen los ids en datos.ts
if (typeof crypto === 'undefined') {
  (globalThis as any).crypto = { getRandomValues: (b: Uint8Array) => {
    const hex = String(UUID.string()).replace(/-/g, '')
    return b.map((_, i) => b[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16))
  } }
}

const fm = FileManager.local()
const copia = fm.joinPath(fm.libraryDirectory(), 'planner-datos.json')

const nube = (c: Conexion) => {
  const { traer, guardar } = conectar(c, async (url, cabeceras, cuerpo) => {
    const r = new Request(url)
    r.method = 'POST'
    r.headers = cabeceras
    r.body = cuerpo
    r.timeoutInterval = 15
    const texto = await r.loadString()
    return { estado: r.response.statusCode, texto }
  })
  const recordar = (filas: Fila[]) => fm.writeString(copia, JSON.stringify(filas))
  return {
    traer: async () => { const r = await traer(); recordar(r.filas); return r.plan },
    guardar: async (cambios: Fila[]) => {
      await guardar(cambios)
      recordar([...ultimas().filter(f => !cambios.some(x => x.clave === f.clave)), ...cambios])
    },
  }
}
const ultimas = (): Fila[] => fm.fileExists(copia) ? JSON.parse(fm.readString(copia)) : []

const enlace = (datos: Record<string, string>) => {
  const base = URLScheme.forRunningScript()
  return `${base}${base.includes('?') ? '&' : '?'}${Object.entries(datos).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`
}

function dibujar(plan: Planner | undefined, problema: string) {
  const familia: string = config.widgetFamily ?? 'small'
  const chico = familia === 'small', bloqueo = familia.startsWith('accessory')
  const texto = new Color('#eef1fa'), suave = new Color('#9aa6c0')
  const w = new ListWidget()
  // Tocarlo abre la lista. Con “voz” en el parámetro del widget, empieza a escuchar
  const voz = /^\s*(?:voz|hablar)\s*$/i.test(args.widgetParameter ?? '')
  w.url = enlace({ accion: voz ? 'hablar' : 'lista' })
  w.refreshAfterDate = new Date(Date.now() + 15 * 60_000)
  const lista = plan ? tareas(plan) : []
  const poner = (donde: any, t: string, tamaño: number, color: any, fuerte = false) => {
    const e = donde.addText(t)
    e.font = fuerte ? Font.boldSystemFont(tamaño) : Font.systemFont(tamaño)
    if (!bloqueo) e.textColor = color
    e.lineLimit = 1
    return e
  }
  if (bloqueo) {
    if (familia === 'accessoryCircular') { w.addAccessoryWidgetBackground = true; poner(w, `${lista.length}`, 22, texto, true).centerAlignText() }
    else {
      poner(w, familia === 'accessoryInline' ? lista[0]?.titulo ?? 'Nada pendiente' : 'Mis tareas', 13, texto, true)
      if (familia === 'accessoryRectangular') for (const o of lista.slice(0, 2)) poner(w, nombre(o), 13, texto)
    }
    return w
  }
  const fondo = new LinearGradient()
  fondo.colors = [new Color('#1b2947'), new Color('#0c1220')]
  fondo.locations = [0, 1]
  fondo.startPoint = new Point(0, 0)
  fondo.endPoint = new Point(1, 1)
  w.backgroundGradient = fondo
  w.setPadding(14, 16, 12, 14)

  const arriba = w.addStack()
  arriba.centerAlignContent()
  poner(arriba, 'Mis tareas', chico ? 16 : 18, texto, true)
  arriba.addSpacer()
  const celeste = new Color('#8aa2ff')
  if (voz || !chico) {
    const boton = arriba.addStack()
    boton.setPadding(4, 8, 4, chico ? 0 : 14)
    boton.url = enlace({ accion: 'hablar' })
    try {
      const icono = boton.addImage(SFSymbol.named('mic.fill').image)
      icono.imageSize = new Size(chico ? 15 : 19, chico ? 17 : 21)
      icono.tintColor = celeste
    } catch { poner(boton, '🎤', chico ? 14 : 17, celeste) }
  }
  if (!voz || !chico) {
    const boton = arriba.addStack()
    boton.url = enlace({ accion: 'anotar' })
    poner(boton, '+', chico ? 20 : 24, celeste, true)
  }
  w.addSpacer(chico ? 5 : 8)

  const entran = familia === 'large' ? 11 : 4
  const ver = lista.slice(0, lista.length > entran && !chico ? entran - 1 : entran)
  for (const o of ver) {
    const fila = w.addStack()
    fila.centerAlignContent()
    fila.spacing = 7
    if (!chico) {
      // En el chico iOS deja un solo toque para todo el widget: la lista
      const redondel = fila.addStack()
      redondel.url = enlace({ accion: 'hecha', id: o.actividad.id, fecha: o.fecha })
      poner(redondel, '○', 16, new Color(plan!.categorias.find(c => c.id === o.categoria)?.color ?? '#8aa2ff'))
      fila.url = enlace({ accion: 'lista', id: o.actividad.id, fecha: o.fecha })
    }
    poner(fila, o.titulo, chico ? 13 : 15, texto)
    fila.addSpacer()
    const cuando = cuandoEs(o, new Date(), !chico)
    if (cuando) poner(fila, cuando, chico ? 11 : 13, suave)
    w.addSpacer(chico ? 5 : 6)
  }
  if (lista.length > ver.length) poner(w, `y ${lista.length - ver.length} más`, chico ? 11 : 12, suave)
  if (!lista.length) poner(w, plan ? 'No queda nada pendiente' : 'Sin datos todavía', 13, suave)
  w.addSpacer()
  if (problema) poner(w, problema, 10, suave)
  return w
}
const nombre = (o: Ocurrencia) => [o.titulo, cuandoEs(o)].filter(Boolean).join(' · ')

async function avisar(titulo: string, mensaje: string) {
  const a = new Alert()
  a.title = titulo
  a.message = mensaje
  a.addCancelAction('Cerrar')
  await a.presentAlert()
}
/** El dictado es el del iPhone: muestra lo que entiende y termina al tocar Done. */
async function escuchar() {
  const empezo = Date.now()
  try { return String(await Dictation.start('es') ?? '').trim() } catch (e) {
    // Si falla en el acto es que no pudo empezar, no que se canceló: se prueba con el idioma del iPhone
    if (Date.now() - empezo > 1500) return ''
    return String(await Dictation.start() ?? '').trim()
  }
}
const decir = (texto: string) => { try { Speech.speak(texto) } catch { /* se lee en pantalla */ } }

/** Escucha, hace lo que se pidió y devuelve qué contestar. Sin texto no se llegó a escuchar. */
async function dictar(c: Conexion, ultima?: Ultima): Promise<{ aviso: Aviso; ultima?: Ultima }> {
  let dicho: string
  try { dicho = await escuchar() } catch { return { aviso: { texto: 'No pude escuchar. Fijate que Scriptable tenga permiso para el micrófono y el reconocimiento de voz en los Ajustes del iPhone.' }, ultima } }
  if (!dicho) return { aviso: { texto: 'No escuché nada.' }, ultima }
  try {
    const { traer, guardar } = nube(c), r = atender(await traer(), dicho, new Date(), ultima)
    if (r.cambios.length) await guardar(r.cambios)
    decir(r.texto)
    return { aviso: { texto: r.texto, nueva: r.nueva }, ultima: r.ultima }
  } catch (e) { return { aviso: { texto: explicar(e), escrito: dicho }, ultima } }
}

const sitioDe = (c: Conexion) => c.sitio ?? 'https://kratos1891.github.io/planner/'

/** La página de la lista, que se baja una vez por versión y queda en el iPhone. */
async function pagina(c: Conexion): Promise<string> {
  const archivo = fm.joinPath(fm.libraryDirectory(), 'planner-lista.html')
  const sello = `<!-- PLANNER-LISTA ${__VERSION__} -->`
  const guardada = fm.fileExists(archivo) ? String(fm.readString(archivo)) : ''
  if (guardada.includes(sello)) return guardada
  try {
    const r = new Request(`${sitioDe(c)}widget-lista.html?v=${__VERSION__}`)
    r.timeoutInterval = 10
    const texto = String(await r.loadString())
    if (r.response.statusCode === 200 && texto.includes(sello)) { fm.writeString(archivo, texto); return texto }
  } catch (e) { if (!guardada) throw e }
  if (!guardada) throw new Error('sin página')
  return guardada
}

const pausa = (ms: number) => new Promise<void>(ok => { Timer.schedule(ms, false, () => ok()) })

/**
 * La lista completa. El widget se redibuja cuando termina el script, así que también termina
 * si se sale a la pantalla de inicio sin cerrarla. La página sigue andando sola.
 */
async function ver(c: Conexion, extra: Pick<Arranque, 'aviso' | 'abierta'> = {}, ultima?: Ultima) {
  let html: string
  try { html = await pagina(c) } catch (e) {
    const lista = tareas(planDe(ultimas())).slice(0, 12).map(nombre).join('\n')
    return avisar('Mis tareas', [extra.aviso?.texto ?? explicar(e), lista].filter(Boolean).join('\n\n'))
  }
  const datos: Arranque = { ...c, filas: ultimas(), ...extra }
  const web = new WebView()
  await web.loadHTML(html.replace('/*ARRANQUE*/null', () => JSON.stringify(datos).replace(/</g, '\\u003c')), sitioDe(c))
  const cerrada: Promise<string> = web.present(false).then(() => 'cerrada')
  for (;;) {
    // Si el puente falla, la lista anda igual: solo queda esperar a que la cierren
    const pedido = web.evaluateJavaScript('planner.esperar(completion)', true).catch(() => cerrada)
    let que = await Promise.race([cerrada, pedido])
    if (que === 'hablar') {
      const r = await dictar(c, ultima)
      ultima = r.ultima
      await web.evaluateJavaScript(`planner.aviso(${JSON.stringify(r.aviso)});0`).catch(() => undefined)
      continue
    }
    if (que === 'salio') que = await Promise.race([cerrada, pausa(700)]) ?? 'salio'
    return que === 'cerrada'
  }
}

async function hablar(c: Conexion) {
  const { aviso, ultima } = await dictar(c)
  return ver(c, { aviso }, ultima)
}

const renglones = 5

async function preguntar(c: Conexion) {
  let escritos: string[] = [], titulo = 'Nuevas tareas', mensaje = 'Una por renglón. Por ejemplo: dentista mañana 15:00'
  for (;;) {
    const a = new Alert()
    a.title = titulo
    a.message = mensaje
    for (let i = 0; i < renglones; i++) a.addTextField(i ? 'Otra más (opcional)' : '¿Qué querés hacer?', escritos[i] ?? '')
    a.addAction('Guardar')
    a.addAction('Guardar y seguir anotando')
    a.addAction('Decirlo con la voz')
    a.addAction('Ver mis tareas')
    a.addCancelAction('Cancelar')
    const n = await a.presentAlert()
    if (n < 0) return
    escritos = Array.from({ length: renglones }, (_, i) => String(a.textFieldValue(i) ?? '').trim()).filter(Boolean)
    try {
      if (!escritos.length) {
        if (n === 2) return await hablar(c)
        if (n === 3) return await ver(c)
        mensaje = 'Escribí algo para guardar.'
        continue
      }
      // Si no hay internet para leer las categorías, tampoco se puede guardar: lo escrito se conserva
      const { traer, guardar } = nube(c), { cambios, dichos } = anotar(await traer(), escritos)
      if (!dichos.length) { mensaje = 'Falta decir qué querés hacer.'; continue }
      await guardar(cambios)
      if (n === 0) return
      if (n === 2) return await hablar(c)
      if (n === 3) return await ver(c, { aviso: { texto: dichos.join('. ') } })
      escritos = []
      titulo = dichos.length === 1 ? 'Guardada' : `${dichos.length} guardadas`
      mensaje = dichos.join('\n')
    } catch (e) { mensaje = explicar(e) }
  }
}

/**
 * El iPhone guarda 10 minutos la copia de widget.js, y mientras tanto correría una versión vieja.
 * Por eso se pregunta cuál es la última con una dirección que nunca se repite.
 */
async function masNueva(c: Conexion) {
  try {
    const bajar = async (archivo: string) => {
      const r = new Request(`${sitioDe(c)}${archivo}?t=${Date.now()}`)
      r.timeoutInterval = 6
      const texto = await r.loadString()
      return r.response.statusCode === 200 ? String(texto) : ''
    }
    const version = (await bajar('widget-version.txt')).trim()
    if (!/^[a-f0-9]{12}$/.test(version) || version === __VERSION__) return
    const codigo = await bajar('widget.js')
    if (!codigo.includes('PLANNER-WIDGET')) return
    const modulo: { exports: { correr?: (c: Conexion, revisar: boolean) => Promise<void> } } = { exports: {} }
    new Function('module', 'exports', codigo)(modulo, modulo.exports)
    return modulo.exports.correr
  } catch { /* sin internet, o algo no carga: sigue esta */ }
}

export async function correr(c: Conexion, revisar = true): Promise<void> {
  const nueva = revisar && await masNueva(c)
  if (nueva) return nueva(c, false)
  if (config.runsInWidget || config.runsInAccessoryWidget) {
    let plan: Planner | undefined, problema = ''
    try { plan = await nube(c).traer() } catch (e) {
      problema = (e as Error).message === 'anulada' ? 'Creá un código nuevo en el planner' : 'Sin conexión'
      if ((e as Error).message !== 'anulada' && fm.fileExists(copia)) plan = planDe(ultimas())
    }
    Script.setWidget(dibujar(plan, problema))
    if (!problema) try { await pagina(c) } catch { /* se baja al abrir la lista */ }
    return
  }
  const { accion, id, fecha = '' } = args.queryParameters ?? {}
  if (accion === 'hecha') {
    try {
      const { traer, guardar } = nube(c), plan = await traer(), o = buscar(plan, id, fecha)
      if (o && !o.estado) await guardar(completar(plan, o))
    } catch (e) { return avisar('No se marcó', explicar(e)) }
  } else if (await (accion === 'anotar' ? preguntar(c) : accion === 'hablar' ? hablar(c) : ver(c, id ? { abierta: { id, fecha } } : {})) === false) return // ya salió
  if (accion) App.close() // vuelve a la pantalla de inicio
}
