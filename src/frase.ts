import { aFecha, clave, seRepite, sumarDias, type Campos, type Categoria, type Repeticion } from './datos.ts'

export type Interpretada = Campos & Repeticion & { fecha?: string; hasta?: string }

const dos = (n: number) => String(n).padStart(2, '0')
const aHora = (min: number) => `${dos(Math.floor(min / 60) % 24)}:${dos(min % 60)}`
/** Sin tildes ni mayúsculas, letra por letra: las posiciones coinciden con el original. */
export const simple = (s: string) => s.split('').map(c => c.normalize('NFD')[0].toLowerCase()).join('')

// ---- Números, en cifras o con palabras ----

const palabras = ['cero', 'un[ao]?', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince',
  'dieciseis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiun[ao]?', 'veintidos', 'veintitres', 'veinticuatro', 'veinticinco', 'veintiseis', 'veintisiete', 'veintiocho', 'veintinueve',
  'treinta', 'treinta y uno']
const decenas: Record<string, number> = { 'cincuenta y cinco': 55, cincuenta: 50, 'cuarenta y cinco': 45, cuarenta: 40, 'treinta y cinco': 35 }
export const NUM = `(?:\\d{1,2}(?!\\d)|${[...Object.keys(decenas), ...[...palabras].reverse()].join('|')})`
export const aNumero = (s: string) =>
  /^\d/.test(s) ? Number(s) : s === 'media' ? 30 : s === 'cuarto' ? 15 : decenas[s] ?? palabras.findIndex(p => new RegExp(`^(?:${p})$`).test(s))

// ---- Piezas de los patrones. Todos se buscan en el texto ya pasado por `simple` ----

const nombresDia = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']
const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DIA = '(?:domingos?|lunes|martes|miercoles|jueves|viernes|sabados?)'
const MES = `(?:${meses.join('|')}|setiembre)`
const numeroDia = (s: string) => nombresDia.findIndex(d => s.startsWith(d.slice(0, 4)))
const numeroMes = (s: string) => s === 'setiembre' ? 8 : meses.indexOf(s)

// "el primer lunes", "el 2do martes", "los últimos viernes"
const PUESTO = '(?:primer(?:os?)?|1(?:ero|er|ro|°|º)|segundos?|2(?:do|°|º)|tercer(?:os?)?|3(?:ero|er|ro|°|º)|cuartos?|4(?:to|°|º)|ultimos?)'
const numeroPuesto = (s: string) => s[0] === 'u' ? -1 : /^\d/.test(s) ? Number(s[0]) : ['p', 's', 't', 'c'].indexOf(s[0]) + 1

// Cada cuánto. Cada fila: cómo se dice, cómo se dice con una sola palabra al final (", mensual"), qué cuenta y cuánto.
const CUANTOS = `(?<c>\\d{1,3}(?!\\d)|${NUM})`
const alternado = (u: string, un: string, otro: string) => `(?:(?:${un}|1) )?${u} si,? (?:y )?(?:(?:${un}|1|(?:el |la )?${otro}) )?(?:${u} )?no`
const cadencias: [string, string, 'cadaDias' | 'cadaMeses', number][] = [
  [`cada ${CUANTOS} semanas`, '', 'cadaDias', 7],
  [`semana(?: de)? por medio|${alternado('semana', 'una', 'otra')}|cada (?:15|quince) dias|cada quincena|quincenalmente`, 'quincenal', 'cadaDias', 14],
  ['(?:cada|todas las) semanas?|una vez (?:por|a la|cada) semana|semanalmente', 'semanal', 'cadaDias', 7],
  [`(?:un )?dia(?: de)? por medio|${alternado('dia', 'un', 'otro')}|cada otro dia`, '', 'cadaDias', 2],
  [`cada ${CUANTOS} dias`, '', 'cadaDias', 1],
  [`mes(?: de)? por medio|${alternado('mes', 'un', 'otro')}|cada bimestre|bimestralmente`, 'bimestral', 'cadaMeses', 2],
  ['cada trimestre|trimestralmente', 'trimestral', 'cadaMeses', 3],
  ['cada cuatrimestre|cuatrimestralmente', 'cuatrimestral', 'cadaMeses', 4],
  ['cada semestre|semestralmente', 'semestral', 'cadaMeses', 6],
  [`cada ${CUANTOS} mes(?:es)?`, '', 'cadaMeses', 1],
  ['(?:cada|todos los) mes(?:es)?|una vez (?:por|al|cada) mes|mensualmente', 'mensual', 'cadaMeses', 1],
  [`cada ${CUANTOS} anos`, '', 'cadaMeses', 12],
  [`ano(?: de)? por medio|${alternado('ano', 'un', 'otro')}`, '', 'cadaMeses', 24],
  ['(?:cada|todos los) anos?(?! nuevo)|una vez (?:por|al|cada) ano|anualmente', 'anual', 'cadaMeses', 12],
]

const HS = '(?:horas?|hrs?|hs?)\\b\\.?'
const PARTE = '(?:manana|tarde|noche|madrugada)'
/** Una hora del reloj. `i` distingue los grupos cuando hay dos en el mismo patrón. */
const reloj = (i = '') => ({
  h: `(?<h${i}>${NUM})`,
  // Pegados a la hora: "14:30", "14.30", "14h30"
  min: `(?:[:.h](?<m${i}>\\d{2})(?!\\d))`,
  // Dichos: "y media", "y 30", "menos cuarto"
  dicho: `(?:\\s+y\\s+(?<y${i}>media|cuarto|${NUM})\\b(?!\\s+${DIA})|\\s+menos\\s+(?<n${i}>cuarto|${NUM})\\b)`,
  cola: `(?:\\s*${HS})?(?:\\s*(?<ap${i}>[ap])\\.?\\s?m\\b\\.?|\\s*(?:de|por|a|en) la (?<p${i}>${PARTE})\\b|\\s*del? (?<d${i}>mediodia)\\b)?(?:\\s*${HS})?(?:\\s+en punto\\b|\\s+(?:y pico|aprox(?:imadamente)?|mas o menos)\\b)?`,
})
const FIN = '(?![\\w:]|[.,]\\d)'
const OTRA_COSA = `(?!\\s*(?:[%°º$/]|${HS}|(?:minutos?|mins?|dias?|semanas?|meses|anos|pesos|dolares|usd|km|kg|gr?|lts?|litros|personas)\\b|(?:de |del )?${MES}\\b))`

type Grupos = Record<string, string | undefined>
/** "a las 5" suele ser de la tarde; "05:00" o "5 am" no dejan dudas. */
function minutosDelDia(g: Grupos, i = '', momento = '') {
  const dicha = g[`h${i}`]!
  let h = aNumero(dicha)
  if (h === 24) h = 0
  const min = g[`m${i}`] ? Number(g[`m${i}`]) : g[`y${i}`] ? aNumero(g[`y${i}`]!) : 0
  const menos = g[`n${i}`] ? aNumero(g[`n${i}`]!) : 0
  if (h < 0 || h > 23 || min < 0 || min > 59 || menos < 0) return null
  const m = g[`ap${i}`] ?? g[`p${i}`] ?? g[`d${i}`] ?? momento
  if (m === 'noche') h = h === 12 ? 0 : h >= 6 && h < 12 ? h + 12 : h
  else if (m === 'p' || m === 'tarde') h = h < 12 ? h + 12 : h
  else if (m === 'a' || m === 'manana' || m === 'madrugada') h = h === 12 ? 0 : h
  else if (!m && h >= 1 && h <= 6 && !dicha.startsWith('0')) h += 12
  return (h * 60 + min - menos + 1440) % 1440
}

// ---- Lo que rodea a la tarea y no es la tarea: "anotame que tengo…" ----

const ACORDAR = '(?:(?:hace|haz|deja)(?:me|te)? acordar(?:me)?|acorda(?:te|me)|acuerda(?:te|me)|record(?:a|ar)(?:me|te)|recuerda(?:me|te))'
const OLVIDO = '(?:que )?no (?:me|te|se me) (?:(?:quiero|puedo|tengo que|vaya a|voy a) )?olvid(?:ar|e|es)(?:me|te)?'
const rodeos = [
  new RegExp(`^(?:${ACORDAR}|${OLVIDO})(?: de)?(?: que)?\\b[\\s,:]+`),
  /^(?:anota|agenda|agrega|apunta|suma|pon|pone|anadi|anade|programa|carga|crea)(?:me|melo|mela|lo como|la como)\b(?: que)?[\s,:]+/,
  /^(?:me )?(?:quiero|necesito|quisiera|querria|podes|podrias|puedes) que (?:me |te )?(?:anotes|agendes|agregues|recuerdes|acuerdes|pongas|sumes|apuntes|programes|crees|anadas)\b(?: de)?(?: que)?[\s,:]+/,
  /^(?:(?:crea|crear|agrega|agregar|anota|anotar|agenda|agendar|anadi|anadir|suma) )?(?:una? )?(?:nuev[ao] )?(?:tarea|actividad|recordatorio|evento|nota)(?: nuev[ao])?\s*:\s*/,
  /^(?:(?:crea|crear|agrega|agregar|anota|anotar|agenda|agendar|anadi|anadir|suma) )(?:una? )?(?:nuev[ao] )?(?:tarea|actividad|recordatorio|evento)(?: nuev[ao])?(?: (?:de|para|que diga|llamad[ao]))?[\s,]+/,
  /^(?:una )?(?:nueva (?:tarea|actividad)|nuevo (?:recordatorio|evento))(?: (?:de|para|que diga))?[\s,]+/,
  /^(?:tengo|tenemos|hay|tendre|tendria) que\s+/, /^(?:debo|me falta)\s+(?=\w+r(?:me|se|la|lo|las|los|le|les)?\b)/,
  /^(?:quiero|quisiera|necesito|voy a|vamos a)\s+(?=(?!tener\b)\w+[aei]r(?:me|se|la|lo|las|los|le|les)?\b)/,
  /^(?:por favor|porfa(?:vor)?)[\s,]+/, /^(?:y|que)\s+/, /^[\s,;:.-]+/,
]
/** Pide que se anote algo, aunque empiece como una pregunta: "que no me olvide de…". */
export const esPedido = (n: string) => rodeos.slice(0, 6).some(r => r.test(n))

/** Solo si además dijo cuándo: "tengo dentista mañana", pero no "tengo frío". */
const conFecha = /^(?:(?:yo )?(?:tengo|tenemos|tendre|voy a tener|vamos a tener)|hay|va a haber|me toca|nos toca|es|seria)[\s,]+(?:una? (?=reunion|turno|cita|cumple|examen|partido|evento|clase))?|^una? (?=(?:reunion|turno|cita|cumple|examen|partido|evento|clase)\b)/
// Sin tilde pueden ser un sustantivo ("agenda 2027", "programa de radio"), así que se mira el original
const imperativo = /^(?:anotá|agendá|agregá|añadí|apuntá|recordá|sumá|anota|agrega)[\s,]+(?:que\s+)?/i

function sinRodeos(t: string, ubicada = false) {
  const n = simple(t)
  const m = rodeos.map(r => r.exec(n)).find(Boolean) ?? (ubicada ? conFecha.exec(n) : null) ?? imperativo.exec(t)
  return m && m[0].length < t.length ? t.slice(m[0].length) : t
}

function limpiarTitulo(texto: string, ubicada: boolean) {
  let t = texto.replace(/\s+/g, ' ').replace(/( ?,)+ ?/g, ', ').trim()
  for (let antes = ''; antes !== t;) {
    antes = t
    t = sinRodeos(t, ubicada)
    t = t.replace(/[\s,;:-]+$/, '').replace(/[\s,]+por ?fa(?:vor)?$/i, '')
    if (/\s(?:a|al|de|del|el|la|las|los|para|por|en|y|desde|tipo|que|este|día|dia)$/i.test(t)) t = t.replace(/\s\S+$/, '')
  }
  return t
}

/**
 * Entiende frases como "estudiar mañana 15:00 1h #estudio", en cualquier orden y dichas de muchas formas.
 * `supuesto` es el día que se toma si no se dice otro: de eso depende que "a las 9" ya haya pasado.
 */
export function interpretar(texto: string, hoy: string, categorias: Categoria[], ahora = new Date(), supuesto = hoy): Interpretada {
  let resto = texto.trim()
  for (let antes = ''; antes !== resto;) resto = sinRodeos(antes = resto)
  let n = simple(resto)
  const r: Interpretada = { titulo: '' }

  /** Busca un dato; si sirve, lo guarda y lo quita del título. */
  const sacar = (patron: string, usar: (m: RegExpExecArray, g: Grupos) => boolean | void) => {
    const re = new RegExp(patron, 'g')
    for (let m = re.exec(n); m; m = re.exec(n)) {
      if (usar(m, m.groups ?? {}) === false) continue
      const fin = m.index + m[0].length
      resto = `${resto.slice(0, m.index)} ${resto.slice(fin)}`
      n = `${n.slice(0, m.index)} ${n.slice(fin)}`
      return true
    }
    return false
  }

  sacar('\\bhttps?://\\S+', m => { r.enlace = resto.slice(m.index, m.index + m[0].length) })
  sacar('(?:^|\\s)#([\\w-]+)', m => {
    const c = categorias.find(x => simple(x.nombre).replace(/\s+/g, '-').startsWith(m[1]))
    if (!c) return false
    r.categoria = c.id
  })
  sacar('(?:\\b(?:con )?(?:prioridad alta|alta prioridad)\\b|\\b(?:es )?urgente\\b|(?:^|\\s)!+(?=\\s|$))', () => { r.prioridad = 'alta' })

  let momento = '' // "a la noche", dicho aparte de la hora
  let suelta: Grupos | undefined // la hora, si no dijo si es de la mañana o de la tarde

  // "en dos horas", "dentro de 20 minutos": desde ahora
  sacar(`\\b(?:en|dentro de|de aca a) (?:(?<media>media hora)|(?<c>${NUM}) (?<u>horas?|hs|minutos?|mins?)(?<y> y media)?)\\b`, (_, g) => {
    const min = g.media ? 30 : aNumero(g.c!) * (g.u![0] === 'h' ? 60 : 1) + (g.y ? 30 : 0)
    const f = new Date(aFecha(hoy).getTime())
    f.setHours(ahora.getHours(), ahora.getMinutes() + min)
    r.fecha = clave(f)
    r.hora = aHora(f.getHours() * 60 + f.getMinutes())
  })

  const [año, mesHoy, diaHoy] = hoy.split('-').map(Number)
  const semanal = aFecha(hoy).getDay()
  const largoDe = (meses: number) => new Date(año, mesHoy + meses, 0).getDate() // de este mes, o de tantos meses después

  sacar(`\\b(?:a partir|empezando|comenzando|arrancando)(?: del?| desde)?(?= (?:el |este )?(?:hoy|manana|pasado|proximo|dia|la semana|${DIA}|\\d{1,2}(?:/| de )|\\d{1,2}\\s*(?:$|,)))`, () => {})

  // Repetición. Primero cada cuánto…
  const contar = (s: string) => /^\d/.test(s) ? Number(s) : aNumero(s)
  cadencias.some(([dicho, sola, campo, por]) =>
    sacar(`(?:\\b(?:de )?(?:${dicho})${sola && `|(?:\\b(?:de )?(?:forma|manera) |,\\s*)${sola}`})\\b`, (_, g) => {
      const v = (g.c ? contar(g.c) : 1) * por
      if (v < 1 || v > (campo === 'cadaDias' ? 366 : 240)) return false
      r[campo] = v
    }))
  // …que a veces lo dice el día: "cada 5 de marzo", "todos los 10", "cada primer lunes"
  const CADA = '\\b(?:cada|todos los) '
  if (!seRepite(r)) void (
    sacar(`${CADA}(?:dias? )?(?=(?:primero|${NUM})(?:ro|ero|°|º)? de ${MES}\\b|\\d{1,2}/\\d{1,2}\\b|${PUESTO} ${DIA} de ${MES}\\b)`, () => { r.cadaMeses = 12 })
    || sacar(`${CADA}(?=${PUESTO} (?:${DIA}|finde|fin de semana)\\b|(?:fin(?:es)?|principios?|mitad(?:es)?) de mes\\b)|\\b(?=${PUESTO} ${DIA} de mes\\b)`, () => { r.cadaMeses = 1 })
    // "cada día 10 páginas" es de todos los días: sin "del mes", el número tiene que cerrar la frase o ir antes de la hora o de un verbo
    || sacar(`${CADA}(?:dias? )?(?<d>primero|\\d{1,2}(?!\\d))(?:(?:ro|ero|°|º)? del? mes\\b|(?=\\s*(?:$|,|a las?\\b|al mediodia\\b|\\w+[aei]r(?:me|se|la|lo|las|los|les?)?\\b)))`, (_, g) => {
      r.cadaMeses = 1
      return elNumero(g.d!)
    })
  )
  /** La primera vez que toca ese número, desde hoy. En un mes más corto es el último día. */
  function elNumero(dicho: string) {
    const d = dicho === 'primero' ? 1 : aNumero(dicho)
    if (d < 1 || d > 31) return false
    const meses = Math.min(d, largoDe(0)) < diaHoy ? 1 : 0, largo = largoDe(meses)
    r.fecha = clave(new Date(año, mesHoy - 1 + meses, Math.min(d, largo)))
    if (d > largo) r.delMes = d
  }
  /** El segundo martes, el último viernes: el primero que caiga desde hoy, en ese mes si se dijo cuál. */
  const enPuesto = (puesto: number, dia: number, mes = -1) => {
    for (let i = 0; i < 24; i++) {
      const primero = new Date(año, mesHoy - 1 + i, 1), ultimo = largoDe(i)
      if (mes >= 0 && primero.getMonth() !== mes) continue
      const cae = 1 + ((dia - primero.getDay() + 7) % 7), d = puesto > 0 ? cae + (puesto - 1) * 7 : cae + Math.floor((ultimo - cae) / 7) * 7
      const f = clave(new Date(año, mesHoy - 1 + i, d))
      if (f >= hoy) return f
    }
  }
  const PUESTO_DIA = `(?:(?:el|los|cada|todos los) )?(?<o>${PUESTO}) (?<d>${DIA}|finde|fin de semana)`
  const varios = `${DIA}(?:(?:\\s*,\\s*|\\s+)(?:[ye]\\s+)?(?:los\\s+|el\\s+)?${DIA})`
  const juntar = (s: string) => { r.dias = [...new Set(s.match(new RegExp(DIA, 'g'))!.map(numeroDia))] }
  const aparte = /\b(primer|ultimo) dia habil\b|\bdel? (?:dia )?(\d{1,2}) al (?:dia )?\d{1,2}\b/.exec(n)
  if (r.cadaMeses) void (
    sacar(`\\b${PUESTO_DIA}(?: del? mes)?(?: del? (?<mes>${MES}))?\\b`, (_, g) => {
      r.puesto = numeroPuesto(g.o!)
      r.fecha = enPuesto(r.puesto, g.d![0] === 'f' ? 6 : numeroDia(g.d!), g.mes ? numeroMes(g.mes) : undefined)
    })
    // "el último día hábil" (que no se sabe sin los feriados) y "del 1 al 10" quedan escritos, y va el día más cercano
    || (aparte && elNumero(aparte[2] ?? (aparte[1] === 'primer' ? '1' : '31')) !== false)
    || sacar('\\b(?:(?:el|los|a|para) )?(?:ultimos? dias?|fin(?:es)?(?! de semana))\\b(?: del? mes\\b)?', () => elNumero('31'))
    || sacar('\\b(?:(?:el|los|a|para) )?(?:(?<d>principios?|comienzos?)|mitad(?:es)?|mediados)\\b(?: del? mes\\b)?', (_, g) => elNumero(g.d ? '1' : '15'))
    || sacar(`\\b(?:(?:el|los) (?:dias? )?|dias? )(?<d>primero|${NUM})\\b(?: del? mes\\b)?(?!\\s*(?:[:/%]|de\\b|${HS}))`, (_, g) => elNumero(g.d!))
  )
  // …y después qué días de la semana
  else void (
    sacar(`\\b(?:(?:un|el|los|cada) )?(${DIA})(?: de)? por medio\\b`, m => { juntar(m[1]); r.cadaDias = 14 })
    || sacar(`\\b(?:un )?(${DIA}) si,? (?:y )?(?:(?:el )?otro|un|${DIA})(?: ${DIA})? no\\b`, m => { juntar(m[1]); r.cadaDias = 14 })
    || sacar(`\\bcada ${CUANTOS} (${DIA})\\b`, (m, g) => { juntar(m[2]); r.cadaDias = contar(g.c!) * 7 })
    || sacar('\\b(?:de )?(?:todos los dias habiles|(?:todos )?(?:los )?dias de semana|dias habiles|entre semana)\\b', () => { r.dias = [1, 2, 3, 4, 5] })
    || sacar('\\b(?:todos los dias|cada dia|a diario|diariamente)\\b', () => { r.dias = [0, 1, 2, 3, 4, 5, 6] })
    || sacar('\\b(?:todas las|cada) (manana|tarde|noche)s?\\b', m => { r.dias = [0, 1, 2, 3, 4, 5, 6]; momento = m[1] })
    || sacar(`\\b(?:de\\s+|desde el\\s+)?(${DIA})\\s+(?:a|hasta el)\\s+(${DIA})\\b`, m => {
      const a = numeroDia(m[1]), b = numeroDia(m[2])
      r.dias = Array.from({ length: ((b - a + 7) % 7) + 1 }, (_, i) => (a + i) % 7)
    })
    || sacar('\\b(?:todos los|cada|los) (?:fin(?:es)? de semana|findes?)\\b', () => { r.dias = [6, 0] })
    || sacar(`\\b(?:todos los|cada|los)\\s+(?:${varios}+|${DIA})\\b`, m => juntar(m[0]))
    // "martes y jueves": más de un día es una rutina aunque no diga "los"
    || sacar(`\\b(?:el\\s+)?${varios}+\\b`, m => juntar(m[0]))
    // "semana por medio el martes": ahí un solo día también se repite, salvo que diga desde cuándo
    || (r.cadaDias && r.cadaDias % 7 === 0 && sacar(`(?<!\\b(?:desde|desde el) )\\b(?:el )?${DIA}\\b(?!\\s+(?:(?:el|dia) )*(?:\\d|que viene|proximo))`, m => juntar(m[0])))
  )
  if (r.dias && r.cadaDias) {
    if (r.cadaDias % 7 === 0 && r.cadaDias > 7) r.cadaSemanas = r.cadaDias / 7
    delete r.cadaDias
  }
  // Hasta cuándo: "hasta el 30 de junio", "hasta fines de julio"
  if (seRepite(r)) {
    sacar(`\\bhasta (?:todo )?(?:fin(?:es)? de )?(?<mes>${MES}|(?<=fin(?:es)? de )ano)\\b(?: del? (?<a>\\d{4})\\b)?`, (_, g) => {
      const mes = g.mes === 'ano' ? 11 : numeroMes(g.mes!)
      r.hasta = clave(new Date(g.a ? Number(g.a) : año + (mes + 1 < mesHoy ? 1 : 0), mes + 1, 0))
    })
    for (let k = 5; k >= 0 && !r.hasta; k--) sacar(`\\bhasta (?!las? )(?<x>\\S+(?:\\s+\\S+){${k}})(?!\\S)`, (_, g) => {
      const d = interpretar(`zzz ${g.x}`, hoy, [], ahora)
      if (!d.fecha || d.hora || d.titulo.toLowerCase() !== 'zzz') return false
      r.hasta = d.fecha
    })
  }

  const a = reloj('1'), b = reloj('2'), c = reloj()

  // Horario de inicio y fin
  const rango = (_: RegExpExecArray, g: Grupos) => {
    const cola = g.ap2 ?? g.p2, propia = g.ap1 ?? g.p1 ?? g.d1
    const fin = minutosDelDia(g, '2')
    let ini = minutosDelDia(g, '1', cola)
    if (ini === null || fin === null) return false
    // "de 10 a 1 de la tarde" empieza a la mañana
    if (!propia && cola && ini >= fin) ini = minutosDelDia(g, '1', 'manana')!
    const hasta = fin <= ini ? fin + (fin + 720 > ini && !cola ? 720 : 1440) : fin
    // "de 22 a 2" termina al otro día
    const madruga = ini >= 1080 && !cola && /^\d$/.test(g.h2!) ? (fin % 720) + 1440 : 0
    if (!madruga && (hasta <= ini || hasta > 1440)) return false
    r.hora = aHora(ini)
    r.minutos = (madruga || hasta) - ini
  }
  const punto = (x: typeof a) => `${x.h}(?:${x.min}|${x.dicho})?${x.cola}`
  void (
    sacar(`\\b(?:de(?:sde)?|a|entre)\\s+(?:las?\\s+)?${punto(a)}\\s+(?:a|hasta|y)\\s+las?\\s+${punto(b)}${FIN}`, rango)
    || sacar(`\\b(?:de(?:sde)?)\\s+(?:las?\\s+)?${punto(a)}\\s+(?:a|hasta)\\s+(?:las?\\s+)?${punto(b)}${FIN}${OTRA_COSA}`, rango)
    || sacar(`\\b${a.h}${a.min}${a.cola}\\s*(?:-|a|hasta)\\s*(?:las?\\s+)?${b.h}${b.min}${b.cola}${FIN}`, rango)
    || sacar(`\\b${a.h}\\s*(?:-|a)\\s*${b.h}\\s*${HS}${FIN}`, rango)
  )

  // Hora
  if (!r.hora) {
    const fijar = (m: RegExpExecArray, g: Grupos) => {
      if (/\bhasta\s*$/.test(n.slice(0, m.index))) return false // "hasta las 10" es cuándo termina, no cuándo empieza
      const min = minutosDelDia(g)
      if (min === null) return false
      r.hora = aHora(min)
      if (!g.ap && !g.p && !g.d) suelta = g
    }
    const A = '(?:(?:para|desde|sobre|hacia|tipo|como|antes de|despues de|a partir de|a eso de|alrededor de|cerca de|pasadas)\\s+(?:a\\s+)?(?:eso de\\s+)?las?\\s+|\\ba\\s+las?\\s+)'
    const LIBRE = '(?:\\btipo\\s+|\\ba eso de\\s+|\\b(?:a la )?hora\\s+|@\\s*)'
    void (
      sacar(`\\b(?<n>cuarto) para las? ${c.h}${c.cola}${FIN}`, fijar)
      // "a las 1400"
      || sacar(`\\ba las (?<h>\\d{2})(?<m>\\d{2})(?!\\d)(?:\\s*${HS})?`, fijar)
      // "a las 14 30", salvo que el 30 sea otra cosa: "a las 14 30 minutos", "a las 14 30 de diciembre"
      || sacar(`${A}${c.h}\\s+(?<m>\\d{2}|treinta|quince|cuarenta y cinco|cuarenta|veinte|diez)(?=${FIN}${OTRA_COSA})${c.cola.replace(/\?<m>/, '')}`, (m, g) => {
        const min = aNumero(g.m!)
        return min % 5 ? false : fijar(m, { ...g, m: dos(min) })
      })
      || sacar(`(?:${A}|${LIBRE})${c.h}(?:${c.min}|${c.dicho})?${c.cola}${FIN}`, (m, g) =>
        // "llamar a las dos primas" no es una hora
        /\w[aei]r(?:les?)? $/.test(n.slice(0, m.index)) && /(?:\d|[a-z])$/.test(m[0]) && !g.ap && !g.p && !g.d && !g.m && !g.y && !g.n && !new RegExp(HS).test(m[0])
          && new RegExp(`^ (?!${DIA})\\w{3,}s\\b`).test(n.slice(m.index + m[0].length)) ? false : fijar(m, g))
      || sacar(`\\b(?:las? )?${c.h}(?::(?<m>\\d{2})(?!\\d))${c.cola}${FIN}`, fijar)
      || sacar(`(?<![$\\d.,])\\b(?:las? )?${c.h}${c.min}${c.cola}${FIN}${OTRA_COSA}`, (m, g) => /h/.test(m[0].slice(1, 3)) && aNumero(g.h!) < 7 ? false : fijar(m, g))
      // Sin "a las", hace falta algo que diga que es una hora: "2 de la tarde", "9 pm", "14 hs", "14 en punto"
      || sacar(`(?<!\\b(?:el|del|el dia) )\\b(?:las? )?${c.h}${c.dicho}?${c.cola}${FIN}`, (m, g) => {
        if (/^(?:24|\w+(?: y \w+)?\s+(?:a|por|en) la )/.test(m[0])) return false // "cena 24 a la noche"
        if (/^\d|^las? /.test(m[0]) || g.ap || g.p || g.d) {
          const h = aNumero(g.h!), u = new RegExp(`\\d\\s*(${HS})`).exec(m[0])?.[1] ?? ''
          // "2 hs" dura dos horas y "15 hs" es una hora del día. "8 horas" es lo que dura
          if (g.ap || g.p || g.d || / en punto$/.test(m[0]) || (/^hr?s/.test(u) && h >= 7) || (u && h >= 13)) return fijar(m, g)
        }
        return false
      })
      || sacar('\\b(?:al?|del) mediodia\\b', () => { r.hora = '12:00' })
      || sacar('\\ba (?:la )?medianoche\\b', () => { r.hora = '00:00' })
      // "mañana las 14"
      || sacar(`\\blas ${c.h}\\s*(?=$|,)`, fijar)
    )
  }

  // Duración
  if (!r.minutos) {
    const durar = (min: number) => { if (!(min >= 1 && min <= 1440)) return false; r.minutos = Math.round(min) }
    const POR = '(?<!\\bcada )\\b(?:(?:por|durante|(?:que )?dura(?:nte)?|de) )?'
    void (
      sacar(`${POR}(?:(${NUM})\\s*)?(?:horas?|hs?) y (media|cuarto)\\b`, m => durar((m[1] ? aNumero(m[1]) : 1) * 60 + aNumero(m[2])))
      || sacar(`${POR}(${NUM})\\s*(?:horas?|hs?)\\s*(?:y\\s+)?(${NUM})(?:\\s*(?:minutos|min|m))?\\b(?!\\s*(?:[:/]|hs?\\b|de\\b|am\\b|pm\\b))`, m =>
        aNumero(m[1]) < 7 && aNumero(m[2]) < 60 ? durar(aNumero(m[1]) * 60 + aNumero(m[2])) : false)
      || sacar(`${POR}(?:media hora|(tres cuartos|un cuarto) de hora)\\b`, m => durar(m[1] ? m[1][0] === 't' ? 45 : 15 : 30))
      || sacar(`${POR}(?:(\\d{1,2}[.,]\\d+)|(${NUM}))\\s*(?:horas?|hs?)\\b`, m => durar((m[1] ? Number(m[1].replace(',', '.')) : aNumero(m[2])) * 60))
      || sacar(`${POR}(?:(\\d{1,3})|(${NUM}))\\s*(?:minutos?|mins?)\\b`, m => durar(m[1] ? Number(m[1]) : aNumero(m[2])))
    )
  }

  // Día
  const armar = (d: number, mes: number, a?: string) => {
    const f = new Date(a ? Number(a.padStart(4, '20')) : año, mes, d)
    if (d < 1 || mes < 0 || mes > 11 || f.getDate() !== d) return false
    if (!a && clave(f) < hoy) f.setFullYear(año + 1)
    r.fecha = clave(f)
  }
  /** La próxima vez que caiga ese número de día. */
  const numerado = (d: number) => {
    const f = new Date(año, mesHoy - 1 + (d < diaHoy ? 1 : 0), d)
    return d >= 1 && f.getDate() === d ? clave(f) : ''
  }
  const PRE = '(?:\\b(?:para|desde|pal?)\\s+)?(?:\\b(?:el|este|del)\\s+)?(?:\\bdia\\s+)?'
  const SEM = `(?:\\b${DIA}\\s*,?\\s*(?:el\\s+)?(?:dia\\s+)?)?`
  const ORD = `(?<d>primero|${NUM})(?:\\s?(?:ero|er|ro|do|to|°|º))?`
  const deOrden = (s: string) => s === 'primero' ? 1 : aNumero(s)
  const PROXIMA = '(?:la (?:semana (?:que viene|proxima|siguiente)|proxima semana|otra semana))'
  if (!r.fecha) void (
    sacar(`\\b(?:para )?${PUESTO_DIA} (?:del? (?:este )?mes(?<q> que viene| proximo)?|del? (?<mes>${MES}))\\b`, (_, g) => {
      r.fecha = enPuesto(numeroPuesto(g.o!), g.d![0] === 'f' ? 6 : numeroDia(g.d!), g.q ? mesHoy % 12 : g.mes ? numeroMes(g.mes) : undefined)
    })
    || sacar(`${PRE}${SEM}(?<![\\w:/]|\\bal )${ORD}\\s+(?:del? )?(?:mes de )?(?<mes>${MES})(?:\\s+(?:del? )?(?<a>\\d{4}))?\\b`, (_, g) => armar(deOrden(g.d!), numeroMes(g.mes!), g.a))
    // "marzo 17", "en marzo el 17"
    || sacar(`\\b(?:(?:en|para|de) )?(?<mes>${MES}),?\\s+(?:el\\s+)?(?:dia\\s+)?${ORD}(?!\\w|\\s*(?:[:/%.]\\d|${HS}))(?=\\s*(?:$|,|(?<=^\\s*${MES} \\S+\\s*)\\S(?!\\S*s\\b)|a las?\\b|al mediodia\\b|(?:de|del) \\d))(?:\\s+(?:del? )(?<a>\\d{4}))?`, (_, g) => armar(deOrden(g.d!), numeroMes(g.mes!), g.a))
    || sacar(`${PRE}${SEM}(?<![\\w:/])(?<d>\\d{1,2})/(?<mes>\\d{1,2})(?:/(?<a>\\d{4}|\\d{2}))?(?![\\w/])`, (_, g) => armar(Number(g.d), Number(g.mes) - 1, g.a))
    || sacar(`${PRE}${SEM}(?<![\\w:/-])(?<d>\\d{1,2})-(?<mes>\\d{1,2})(?:-(?<a>\\d{4}|\\d{2}))?(?![\\w-])`, (m, g) =>
      // "5-2" puede ser un resultado: hace falta algo más que diga que es una fecha
      Number(g.d) > 12 || g.a || /^(?:para|el|dia|desde|este|del)\b/.test(m[0]) ? armar(Number(g.d), Number(g.mes) - 1, g.a) : false)
    || sacar(`${PRE}${SEM}(?<![\\w:/])(?<d>${NUM}) del (?<mes>\\d{1,2})\\b(?!\\s*(?:de|/))`, (_, g) => armar(aNumero(g.d!), Number(g.mes) - 1))
    || sacar(`\\b(?:para )?esta (${PARTE})\\b`, m => { r.fecha = hoy; momento = m[1] })
    || sacar('\\b(?:para )?pasado manana\\b', () => { r.fecha = sumarDias(hoy, 2) })
    || sacar('\\bpara pasado\\b|^\\s*pasado\\b(?!\\s+(?:de|por))|(?<!\\b(?:ano|mes|semana|finde|el|lo|\\w+s))\\s+pasado\\s*(?=$|,)', () => { r.fecha = sumarDias(hoy, 2) })
    || sacar(`\\b(?:para )?(?:el )?${DIA} de ${PROXIMA}\\b`, m => {
      const d = numeroDia(m[0].match(new RegExp(DIA))![0])
      r.fecha = sumarDias(hoy, 7 - ((semanal + 6) % 7) + ((d + 6) % 7))
    })
    || sacar('(?<!\\bla )\\b(?:(?:para|desde|de) )?(?:el dia de )?manana(?: mismo)?\\b', () => { r.fecha = sumarDias(hoy, 1) })
    || sacar(`\\bde hoy en ocho\\b`, () => { r.fecha = sumarDias(hoy, 7) })
    || sacar('\\b(?:(?:para|desde) )?(?:el dia de )?hoy(?: mismo| dia)?\\b', () => { r.fecha = hoy })
    || sacar(`\\b(?:en|dentro de|de (?:aca|hoy) (?:a|en)) (?<c>\\d{1,3}|${NUM}) (?<u>dias?|semanas?|mes(?:es)?)\\b`, (_, g) => {
      const c = /^\d/.test(g.c!) ? Number(g.c) : aNumero(g.c!)
      r.fecha = g.u![0] === 'm' ? clave(new Date(año, mesHoy - 1 + c, Math.min(diaHoy, new Date(año, mesHoy + c, 0).getDate()))) : sumarDias(hoy, c * (g.u![0] === 's' ? 7 : 1))
    })
    || sacar(`\\b(?:(?:para|en|durante) )?${PROXIMA}\\b`, () => { r.fecha = sumarDias(hoy, 7) })
    || sacar('\\b(?:(?:para|en) )?el (?:mes que viene|proximo mes|mes proximo)\\b', () => { r.fecha = clave(new Date(año, mesHoy, Math.min(diaHoy, new Date(año, mesHoy + 1, 0).getDate()))) })
    || sacar('(?<!\\bde )\\b(?:(?:para|a) )?(?:fin(?:es)? de mes|el ultimo dia del mes)\\b', () => { r.fecha = clave(new Date(año, mesHoy, 0)) })
    || sacar('\\b(?:(?:para|en) )?(?:(?:el|este) (?:proximo )?(?:finde|fin de semana)|finde)(?: que viene| proximo)?\\b', () => { r.fecha = sumarDias(hoy, semanal === 0 ? 6 : 6 - semanal) })
    // "el miércoles 30": el número es la fecha solo si ese día cae miércoles
    || sacar(`${PRE}\\b(${DIA})\\s+(?:el )?(?:dia )?(?<d>${NUM})\\b(?!\\s*[:/])`, (m, g) => {
      const f = numerado(aNumero(g.d!))
      if (!f || aFecha(f).getDay() !== numeroDia(m[1])) return false
      r.fecha = f
    })
    || sacar(`(?:\\b(?:para|desde|pal?) )?(?:\\b(?:el|este|del) )?(?:\\bdia )?(?:\\bproximo )?\\b(${DIA})\\b(?! pasado|\\s+\\d{1,2}\\s*(?:$|,))(?: que viene| proximo| siguiente)?`, m => {
      r.fecha = sumarDias(hoy, (numeroDia(m[1]) - semanal + 7) % 7 || 7)
    })
    || sacar(`\\b(?:(?:para|desde) )?(?:(?:el|del) (?:dia )?|dia )(?!un[ao]?\\b)(?<d>primero(?= de(?:l| este| cada)? mes)|${NUM})\\b(?: del? (?:este )?mes\\b)?(?!\\s*(?:[:/%]|de\\b))`, (_, g) => {
      const f = numerado(deOrden(g.d!))
      if (!f) return false
      r.fecha = f
    })
  )
  // Lo que repite la fecha ya entendida: "mañana miércoles", "hoy martes 29"
  if (r.fecha) {
    const f = aFecha(r.fecha), d = nombresDia[f.getDay()]
    sacar(`${PRE}\\b${d}(?:\\s+(?:el\\s+)?${f.getDate()}\\b(?!\\s*[:/]))?(?:\\s+de\\s+${meses[f.getMonth()]}\\b)?`, () => {})
  }

  // El mes dicho de nuevo, suelto al final: "dermatóloga marzo, el 17 de marzo"
  if (r.fecha && !seRepite(r)) sacar(`(?<=\\S.*)(?:\\b(?:en|de|para) )?\\b${meses[aFecha(r.fecha).getMonth()]}\\s*[,.]?\\s*$`, () => {})

  // "a la noche a las 9": la parte del día aclara la hora
  if (suelta) {
    sacar(`\\b(?:a|por|en|durante) la (${PARTE})\\b|\\bde (noche|tarde|madrugada)\\b|\\b(?:bien )?(temprano|tempranito)\\b`, m => { momento = m[1] ?? m[2] ?? 'manana' })
    if (!momento) momento = /\bdesayun/.test(n) ? 'manana' : /\bcen(?:a|as|ar|amos)\b/.test(n) && /^(?:[789]|1[01]|siete|ocho|nueve|diez|once)$/.test(suelta.h!) ? 'noche' : ''
    // "a las 8", dicho a las dos de la tarde, es a la noche
    const pasada = !momento && !seRepite(r) && (r.fecha ?? supuesto) === hoy && clave(ahora) === hoy && r.hora! < aHora(ahora.getHours() * 60 + ahora.getMinutes())
    if (pasada && /^(?:[7-9]|1[01]|siete|ocho|nueve|diez|once)$/.test(suelta.h!)) momento = 'noche'
    const min = momento ? minutosDelDia(suelta, '', momento) : null
    if (min !== null) r.hora = aHora(min)
  }

  let titulo = limpiarTitulo(resto, !!(r.fecha || r.hora || seRepite(r)))
  if (!titulo || /^[^\p{L}\p{N}]+$/u.test(titulo)) return { titulo: texto.trim() } // era solo una fecha u hora: no hay qué interpretar
  // "a la tarde ir al súper" se lee mejor empezando por la tarea
  const parte = new RegExp(`^((?:a|por|en) la ${PARTE}),? (?=\\S)`, 'i').exec(simple(titulo))
  if (parte) titulo = `${titulo.slice(parte[0].length)} ${titulo.slice(0, parte[1].length).toLowerCase()}`
  r.titulo = titulo[0].toUpperCase() + titulo.slice(1)
  return r
}
