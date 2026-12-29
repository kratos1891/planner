import { expect, it } from 'vitest'
import { escribir, type Vez } from '../supabase/functions/calendario/escribir'
import { direccionValida, leer } from '../supabase/functions/calendario/leer'

// Tal como lo escribe Google: renglones doblados, zona horaria aparte y lo cambiado de una serie como otro evento
const google = (...eventos: string[]) => ['BEGIN:VCALENDAR', 'PRODID:-//Google Inc//Google Calendar 70.9054//EN', 'VERSION:2.0', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
  'X-WR-CALNAME:yo@ejemplo.com', 'X-WR-TIMEZONE:America/Montevideo',
  'BEGIN:VTIMEZONE', 'TZID:America/New_York', 'X-LIC-LOCATION:America/New_York',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:-0500', 'TZOFFSETTO:-0400', 'TZNAME:EDT', 'DTSTART:19700308T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:-0400', 'TZOFFSETTO:-0500', 'TZNAME:EST', 'DTSTART:19701101T020000', 'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU', 'END:STANDARD', 'END:VTIMEZONE',
  'BEGIN:VTIMEZONE', 'TZID:America/Montevideo', 'X-LIC-LOCATION:America/Montevideo', 'BEGIN:STANDARD', 'TZOFFSETFROM:-0300', 'TZOFFSETTO:-0300', 'TZNAME:GMT-3', 'DTSTART:19700101T000000', 'END:STANDARD', 'END:VTIMEZONE',
  ...eventos.flatMap(e => ['BEGIN:VEVENT', ...e.split('\n'), 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n')
const ver = (desde: string, hasta: string, ...e: string[]) => leer(google(...e), desde, hasta, 'yo@ejemplo.com').eventos
  .map(x => `${x.titulo} ${'dia' in x ? `${x.dia}/${x.hasta}` : `${x.inicio.slice(0, 16)}/${x.fin.slice(11, 16)}`}`).sort()

it('lee un evento con todo lo suyo', () => {
  const r = leer(google(`DTSTART:20261230T130000Z
DTEND:20261230T140000Z
DTSTAMP:20261229T063000Z
UID:abc123@google.com
DESCRIPTION:Traer <b>informes</b>&nbsp;y café.<br>Entrar por https://meet.goog
 le.com/abc-defg-hij\\, piso 3
LOCATION:Av. 18 de Julio 1234\\, Montevideo
STATUS:CONFIRMED
SUMMARY:Reunión\\; equipo
TRANSP:OPAQUE
BEGIN:VALARM
ACTION:DISPLAY
DESCRIPTION:This is an event reminder
TRIGGER:-P0DT0H30M0S
END:VALARM`), '2026-12-29', '2027-01-05')
  expect(r).toEqual({ nombre: 'yo@ejemplo.com', cortado: false, eventos: [{
    id: 'abc123@google.com|1798635600', titulo: 'Reunión; equipo', lugar: 'Av. 18 de Julio 1234, Montevideo',
    notas: 'Traer informes y café.\nEntrar por https://meet.google.com/abc-defg-hij, piso 3', enlace: 'https://meet.google.com/abc-defg-hij',
    inicio: '2026-12-30T13:00:00.000Z', fin: '2026-12-30T14:00:00.000Z',
  }] })
})

it('desarma lo que se repite, con lo que se movió, se canceló o se sacó', () => {
  const serie = `DTSTART;TZID=America/Montevideo:20200106T090000
DTEND;TZID=America/Montevideo:20200106T093000
RRULE:FREQ=WEEKLY;BYDAY=MO,WE
EXDATE;TZID=America/Montevideo:20270104T090000
UID:serie@google.com
SUMMARY:Inglés`
  const movida = `DTSTART;TZID=America/Montevideo:20270107T180000
DTEND;TZID=America/Montevideo:20270107T183000
UID:serie@google.com
RECURRENCE-ID;TZID=America/Montevideo:20270106T090000
SUMMARY:Inglés a la tarde`
  const cancelada = `DTSTART;TZID=America/Montevideo:20270111T090000
DTEND;TZID=America/Montevideo:20270111T093000
UID:serie@google.com
RECURRENCE-ID;TZID=America/Montevideo:20270111T090000
STATUS:CANCELLED
SUMMARY:Inglés`
  expect(ver('2026-12-30', '2027-01-13', serie, movida, cancelada)).toEqual([
    'Inglés 2026-12-30T12:00/12:30', 'Inglés 2027-01-13T12:00/12:30', 'Inglés a la tarde 2027-01-07T21:00/21:30',
  ])
  // Traída de otra fecha hacia estos días, y llevada de estos días a otra fecha
  expect(ver('2027-01-07', '2027-01-08', serie, movida)).toEqual(['Inglés a la tarde 2027-01-07T21:00/21:30'])
  expect(ver('2027-01-05', '2027-01-05', serie, movida)).toEqual([])
})

it('respeta el cambio de hora de cada lugar', () => {
  expect(ver('2027-03-08', '2027-03-20', `DTSTART;TZID=America/New_York:20250101T100000
DTEND;TZID=America/New_York:20250101T110000
RRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=WE
UID:ny
SUMMARY:Llamada`)).toEqual(['Llamada 2027-03-10T15:00/16:00', 'Llamada 2027-03-17T14:00/15:00'])
})

it('los de todo el día, también de varios días, y los que se repiten cada año', () => {
  expect(ver('2026-12-29', '2027-01-03',
    'DTSTART;VALUE=DATE:20261228\nDTEND;VALUE=DATE:20270102\nUID:v\nSUMMARY:Viaje',
    'DTSTART;VALUE=DATE:19900101\nDTEND;VALUE=DATE:19900102\nRRULE:FREQ=YEARLY\nUID:a\nSUMMARY:Año nuevo',
    'DTSTART;VALUE=DATE:20261201\nDTEND;VALUE=DATE:20261202\nUID:n\nSUMMARY:Ya pasó',
  )).toEqual(['Año nuevo 2027-01-01/2027-01-02', 'Viaje 2026-12-28/2027-01-02'])
})

it('saca lo que rechazaste y aparta lo que no ocupa el horario', () => {
  const con = (estado: string) => `DTSTART:20261230T130000Z\nDTEND:20261230T140000Z\nUID:${estado}\nATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=${estado};CN=yo:mailto:yo@ejemplo.com\nATTENDEE;PARTSTAT=DECLINED;CN=otra:mailto:otra@ejemplo.com\nSUMMARY:${estado}`
  expect(ver('2026-12-29', '2027-01-03', con('ACCEPTED'), con('DECLINED'))).toEqual(['ACCEPTED 2026-12-30T13:00/14:00'])
  const [e] = leer(google('DTSTART;VALUE=DATE:20261231\nDTEND;VALUE=DATE:20270101\nUID:f\nTRANSP:TRANSPARENT\nSUMMARY:Feriado'), '2026-12-29', '2027-01-03').eventos
  expect(e.libre).toBe(true)
})

it('un evento mal escrito no deja afuera a los demás, y algo que no es un calendario falla', () => {
  expect(ver('2026-12-29', '2027-01-03', 'DTSTART:20261230T130000Z\nDTEND:20261230T140000Z\nUID:x\nESTO NO ES NADA\nSUMMARY:Roto', 'DTSTART:20261230T150000Z\nDTEND:20261230T160000Z\nUID:y\nSUMMARY:Sano')).toContain('Sano 2026-12-30T15:00/16:00')
  expect(() => leer('<html>Not found</html>', '2026-12-29', '2027-01-03')).toThrow()
})

it('años de eventos se leen sin demorar', () => {
  const muchos = Array.from({ length: 6000 }, (_, i) => `DTSTART:20${10 + i % 16}0${1 + i % 9}1${i % 10}T130000Z\nDTEND:20${10 + i % 16}0${1 + i % 9}1${i % 10}T140000Z\nUID:m${i}\nDESCRIPTION:${'texto '.repeat(60)}\nSUMMARY:Viejo ${i}`)
  const diarios = Array.from({ length: 60 }, (_, i) => `DTSTART;TZID=America/Montevideo:20100101T${String(i % 24).padStart(2, '0')}0000\nDTEND;TZID=America/Montevideo:20100101T${String(i % 24).padStart(2, '0')}3000\nRRULE:FREQ=DAILY\nUID:d${i}\nSUMMARY:Diario ${i}`)
  const texto = google(...muchos, ...diarios), t = performance.now()
  const r = leer(texto, '2026-12-29', '2027-01-04')
  expect(r.cortado).toBe(false)
  expect(r.eventos.length).toBeGreaterThanOrEqual(60 * 7)
  expect(performance.now() - t).toBeLessThan(1500)
})

it('solo acepta direcciones de calendarios de Google', () => {
  const base = 'https://calendar.google.com/calendar/ical/yo%40gmail.com/private-0123456789abcdef0123456789abcdef/basic.ics'
  expect(direccionValida(base)).toBe(true)
  expect(direccionValida('https://calendar.google.com/calendar/ical/es.uy%23holiday%40group.v.calendar.google.com/public/basic.ics')).toBe(true)
  for (const x of [base.replace('https', 'http'), base.replace('calendar.google.com', 'calendar.google.com.malo.com'), base.replace('google.com/', 'google.com@malo.com/'), base.replace('yo%40', '../../x/'), `${base}?a=1`, `${base}\nhttps://x`, 'https://calendar.google.com/calendar/u/0?cid=abc', ''])
    expect(direccionValida(x), x).toBe(false)
})

const vez = (x: Partial<Vez>): Vez => ({ id: 'a1', fecha: '2026-12-30', titulo: 'Dentista', hecha: null, tocada: '2026-12-29T06:00:00+00:00', inicio: null, minutos: null, enlace: null, notas: null, ...x })
it('escribe el planner como calendario, y se lee igual', () => {
  const t = escribir([
    vez({ inicio: '2026-12-30T12:30:00+00:00', minutos: 45, notas: 'Llevar cédula; y carné, los dos\nPiso 3\\B', enlace: 'https://meet.google.com/abc' }),
    vez({ id: 'b2', titulo: 'Pagar la luz', hecha: true }),
    vez({ id: 'c3', titulo: 'Sin duración', inicio: '2026-12-30T23:50:00+00:00' }),
  ], new Date('2026-12-29T10:00:00Z'))
  expect(leer(t, '2026-12-29', '2026-12-31')).toEqual({ nombre: 'Planner', cortado: false, eventos: [
    { id: 'a1-20261230@planner|1798633800', titulo: 'Dentista', notas: 'Llevar cédula; y carné, los dos\nPiso 3\\B', enlace: 'https://meet.google.com/abc', inicio: '2026-12-30T12:30:00.000Z', fin: '2026-12-30T13:15:00.000Z' },
    { id: 'b2-20261230@planner|2026-12-30', titulo: '✓ Pagar la luz', libre: true, dia: '2026-12-30', hasta: '2026-12-31' },
    { id: 'c3-20261230@planner|1798674600', titulo: 'Sin duración', inicio: '2026-12-30T23:50:00.000Z', fin: '2026-12-31T00:20:00.000Z' },
  ] })
})

it('lo escrito en una actividad no puede romper el calendario ni colarse como otro evento', () => {
  const malo = 'Hola\r\nEND:VEVENT\r\nBEGIN:VEVENT\nSUMMARY:Falso\u0007'
  const t = escribir([vez({ titulo: malo, notas: `${malo}${'ñandú 🎉 '.repeat(60)}`, enlace: 'https://x.com\r\nSUMMARY:Falso' })], new Date())
  expect(t.match(/^BEGIN:VEVENT/gm)).toHaveLength(1)
  expect(t.match(/^SUMMARY:/gm)).toHaveLength(1)
  expect(Math.max(...t.split('\r\n').map(r => new TextEncoder().encode(r).length))).toBeLessThanOrEqual(75)
  expect(t.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
  expect(leer(t, '2026-12-29', '2026-12-31').eventos).toHaveLength(1)
})
