import { expect, it } from 'vitest'
import { plannerInicial } from './datos'
import { interpretar } from './frase'

const hoy = '2026-12-29' // martes
const v = (t: string) => {
  const { titulo, fecha, hora, minutos, dias, categoria } = interpretar(t, hoy, plannerInicial.categorias)
  return [titulo, fecha, hora, minutos, dias?.join(''), categoria]
}
const _ = undefined

it.each([
  ['estudiar mañana 15:00 1h', ['Estudiar', '2026-12-30', '15:00', 60, _, _]],
  ['Estudiar 1h 15:00 mañana', ['Estudiar', '2026-12-30', '15:00', 60, _, _]],
  ['Leer 20 minutos', ['Leer', _, _, 20, _, _]],
  ['comprar pan', ['Comprar pan', _, _, _, _, _]],
  ['dentista el viernes a las 5', ['Dentista', '2027-01-01', '17:00', _, _, _]],
  ['correr mañana a las 7 de la mañana', ['Correr', '2026-12-30', '07:00', _, _, _]],
  ['cena hoy 9 pm con Ana', ['Cena con Ana', hoy, '21:00', _, _, _]],
  ['gimnasio lunes, miércoles y viernes', ['Gimnasio', _, _, _, '135', _]],
  ['gimnasio los lunes, miércoles y viernes 8am 1h30', ['Gimnasio', _, '08:00', 90, '135', _]],
  ['inglés de lunes a viernes de 18 a 19:30 #estudio', ['Inglés', _, '18:00', 90, '12345', 'estudio']],
  ['pagar la luz 15/1 #casa', ['Pagar la luz', '2027-01-15', _, _, _, 'casa']],
  ['reunión 10:00-11:30 pasado mañana', ['Reunión', '2026-12-31', '10:00', 90, _, _]],
  ['meditar todos los días a las 7 y media', ['Meditar', _, '07:30', _, '0123456', _]],
  ['cumple de Leo el 3 de marzo', ['Cumple de Leo', '2027-03-03', _, _, _, _]],
  ['llamar al banco en 3 días 15hs', ['Llamar al banco', '2027-01-01', '15:00', _, _, _]],
  ['proyecto 2 hs', ['Proyecto', _, _, 120, _, _]],
  ['proyecto una hora y media el martes', ['Proyecto', '2027-01-05', _, 90, _, _]],
  ['turno el 5', ['Turno', '2027-01-05', _, _, _, _]],
  ['leer capítulo 3 de Rayuela', ['Leer capítulo 3 de Rayuela', _, _, _, _, _]],
  ['ver #algo raro', ['Ver #algo raro', _, _, _, _, _]],
  ['algo 31/2', ['Algo 31/2', _, _, _, _, _]],
  ['correr por la mañana', ['Correr por la mañana', _, _, _, _, _]],
  ['yoga martes y jueves 19:00', ['Yoga', _, '19:00', _, '24', _]],
  ['pagar 15/13', ['Pagar 15/13', _, _, _, _, _]],
  ['mañana', ['mañana', _, _, _, _, _]],
])('%s', (texto, esperado) => expect(v(texto)).toEqual(esperado))

it('entiende la prioridad y el enlace', () => {
  expect(interpretar('reunión mañana 14:00 1h urgente https://meet.google.com/aBc-De', hoy, [])).toMatchObject(
    { titulo: 'Reunión', hora: '14:00', minutos: 60, prioridad: 'alta', enlace: 'https://meet.google.com/aBc-De' })
  expect(interpretar('pagar la luz !', hoy, [])).toMatchObject({ titulo: 'Pagar la luz', prioridad: 'alta' })
})
