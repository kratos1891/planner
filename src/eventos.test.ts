import { expect, it } from 'vitest'
import { encontrarEventos } from './busqueda'
import { crear, plannerInicial, type Ocurrencia } from './datos'
import { conLoDeAntes, juntar, repartir, seguidos, type Eventos, type Leido } from './eventos'
import { agenda } from './libre'
import { responder, saludo } from './reglas'

const hoy = '2026-12-29'
const en = (dia: number, hora: number, min = 0, mes = 11, anio = 2026) => new Date(anio, mes, dia, hora, min).toISOString()
const trabajo: Leido = { id: 'c1', nombre: 'Trabajo', eventos: [
  { id: 'r1|1', titulo: 'Reunión de equipo', inicio: en(29, 9), fin: en(29, 10), lugar: 'Sala 2', enlace: 'https://meet.google.com/abc' },
  { id: 'c|1', titulo: 'Clase de piano', inicio: en(29, 18), fin: en(29, 19) },
  { id: 'c|2', titulo: 'Clase de piano', inicio: en(5, 18, 0, 0, 2027), fin: en(5, 19, 0, 0, 2027), notas: 'Llevar partitura' },
  { id: 'g|1', titulo: 'Guardia', inicio: en(30, 22), fin: en(31, 6) },
  { id: 'v|1', titulo: 'Viaje', inicio: en(2, 15, 0, 0, 2027), fin: en(4, 10, 30, 0, 2027) },
] }
const feriados: Leido = { id: 'c2', nombre: 'Feriados', eventos: [
  { id: 'n|1', titulo: 'Año Nuevo', dia: '2027-01-01', hasta: '2027-01-02', libre: true },
  { id: 'l|1', titulo: 'Licencia', dia: '2027-01-11', hasta: '2027-01-14' },
] }
const dias = repartir([trabajo, feriados])
const eventos: Eventos = f => dias.get(f) ?? []
const ver = (f: string) => eventos(f).map(o => [o.titulo, o.hora, o.minutos].filter(x => x !== undefined).join(' '))

it('pone cada evento en su día, su hora y su duración', () => {
  expect(ver(hoy)).toEqual(['Reunión de equipo 09:00 60', 'Clase de piano 18:00 60'])
  expect(eventos(hoy)[0]).toMatchObject({ fecha: hoy, enlace: 'https://meet.google.com/abc', evento: { calendario: 'Trabajo', lugar: 'Sala 2', desde: hoy, hasta: hoy } })
  expect(ver('2027-01-01')).toEqual(['Año Nuevo'])
  expect(ver('2027-01-02')).toEqual(['Viaje 15:00 540'])
  expect(eventos('2027-01-01')[0].evento!.color).not.toBe(eventos(hoy)[0].evento!.color)
})
it('lo que pasa de medianoche o dura varios días aparece en todos', () => {
  expect([ver('2026-12-30'), ver('2026-12-31')]).toEqual([['Guardia 22:00 120'], ['Guardia 00:00 360']])
  expect([ver('2027-01-03'), ver('2027-01-04')]).toEqual([['Viaje'], ['Viaje 00:00 630']])
  expect(['10', '11', '12', '13', '14'].map(d => ver(`2027-01-${d}`).length)).toEqual([0, 1, 1, 1, 0])
  expect(seguidos(eventos, '2027-01-02', 12).map(o => `${o.titulo} ${o.fecha}`)).toEqual(['Viaje 2027-01-02', 'Clase de piano 2027-01-05', 'Licencia 2027-01-11'])
})
it('un evento sin duración, o que termina a medianoche, no se cuela en el día siguiente', () => {
  const m = repartir([{ id: 'x', nombre: 'x', eventos: [{ id: 'a', titulo: 'Recordatorio', inicio: en(29, 0), fin: en(29, 0) }, { id: 'b', titulo: 'Cena', inicio: en(29, 22), fin: en(30, 0) }] }])
  expect([...m.keys()]).toEqual([hoy])
  expect(m.get(hoy)!.map(o => [o.titulo, o.hora, o.minutos])).toEqual([['Recordatorio', '00:00', undefined], ['Cena', '22:00', 120]])
})
it('si Google no responde, queda lo último que se supo', () => {
  expect(conLoDeAntes([{ id: 'c1', nombre: 'Trabajo', fallo: 'no-responde' }, feriados], [trabajo])).toEqual([{ ...trabajo, fallo: 'no-responde' }, feriados])
  expect(conLoDeAntes([{ id: 'c9', nombre: 'Otro', fallo: 'no-existe' }])[0].eventos).toBeUndefined()
})

const p = [
  { titulo: 'Pagar la luz', fecha: hoy },
  { titulo: 'clase de PIANO', hora: '18:00', fecha: hoy },
  { titulo: 'Dentista', hora: '10:30', fecha: '2026-12-31' },
].reduce((q, d) => crear(q, d), plannerInicial)
const propia = (titulo: string, hora?: string): Ocurrencia => ({ titulo, hora, fecha: hoy, actividad: { id: titulo, titulo, desde: hoy } })

it('junta lo tuyo y lo de Google por hora, sin repetir lo que copiaste', () => {
  expect(juntar([propia('Correr', '07:00'), propia('clase de Piáno', '18:00'), propia('Leer')], eventos(hoy)).map(o => o.titulo)).toEqual(['Correr', 'Reunión de equipo', 'clase de Piáno', 'Leer'])
  const solas = [propia('Leer')]
  expect(juntar(solas, [])).toBe(solas)
})
it('el buscador muestra de cada serie la vez más cercana', () => {
  const todos = seguidos(eventos, '2026-12-01', 60), buscar = (t: string, h = hoy) => encontrarEventos(todos, t, h).map(x => `${x.o.titulo} ${x.o.fecha} ${x.grupo}${x.trozo ? ` (${x.trozo})` : ''}`)
  expect(buscar('piano')).toEqual(['Clase de piano 2026-12-29 proximas'])
  expect(buscar('piano', '2026-12-30')).toEqual(['Clase de piano 2027-01-05 proximas'])
  expect(buscar('piano', '2027-02-01')).toEqual(['Clase de piano 2027-01-05 anteriores'])
  expect(buscar('sala reunion')).toEqual(['Reunión de equipo 2026-12-29 proximas (Sala 2)'])
  expect([buscar(''), buscar('nada que ver')]).toEqual([[], []])
})

const alas = (h: number, t: string, plan = p) => responder(t, plan, new Date(2026, 11, 29, h), hoy, '', undefined, eventos)
it('el asistente los cuenta, y a los que ya terminaron no', () => {
  expect(alas(8, 'qué tengo hoy').texto).toBe('Hoy tenés 3 cosas. A las 9 de la mañana, Reunión de equipo y a las 6 de la tarde, clase de PIANO. Sin hora: Pagar la luz.')
  expect(alas(14, 'qué tengo hoy').texto).not.toContain('Reunión')
  expect(saludo(p, new Date(2026, 11, 29, 14), hoy, '', eventos)).not.toContain('Reunión')
  expect(alas(8, 'qué sigue')).toMatchObject({ texto: 'Lo próximo es Reunión de equipo, hoy a las 9 de la mañana.', ultima: undefined })
  expect(alas(8, 'cuándo es la guardia').texto).toBe('Guardia es mañana a las 10 de la noche.')
  expect(alas(8, 'cómo viene la semana').texto).toContain('Guardia')
  expect(alas(8, 'buscá el viaje').texto).toContain('Viaje, el sábado')
})
it('sabe cuándo estás ocupado por un evento, y avisa si algo se superpone', () => {
  expect(alas(8, '¿estoy libre hoy a las 9 y media de la mañana?').texto).toBe('No, hoy a las 9 de la mañana tenés Reunión de equipo.')
  expect(alas(8, '¿estoy libre el 1 de enero?').texto).toBe('Sí, el viernes, 1 de enero no tenés nada con horario.')
  expect(alas(8, '¿estoy libre el 12 de enero?').texto).toBe('El martes, 12 de enero tenés Licencia todo el día.')
  expect(alas(8, 'llamar a Ana hoy a las 9:15').texto).toContain('Ojo, se superpone con Reunión de equipo.')
})
it('no intenta cambiar lo que es de Google', () => {
  for (const t of ['borrá la guardia', 'pasá la guardia al viernes', 'ya hice la guardia']) {
    const r = alas(8, t)
    expect(r.cambio).toBeUndefined()
    expect(r.texto).toBe('“Guardia” es un evento de Google Calendar. Desde acá solo lo puedo mostrar; para cambiarlo, abrilo en Google.')
  }
  expect(alas(8, 'borrá el dentista').texto).toBe('Borré Dentista.')
})
it('a Groq le llegan aparte, sin un nombre con el que pueda cambiarlos', () => {
  const { texto, refs } = agenda(p, new Date(2026, 11, 29, 8), hoy, '', eventos)
  expect(texto).toContain('2026-12-29 | 09:00 | 60 | Reunión de equipo | Sala 2')
  expect(texto).toContain('2027-01-01 | todo el día |  | Año Nuevo |')
  expect([...refs.values()].some(o => o.evento)).toBe(false)
  expect(agenda(p, new Date(2026, 11, 29, 8), hoy, '').texto).not.toContain('Google')
})
