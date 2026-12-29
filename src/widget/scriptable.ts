// PLANNER-WIDGET. Corre en la app Scriptable del iPhone. El código que se pega ahí (ver codigo.ts)
// baja este archivo cada vez, así que el widget se actualiza junto con el planner.
import { anotar, atender, completar, cuandoEs, planDe, tareas, type Fila } from './lista'
import type { Ultima } from '../reglas'
import type { Ocurrencia, Planner } from '../datos'

/* eslint-disable @typescript-eslint/no-explicit-any */
declare const Request: any, FileManager: any, ListWidget: any, Font: any, Color: any, LinearGradient: any, Point: any, Alert: any, URLScheme: any, Script: any, App: any, UUID: any, Dictation: any, Speech: any, SFSymbol: any, Size: any, config: any, args: any

declare const __VERSION__: string // la pone vite.config.ts

export type Conexion = { nube: string; publica: string; clave: string; sitio?: string }

// Scriptable no trae WebCrypto, que es de donde salen los ids en datos.ts
if (typeof crypto === 'undefined') {
  (globalThis as any).crypto = { getRandomValues: (b: Uint8Array) => {
    const hex = String(UUID.string()).replace(/-/g, '')
    return b.map((_, i) => b[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16))
  } }
}

const fm = FileManager.local()
const copia = fm.joinPath(fm.libraryDirectory(), 'planner-datos.json')

async function llamar(c: Conexion, funcion: string, cuerpo: object = {}) {
  const r = new Request(`${c.nube}/rest/v1/rpc/${funcion}`)
  r.method = 'POST'
  r.headers = { apikey: c.publica, 'Content-Type': 'application/json' }
  r.body = JSON.stringify({ p_clave: c.clave, ...cuerpo })
  r.timeoutInterval = 15
  const texto = await r.loadString()
  const estado = r.response.statusCode
  if (estado >= 300) throw new Error(estado === 401 || estado === 403 ? 'anulada' : `error ${estado}`)
  return texto ? JSON.parse(texto) : undefined
}

async function traer(c: Conexion) {
  const filas: Fila[] = await llamar(c, 'widget_traer')
  fm.writeString(copia, JSON.stringify(filas))
  return planDe(filas)
}

const enlace = (datos: Record<string, string>) => {
  const base = URLScheme.forRunningScript()
  return `${base}${base.includes('?') ? '&' : '?'}${Object.entries(datos).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`
}

function dibujar(plan: Planner | undefined, problema: string) {
  const familia: string = config.widgetFamily ?? 'small'
  const chico = familia === 'small', bloqueo = familia.startsWith('accessory')
  const texto = new Color('#eef1fa'), suave = new Color('#9aa6c0')
  const w = new ListWidget()
  // Con “voz” en el parámetro del widget, tocarlo empieza a escuchar
  const voz = /^\s*(?:voz|hablar)\s*$/i.test(args.widgetParameter ?? '')
  w.url = enlace({ accion: voz ? 'hablar' : 'anotar' })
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
      // En el chico iOS deja un solo toque para todo el widget: anotar
      fila.url = enlace({ accion: 'hecha', id: o.actividad.id, fecha: o.fecha })
      poner(fila, '○', 16, new Color(plan!.categorias.find(c => c.id === o.categoria)?.color ?? '#8aa2ff'))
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
const explicar = (e: unknown) => (e as Error).message === 'anulada'
  ? 'Este widget se desconectó. Abrí el planner en Perfil, Cuenta, y creá un código nuevo.' : 'No se pudo conectar. Fijate si tenés internet y probá de nuevo.'

async function marcarHecha(c: Conexion) {
  const plan = await traer(c), lista = tareas(plan).slice(0, 12)
  if (!lista.length) return avisar('Mis tareas', 'No queda nada pendiente.')
  const a = new Alert()
  a.title = '¿Cuál ya hiciste?'
  lista.forEach(o => a.addAction(nombre(o)))
  a.addCancelAction('Volver')
  const n = await a.presentSheet()
  if (n >= 0) await llamar(c, 'widget_guardar', { p_cambios: completar(plan, lista[n]) })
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

async function hablar(c: Conexion) {
  let ultima: Ultima | undefined, dicho = '', corrige: string | undefined, repetir = false
  for (;;) {
    let mensaje: string, nueva: string | undefined, fallo = false
    if (!repetir) {
      try { dicho = await escuchar() } catch { return avisar('No pude escuchar', 'Fijate que Scriptable tenga permiso para el micrófono y el reconocimiento de voz en los Ajustes del iPhone.') }
    }
    repetir = false
    if (!dicho) mensaje = 'No escuché nada.'
    else try {
      const r = atender(await traer(c), dicho, new Date(), ultima, corrige)
      if (r.cambios.length) await llamar(c, 'widget_guardar', { p_cambios: r.cambios })
      mensaje = r.texto
      ultima = r.ultima
      nueva = r.nueva
      corrige = undefined
      decir(mensaje)
    } catch (e) { mensaje = explicar(e); fallo = true }
    const a = new Alert()
    a.title = dicho ? `“${dicho}”` : 'Hablar'
    a.message = mensaje
    const opciones: (() => Promise<unknown> | unknown)[] = []
    const opcion = (texto: string, f: () => Promise<unknown> | unknown) => { a.addAction(texto); opciones.push(f) }
    if (fallo) opcion('Probar de nuevo', () => { repetir = true })
    opcion('Decir otra cosa', () => { corrige = undefined })
    if (nueva) opcion('Corregir', async () => {
      const b = new Alert()
      b.title = 'Corregir'
      b.addTextField('¿Qué querés hacer?', dicho)
      b.addAction('Guardar')
      b.addCancelAction('Dejarla así')
      const n = await b.presentAlert(), texto = String(b.textFieldValue(0) ?? '').trim()
      if (n < 0 || !texto) return true
      dicho = texto
      corrige = nueva
      repetir = true
    })
    a.addCancelAction('Listo')
    const n = await a.presentAlert()
    if (n < 0 || await opciones[n]()) return
  }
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
    a.addAction('Marcar una como hecha')
    a.addCancelAction('Cancelar')
    const n = await a.presentAlert()
    if (n < 0) return
    escritos = Array.from({ length: renglones }, (_, i) => String(a.textFieldValue(i) ?? '').trim()).filter(Boolean)
    try {
      if (n === 3) return await marcarHecha(c)
      if (n === 2 && !escritos.length) return await hablar(c)
      if (!escritos.length) { mensaje = 'Escribí algo para guardar.'; continue }
      // Si no hay internet para leer las categorías, tampoco se puede guardar: lo escrito se conserva
      const { cambios, dichos } = anotar(await traer(c), escritos)
      if (!dichos.length) { mensaje = 'Falta decir qué querés hacer.'; continue }
      await llamar(c, 'widget_guardar', { p_cambios: cambios })
      if (n === 0) return
      if (n === 2) return await hablar(c)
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
      const r = new Request(`${c.sitio ?? 'https://kratos1891.github.io/planner/'}${archivo}?t=${Date.now()}`)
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
    try { plan = await traer(c) } catch (e) {
      problema = (e as Error).message === 'anulada' ? 'Creá un código nuevo en el planner' : 'Sin conexión'
      if ((e as Error).message !== 'anulada' && fm.fileExists(copia)) plan = planDe(JSON.parse(fm.readString(copia)))
    }
    return Script.setWidget(dibujar(plan, problema))
  }
  const { accion, id, fecha } = args.queryParameters ?? {}
  if (accion === 'hecha') {
    try {
      const plan = await traer(c), o = tareas(plan).find(x => x.actividad.id === id && x.fecha === (fecha ?? ''))
      if (o) await llamar(c, 'widget_guardar', { p_cambios: completar(plan, o) })
    } catch (e) { return avisar('No se marcó', explicar(e)) }
  } else if (accion === 'hablar') await hablar(c)
  else await preguntar(c)
  if (accion) App.close() // vuelve a la pantalla de inicio
}
