import { largoComida, maximoIngredientes, momentosDe, ponerComida, guardarPlato, type Plato } from './comidas.ts'
import { nuevoId, type Planner } from './datos.ts'
import { simple } from './frase.ts'
import { conocidos, enDe, grupoDe, guardarRutina, maximoEjercicios, maximoSeries, programar, type Ejercicio, type EnQue, type Rutina } from './gimnasio.ts'
import type { Hoja } from './leerArchivo.ts'

// De una planilla o un texto cualquiera, saca rutinas y comidas. Lo que no se entiende con estas reglas lo ordena Groq,
// y lo que devuelve pasa por la misma revisión.

/** `supuesto`: no decía cuántas series, y se puso algo razonable. */
export type EjercicioLeido = Ejercicio & { supuesto?: boolean }
export type RutinaLeida = { nombre: string; dias: number[]; ejercicios: EjercicioLeido[] }
export type PlatoLeido = { nombre: string; ingredientes: string[]; preparacion?: string; momento?: string; dia?: number }

const diasDichos: [RegExp, number][] = [[/\b(?:domingos?|dom|sunday)\b/, 0], [/\b(?:lunes|lun|monday)\b/, 1], [/\b(?:martes|mar|tuesday)\b/, 2], [/\b(?:miercoles|mie|wednesday)\b/, 3], [/\b(?:jueves|jue|thursday)\b/, 4], [/\b(?:viernes|vie|friday)\b/, 5], [/\b(?:sabados?|sab|saturday)\b/, 6]]
export const diasDe = (t: string) => { const n = simple(t); return diasDichos.filter(([re]) => re.test(n)).map(([, d]) => d) }
const mayuscula = (s: string) => s.replace(/^\p{L}/u, c => c.toUpperCase())
const recortar = (s: string, n: number) => s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s

// ---- Ejercicios ----

const RANGO = '\\d{1,4}(?:\\s*(?:[-–—/,]|a)\\s*\\d{1,3})*'
const TIEMPO = '(?:segundos?|segs?|s|"|minutos?|mins?|min|\')(?![a-z])'
const enQue = (u?: string): EnQue | undefined => !u ? undefined : /^(?:m|')/i.test(u) ? 'min' : 'seg'
/** "12, 10, 8" es una pirámide: va de la más baja a la más alta. */
const repsDe = (s: string) => { const n = [...s.matchAll(/\d+/g)].map(m => Number(m[0])).filter(x => x > 0 && x < 5000); return n.length ? n.length > 1 && Math.min(...n) < Math.max(...n) ? `${Math.min(...n)}-${Math.max(...n)}` : String(n[0]) : '' }
const segundos = (n: string, u?: string) => { const [m, s] = n.split(/[:']/).map(x => Number(x.replace(',', '.'))); return Math.min(900, Math.round(s ? m * 60 + s : enQue(u) === 'min' || (!u && m <= 5) ? m * 60 : m)) }

/** "Pecho y tríceps" es de qué se trata el día, no un ejercicio. */
const soloMusculos = (t: string) => simple(t).split(/[^a-z]+/).filter(Boolean).every(w => /^(?:y|e|de|con|dia|tren|superior|inferior|cuerpo|completo|entero|full|body|push|pull|legs?|empuje|tiron|torso|piernas?|pecho|espalda|hombros?|brazos?|biceps|triceps|gluteos?|abdomen|abdominal|core|cardio|cuadriceps|femorales|isquios|isquiotibiales|gemelos|pantorrillas|trapecio|dorsales|pectorales|lumbares|fuerza|movilidad|descanso)$/.test(w))

/** El nombre como se usa acá, si es uno conocido. */
const nombreDe = (s: string) => {
  const limpio = s.replace(/https?:\S+|#\S+/g, '').replace(/\([^)]*$|^[^(]*\)/, m => m.includes('(') ? '' : m).replace(/\(\s*\)/g, '').replace(/^[\s\-–—•*·:;,.|/→>+=)\]]+|[\s\-–—•*·:;,.|/→>+=([]+$/g, '').replace(/^\d+\s*[.)º°-]\s*/, '').replace(/\s+(?:de|con|x|por|a|en)$/i, '').replace(/\s{2,}/g, ' ').trim()
  return conocidos.find(c => simple(c.nombre) === simple(limpio))?.nombre ?? mayuscula(limpio === limpio.toUpperCase() ? limpio.toLowerCase() : limpio)
}

/** "Press de banca 4x8-10 60kg descanso 90s", "3 series de 12 sentadillas", "plancha 3 x 40 seg". */
export function ejercicioDe(renglon: string): EjercicioLeido | undefined {
  let t = renglon.replace(/\p{Extended_Pictographic}|\uFE0F/gu, ' ').replace(/^\s*(?:[-–•*·▪]|\d{1,2}\s*[.)](?!\d))\s*/, '').replace(/\t/g, ' ')
  let descanso: number | undefined, peso: number | undefined, series: number | undefined, reps = '', en: EnQue | undefined, fallo = false
  const sacar = (re: RegExp, usar: (m: RegExpExecArray) => void) => { const m = re.exec(t); if (!m) return false; usar(m); t = `${t.slice(0, m.index)} ${t.slice(m.index + m[0].length)}`; return true }
  sacar(new RegExp(`[(,\\-–|/]?\\s*(?:descans[ao]r?|desc\\.?|pausa|rest)\\s*(?:de|:|entre series:?)?\\s*(\\d{1,3}(?:[:',.]\\d{1,2})?)\\s*(${TIEMPO})?(?:\\s*(?:de|entre) (?:series|descanso))?\\s*\\)?`, 'i'), m => { descanso = segundos(m[1], m[2]) })
    || sacar(new RegExp(`[(,\\-–|/]?\\s*(\\d{1,3}(?:[:',.]\\d{1,2})?)\\s*(${TIEMPO})?\\s*(?:de )?(?:descanso|pausa|rest)\\b\\s*\\)?`, 'i'), m => { descanso = segundos(m[1], m[2]) })
  sacar(/(?:\b(?:con|a|@)\s*)?(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:kgs?|kilos?)\b(?:\s*(?:por|c\/|cada)\s*(?:lado|mano|una?|brazo))?/i, m => { peso = Number(m[1].replace(',', '.')) })
  fallo = sacar(/\b(?:al|hasta el|hasta)\s+fallo\b|\bamrap\b|\bmax(?:imas?|\.)?(?:\s+rep(?:s|eticiones)?)?\b/i, () => { /* se anota */ })
  const cuanto = (m: RegExpExecArray, s: number, r: number, u: number) => { series = Number(m[s]); if (m[r]) { reps = repsDe(m[r]); en = enQue(m[u]) } }
  const REPS = '(?:repeticiones|reps?\\.?|rep\\b|veces)'
  sacar(new RegExp(`(\\d{1,2})\\s*(?:x|×|\\*|por)\\s*(${RANGO})\\s*(${TIEMPO})?(?:\\s*${REPS})?`, 'i'), m => cuanto(m, 1, 2, 3))
    || sacar(new RegExp(`(\\d{1,2})\\s*(?:series?|sets?|rondas?|vueltas?)(?:\\s*(?:de|x|por|of|,|-|/))?\\s*(?:(${RANGO})\\s*(${TIEMPO})?(?:\\s*${REPS})?)?`, 'i'), m => cuanto(m, 1, 2, 3))
  if (!reps) sacar(new RegExp(`(?:x\\s*)?(${RANGO})\\s*(?:(${TIEMPO})|${REPS})`, 'i'), m => { reps = repsDe(m[1]); en = enQue(m[2]) })
  const nombre = nombreDe(t)
  if (nombre.length < 3 || nombre.length > 80 || (nombre.match(/\p{L}/gu)?.length ?? 0) < 3) return
  const sinDatos = !series && !reps
  // Sin números tiene que ser un ejercicio reconocible y poco más: si no, es una frase cualquiera
  if (sinDatos && !fallo && (!grupoDe(nombre) || nombre.split(' ').length > 6 || /[.!?]\s*$|[.!?] /.test(renglon) || soloMusculos(nombre))) return
  if (series && (series < 1 || series > maximoSeries)) return
  const deSiempre = en ?? (reps ? undefined : enDe(nombre))
  return {
    nombre: recortar(nombre, 60), series: series ?? (deSiempre === 'min' || (reps && en === 'min') ? 1 : 3), reps: reps || (deSiempre === 'min' ? '20' : deSiempre ? '30' : fallo ? '12' : '10'),
    ...(deSiempre && { en: deSiempre }), ...(peso && peso < 1000 && { peso }), ...(descanso !== undefined && { descanso }), ...(fallo && { nota: 'Hasta el fallo' }), ...(!reps && !fallo && { supuesto: true }),
  }
}

const esTitulo = (t: string) => {
  const n = simple(t).trim()
  return n.length > 1 && n.length <= 60 && !/#|https?:|[.!?]$/.test(n) && (/^(?:dia|day|sesion|rutina|bloque|semana)\b/.test(n) || diasDe(n).length > 0 || /:$/.test(n) || n.split(/\s+/).length <= 6)
}
const tituloDe = (t: string) => recortar(mayuscula(t.replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/^[\s\-–•*·:]+|[\s\-–•*·:]+$/g, '').replace(/^(?=.*\p{Lu}{4})[^\p{Ll}]+$/u, s => s.toLowerCase())), 60)

/** Renglones sueltos: cada uno es un ejercicio, un título o algo que no importa. `claro`: si alcanza sin ayuda. */
export function rutinasDeTexto(texto: string): { rutinas: RutinaLeida[]; claro: boolean } {
  const renglones = texto.split(/\n|(?:\s[|•▪]\s)/).map(l => l.trim()).filter(Boolean), rutinas: RutinaLeida[] = []
  let titulo = '', sin = 0, con = 0
  for (const l of renglones) {
    const suelto = /^(?:dia|day|sesion)\s*\d+|^(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.test(simple(l).replace(/^[^a-z]+/, '')), e = suelto ? undefined : ejercicioDe(l)
    if (!e) { if (esTitulo(l)) titulo = l; else sin++; continue }
    con++
    if (!rutinas.length || titulo) { rutinas.push({ nombre: tituloDe(titulo) || 'Rutina nueva', dias: diasDe(titulo), ejercicios: [] }); titulo = '' }
    rutinas.at(-1)!.ejercicios.push(e)
  }
  // Sin números en casi ninguno, puede ser la descripción de un video: mejor que lo mire Groq
  const dudosos = rutinas.flatMap(r => r.ejercicios).filter(e => e.supuesto).length
  return { rutinas: revisarRutinas(rutinas), claro: con >= 2 && sin <= con && dudosos <= con / 2 }
}

const columnas = {
  nombre: /^(?:ejercicios?|exercises?|movimientos?|nombre(?: del ejercicio)?)$/, series: /^(?:n[o°º]? ?(?:de )?)?(?:series?|sets?)$|^series\b/, reps: /^(?:n[o°º]? ?(?:de )?)?(?:rep(?:s|\.|eticiones)?)\b/, junto: /^(?:series? ?(?:x|y|\/|por) ?rep\w*|volumen)$/,
  peso: /^(?:peso|carga|kgs?|kilos|weight)\b/, descanso: /^(?:descanso|pausa|rest|desc\.?)\b/, grupo: /^(?:dias?|day|rutina|sesion|entrenamiento)$/, tiempo: /^(?:tiempo|duracion|time)\b/, nota: /^(?:notas?|observaciones|comentarios?|indicaciones|tecnica)\b/,
} as const
type Columna = keyof typeof columnas
const cualColumna = (c: string) => { const n = simple(c).replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim(); return (['junto', ...Object.keys(columnas)] as Columna[]).find(k => columnas[k].test(n)) }

/** Si escribís 8-10, Excel lo guarda como el 8 de octubre: un número de cinco cifras. */
const sinFecha = (s: string) => {
  const n = Number(s)
  if (!Number.isInteger(n) || n < 36_000 || n > 60_000) return s
  const d = new Date(Date.UTC(1899, 11, 30) + n * 864e5), a = d.getUTCDate(), b = d.getUTCMonth() + 1
  return `${Math.min(a, b)}-${Math.max(a, b)}`
}

function deHoja({ nombre: pestaña, filas }: Hoja): RutinaLeida[] {
  // Una columna por día de la semana, con los ejercicios abajo
  const cabeza = filas.findIndex(f => f.filter(c => c.length < 40 && diasDe(c).length === 1).length >= 2 && !f.some(c => cualColumna(c) === 'nombre'))
  if (cabeza >= 0 && !filas.some(f => f.some(c => cualColumna(c) === 'nombre'))) {
    const van = filas[cabeza].flatMap((c, i) => diasDe(c).length === 1 && c.length < 40 ? [{ i, c }] : []).map(({ i, c }): RutinaLeida => {
      const celdas = filas.slice(cabeza + 1).flatMap(f => (f[i] ?? '').split('\n')).map(x => x.trim()).filter(Boolean), titulo = celdas[0] && !ejercicioDe(celdas[0]) && celdas[0].length < 30 ? celdas[0] : ''
      return { nombre: tituloDe(titulo || c), dias: diasDe(c), ejercicios: celdas.flatMap(x => ejercicioDe(x) ?? []) }
    }).filter(r => r.ejercicios.length)
    if (van.length) return van
  }
  // Una tabla, o varias una al lado de la otra. Cada una empieza en su columna de ejercicios
  const salen: RutinaLeida[] = []
  let bloques: { en: Partial<Record<Columna, number>>; titulo: string; actual?: RutinaLeida }[] = [], arriba: string[][] = []
  for (const f of filas) {
    const cuales = f.map(cualColumna), empiezan = cuales.flatMap((c, i) => c === 'nombre' ? [i] : [])
    if (empiezan.length && cuales.filter(Boolean).length > 1) {
      bloques = empiezan.map((i, n) => {
        const desde = n ? i : 0, hasta = empiezan[n + 1] ?? f.length, en: Partial<Record<Columna, number>> = {}
        for (let j = desde; j < hasta; j++) { const c = cuales[j]; if (c && en[c] === undefined) en[c] = j }
        return { en, titulo: arriba.slice(-2).reverse().map(a => a.slice(desde, hasta).find(c => c && c.length <= 60)).find(Boolean) ?? '' }
      })
      arriba = []
      continue
    }
    if (f.some(Boolean)) arriba.push(f)
    for (const b of bloques) {
      const dato = (c: Columna) => b.en[c] === undefined ? '' : (f[b.en[c]!] ?? '').trim(), grupo = dato('grupo'), n = dato('nombre')
      if (grupo && grupo !== b.titulo) { b.titulo = grupo; b.actual = undefined }
      const sinNumeros = !dato('series') && !dato('reps') && !dato('junto') && !dato('tiempo')
      if (!n) { const t = f.filter(Boolean); if (t.length === 1 && bloques.length === 1 && esTitulo(t[0]) && !grupo) { b.titulo = t[0]; b.actual = undefined } continue }
      if (sinNumeros && !grupoDe(n)) { if (esTitulo(n)) { b.titulo = n; b.actual = undefined } continue }
      const reps = sinFecha(dato('reps')) || dato('tiempo'), junto = sinFecha(dato('junto')), series = /\d+/.exec(dato('series'))?.[0]
      const e = ejercicioDe([n, /x|×|\*|serie/i.test(junto) ? junto : series && reps ? /x/i.test(reps) ? reps : `${series} x ${reps}${dato('reps') || /[a-z'"]/i.test(reps) ? '' : ' seg'}` : series ? `${series} series` : reps && /^\d/.test(reps) ? `${reps}${/[a-z]/i.test(reps) ? '' : ' reps'}` : reps].join(' '))
      if (!e) continue
      const peso = Number(/\d+(?:[.,]\d+)?/.exec(dato('peso'))?.[0].replace(',', '.')), pausa = /\d+(?:[:',.]\d+)?/.exec(dato('descanso'))?.[0], nota = dato('nota')
      if (peso > 0 && peso < 1000) e.peso = peso
      if (pausa) e.descanso = segundos(pausa, /min|'/i.test(dato('descanso')) ? 'min' : /s|"/i.test(dato('descanso')) ? 'seg' : undefined)
      if (nota) e.nota = recortar(nota, 120)
      if (!b.actual) { b.actual = { nombre: tituloDe(b.titulo || (/^(?:hoja|sheet)\s*\d*$/i.test(pestaña) ? '' : pestaña)) || 'Rutina nueva', dias: [diasDe(b.titulo), diasDe(pestaña)].find(d => d.length) ?? [], ejercicios: [] }; salen.push(b.actual) }
      b.actual.ejercicios.push(e)
    }
  }
  if (salen.length) return salen
  // Sin encabezado: nombre, series y repeticiones en ese orden, o todo en una celda
  const enRenglones = filas.map(f => { const c = f.filter(Boolean).map(sinFecha); return c.length >= 3 && /\p{L}{3}/u.test(c[0]) && /^\d{1,2}$/.test(c[1]) && /^\d/.test(c[2]) ? `${c[0]} ${c[1]} x ${c[2]} ${c.slice(3).join(' ')}` : c.join(' ') }).join('\n')
  return rutinasDeTexto(enRenglones).rutinas.map(r => r.nombre === 'Rutina nueva' && pestaña && !/^(?:hoja|sheet)\s*\d*$/i.test(pestaña) ? { ...r, nombre: tituloDe(pestaña), dias: diasDe(pestaña) } : r)
}
export const rutinasDeHojas = (hojas: Hoja[]) => revisarRutinas(hojas.flatMap(deHoja))

/** Deja solo lo que se puede guardar, venga de donde venga. */
export function revisarRutinas(x: unknown): RutinaLeida[] {
  const n = (v: unknown, desde: number, hasta: number) => typeof v === 'number' && Number.isFinite(v) && v >= desde && v <= hasta ? v : undefined
  return (Array.isArray(x) ? x : []).flatMap((r): RutinaLeida[] => {
    if (!r || typeof r !== 'object') return []
    const ejercicios = (Array.isArray(r.ejercicios) ? r.ejercicios : []).flatMap((e: Record<string, unknown>): EjercicioLeido[] => {
      const nombre = typeof e?.nombre === 'string' ? recortar(e.nombre.trim(), 60) : ''
      if (!nombre) return []
      const enNota = typeof e.nota === 'string' && !e.reps ? /(\d{1,3}) (min|seg)/i.exec(e.nota) : null // a veces deja el tiempo en la nota
      const dichas = typeof e.reps === 'string' || typeof e.reps === 'number' ? repsDe(String(e.reps)) : enNota?.[1] ?? '', en: EnQue | undefined = enNota ? enNota[2].toLowerCase() as EnQue : e.en === 'seg' || e.en === 'min' ? e.en : dichas ? undefined : enDe(nombre), series = n(e.series, 1, maximoSeries), peso = n(e.peso, 0.1, 1000), descanso = n(e.descanso, 0, 900)
      return [{ nombre, series: Math.round(series ?? (en === 'min' ? 1 : 3)), reps: dichas || (en === 'min' ? '20' : en ? '30' : '10'), ...(en && { en }), ...(peso && { peso: Math.round(peso * 100) / 100 }), ...(descanso !== undefined && { descanso: Math.round(descanso) }), ...(typeof e.nota === 'string' && e.nota.trim() && { nota: recortar(e.nota.trim(), 120) }), ...((!dichas || e.supuesto === true) && { supuesto: true }) }]
    }).slice(0, maximoEjercicios)
    const dias = [...new Set<number>((Array.isArray(r.dias) ? r.dias : []).filter((d: unknown): d is number => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6))].sort()
    return ejercicios.length ? [{ nombre: typeof r.nombre === 'string' && r.nombre.trim() ? recortar(r.nombre.trim(), 60) : 'Rutina nueva', dias, ejercicios }] : []
  }).slice(0, 14)
}

/** Las suma a las tuyas; las que decían día quedan en la semana. */
export const guardarRutinas = (p: Planner, rs: RutinaLeida[], hoy: string, enlace?: string, ids = rs.map(() => nuevoId())): Planner => rs.reduce((q, r, i) => {
  const nueva: Rutina = { id: ids[i], nombre: r.nombre, ejercicios: r.ejercicios.map(({ supuesto: _, ...e }) => e), orden: Date.now() + i, ...(enlace && { enlace }) }
  const con = guardarRutina(q, nueva)
  return r.dias.length ? programar(con, nueva, { dias: r.dias, minutos: 60 }, hoy) : con
}, p)

// ---- Comidas ----

const momentos: [RegExp, string][] = [[/^(?:desayunos?|breakfast)\b/, 'desayuno'], [/^(?:almuerzos?|comida del? mediodia|mediodia|lunch)\b/, 'almuerzo'], [/^(?:meriendas?|colacion(?:es)?|snacks?|media ?tarde|media ?manana)\b/, 'merienda'], [/^(?:cenas?|noche|dinner)\b/, 'cena']]
const momentoDe = (t: string) => momentos.find(([re]) => re.test(simple(t).replace(/^[^a-z]+/, '')))?.[1]

const UNIDAD = '(?:kilos?|kgs?|gramos|grs?|g|mililitros|mls?|litros?|lts?|l|cc|tazas?|vasos?|cucharadas?|cucharaditas?|cdas?|cditas?|cdtas?|unidad(?:es)?|u|dientes?|latas?|paquetes?|sobres?|pizcas?|punados?|rebanadas?|rodajas?|fetas?|hojas?|ramas?|ramitas?|chorros?|chorritos?|tbsp|tsp|cups?|oz)'
/** De "200 g de harina 0000, tamizada" queda "Harina 0000": es lo que hay que comprar. */
export function queComprar(t: string): string {
  const sin = t.replace(/\([^)]*\)/g, ' ').replace(/^\s*[-–•*·▪]\s*/, '').split(/,| a gusto| para | cortad| picad| rallad/i)[0].trim()
  // Se mide sobre el texto sin tildes, que tiene el mismo largo
  const m = new RegExp(`^(?:(?:aprox\\.?|unos|unas|un|una|medio|media|dos|tres|cuatro)\\s+|[\\d¼½¾⅓⅔.,/\\s–-]+)*(?:${UNIDAD}\\b\\.?\\s*)?(?:(?:de|del)\\s+(?:la |el |los |las )?)?`).exec(simple(sin))
  return recortar(mayuscula(sin.slice(m?.[0].length ?? 0).trim() || sin), 60)
}

export function platosDeTexto(texto: string): { platos: PlatoLeido[]; claro: boolean } {
  const renglones = texto.split('\n').map(l => l.replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').trim()).filter(Boolean)
  const iIng = renglones.findIndex(l => /^ingredientes\b/.test(simple(l).replace(/^[^a-z]+/, '')))
  if (iIng >= 0) {
    const iPrep = renglones.findIndex((l, i) => i > iIng && /^(?:preparacion|elaboracion|modo de|procedimiento|pasos|instrucciones|como (?:se )?(?:hace|prepara))/.test(simple(l).replace(/^[^a-z]+/, '')))
    const mismo = renglones[iIng].replace(/^[^:]*:?\s*/, ''), deLista = [...(mismo ? mismo.split(/,|;/) : []), ...renglones.slice(iIng + 1, iPrep < 0 ? undefined : iPrep)].filter(l => l.trim() && l.length < 120)
    const nombre = renglones.slice(0, iIng).filter(l => l.length <= 90 && !/#|https?:/.test(l)).at(0) ?? ''
    // Sin nombre, o con varias recetas juntas, es mejor que lo ordene Groq
    return { platos: revisarPlatos([{ nombre: nombre.replace(/^receta(?: de)?:?\s*/i, '').replace(/[:.]$/, '') || 'Receta nueva', ingredientes: deLista, preparacion: iPrep < 0 ? '' : renglones.slice(iPrep).join('\n').replace(/^[^:\n]{0,30}:?\s*\n?/, '') }]), claro: !!nombre && deLista.length > 1 && renglones.filter(l => /^ingredientes\b/i.test(l)).length === 1 }
  }
  // Un menú escrito: "Lunes", y abajo "Almuerzo: tarta de verdura"
  let dia: number | undefined, sin = 0
  const platos: PlatoLeido[] = []
  for (const l of renglones) {
    const m = /^([^:–]{3,30}?)\s*(?::|–| - )\s*(.+)$/.exec(l), suDia = diasDe(m ? m[1] : l)
    if (!m && suDia.length === 1 && l.length < 25) { dia = suDia[0]; continue }
    if (m && suDia.length === 1) dia = suDia[0]
    const momento = m && (momentoDe(m[1]) ?? momentoDe(m[1].replace(/^\S+\s+/, '')))
    if (m && (momento || suDia.length === 1)) platos.push({ nombre: m[2], ingredientes: [], ...(momento && { momento }), ...(dia !== undefined && { dia }) })
    else sin++
  }
  return { platos: revisarPlatos(platos), claro: platos.length >= 2 && sin <= platos.length / 2 }
}

export function platosDeHojas(hojas: Hoja[]): PlatoLeido[] {
  return revisarPlatos(hojas.flatMap(({ filas }): PlatoLeido[] => {
    const unDia = (c = '') => { const d = c.length < 30 ? diasDe(c) : []; return d.length === 1 ? d[0] : undefined }
    const cabeza = filas.findIndex(f => f.filter(c => unDia(c) !== undefined).length >= 2)
    if (cabeza >= 0) { // los días arriba
      let momento: string | undefined
      return filas.slice(cabeza + 1).flatMap(f => { momento = momentoDe(f.find(Boolean) ?? '') ?? momento; return f.flatMap((c, i): PlatoLeido[] => { const dia = unDia(filas[cabeza][i]); return c && dia !== undefined ? [{ nombre: c.replace(/\s*\n\s*/g, ', '), ingredientes: [], dia, ...(momento && { momento }) }] : [] }) })
    }
    const conMomentos = filas.findIndex(f => f.filter(c => c.length < 30 && momentoDe(c)).length >= 2)
    if (conMomentos >= 0) { // las comidas arriba y los días al costado
      return filas.slice(conMomentos + 1).flatMap(f => { const dia = f.map(unDia).find(d => d !== undefined); return f.flatMap((c, i): PlatoLeido[] => { const momento = momentoDe(filas[conMomentos][i] ?? ''); return c && momento ? [{ nombre: c.replace(/\s*\n\s*/g, ', '), ingredientes: [], momento, ...(dia !== undefined && { dia }) }] : [] }) })
    }
    const titulos = { nombre: /^(?:platos?|comidas?|recetas?|nombre|menu)\b/, ingredientes: /^(?:ingredientes?|que lleva)\b/, preparacion: /^(?:preparacion|receta|pasos|notas?|elaboracion)\b/, momento: /^(?:momento|tipo|cuando)\b/, dia: /^dias?\b/ }
    const t = filas.findIndex(f => f.some(c => titulos.nombre.test(simple(c))) && f.filter(Boolean).length > 1)
    const en = t >= 0 ? Object.fromEntries(Object.entries(titulos).map(([k, re]) => [k, filas[t].findIndex(c => re.test(simple(c)))])) as Record<keyof typeof titulos, number> : undefined
    return en ? filas.slice(t + 1).flatMap((f): PlatoLeido[] => f[en.nombre] ? [{ nombre: f[en.nombre], ingredientes: (f[en.ingredientes] ?? '').split(/[,;\n]/), preparacion: en.preparacion === en.nombre ? '' : f[en.preparacion], momento: momentoDe(f[en.momento] ?? ''), dia: unDia(f[en.dia]) }] : []) : []
  }))
}

/** Deja solo lo que se puede guardar, venga de donde venga. */
export function revisarPlatos(x: unknown): PlatoLeido[] {
  return (Array.isArray(x) ? x : []).flatMap((r): PlatoLeido[] => {
    const nombre = typeof r?.nombre === 'string' ? recortar(mayuscula(r.nombre.replace(/\s+/g, ' ').trim()), largoComida) : ''
    if (!nombre || /^[\s\-–.x]*$/i.test(nombre)) return []
    const crudos: string[] = (Array.isArray(r.ingredientes) ? r.ingredientes : []).filter((i: unknown): i is string => typeof i === 'string' && !!i.trim()).map((i: string) => i.trim())
    const ingredientes = [...new Map(crudos.map(queComprar).filter(i => i.length > 1).map(i => [simple(i), i])).values()].slice(0, maximoIngredientes)
    // Las cantidades no van a las compras, pero hacen falta para cocinar
    const conCantidad = crudos.some(i => /\d/.test(i)) ? crudos.join('\n') : '', pasos = typeof r.preparacion === 'string' ? r.preparacion.trim() : ''
    const preparacion = recortar([conCantidad, pasos].filter(Boolean).join('\n\n'), 2000)
    return [{ nombre, ingredientes, ...(preparacion && { preparacion }), ...(typeof r.momento === 'string' && momentoDe(r.momento) && { momento: momentoDe(r.momento) }), ...(Number.isInteger(r.dia) && r.dia >= 0 && r.dia <= 6 && { dia: r.dia }) }]
  }).slice(0, 60)
}

/** Suma los platos a los tuyos, sin repetir, y pone en esos días los que decían cuándo. */
export function guardarPlatos(p: Planner, ps: PlatoLeido[], semana: string[], enlace?: string): Planner {
  const hay = momentosDe(p)
  return ps.reduce((q, x) => {
    const ya = q.platos.find(y => simple(y.nombre) === simple(x.nombre)), m = hay.find(h => h.id === x.momento)
    const plato: Plato = ya ?? { id: nuevoId(), nombre: x.nombre, ...(x.ingredientes.length && { ingredientes: x.ingredientes }), ...(x.preparacion && { nota: x.preparacion }), ...(m && { momentos: [m.id] }), ...(enlace && { enlace }) }
    const con = ya ? q : guardarPlato(q, plato), fecha = x.dia === undefined ? undefined : semana.find(f => new Date(`${f}T12:00`).getDay() === x.dia)
    const cual = m ?? hay.find(h => h.id === 'almuerzo') ?? hay[0]
    return fecha ? ponerComida(con, fecha, cual.id, plato.nombre, plato.id) : con
  }, p)
}
