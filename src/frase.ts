import { aFecha, clave, sumarDias, type Campos, type Categoria } from './datos'

export type Interpretada = Campos & { fecha?: string; dias?: number[] }

const dos = (n: number) => String(n).padStart(2, '0')
const aHora = (min: number) => `${dos(Math.floor(min / 60) % 24)}:${dos(min % 60)}`
/** Sin tildes ni mayúsculas, letra por letra: las posiciones coinciden con el original. */
export const simple = (s: string) => s.split('').map(c => c.normalize('NFD')[0].toLowerCase()).join('')

const nombresDia = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']
const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DIA = '(?:domingos?|lunes|martes|miercoles|jueves|viernes|sabados?)'
const MES = `(?:${meses.join('|')}|setiembre)`
const MOMENTO = '(?:\\s*(am|pm)\\b|\\s*(?:de|por|a) la (manana|tarde|noche|madrugada)\\b)?'
const numeroDia = (s: string) => nombresDia.findIndex(d => s.startsWith(d.slice(0, 4)))

/** "a las 5" suele ser de la tarde; "05:00" o "5 am" no dejan dudas. */
function minutosDelDia(h: string, m = '0', momento = '') {
  let hora = Number(h)
  const min = Number(m)
  if (hora > 23 || min > 59) return null
  if (/pm|tarde|noche/.test(momento)) hora = hora === 12 && momento === 'noche' ? 0 : hora < 12 ? hora + 12 : hora
  else if (/am|manana|madrugada/.test(momento)) hora = hora === 12 ? 0 : hora
  else if (hora >= 1 && hora <= 6 && !h.startsWith('0')) hora += 12
  return hora * 60 + min
}

/** Entiende frases como "estudiar mañana 15:00 1h #estudio". */
export function interpretar(texto: string, hoy: string, categorias: Categoria[]): Interpretada {
  let resto = texto
  let n = simple(texto)
  const r: Interpretada = { titulo: '' }

  /** Busca un dato; si sirve, lo guarda y lo quita del título. */
  const sacar = (patron: string, usar: (m: RegExpExecArray) => boolean | void) => {
    const re = new RegExp(patron, 'g')
    for (let m = re.exec(n); m; m = re.exec(n)) {
      if (usar(m) === false) continue
      const fin = m.index + m[0].length
      resto = `${resto.slice(0, m.index)} ${resto.slice(fin)}`
      n = `${n.slice(0, m.index)} ${n.slice(fin)}`
      return true
    }
    return false
  }

  sacar('(?:^|\\s)#([\\w-]+)', m => {
    const c = categorias.find(x => simple(x.nombre).replace(/\s+/g, '-').startsWith(m[1]))
    if (!c) return false
    r.categoria = c.id
  })

  sacar('(?:\\b(?:con )?(?:prioridad alta|alta prioridad)\\b|\\burgente\\b|(?:^|\\s)!+(?=\\s|$))', () => { r.prioridad = 'alta' })
  sacar('\\bhttps?://\\S+', m => { r.enlace = texto.slice(n.length === texto.length ? m.index : texto.search(/https?:/i)).split(/\s/)[0] })

  // Repetición
  void (
    sacar('\\b(?:todos los dias|cada dia|a diario|diariamente)\\b', () => { r.dias = [0, 1, 2, 3, 4, 5, 6] })
    || sacar(`\\b(?:de\\s+)?(${DIA})\\s+a\\s+(${DIA})\\b`, m => {
      const a = numeroDia(m[1]), b = numeroDia(m[2])
      r.dias = Array.from({ length: ((b - a + 7) % 7) + 1 }, (_, i) => (a + i) % 7)
    })
    || sacar('\\b(?:todos los|cada|los) fin(?:es)? de semana\\b', () => { r.dias = [6, 0] })
    || sacar(`\\b(?:todos los|cada|los)\\s+(${DIA}(?:\\s*(?:,|y|e)\\s*(?:los\\s+)?${DIA})*)\\b`, m => {
      r.dias = [...new Set(m[1].match(new RegExp(DIA, 'g'))!.map(numeroDia))]
    })
    // "martes y jueves": más de un día es una rutina aunque no diga "los"
    || sacar(`\\b${DIA}(?:\\s*(?:,|y|e)\\s*${DIA})+\\b`, m => {
      r.dias = [...new Set(m[0].match(new RegExp(DIA, 'g'))!.map(numeroDia))]
    })
  )

  // Horario de inicio y fin
  const rango = (m: RegExpExecArray) => {
    const a = minutosDelDia(m[1], m[2], m[5] ?? m[6]), b0 = minutosDelDia(m[3], m[4], m[5] ?? m[6])
    if (a === null || b0 === null) return false
    const b = b0 <= a ? b0 + 720 : b0
    if (b <= a || b > 1440) return false
    r.hora = aHora(a)
    r.minutos = b - a
  }
  void (
    sacar(`\\bde(?:sde)?\\s+(?:las?\\s+)?(\\d{1,2})(?::(\\d{2}))?\\s+(?:a|hasta)\\s+(?:las?\\s+)?(\\d{1,2})(?::(\\d{2}))?(?:\\s*hs?\\b|\\b)${MOMENTO}`, rango)
    || sacar(`\\b(\\d{1,2}):(\\d{2})\\s*(?:-|a)\\s*(\\d{1,2}):(\\d{2})\\b(?:\\s*hs?\\b)?${MOMENTO}`, rango)
  )

  // Duración
  if (!r.minutos) {
    const durar = (min: number) => { if (min < 1 || min > 1440) return false; r.minutos = Math.round(min) }
    void (
      sacar('\\b(?:por |durante )?(\\d{1,2}|una)\\s*horas? y media\\b', m => durar((Number(m[1]) || 1) * 60 + 30))
      || sacar('\\b(?:por |durante )?(\\d{1,2})\\s*(?:horas?|hs?)\\s*(?:y\\s+)?(\\d{1,2})(?:\\s*(?:minutos|min|m))?\\b(?!\\s*(?:[:/]|hs?\\b|de\\b|am\\b|pm\\b))', m =>
        Number(m[1]) < 7 && Number(m[2]) < 60 ? durar(Number(m[1]) * 60 + Number(m[2])) : false)
      || sacar('\\b(?:por |durante )?media hora\\b', () => durar(30))
      || sacar('\\b(?:por |durante )?una hora\\b', () => durar(60))
      || sacar('\\b(?:por |durante )?(\\d{1,2}(?:[.,]\\d+)?)\\s*(horas?|hs?)\\b', m => {
        const h = Number(m[1].replace(',', '.'))
        // "2 hs" dura dos horas, "15 hs" es una hora del día
        return (m[2] === 'hs' && h >= 7) || (m[2] === 'h' && h >= 13) ? false : durar(h * 60)
      })
      || sacar('\\b(?:por |durante )?(\\d{1,3})\\s*(?:minutos?|mins?)\\b', m => durar(Number(m[1])))
    )
  }

  // Hora
  if (!r.hora) {
    const fijar = (min: number | null) => { if (min === null) return false; r.hora = aHora(min) }
    void (
      sacar(`\\ba las? (\\d{1,2})(?:[:.](\\d{2}))?(?:\\s+y\\s+(media|cuarto)\\b)?(?:\\s*hs?\\b|\\b)${MOMENTO}`, m =>
        fijar(minutosDelDia(m[1], m[3] ? (m[3] === 'media' ? '30' : '15') : m[2], m[4] ?? m[5])))
      || sacar(`\\b(\\d{1,2}):(\\d{2})\\b(?:\\s*hs?\\b)?${MOMENTO}`, m => fijar(minutosDelDia(m[1], m[2], m[3] ?? m[4])))
      || sacar('\\b(\\d{1,2})\\s*(am|pm|hs?)\\b', m => fijar(minutosDelDia(m[1], '0', m[2])))
      || sacar('\\bal mediodia\\b', () => fijar(720))
    )
  }

  // Día
  const armar = (d: number, mes: number, año?: number) => {
    const este = aFecha(hoy).getFullYear()
    const f = new Date(año ?? este, mes, d)
    if (f.getDate() !== d) return false
    if (!año && clave(f) < hoy) f.setFullYear(este + 1)
    r.fecha = clave(f)
  }
  void (
    sacar('\\b(?:para )?esta (?:manana|tarde|noche)\\b', () => { r.fecha = hoy })
    || sacar('\\b(?:para )?pasado manana\\b', () => { r.fecha = sumarDias(hoy, 2) })
    || sacar('(?<!\\bla )\\b(?:para )?manana\\b', () => { r.fecha = sumarDias(hoy, 1) })
    || sacar('\\b(?:para )?hoy\\b', () => { r.fecha = hoy })
    || sacar('\\b(?:en|dentro de) (\\d{1,3}|una?) (dias?|semanas?)\\b', m => {
      r.fecha = sumarDias(hoy, (Number(m[1]) || 1) * (m[2][0] === 's' ? 7 : 1))
    })
    || sacar(`\\b(?:para )?(?:el )?(\\d{1,2}) de (${MES})(?: (?:de|del) (\\d{4}))?\\b`, m =>
      armar(Number(m[1]), m[2] === 'setiembre' ? 8 : meses.indexOf(m[2]), m[3] ? Number(m[3]) : undefined))
    || sacar('\\b(?:para )?(?:el )?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?\\b', m =>
      Number(m[2]) >= 1 && Number(m[2]) <= 12 ? armar(Number(m[1]), Number(m[2]) - 1, m[3] ? Number(m[3].padStart(4, '20')) : undefined) : false)
    || sacar(`\\b(?:para )?(?:el |este )?(?:proximo )?(${DIA})(?: que viene| proximo)?\\b`, m => {
      const faltan = (numeroDia(m[1]) - aFecha(hoy).getDay() + 7) % 7
      r.fecha = sumarDias(hoy, faltan || 7)
    })
    || sacar('\\b(?:para )?el (\\d{1,2})\\b', m => {
      const [a, mes, d] = hoy.split('-').map(Number)
      const f = new Date(a, mes - 1 + (Number(m[1]) < d ? 1 : 0), Number(m[1]))
      if (f.getDate() !== Number(m[1])) return false
      r.fecha = clave(f)
    })
  )

  let titulo = resto.replace(/\s+/g, ' ').replace(/( ?,)+ ?/g, ', ').replace(/^[\s,;.-]+|[\s,;-]+$/g, '')
  while (/\s(a|al|de|del|el|la|los|para|por|en|y|desde)$/i.test(titulo)) titulo = titulo.replace(/\s\S+$/, '')
  if (!titulo) return { titulo: texto.trim() } // era solo una fecha u hora: no hay qué interpretar
  r.titulo = titulo[0].toUpperCase() + titulo.slice(1)
  return r
}
