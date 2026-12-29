import ICAL from 'ical.js'

/** Con hora va el momento exacto (o la hora local, sin Z, si el calendario no dice de dónde es). De todo el día, `hasta` no se incluye. */
export type Evento = {
  id: string
  titulo: string
  lugar?: string
  notas?: string
  enlace?: string
  libre?: true // en Google figura como "Disponible": no ocupa el horario
} & ({ inicio: string; fin: string } | { dia: string; hasta: string })

export const direccionValida = (s: string) =>
  /^https:\/\/calendar\.google\.com\/calendar\/ical\/[A-Za-z0-9%@._+-]{1,200}\/(?:public|private-[A-Za-z0-9]{8,64})\/(?:basic|full)\.ics$/.test(s)

const DIA = 864e5
const sumar = (f: string, n: number) => new Date(Date.parse(`${f}T00:00Z`) + n * DIA).toISOString().slice(0, 10)
const campo = (bloque: string, nombre: string) => new RegExp(`^${nombre}(?:;[^:\\r\\n]*)?:(.*)$`, 'm').exec(bloque)?.[1].trim()
const diaDe = (s = '') => /^\d{8}/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : ''
const sinEscape = (s: string) => s.replace(/\\([nN,;\\])/g, (_, c: string) => c.toLowerCase() === 'n' ? '\n' : c)

/** Un calendario de años puede pesar megas: antes de interpretarlo se deja solo lo que puede caer en esos días. */
function puedeCaer(b: string, desde: string, hasta: string) {
  const inicio = diaDe(campo(b, 'DTSTART'))
  if (!inicio || inicio > sumar(hasta, 1)) return !!inicio && toca(diaDe(campo(b, 'RECURRENCE-ID')), desde, hasta)
  const regla = campo(b, 'RRULE')
  if (regla || campo(b, 'RDATE')) {
    const fin = diaDe(/UNTIL=(\d{8})/.exec(regla ?? '')?.[1])
    return !fin || fin >= sumar(desde, -31)
  }
  return (diaDe(campo(b, 'DTEND')) || inicio) >= sumar(desde, -1) || toca(diaDe(campo(b, 'RECURRENCE-ID')), desde, hasta)
}
// Una vez movida a otra fecha igual hace falta: es la que dice que ese día ya no va
const toca = (f: string, desde: string, hasta: string) => !!f && f >= sumar(desde, -31) && f <= sumar(hasta, 1)

/** Google manda la descripción con etiquetas. */
const sinEtiquetas = (s: string) => s
  .replace(/<(?:br|\/p|\/div|\/li)\s*\/?>/gi, '\n').replace(/<[^>]{0,500}>/g, '')
  .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (_, e: string) => ({ nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e]!)
  .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()

const ms = (t: ICAL.Time) => t.toUnixTime() * 1000
const veces = (t: ICAL.Time) => t.isDate ? t.toString() : String(t.toUnixTime())

/** Desde dónde contar lo que se repite: algo diario de hace diez años no necesita pasar por cada día. */
function acercar(e: ICAL.Event, hasta: number) {
  const reglas = e.component.getAllProperties('rrule'), inicio = e.startDate
  if (reglas.length !== 1) return inicio
  const r = reglas[0].getFirstValue() as unknown as ICAL.Recur
  const partes = Object.keys(r.parts ?? {}), dias = (r.parts?.BYDAY ?? []) as string[]
  const suyo = !dias.length || dias.includes(ICAL.Recur.numericDayToIcalDay(inicio.dayOfWeek()))
  const paso = r.freq === 'WEEKLY' ? r.interval * 7 : r.freq === 'DAILY' ? r.interval * (dias.length ? 7 : 1) : 0
  if (!paso || r.count || !suyo || partes.some(p => p !== 'BYDAY')) return inicio
  const n = Math.floor((hasta - ms(inicio)) / DIA / paso) * paso
  if (n <= 0) return inicio
  const cerca = inicio.clone()
  cerca.adjust(n, 0, 0, 0)
  return cerca
}

function armar(e: ICAL.Event, t: ICAL.Time, largo: number): Evento {
  const c = e.component, conferencia = String(c.getFirstPropertyValue('x-google-conference') ?? '')
  const lugar = (e.location ?? '').trim(), notas = sinEtiquetas(e.description ?? '')
  const enlace = [conferencia, lugar, notas, String(c.getFirstPropertyValue('url') ?? '')]
    .map((s, i) => (i === 0 || i === 3 ? /^https:\/\/\S+$/ : /https:\/\/(?:meet\.google\.com|[\w-]+\.zoom\.us|teams\.(?:microsoft|live)\.com)\/[^\s<>"]+/).exec(s)?.[0].replace(/[),.;]+$/, '')).find(Boolean)
  const comun = {
    id: `${e.uid}|${veces(t)}`.slice(0, 300), titulo: (e.summary ?? '').trim().slice(0, 200) || 'Sin título',
    ...(lugar && { lugar: lugar.slice(0, 200) }), ...(notas && { notas: notas.slice(0, 1000) }), ...(enlace && { enlace: enlace.slice(0, 500) }),
    ...(String(c.getFirstPropertyValue('transp') ?? '').toUpperCase() === 'TRANSPARENT' && { libre: true as const }),
  }
  if (t.isDate) return { ...comun, dia: t.toString(), hasta: sumar(t.toString(), Math.max(1, Math.round(largo / DIA))) }
  const z = t.zone === ICAL.Timezone.localTimezone ? 19 : 24 // sin zona: la hora vale donde estés
  const texto = (n: number) => new Date(n).toISOString().slice(0, z)
  return { ...comun, inicio: texto(ms(t)), fin: texto(ms(t) + largo) }
}

/** Los eventos de un archivo de calendario que caen entre esos días, con los que se repiten ya desarmados. */
export function leer(archivo: string, desde: string, hasta: string, mio = '', tope = 1500) {
  const t = archivo.replace(/\r?\n[ \t]/g, '')
  if (!/^\s*BEGIN:VCALENDAR/.test(t)) throw new Error('no es un calendario')
  const nombre = sinEscape(campo(t.slice(0, 5000), 'X-WR-CALNAME') ?? '').trim().slice(0, 80)
  const zonas = t.match(/^BEGIN:VTIMEZONE[\s\S]*?^END:VTIMEZONE/gm) ?? []
  const bloques = (t.match(/^BEGIN:VEVENT[\s\S]*?^END:VEVENT/gm) ?? []).filter(b => puedeCaer(b, desde, hasta))
  const armado = (bs: string[]) => new ICAL.Component(ICAL.parse(['BEGIN:VCALENDAR', 'VERSION:2.0', ...zonas, ...bs, 'END:VCALENDAR'].join('\r\n')) as unknown[])
    .getAllSubcomponents('vevent').map(c => new ICAL.Event(c, { exceptions: [] } as never))
  let todos: ICAL.Event[]
  try { todos = armado(bloques) } catch {
    // Uno mal escrito no puede dejar afuera a los demás
    todos = bloques.flatMap(b => { try { return armado([b]) } catch { return [] } })
  }

  const min = Date.parse(`${desde}T00:00Z`) - DIA, max = Date.parse(`${hasta}T00:00Z`) + 2 * DIA // de más, por las zonas horarias
  const cambiadas = new Set(todos.filter(e => e.isRecurrenceException()).map(e => `${e.uid}|${veces(e.recurrenceId)}`))
  const eventos: Evento[] = [], fin = performance.now() + 1200
  let cortado = false
  for (const e of todos) {
    if (cortado) break
    try {
      const c = e.component
      if (String(c.getFirstPropertyValue('status') ?? '').toUpperCase() === 'CANCELLED') continue
      if (mio && c.getAllProperties('attendee').some(a => String(a.getFirstValue()).toLowerCase() === `mailto:${mio}` && a.getParameter('partstat') === 'DECLINED')) continue
      const largo = Math.max(0, ms(e.endDate) - ms(e.startDate))
      const entra = (n: number) => n < max && (n + largo > min || n >= min)
      if (!e.isRecurring() || e.isRecurrenceException()) {
        if (entra(ms(e.startDate))) eventos.push(armar(e, e.startDate, largo))
        continue
      }
      const it = e.iterator(acercar(e, min - largo))
      for (let v: ICAL.Time | null, n = 0; (v = it.next()); n++) {
        if (ms(v) >= max) break
        if (n % 50 === 49 && performance.now() > fin) { cortado = true; break }
        if (entra(ms(v)) && !cambiadas.has(`${e.uid}|${veces(v)}`)) eventos.push(armar(e, v, largo))
        if (eventos.length >= tope) { cortado = true; break }
      }
    } catch { /* un evento con datos imposibles no frena al resto */ }
  }
  return { nombre, eventos, cortado }
}
