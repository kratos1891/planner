import {
  alternar, bandeja, borrar, camposDe, crear, delDia, editar, enHora, enMinutos, hacerHoy, nombreDia, nuevoId, numeros, plannerInicial, proxima, seRepite, sinResolver, sumarDias, textoPlan,
  type Datos, type Ocurrencia, type Pantalla, type Planner, type Vista,
} from './datos.ts'
import { apartadosDe } from './apartados.ts'
import { encontrar, encontrarEventos } from './busqueda.ts'
import { juntar, queSiguen, seguidos, termina, type Eventos } from './eventos.ts'
import { conHora, cosas, cuando, duracion, horaHablada, lista } from './decir.ts'
import { deApartado } from './dichos.ts'
import { aNumero, esPedido, interpretar, NUM, simple } from './frase.ts'

export type Ultima = { id: string; fecha: string }
export type Respuesta = {
  texto: string
  cambio?: (p: Planner) => Planner
  aviso?: string
  vista?: Pantalla
  apartado?: boolean // es de un apartado: el widget no los conoce
  deshacer?: boolean
  dudosa?: boolean // las reglas no están seguras: si hay un modelo conectado, que responda él
  ultima?: Ultima
}

const sinEventos: Eventos = () => []

export function resumen(p: Planner, fecha: string, hoy: string, eventos = sinEventos) {
  const todo = juntar(delDia(p, fecha), eventos(fecha)), faltan = todo.filter(o => !o.estado)
  const dia = cuando(fecha, hoy), Dia = dia[0].toUpperCase() + dia.slice(1)
  if (!todo.length) return `${Dia} no tenés nada anotado.`
  const hechas = todo.filter(o => o.estado === 'hecha').length
  if (!faltan.length) return hechas ? `${Dia} ya completaste todo.` : `${Dia} no te queda nada pendiente.`
  const fijas = faltan.filter(o => o.hora), libres = faltan.filter(o => !o.hora)
  return [
    `${Dia} ${hechas ? 'te quedan' : 'tenés'} ${cosas(faltan.length)}.`.replace('quedan 1 ', 'queda 1 '),
    fijas.length && `${lista(fijas.map(conHora))}.`.replace(/^./, c => c.toUpperCase()),
    libres.length && `Sin hora: ${lista(libres.map(o => o.titulo))}.`,
  ].filter(Boolean).join(' ')
}

export function saludo(p: Planner, ahora: Date, hoy: string, nombre: string, eventos = sinEventos) {
  const h = ahora.getHours()
  const quedo = sinResolver(p, hoy)
  return [
    `${h < 6 || h >= 20 ? 'Buenas noches' : h < 13 ? 'Buenos días' : 'Buenas tardes'}${nombre && `, ${nombre}`}.`,
    resumen(p, hoy, hoy, queSiguen(eventos, ahora)),
    quedo.length && `De días anteriores ${quedo.length === 1 ? 'quedó' : 'quedaron'} sin resolver ${lista(quedo.map(o => o.titulo), 3)}.`,
  ].filter(Boolean).join(' ')
}

// ---- Lo que llega del micrófono ----

/** Pasa a cifras los números dichos con palabras y saca los signos que agrega el dictado. */
export function limpiar(texto: string) {
  let t = texto.replace(/\b([ap])\. ?m\.?/gi, '$1m').replace(/[¿?¡!"“”]/g, '').replace(/(\d)\.(\d{2})\b/g, '$1:$2').replace(/\.(\s|$)/g, '$1').replace(/\s+/g, ' ').trim()
  // Muletillas del principio. "Este" y "a ver" solo con una pausa: "este viernes", "a ver la peli"
  for (let antes = ''; antes !== t;) t = (antes = t).replace(/^(?:(?:e+h+|e+m+|m{2,}|a+h+)\b[\s,.…]*|(?:este|esto|a ver|bueno|o sea|ta|dale|che|nada)\s*[,…][\s,.…]*)(?=\S)/i, '')
  const cambiar = (patron: string, f: (m: RegExpExecArray) => string) => {
    let n = simple(t), desde = 0
    for (;;) {
      const re = new RegExp(patron, 'g')
      re.lastIndex = desde
      const m = re.exec(n)
      if (!m) return
      const nuevo = f(m)
      t = t.slice(0, m.index) + nuevo + t.slice(m.index + m[0].length)
      n = simple(t)
      desde = m.index + nuevo.length
    }
  }
  cambiar(`\\ba (las?) (${NUM}) menos (${NUM}|cuarto)\\b`, m => {
    const h = aNumero(m[2])
    return `a ${m[1]} ${h === 1 ? 12 : h - 1}:${String(60 - aNumero(m[3])).padStart(2, '0')}`
  })
  cambiar(`\\ba (las?) (${NUM}) y (${NUM}|media|cuarto)\\b(?! (?:horas?|minutos?))`, m => `a ${m[1]} ${aNumero(m[2])}:${String(aNumero(m[3])).padStart(2, '0')}`)
  cambiar(`\\b(a|hasta|de|desde) (las?) (${NUM})\\b(?!:)`, m => `${m[1]} ${m[2]} ${/^\d/.test(m[3]) ? m[3] : aNumero(m[3])}`)
  cambiar(`(?<![:.\\d])\\b(${NUM})(?= (?:horas?|minutos?|dias?|semanas?)\\b)`, m => String(aNumero(m[1])))
  cambiar(`\\bel (${NUM})(?= de [a-z]+)`, m => `el ${aNumero(m[1])}`)
  return t
}

// ---- Encontrar de qué actividad se habla ----

const vacias = new Set('a al la el las los lo de del en un una mi mis que con por para y tarea actividad cosa eso esa este esta ya'.split(' '))
const fichas = (s: string) => simple(s).split(/[^a-z0-9]+/).filter(x => x && !vacias.has(x))
const parecida = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b.slice(0, -1)) || b.startsWith(a.slice(0, -1))))

function buscar(p: Planner, titulo: string, hoy: string, fecha?: string, abiertas = true, eventos = sinEventos): Ocurrencia | undefined {
  const pedidas = fichas(titulo)
  if (!pedidas.length) return
  const cerca = [0, ...Array.from({ length: 30 }, (_, i) => i + 1), -1, -2, -3, -4, -5, -6, -7].map(n => sumarDias(hoy, n))
  // Más lejos, la próxima vez de cada una: "¿cuándo es el cumple de Leo?"
  const lejos = () => p.actividades.map(a => a.desde && proxima(a, sumarDias(hoy, 31), 366)).filter((f): f is string => !!f)
  const dias = fecha ? [fecha] : [...cerca, ...new Set(lejos().sort())]
  const todas = [...dias.flatMap(d => juntar(delDia(p, d), eventos(d))), ...(fecha ? [] : bandeja(p)), ...(fecha ? [] : seguidos(eventos, sumarDias(hoy, 31), 90))].filter(o => !abiertas || !o.estado)
  let mejor: Ocurrencia | undefined, puntos = 0.5
  for (const o of todas) {
    const suyas = fichas(o.titulo)
    const comunes = pedidas.filter(x => suyas.some(y => parecida(x, y))).length
    // Todas las palabras del título dichas dentro de un pedido más largo también valen
    const n = Math.max(comunes / pedidas.length, suyas.length ? suyas.filter(y => pedidas.some(x => parecida(x, y))).length / suyas.length - 0.05 : 0)
    if (n > puntos) { mejor = o; puntos = n }
  }
  return mejor
}
/** De qué se habló recién, para poder decir “borrala”. Lo de Google no se puede cambiar. */
const recordable = (o: Ocurrencia): Ultima | undefined => o.evento ? undefined : { id: o.actividad.id, fecha: o.fecha }
const recordar = (p: Planner, u?: Ultima) =>
  u && [...bandeja(p), ...(u.fecha ? delDia(p, u.fecha) : [])].find(o => o.actividad.id === u.id)

// ---- Entender el pedido ----

const sufijo = '(?:me|te|la|lo|las|los|mela|melo|le)?'
const verbos = (v: string) => new RegExp(`^(?:${v})${sufijo}\\b`)
const infinitivos = (v: string) => new RegExp(`^(?:${v})r${sufijo}\\b`)
const AGREGAR = 'agrega|anota|agenda|recorda|recuerda|crea|suma|apunta|programa|carga|pone|pon|anadi|anade|registra'
const MOVER = 'pasa|move|mueve|cambia|reprograma|posterga|corre|adelanta'
const BORRAR = 'borra|elimina|cancela|saca|quita'
const MARCAR = 'marca|tilda|tacha|completa|termina'
/** Pedidos de ver el recorrido, no de una actividad que se llame así. */
export const pideTutorial = (dicho: string) =>
  /^(?:(?:abri|abre|mostra|muestra|ver|quiero ver|hace|haceme|empeza|inicia|pone)(?:me)?\s+)?(?:el |la |un |una )?(?:tutorial|recorrido|guia|ayuda)(?: guiad[oa]| de la app| de uso)?$/.test(simple(dicho).replace(/[^a-z\s]/g, '').trim())

export const ayuda = 'Podés decirme: “estudiar mañana a las 3 una hora”, “qué tengo hoy”, “qué sigue”, “cómo viene la semana”, “ya hice gimnasio”, “pasá estudiar al viernes”, “borrá dentista” o “deshacer”. También “me voy a dormir”, “despertame a las 7”, “qué hay de cena” o “agregá leche a las compras”.'

const vistasDichas: [RegExp, Vista, string][] = [
  [/semana/, 'semana', 'la semana'], [/bandeja/, 'bandeja', 'la bandeja'], [/calendario|mes\b/, 'calendario', 'el calendario'],
  [/sueno/, 'sueño', 'tu sueño'], [/gimnasio|\bgym\b|rutinas/, 'gimnasio', 'el gimnasio'], [/comidas|compras/, 'comidas', 'tus comidas'], [/^(?:mi |la )?salud$|mi peso|mis medidas/, 'salud', 'tu salud'],
  [/progreso|metas/, 'progreso', 'tu progreso'], [/perfil|ajustes|configuracion/, 'perfil', 'tu perfil'], [/\bhoy\b|inicio/, 'hoy', 'el día de hoy'],
]

/** "esta semana", "el finde", "la semana que viene": dicho solo, pregunta por esos días. */
const periodo = /^(?:y |para )?(?:(?:est[ae]|la|el) )?(?:proxim[ao] )?(?:semana|finde|fin de semana)(?: que viene| proxim[ao])?$/

/** Entiende un pedido dicho o escrito. No cambia nada: devuelve qué decir y qué hacer. */
export function responder(dicho: string, p: Planner, ahora: Date, hoy: string, nombre = '', ultima?: Ultima, deGoogle = sinEventos): Respuesta {
  const conSigno = /[?¿]/.test(dicho)
  let t = limpiar(dicho), n = simple(t)
  const comer = (re: RegExp) => {
    const m = re.exec(n)
    if (!m || m.index) return false
    t = t.slice(m[0].length).replace(/^[\s,:]+/, '')
    n = simple(t)
    return true
  }
  while (comer(/^(?:che|hola|ey|oye|planner|por favor|bueno|dale)\b(?=.*\w.*$)[\s,]+/)) { /* saludos antes del pedido */ }
  // "marcar como hecha la luz", "borrar dentista", "mover el médico al jueves": dicho en infinitivo es una orden solo si
  // nombra algo que ya está. Si no, es algo para hacer: "cambiar la lámpara mañana". Por eso faltan "sacar" y "terminar"
  const orden = /^(marca|tilda|tacha|completa|borra|elimina|move|cambia|pasa|reprograma|posterga)r(?:me|l[aeo]s?)?\s+(?=\S)/.exec(n)
  if (orden) {
    const queda = t.slice(orden[0].length), como = /^(?:como\s+)?(hech[oa]s?|list[oa]s?|completad[oa]s?|terminad[oa]s?)\s+(?=\S)/i.exec(queda)
    const cual = simple(como ? queda.slice(como[0].length) : queda), dicha = interpretar(`x ${cual}`, hoy, []).titulo.replace(/^x\s*/i, '')
    const o = buscar(p, dicha, hoy), suyas = o && fichas(o.titulo)
    if (como || /\bcomo\s+(?:hech|list|complet|terminad)\S*$/.test(cual) || (suyas && fichas(dicha).filter(x => !/^hech|^list/.test(x)).every(x => suyas.some(y => parecida(x, y)))))
      return responder(`${orden[1]} ${como ? `${queda.slice(como[0].length)} como hecha` : queda}`, p, ahora, hoy, nombre, ultima, deGoogle)
  }
  // "servidor listo", "dentista hecho"
  const terminada = /^(.+?)\s+(?:ya\s+)?(?:esta\s+)?(?:list[oa]|hech[oa]|terminad[oa]|completad[oa])$/.exec(n)
  if (terminada && !conSigno && !/^(?:ya|no|marca|tilda|tacha|que|anota|agrega)\b/.test(n)) {
    const o = buscar(p, terminada[1], hoy)
    if (o && fichas(terminada[1]).every(x => fichas(o.titulo).some(y => parecida(x, y)))) return responder(`marca ${t.slice(0, terminada[1].length)} como hecha`, p, ahora, hoy, nombre, ultima, deGoogle)
  }
  const cortes = comer(/^(?:me |te )?(?:podes|podrias|puedes|quiero|quisiera|necesito)\s+(?=\w+r(?:me|la|lo|las|los)?\b)/)
  const pide = (v: string) => comer(verbos(v)) || (cortes && comer(infinitivos(v)))
  const fechaDe = (s: string) => interpretar(`x ${s}`, hoy, []).fecha
  const eventos = queSiguen(deGoogle, ahora)
  const todoEl = (f: string) => juntar(delDia(p, f), eventos(f))
  const no = (que: string): Respuesta => {
    const e = que ? buscar(plannerInicial, que, hoy, undefined, true, eventos) : undefined
    if (e) return { texto: `“${e.titulo}” es un evento de Google Calendar. Desde acá solo lo puedo mostrar; para cambiarlo, abrilo en Google.` }
    return { dudosa: true, texto: que ? `No encontré “${que}” en tu planner.` : 'No sé de qué actividad hablás. Decime el nombre.' }
  }

  if (!n) return { texto: 'No escuché nada. Probá de nuevo.' }
  if (/^(?:deshace|deshacer|volve atras|no era eso)/.test(n)) return { texto: 'Listo, lo deshice.', deshacer: true }
  if (/^(?:gracias|muchas gracias|genial|perfecto)\b/.test(n)) return { texto: 'De nada.' }
  if (/^(?:hola|buen(?:os|as) (?:dias|tardes|noches))\b/.test(n)) return { texto: saludo(p, ahora, hoy, nombre, eventos) }
  if (/^ayuda|(?:que|como).*(?:podes|puedes|sabes) hacer|como funcion/.test(n)) return { texto: ayuda }
  if (/(?<!\ba )que hora es\b/.test(n)) return { texto: `${ahora.getHours() % 12 === 1 ? 'Es' : 'Son'} ${horaHablada(ahora.toTimeString().slice(0, 5))}.` }
  if (/que (?:dia|fecha) es(?: hoy)?$/.test(n)) return { texto: `Hoy es ${nombreDia(hoy)}.` }

  const suyo = deApartado(t, p, ahora, hoy, conSigno)
  if (suyo) return { ...suyo, apartado: true }

  const agregar = (frase: string): Respuesta => {
    const partes: string[] = []
    let resto = frase
    for (let m; (m = /\s+(?:y tambien|y ademas|y despues|tambien|ademas)\s+/.exec(simple(resto)));) {
      partes.push(resto.slice(0, m.index))
      resto = resto.slice(m.index + m[0].length)
    }
    const datos = [...partes, resto].map(x => interpretar(x.replace(/^(?:que|como(?! a )|de(?! (?:la |acá |aca |hoy |noche|tarde|madrugada|\d|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)))\s+/i, ''), hoy, p.categorias, ahora)).filter(d => d.titulo)
      .map((d): Datos => ({ ...d, fecha: d.fecha ?? (d.hora || seRepite(d) ? hoy : '') }))
    if (!datos.length) return { texto: '¿Qué querés que anote?' }
    const decir = (d: Datos) => `${d.titulo} ${[
      seRepite(d) ? textoPlan(d, hoy) : d.fecha ? `para ${cuando(d.fecha, hoy)}` : 'en la bandeja, sin día',
      d.hora && `a ${horaHablada(d.hora)}`, d.minutos && `durante ${duracion(d.minutos)}`].filter(Boolean).join(' ')}`
    const choque = datos.length === 1 && datos[0].hora && datos[0].fecha && !seRepite(datos[0])
      ? todoEl(datos[0].fecha).find(o => o.hora && !o.estado && !o.evento?.libre && enMinutos(o.hora) < enMinutos(datos[0].hora!) + (datos[0].minutos ?? 30) && enMinutos(datos[0].hora!) < termina(o))
      : undefined
    const ids = datos.map(() => nuevoId())
    return {
      texto: `Anoté ${lista(datos.map(decir))}.${choque ? ` Ojo, se superpone con ${choque.titulo}.` : ''}`,
      cambio: q => datos.reduce((q, d, i) => crear(q, d, ids[i]), q),
      // De una rutina no: “mejor a las 5” cambiaría un solo día
      ultima: datos.length === 1 && !seRepite(datos[0]) ? { id: ids[0], fecha: datos[0].fecha } : undefined,
      aviso: datos.length === 1 ? `Anotada: ${datos[0].titulo}` : `${datos.length} actividades anotadas`,
    }
  }
  const otraVez = (frase: string) => responder(frase, p, ahora, hoy, nombre, ultima, deGoogle)
  /** Si es solo un momento, sin nombre de nada: “el jueves a las 5”. */
  const soloCuando = (s: string) => { const m = interpretar(`x ${s}`, hoy, [], ahora); return /^x$/i.test(m.titulo) ? m : undefined }
  const alReves = /^(.+?)[\s,]+(que (?:tengo|hay|hago|me (?:toca|queda|falta)))$/.exec(n) // "mañana qué tengo"
  if (alReves && (periodo.test(alReves[1]) || soloCuando(t.slice(0, alReves[1].length)))) return otraVez(`${alReves[2]} ${t.slice(0, alReves[1].length)}`)
  if (periodo.test(n)) return { ...otraVez(`que tengo ${t}`), dudosa: /^y\b/.test(n) }

  // "no, a las 5", "mejor el jueves": corrige lo último que se nombró. Un día solo pregunta por ese día
  comer(new RegExp(`^(?:(?:no|mejor|perdon|en realidad)\\b[\\s,]*)+(?=(?:${MOVER}|${BORRAR}|${MARCAR})l[ao]\\b)`))
  const corrige = /^(?:(?:no|mejor|perdon|digo|dije|en realidad|que sea|era|es|(?:deja|hace|pone)(?:l[aeo])?)\b[\s,]*)*/.exec(n)![0]
  const resto = t.slice(corrige.length), momento = soloCuando(resto), ultimo = conSigno ? undefined : recordar(p, ultima)
  if (/^(?:nada|cancelar?|olvidal?[eo]|olvidate|no se)$/.test(n) || (corrige && !resto)) return { texto: 'No cambié nada. Para sacar lo último, decime “borrala”.' }
  if (ultimo && /^sin hora(?:rio)?$/.test(simple(resto))) return {
    texto: `Le saqué la hora a ${ultimo.titulo}.`, cambio: q => editar(q, ultimo, { ...camposDe(ultimo), hora: undefined, minutos: undefined, fecha: ultimo.fecha }, 'dia'), aviso: `Sin hora: ${ultimo.titulo}`, ultima,
  }
  if (momento) {
    if (momento.fecha && !momento.hora && !seRepite(momento) && (conSigno || !corrige)) return { ...otraVez(`que tengo ${resto}`), dudosa: /^y\b/.test(n) } // “¿y el viernes?” sigue otra charla
    if (ultimo && !seRepite(momento)) return otraVez(`pasala ${/^(?:al?|para|hasta)\b/.test(simple(resto)) ? '' : 'para '}${resto}`)
    return { dudosa: true, texto: 'No sé de qué actividad hablás. Decime el nombre y la hora, todo junto.' }
  }
  if (esPedido(n)) return agregar(t)
  if (comer(/^(?:tengo|hay|debo) que\b/) || pide(AGREGAR) || comer(/^(?:anotar|agendar|agregar|anadir|apuntar|recordar)\s+(?=\S)/)) {
    comer(/^(?:una? )?(?:nueva )?(?:tarea|actividad|recordatorio)(?: nueva)?(?: (?:de|para|que diga|llamada))?\s+/)
    return agregar(t)
  }

  if (pide(MOVER)) {
    // Se corta en la primera preposición desde la que solo queda un día o una hora
    for (const m of n.matchAll(/\b(?:para|al?|hasta)\b/g)) {
      const destino = interpretar(`x ${t.slice(m.index).replace(/^al\b/i, 'el')}`, hoy, [], ahora)
      if (/^al? las? .+ a las? /.test(simple(t.slice(m.index)))) continue // "de mañana a las 14 a las 16": el destino es el último
      if (!/^x$/i.test(destino.titulo) || (!destino.fecha && !destino.hora)) continue
      const origen = interpretar(`x ${t.slice(0, m.index)}`, hoy, [])
      const titulo = origen.titulo.replace(/^x\s*/i, '')
      const o = fichas(titulo).length ? buscar(p, titulo, hoy, origen.fecha) : recordar(p, ultima)
      if (!o) return no(titulo)
      const fecha = destino.fecha ?? (o.fecha || hoy)
      // Dicho a la tarde, "a las 9" de otro día es de la mañana: recién acá se sabe qué día es
      const hora = (destino.hora && interpretar(`x ${t.slice(m.index)}`, hoy, [], ahora, fecha).hora) ?? o.hora
      return {
        texto: `Pasé ${o.titulo} para ${cuando(fecha, hoy)}${hora ? ` a ${horaHablada(hora)}` : ''}.`,
        cambio: q => editar(q, o, { ...camposDe(o), minutos: destino.minutos ?? o.minutos, hora, fecha }, 'dia'),
        aviso: `Movida: ${o.titulo}`,
        ultima: seRepite(o.actividad) ? undefined : { id: o.actividad.id, fecha },
      }
    }
    return { dudosa: true, texto: 'Decime a qué día u hora la paso. Por ejemplo: pasá estudiar al viernes a las 4.' }
  }

  const hecha = comer(/^(?:ya )?(?:hice|termine|complete)\b/) || comer(/^ya (?:esta (?:hech[oa]|list[oa])|(?:la|lo) (?:hice|termine))\b/) || pide(MARCAR)
    || comer(/^ya (?!es\b|no\b)\w+\b/) // "ya pagué la luz": alcanza con lo que sigue al verbo
  const borra = !hecha && pide(BORRAR)
  if (hecha || borra) {
    const d = interpretar(`x ${t.replace(/(?:^|\s+)como\s+(?:hech|list|complet|terminad)\S*$/i, '')}`, hoy, [])
    const titulo = d.titulo.replace(/^x\s*/i, '')
    const o = fichas(titulo).length ? buscar(p, titulo, hoy, d.fecha) : recordar(p, ultima)
    if (!o) return no(titulo)
    if (borra) return { texto: `Borré ${o.titulo}${seRepite(o.actividad) ? `, solo ${cuando(o.fecha, hoy)}` : ''}.`, cambio: q => borrar(q, o, 'dia'), aviso: 'Actividad borrada' }
    const quedan = delDia(p, hoy).filter(x => !x.estado && x.actividad.id !== o.actividad.id).length
    return {
      texto: `¡Bien! Marqué ${o.titulo} como hecha.${o.fecha === hoy ? quedan ? ` Te ${quedan === 1 ? 'queda' : 'quedan'} ${cosas(quedan)} hoy.` : ' Con eso completaste el día.' : ''}`,
      cambio: q => o.fecha ? alternar(q, o) : hacerHoy(q, o, hoy),
      aviso: `Hecha: ${o.titulo}`,
    }
  }

  // "buscá la cédula" mira también en notas y pasos. "Buscar a Leo" es algo para hacer, igual que "buscá a Leo a las 5"
  const busca = /^(?:(?:busca|encontra|encuentra)(?:me)?|donde (?:anote|puse|escribi|deje))\s+(?=\S)/.exec(n)
  if (busca && fichas(t.slice(busca[0].length)).length && !interpretar(`x ${t.slice(busca[0].length)}`, hoy, [], ahora).hora) {
    const que = t.slice(busca[0].length), palabras = fichas(que).join(' ')
    const halladas = [...encontrar(p, palabras, hoy), ...encontrarEventos(seguidos(deGoogle, sumarDias(hoy, -40), 171), palabras, hoy)]
    if (!halladas.length) return no(que)
    const donde = (o: Ocurrencia) => o.fecha ? `${cuando(o.fecha, hoy)}${o.hora ? ` a ${horaHablada(o.hora)}` : ''}` : 'en la bandeja, sin día'
    const [{ o, trozo }] = halladas
    return halladas.length === 1
      ? { texto: `${o.titulo}, ${donde(o)}.${trozo ? ` Dice: ${trozo.replace(/\.$/, '')}.` : ''}`, ultima: recordable(o) }
      : { texto: [`Encontré ${cosas(halladas.length)}.`, ...halladas.slice(0, 4).map(h => `${h.o.titulo}, ${donde(h.o)}.`), halladas.length > 4 && `Y ${halladas.length - 4} más.`].filter(Boolean).join(' ') }
  }

  const abre = /^(?:(?:abri|abre|mostra|muestra)(?:me)?\b|(?:anda|lleva(?:me)?|ir|ve) (?:a |al )(?=(?:\S+ ?){1,3}$))(.*)/.exec(n)
  if (abre) {
    const mostrar = /^(?:abri|abre|mostra|muestra)/.test(n) // "ir al gimnasio" es algo para hacer, no una pantalla
    const propio = mostrar && apartadosDe(p).find(a => fichas(a.nombre).length && fichas(a.nombre).join(' ') === fichas(abre[1]).join(' '))
    if (propio) return { texto: `Acá tenés ${propio.nombre}.`, vista: propio.id }
    const v = vistasDichas.find(([re, id]) => re.test(abre[1]) && (mostrar || !['sueño', 'gimnasio', 'comidas'].includes(id)))
    if (v) return { texto: `Acá tenés ${v[2]}.`, vista: v[1] }
  }

  // "hay partido el sábado a las 5" cuenta algo; "¿hay algo el sábado?" pregunta
  const cuenta = !conSigno && /^(?:hay|tengo) (?!(?:algo|alg[uo]n|nada|cosas|que|libre|ocupad|tiempo|lugar|tareas|pendiente|actividades|mucho|planes)\b)/.test(n) ? interpretar(t, hoy, [], ahora) : undefined
  const consulta = !(cuenta && (cuenta.fecha || cuenta.hora)) && (conSigno || /^(?:que|cual|cuales|cuando|cuant[oa]s?|como(?! a las? )|a que|donde|quien|por que|estoy|decime|dime|contame|cuentame|leeme|lee|resumi|resumen|mi dia|agenda|lo proximo|hay|tengo (?:algo|alg[uo]n|libre|tiempo|cosas))\b/.test(n))
  if (!consulta) {
    const d = interpretar(t, hoy, p.categorias, ahora)
    return { ...agregar(t), dudosa: /^y\b/.test(n) || !(d.fecha || d.hora || seRepite(d)) }
  }

  if (/libre|ocupad|disponible|tiempo/.test(n)) {
    const d = interpretar(`x ${t}`, hoy, []), fecha = d.fecha ?? hoy
    const delDiaEntero = eventos(fecha).find(o => !o.hora && !o.evento!.libre)
    const ocupadas = todoEl(fecha).filter(o => o.hora && !o.estado && !o.evento?.libre)
    if (delDiaEntero) return { texto: `${cuando(fecha, hoy).replace(/^./, c => c.toUpperCase())} tenés ${delDiaEntero.titulo} todo el día.` }
    if (d.hora) {
      const min = enMinutos(d.hora), fin = min + (d.minutos ?? 30)
      const o = ocupadas.find(x => enMinutos(x.hora!) < fin && min < termina(x))
      return { texto: o ? `No, ${cuando(fecha, hoy)} a ${horaHablada(o.hora!)} tenés ${o.titulo}.` : `Sí, ${cuando(fecha, hoy)} a ${horaHablada(d.hora)} estás libre.` }
    }
    if (!ocupadas.length) return { texto: `Sí, ${cuando(fecha, hoy)} no tenés nada con horario.` }
    // Huecos de una hora o más, entre las 8 y las 22
    const huecos: string[] = []
    let desde = Math.max(480, fecha === hoy ? Math.ceil((ahora.getHours() * 60 + ahora.getMinutes()) / 15) * 15 : 0)
    for (const [ini, fin] of [...ocupadas.map(o => [enMinutos(o.hora!), termina(o)]), [1320, 1320]]) {
      if (ini - desde >= 60) huecos.push(`de ${horaHablada(enHora(desde))} a ${horaHablada(enHora(ini))}`)
      desde = Math.max(desde, fin)
    }
    return { texto: huecos.length ? `${cuando(fecha, hoy).replace(/^./, c => c.toUpperCase())} estás libre ${lista(huecos)}.` : `No te queda un hueco de una hora ${cuando(fecha, hoy)}.` }
  }
  if (/bandeja|sin (?:dia|fecha)/.test(n)) {
    const b = bandeja(p)
    return { texto: b.length ? `En la bandeja hay ${cosas(b.length)}: ${lista(b.map(o => o.titulo))}.` : 'La bandeja está vacía.' }
  }
  if (/racha|como voy|progreso|cuant.*(?:hice|complete)/.test(n)) {
    const x = numeros(p, hoy), d = delDia(p, hoy)
    return { texto: `Hoy completaste ${d.filter(o => o.estado === 'hecha').length} de ${d.length}. Llevás ${x.racha} ${x.racha === 1 ? 'día seguido' : 'días seguidos'} y ${x.total} ${x.total === 1 ? 'actividad completada' : 'actividades completadas'} en total.` }
  }
  const finde = /\bfinde\b|fin de semana/.test(n)
  if (finde || /semana/.test(n)) {
    const pasaron = (new Date(`${hoy}T12:00`).getDay() + 6) % 7, proxima = /proxim|que viene/.test(n) // desde el lunes
    // "el finde que viene" es el primero que llega, salvo que ya estemos en uno
    const desde = finde ? pasaron > 4 ? proxima ? 12 - pasaron : 0 : 5 - pasaron : proxima ? 7 - pasaron : 0
    const largo = finde ? desde ? 2 : 7 - pasaron : desde ? 7 : 7 - pasaron
    const dias = Array.from({ length: largo }, (_, i) => sumarDias(hoy, desde + i))
      .map(f => [f, todoEl(f).filter(o => !o.estado)] as const).filter(([, os]) => os.length)
    return { texto: dias.length ? dias.map(([f, os]) => `${cuando(f, hoy)}: ${lista(os.map(o => o.titulo), 5)}.`.replace(/^./, c => c.toUpperCase())).join(' ') : `No tenés nada anotado para ${finde ? 'el fin de semana' : 'esa semana'}.` }
  }
  if (/sigue|proxim|despues|ahora/.test(n) && !fechaDe(t)) {
    const o = [...todoEl(hoy).filter(x => !x.estado && (!x.hora || x.hora >= ahora.toTimeString().slice(0, 5))), ...todoEl(sumarDias(hoy, 1)).filter(x => !x.estado)][0]
    return o ? { texto: `Lo próximo es ${o.titulo}${o.hora ? `, ${cuando(o.fecha, hoy)} a ${horaHablada(o.hora)}` : `, ${cuando(o.fecha, hoy)}, sin hora`}.`, ultima: recordable(o) }
      : { texto: 'No tenés nada más por hoy ni para mañana.' }
  }
  if (comer(/^(?:cuando|a que hora)(?: (?:es|son|tengo|hay|empieza|me toca))?\b/)) {
    const d = interpretar(`x ${t}`, hoy, []), titulo = d.titulo.replace(/^x\s*/i, '')
    const o = buscar(p, titulo, hoy, d.fecha, false, eventos)
    if (!o) return no(titulo)
    return { texto: o.fecha ? `${o.titulo} es ${cuando(o.fecha, hoy)}${o.hora ? ` a ${horaHablada(o.hora)}` : ', sin hora'}.` : `${o.titulo} está en la bandeja, todavía sin día.`, ultima: recordable(o) }
  }
  const fecha = fechaDe(t)
  const directa = n.split(' ').length <= 7 && /^(?:y )?(?:que|cual(?:es)?|decime|dime|contame|cuentame|leeme|resumi|tengo|hay)?\s*(?:son |es |las |los |mis? |cosas |tareas |actividades |algo )*(?:tengo|hay|me (?:falta|queda|toca)|falta|queda|dia|agenda|pendientes?|resumen)\b(?! de\b)/.test(n)
  if (fecha || /tengo|hay|falta|queda|toca|dia\b|agenda|pendiente|hacer|resum|lee/.test(n)) return { texto: resumen(p, fecha ?? hoy, hoy, eventos), dudosa: !directa }
  return { dudosa: true, texto: `Eso todavía no lo sé responder. ${ayuda}` }
}
