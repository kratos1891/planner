// PLANNER-WIDGET. Corre en la app Scriptable del iPhone. El código que se pega ahí (ver codigo.ts)
// baja este archivo cada vez, así que el widget se actualiza junto con el planner.
import { ajenos, anotar, atender, buscar, completar, cuandoEs, cuandoEscrito, desmarcar, grupos, hechasHoy, leerCuando, planDe, reescribir, tareas, tildarPaso, volverAtras, type Fila } from './lista'
import type { Ultima } from '../reglas'
import { clave, seRepite, sumarDias, textoRepeticion, type Ocurrencia, type Planner } from '../datos'
import { conLoDeAntes, cuandoDe, enGoogle, repartir, reunion, type Eventos, type Leido } from '../eventos'

/* eslint-disable @typescript-eslint/no-explicit-any */
declare const Request: any, FileManager: any, ListWidget: any, Font: any, Color: any, LinearGradient: any, Point: any, Alert: any, URLScheme: any, Script: any, App: any, UUID: any, Dictation: any, Speech: any, SFSymbol: any, Size: any, UITable: any, UITableRow: any, Timer: any, Safari: any, config: any, args: any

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
const guardado = (nombre: string) => fm.joinPath(fm.libraryDirectory(), `planner-${nombre}.json`)
const copia = guardado('datos'), copiaGoogle = guardado('google')

const nube = (c: Conexion) => {
  const llamar = async (funcion: string, cuerpo: object = {}) => {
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
  const recordar = (filas: Fila[]) => { fm.writeString(copia, JSON.stringify(filas)); return planDe(filas) }
  return {
    traer: async () => recordar(await llamar('widget_traer')),
    /** Devuelve el plan ya con los cambios. */
    guardar: async (cambios: Fila[]) => {
      if (cambios.length) await llamar('widget_guardar', { p_cambios: cambios })
      return recordar([...ultimas().filter(f => !cambios.some(x => x.clave === f.clave)), ...cambios])
    },
  }
}
/** Si el archivo todavía no existe, Scriptable devuelve null sin avisar. Uno a medio escribir tampoco sirve. */
const leido = (archivo: string) => { try { return JSON.parse(fm.readString(archivo)) } catch { /* como si no estuviera */ } }
const ultimas = (): Fila[] => leido(copia) ?? []

const porDia = (calendarios: Leido[]): Eventos => { const dias = repartir(calendarios); return f => dias.get(f) ?? [] }
const sabidos = (): { cuando: number; calendarios: Leido[] } => leido(copiaGoogle) ?? { cuando: 0, calendarios: [] }

/** Lo de Google Calendar. Pase lo que pase con eso, las tareas se tienen que ver. */
const agenda = (c: Conexion, ya = false) => pedirAgenda(c, ya).catch(() => porDia([]))
/** Se pide con la misma clave. Si no responde sirve lo último que se supo. */
async function pedirAgenda(c: Conexion, ya: boolean): Promise<Eventos> {
  const antes = sabidos()
  // Sin calendarios conectados alcanza con preguntar cada una hora
  if (ya || Date.now() - antes.cuando > (antes.calendarios.length ? 15 : 60) * 60_000) try {
    const hoy = clave(new Date()), r = new Request(`${c.nube}/functions/v1/calendario?desde=${hoy}&hasta=${sumarDias(hoy, 60)}`)
    r.headers = { 'x-widget': c.clave }
    r.timeoutInterval = 8
    const { calendarios } = JSON.parse(await r.loadString()) as { calendarios?: Leido[] } // si falla, no viene
    if (calendarios) {
      const nuevos = conLoDeAntes(calendarios, antes.calendarios)
      fm.writeString(copiaGoogle, JSON.stringify({ cuando: Date.now(), calendarios: nuevos }))
      return porDia(nuevos)
    }
  } catch { /* queda lo de antes */ }
  return porDia(antes.calendarios)
}

const enlace = (datos: Record<string, string>) => {
  const base = URLScheme.forRunningScript()
  return `${base}${base.includes('?') ? '&' : '?'}${Object.entries(datos).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`
}

function dibujar(plan: Planner | undefined, problema: string, eventos: Eventos) {
  const familia: string = config.widgetFamily ?? 'small'
  const chico = familia === 'small', bloqueo = familia.startsWith('accessory')
  const texto = new Color('#eef1fa'), suave = new Color('#9aa6c0')
  const w = new ListWidget()
  // Tocarlo abre la lista. Con “voz” en el parámetro del widget, empieza a escuchar
  const voz = /^\s*(?:voz|hablar)\s*$/i.test(args.widgetParameter ?? '')
  w.url = enlace({ accion: voz ? 'hablar' : 'lista' })
  w.refreshAfterDate = new Date(Date.now() + 15 * 60_000)
  const lista = plan ? tareas(plan, new Date(), ajenos(plan, eventos)) : []
  const poner = (donde: any, t: string, tamaño: number, color: any, fuerte = false) => {
    const e = donde.addText(t)
    e.font = fuerte ? Font.boldSystemFont(tamaño) : Font.systemFont(tamaño)
    if (!bloqueo) e.textColor = color
    e.lineLimit = 1
    return e
  }
  if (bloqueo) {
    if (familia === 'accessoryCircular') { w.addAccessoryWidgetBackground = true; poner(w, `${lista.filter(o => !o.evento).length}`, 22, texto, true).centerAlignText() }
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

  const icono = (donde: any, cual: string, ancho: number, alto: number, color: any, sin: string) => {
    try {
      const i = donde.addImage(SFSymbol.named(cual).image)
      i.imageSize = new Size(ancho, alto)
      i.tintColor = color
    } catch { poner(donde, sin, alto - 3, color) }
  }
  const arriba = w.addStack()
  arriba.centerAlignContent()
  poner(arriba, 'Mis tareas', chico ? 16 : 18, texto, true)
  arriba.addSpacer()
  const celeste = new Color('#8aa2ff')
  if (voz || !chico) {
    const boton = arriba.addStack()
    boton.setPadding(4, 8, 4, chico ? 0 : 14)
    boton.url = enlace({ accion: 'hablar' })
    icono(boton, 'mic.fill', chico ? 15 : 19, chico ? 17 : 21, celeste, '🎤')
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
    // En el chico iOS deja un solo toque para todo el widget: la lista
    if (!chico) fila.url = enlace({ accion: 'lista', id: o.actividad.id, fecha: o.fecha })
    if (o.evento) icono(fila, 'calendar', chico ? 11 : 14, chico ? 11 : 14, new Color(o.evento.color), '◆')
    else if (!chico) {
      const redondel = fila.addStack()
      redondel.url = enlace({ accion: 'hecha', id: o.actividad.id, fecha: o.fecha })
      poner(redondel, '○', 16, new Color(plan!.categorias.find(c => c.id === o.categoria)?.color ?? '#8aa2ff'))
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

/** El dictado es el del iPhone: muestra lo que entiende y termina al tocar Done. */
async function escuchar() {
  const empezo = Date.now()
  // Primero el español de América. Si falla en el acto es que no pudo empezar, no que se canceló: se prueba con otro
  for (const idioma of ['es-419', 'es']) try { return String(await Dictation.start(idioma) ?? '').trim() } catch { if (Date.now() - empezo > 1500) return '' }
  return String(await Dictation.start() ?? '').trim()
}
/** Muestra lo que se oyó, para corregirlo. Sin respuesta, no se anota nada. */
async function confirmar(dicho: string): Promise<string | undefined> {
  const a = new Alert()
  a.title = '¿Lo anoto así?'
  a.message = 'Si oí mal, corregilo acá. También podés sumarle cuándo: “mañana a las 6”.'
  a.addTextField('Qué anoto', dicho)
  a.addAction('Anotar')
  a.addCancelAction('No anotar')
  return await a.presentAlert() < 0 ? undefined : String(a.textFieldValue(0) ?? '').trim() || undefined
}
const decir = (texto: string) => { try { Speech.speak(texto) } catch { /* se lee en pantalla */ } }

/** Lo que se le cuenta arriba de la lista: qué pasó y, si se puede, un botón para arreglarlo. */
type Aviso = { texto: string; nueva?: string; boton?: string; tocar?: () => Promise<void> }

/** Escucha, hace lo que se pidió y devuelve qué contestar. */
async function dictar(c: Conexion, ultima?: Ultima): Promise<{ aviso: Aviso; ultima?: Ultima }> {
  let dicho: string
  try { dicho = await escuchar() } catch { return { aviso: { texto: 'No pude escuchar. Fijate que Scriptable tenga permiso para el micrófono y el reconocimiento de voz en los Ajustes del iPhone.' }, ultima } }
  if (!dicho) return { aviso: { texto: 'No escuché nada.' }, ultima }
  try {
    const { traer, guardar } = nube(c), [plan, eventos] = await Promise.all([traer(), agenda(c)])
    let r = atender(plan, dicho, new Date(), ultima, eventos)
    if (r.duda) {
      const bien = await confirmar(dicho)
      if (!bien) return { aviso: { texto: 'No anoté nada.' }, ultima }
      r = atender(plan, dicho = bien, new Date(), ultima, eventos)
    }
    if (r.cambios.length) await guardar(r.cambios)
    decir(r.texto)
    return { aviso: { texto: r.texto, nueva: r.nueva }, ultima: r.ultima }
  } catch (e) { return { aviso: { texto: `${explicar(e)} Dijiste: “${dicho}”.` }, ultima } }
}

const pausa = (ms: number) => new Promise<void>(ok => { Timer.schedule(ms, false, () => ok()) })

/** Cambia nombre y momento en un solo cartel. Sin respuesta, se volvió atrás. */
async function editar(o: Ocurrencia): Promise<{ titulo: string; fecha: string; hora?: string } | 'hecha' | undefined> {
  const repite = seRepite(o.actividad)
  let titulo = o.titulo, cuando = cuandoEscrito(o)
  const detalle = [o.notas, o.pasos?.map(p => `${p.hecho ? '✓' : '○'} ${p.texto}`).join('\n')].filter(Boolean).join('\n\n')
  let mensaje = repite ? `Se repite ${textoRepeticion(o.actividad, o.actividad.desde)}. El cambio vale para todos sus días.` : 'Abajo va cuándo: “hoy 18:00”, “viernes a las 6” o vacío para dejarla sin día.'
  for (;;) {
    const a = new Alert()
    a.title = 'Editar tarea'
    a.message = [detalle, mensaje].filter(Boolean).join('\n\n')
    a.addTextField('Nombre', titulo)
    a.addTextField(repite ? 'Hora' : 'Cuándo', cuando)
    a.addAction('Guardar')
    a.addAction('Marcar como hecha')
    a.addCancelAction('Volver')
    const n = await a.presentAlert()
    if (n < 0) return
    if (n === 1) return 'hecha'
    titulo = String(a.textFieldValue(0) ?? '').trim()
    cuando = String(a.textFieldValue(1) ?? '')
    const leido = leerCuando(cuando, o)
    if (titulo && leido) return { titulo, ...leido }
    mensaje = titulo ? `No entendí cuándo. Probá con “${repite ? '18:00' : 'mañana 18:00'}”.` : 'Falta el nombre.'
  }
}

/** Lo de Google acá solo se mira: para cambiarlo hay que ir allá. */
async function mostrar(o: Ocurrencia) {
  const { lugar, calendario } = o.evento!, entrar = reunion(o), a = new Alert()
  a.title = o.titulo
  a.message = [cuandoDe(o).replace(/^./, l => l.toUpperCase()), lugar, o.notas, `Google Calendar · ${calendario}`].filter(Boolean).join('\n\n')
  const abren = [...(entrar ? [{ boton: 'Entrar a la reunión', url: entrar }] : []), { boton: 'Abrir en Google Calendar', url: enGoogle(o) }]
  for (const { boton } of abren) a.addAction(boton)
  a.addCancelAction('Volver')
  const n = await a.presentAlert()
  if (n >= 0) Safari.open(abren[n].url)
}

/**
 * La lista completa, con la tabla propia de Scriptable. Antes era una página web y en el iPhone
 * quedaba en blanco. Al cerrarla termina el script, y ahí se vuelve a dibujar el widget.
 */
async function ver(c: Conexion, aviso?: Aviso, ultima?: Ultima, abierta?: { id: string; fecha: string }) {
  const { traer, guardar } = nube(c)
  let plan = planDe(ultimas()), problema = '', presentada = false, turno: Promise<unknown> = Promise.resolve()
  const leer = async () => {
    try { plan = await traer(); problema = '' } catch (e) { problema = (e as Error).message === 'anulada' ? explicar(e) : 'Sin conexión. Esto es lo último que se bajó.' }
  }
  // Si ya se sabe que hay calendarios conectados, se los espera un momento; lo que llegue después se suma solo
  const { calendarios } = sabidos()
  let eventos = porDia(calendarios)
  const google = agenda(c, true).then(e => { eventos = e; if (presentada && JSON.stringify(sabidos().calendarios) !== JSON.stringify(calendarios)) refrescar() })
  await Promise.all([Promise.race([leer(), pausa(5000)]), calendarios.length && Promise.race([google, pausa(2500)])])

  const abiertas = new Set<string>() // las que muestran sus pasos
  const tabla = new UITable()
  tabla.showSeparators = true
  const suave = Color.gray()
  const fila = (alto: number, tocar?: () => Promise<unknown>) => {
    const r = new UITableRow()
    r.height = alto
    r.dismissOnSelect = false
    if (tocar) r.onSelect = () => { void hacer(tocar) }
    tabla.addRow(r)
    return r
  }
  const texto = (r: any, t: string, ancho: number, letra: any, color?: any, abajo?: string) => {
    const x = abajo ? r.addText(t, abajo) : r.addText(t)
    x.widthWeight = ancho
    x.titleFont = letra
    if (color) x.titleColor = color
    if (abajo) { x.subtitleFont = Font.systemFont(13); x.subtitleColor = suave }
    return x
  }
  const boton = (r: any, t: string, ancho: number, tocar: () => Promise<unknown>) => {
    const x = r.addButton(t)
    x.widthWeight = ancho
    x.dismissOnTap = false
    x.onTap = () => { void hacer(tocar) }
    return x
  }

  function dibujar() {
    tabla.removeAllRows()
    texto(fila(64), 'Mis tareas', 100, Font.boldSystemFont(28), undefined, problema || 'Al cerrar la lista se actualiza el widget')
    const acciones = fila(50)
    boton(acciones, '＋ Agregar', 50, agregar).centerAligned()
    boton(acciones, '🎤 Hablar', 50, async () => { const r = await dictar(c, ultima); ultima = r.ultima; aviso = r.aviso; plan = planDe(ultimas()) }).centerAligned()
    if (aviso) {
      const a = aviso, r = fila(a.texto.length > 70 ? 88 : 60), tocar = a.tocar ?? (a.nueva ? () => corregir(a.nueva!) : undefined)
      r.backgroundColor = new Color('#5b7cf7', .16)
      texto(r, a.texto, tocar ? 68 : 100, Font.systemFont(15))
      if (tocar) boton(r, a.boton ?? 'Corregir', 32, tocar).rightAligned()
    }
    const armados = grupos(plan, new Date(), ajenos(plan, eventos))
    for (const g of armados) {
      texto(fila(38), g.titulo, 100, Font.semiboldSystemFont(14), suave)
      for (const o of g.lista) tarea(o, /^En (?:tu orden|Google)/.test(g.titulo))
    }
    if (!armados.length) texto(fila(70), 'No queda nada pendiente', 100, Font.systemFont(16), suave).centerAligned()
    const hechas = hechasHoy(plan)
    if (hechas.length) texto(fila(38), `Hechas hoy (${hechas.length})`, 100, Font.semiboldSystemFont(14), suave)
    for (const o of hechas) tarea(o, false)
  }
  function tarea(o: Ocurrencia, conDia: boolean) {
    const hecha = o.estado === 'hecha', cuando = conDia ? cuandoEs(o) : o.hora ?? '', largo = o.titulo.length > 32 ? 20 : 0
    if (o.evento) {
      const r = fila(62 + largo, () => mostrar(o))
      texto(r, '◆', 12, Font.systemFont(15), new Color(o.evento.color)).leftAligned()
      texto(r, o.titulo, 88 - (cuando ? 25 : 0), Font.systemFont(17), undefined, `Google Calendar${o.evento.lugar ? ` · ${o.evento.lugar}` : ''}`)
      if (cuando) texto(r, cuando, 25, Font.systemFont(15), suave).rightAligned()
      return
    }
    const abajo = [o.prioridad === 'alta' && 'Importante', plan.categorias.find(x => x.id === o.categoria)?.nombre, seRepite(o.actividad) && `se repite ${textoRepeticion(o.actividad, o.actividad.desde)}`].filter(Boolean).join(' · ')
    const pasos = o.pasos ?? [], k = `${o.actividad.id}|${o.fecha}`, abierta = abiertas.has(k)
    const marcar = hecha ? () => desmarcarla(o) : () => marcarla(o)
    const r = fila((abajo ? 62 : 52) + largo, hecha ? marcar : () => abrir(o))
    boton(r, hecha ? '✓' : '○', 12, marcar).leftAligned()
    texto(r, o.titulo, 88 - (cuando ? 25 : 0) - (pasos.length ? 20 : 0), Font.systemFont(17), hecha ? suave : undefined, abajo || undefined)
    if (pasos.length) boton(r, `${pasos.filter(p => p.hecho).length}/${pasos.length} ${abierta ? '▴' : '▾'}`, 20, async () => { if (!abiertas.delete(k)) abiertas.add(k) }).centerAligned()
    if (cuando) texto(r, cuando, 25, Font.systemFont(15), suave).rightAligned()
    if (abierta) pasos.forEach((p, i) => {
      const tocar = () => tildarla(o, i), r = fila(p.texto.length > 36 ? 58 : 42, tocar)
      texto(r, ' ', 10, Font.systemFont(16))
      boton(r, p.hecho ? '✓' : '○', 12, tocar).leftAligned()
      texto(r, p.texto, 78, Font.systemFont(16), p.hecho ? suave : undefined)
    })
  }

  const refrescar = () => { dibujar(); if (presentada) tabla.reload() }
  // De a uno y en orden: dos toques seguidos no se pisan
  function hacer(f: () => Promise<unknown>) {
    return turno = turno.then(async () => {
      try { await f() } catch (e) { plan = planDe(ultimas()); aviso = { texto: explicar(e) } }
      refrescar()
    })
  }
  /** Lee lo último antes de cambiar: así no pisa lo que se tocó mientras tanto en el planner. */
  const sobre = async (o: Ocurrencia, cambio: (p: Planner, actual: Ocurrencia) => Fila[]) => {
    plan = await traer()
    problema = ''
    const antes = plan, actual = buscar(antes, o.actividad.id, o.fecha), hechos = actual ? cambio(antes, actual) : []
    plan = await guardar(hechos)
    return { antes, hechos, estaba: !!actual }
  }
  const cambio = { texto: 'Esa tarea cambió en el planner. Ya la actualicé.' }
  async function marcarla(o: Ocurrencia) {
    // Se tacha en el acto y después se guarda
    const ya = completar(plan, o)
    plan = planDe([...ultimas().filter(f => !ya.some(x => x.clave === f.clave)), ...ya])
    refrescar()
    const { antes, hechos, estaba } = await sobre(o, (p, x) => completar(p, x))
    aviso = estaba ? { texto: `Hecha: ${o.titulo}`, boton: 'Deshacer', tocar: async () => { plan = await guardar(volverAtras(antes, hechos)); aviso = undefined } } : cambio
  }
  async function desmarcarla(o: Ocurrencia) { aviso = (await sobre(o, desmarcar)).estaba ? undefined : cambio }
  async function tildarla(o: Ocurrencia, i: number) {
    const texto = o.pasos![i].texto
    const { hechos } = await sobre(o, (p, x) => tildarPaso(p, x, i, texto))
    aviso = hechos.length ? undefined : cambio
  }
  async function abrir(o: Ocurrencia) {
    if (o.evento) return mostrar(o)
    const nuevo = await editar(o)
    if (!nuevo) return
    if (nuevo === 'hecha') return marcarla(o)
    const { estaba } = await sobre(o, (p, x) => reescribir(p, x, nuevo))
    aviso = estaba ? { texto: `Guardada: ${nuevo.titulo}`, nueva: o.actividad.id } : cambio
  }
  async function corregir(id: string) {
    const o = grupos(plan).flatMap(g => g.lista).find(x => x.actividad.id === id)
    if (o) await abrir(o)
  }
  async function agregar() {
    let escrito = '', mensaje = 'Por ejemplo: dentista mañana 15:00'
    for (;;) {
      const a = new Alert()
      a.title = 'Nueva tarea'
      a.message = mensaje
      a.addTextField('¿Qué querés hacer?', escrito)
      a.addAction('Guardar')
      a.addCancelAction('Cancelar')
      if (await a.presentAlert() < 0) return
      escrito = String(a.textFieldValue(0) ?? '').trim()
      try {
        const { cambios, dichos } = anotar(await traer(), [escrito])
        if (!dichos.length) { mensaje = 'Falta decir qué querés hacer.'; continue }
        plan = await guardar(cambios)
        aviso = { texto: `Anotada. ${dichos[0]}`, nueva: cambios[0].clave.split('|')[1] }
        return
      } catch (e) { mensaje = explicar(e) } // lo escrito se conserva
    }
  }

  // Si se tocó una tarea en el widget, primero se edita y después se ve la lista
  const tocada = abierta && (buscar(plan, abierta.id, abierta.fecha) ?? eventos(abierta.fecha).find(o => o.actividad.id === abierta.id))
  if (tocada && !tocada.estado) await hacer(() => abrir(tocada))
  dibujar()
  presentada = true
  await tabla.present(false)
}

async function hablar(c: Conexion) {
  const { aviso, ultima } = await dictar(c)
  await ver(c, aviso, ultima)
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
      if (n === 3) return await ver(c, { texto: `Guardado. ${dichos.join('. ')}` })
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
    const google = agenda(c)
    try { plan = await nube(c).traer() } catch (e) {
      problema = (e as Error).message === 'anulada' ? 'Creá un código nuevo en el planner' : 'Sin conexión'
      if ((e as Error).message !== 'anulada' && fm.fileExists(copia)) plan = planDe(ultimas())
    }
    return Script.setWidget(dibujar(plan, problema, await google))
  }
  const { accion, id, fecha = '' } = args.queryParameters ?? {}
  if (accion === 'hecha') {
    try {
      const { traer, guardar } = nube(c), plan = await traer(), o = buscar(plan, id, fecha)
      if (o && !o.estado) await guardar(completar(plan, o))
    } catch (e) { return avisar('No se marcó', explicar(e)) }
  } else if (accion === 'anotar') await preguntar(c)
  else if (accion === 'hablar') await hablar(c)
  else await ver(c, undefined, undefined, id ? { id, fecha } : undefined)
  if (accion) App.close() // vuelve a la pantalla de inicio
}
