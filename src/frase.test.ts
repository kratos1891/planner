import { expect, it } from 'vitest'
import { plannerInicial, textoPlan } from './datos'
import { interpretar } from './frase'

const hoy = '2026-12-29' // martes
const v = (t: string) => {
  const { titulo, fecha, hora, minutos, dias, categoria } = interpretar(t, hoy, plannerInicial.categorias, new Date(2026, 11, 29, 8, 0))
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
  ['llamar a las dos primas', ['Llamar a las dos primas', _, _, _, _, _]],
  ['mesa para 4 personas a las 21', ['Mesa para 4 personas', _, '21:00', _, _, _]],
  ['comprar pan 12.50 pesos', ['Comprar pan 12.50 pesos', _, _, _, _, _]],
  ['comprar 1.5 litros de leche', ['Comprar 1.5 litros de leche', _, _, _, _, _]],
  ['ver el partido 5-2', ['Ver el partido 5-2', _, _, _, _, _]],
  ['fiesta de fin de año', ['Fiesta de fin de año', _, _, _, _, _]],
  ['revisar el año pasado', ['Revisar el año pasado', _, _, _, _, _]],
  ['tengo frío', ['Tengo frío', _, _, _, _, _]],
  ['agenda 2027', ['Agenda 2027', _, _, _, _, _]],
  ['martes 2 entradas al cine', ['2 entradas al cine', '2027-01-05', _, _, _, _]],
  ['casa de chengue a las 14 horas por 2 horas', ['Casa de chengue', _, '14:00', 120, _, _]],
  ['trabajar de 9 de la mañana a 5 de la tarde', ['Trabajar', _, '09:00', 480, _, _]],
  ['fiesta de 22 a 2', ['Fiesta', _, '22:00', 240, _, _]],
  ['estudiar entre las 14 y las 16 mañana', ['Estudiar', '2026-12-30', '14:00', 120, _, _]],
  ['gimnasio lunes miércoles y viernes a las 19', ['Gimnasio', _, '19:00', _, '135', _]],
  ['meditar todas las noches a las 10', ['Meditar', _, '22:00', _, '0123456', _]],
  ['el 24 a la noche cena familiar', ['Cena familiar a la noche', '2027-01-24', _, _, _, _]],
  ['cena mañana a las 9', ['Cena', '2026-12-30', '21:00', _, _, _]],
  ['desayuno mañana a las 6', ['Desayuno', '2026-12-30', '06:00', _, _, _]],
  ['turno el lunes de la semana que viene a las 10', ['Turno', '2027-01-04', '10:00', _, _, _]],
  ['mañana', ['mañana', _, _, _, _, _]],
  ['cada mañana meditar a las 7', ['Meditar', _, '07:00', _, '0123456', _]],
  ['cada noche a las 10 leer', ['Leer', _, '22:00', _, '0123456', _]],
  ['leer cada día 10 páginas', ['Leer 10 páginas', _, _, _, '0123456', _]],
  ['tomar ibuprofeno cada 8 horas', ['Tomar ibuprofeno cada 8 horas', _, _, _, _, _]],
  ['cada vez que llueva sacar la ropa', ['Cada vez que llueva sacar la ropa', _, _, _, _, _]],
  ['estudiar hasta las 10', ['Estudiar hasta las 10', _, _, _, _, _]],
  ['informe mensual el viernes', ['Informe mensual', '2027-01-01', _, _, _, _]],
  ['reunión semanal los lunes a las 10', ['Reunión semanal', _, '10:00', _, '1', _]],
  ['turno el primer lunes de marzo', ['Turno', '2027-03-01', _, _, _, _]],
  ['día de la madre el segundo domingo de mayo', ['Día de la madre', '2027-05-09', _, _, _, _]],
  ['reunión el último viernes del mes que viene a las 19', ['Reunión', '2027-01-29', '19:00', _, _, _]],
])('%s', (texto, esperado) => expect(v(texto)).toEqual(esperado))

it('entiende la prioridad y el enlace', () => {
  expect(interpretar('reunión mañana 14:00 1h urgente https://meet.google.com/aBc-De', hoy, [])).toMatchObject(
    { titulo: 'Reunión', hora: '14:00', minutos: 60, prioridad: 'alta', enlace: 'https://meet.google.com/aBc-De' })
  expect(interpretar('pagar la luz !', hoy, [])).toMatchObject({ titulo: 'Pagar la luz', prioridad: 'alta' })
})

it('cuenta desde ahora, y no pone en el pasado algo de hoy', () => {
  const a = (t: string) => { const { titulo, fecha, hora } = interpretar(t, hoy, [], new Date(2026, 11, 29, 23, 10)); return [titulo, fecha, hora] }
  expect(a('sacar la ropa en dos horas')).toEqual(['Sacar la ropa', '2026-12-30', '01:10'])
  expect(a('sacar la pizza en 20 minutos')).toEqual(['Sacar la pizza', hoy, '23:30'])
  expect(interpretar('partido a las 8', hoy, [], new Date(2026, 11, 29, 14, 0)).hora).toBe('20:00')
  expect(interpretar('partido mañana a las 8', hoy, [], new Date(2026, 11, 29, 14, 0)).hora).toBe('08:00')
})

it.each([
  ['pagar el alquiler todos los 10', 'Pagar el alquiler', 'todos los meses, el 10', undefined],
  ['todos los 10 pagar el alquiler', 'Pagar el alquiler', 'todos los meses, el 10', undefined],
  ['pagar expensas del 1 al 10 de cada mes', 'Pagar expensas del 1 al 10', 'todos los meses, el 1', undefined],
  ['cobrar el último día hábil de cada mes', 'Cobrar el último día hábil', 'todos los meses, el último día', undefined],
  ['ordenar el último fin de semana de cada mes', 'Ordenar', 'todos los meses, el último sábado', undefined],
  ['pagar internet, mensual, el 12', 'Pagar internet', 'todos los meses, el 12', undefined],
  ['cumple de Leo el 3 de marzo todos los años', 'Cumple de Leo', 'todos los años, el 3 de marzo', undefined],
  ['control del auto cada 6 meses desde el 15 de enero', 'Control del auto', 'cada 6 meses, el 15, desde el viernes, 15 de enero', undefined],
  ['gimnasio lunes y miércoles hasta el 30 de junio', 'Gimnasio', 'los lunes y miércoles, hasta el 30 de junio de 2027', undefined],
  ['inglés martes y jueves 18:00 hasta julio', 'Inglés', 'los martes y jueves, hasta el 31 de julio de 2027', '18:00'],
  ['regar cada 3 días a las 9', 'Regar', 'cada 3 días, desde hoy', '09:00'],
  ['psicóloga semana por medio los jueves a las 18', 'Psicóloga', 'semana por medio, los jueves, desde el jueves, 31 de diciembre', '18:00'],
])('se repite: %s', (texto, titulo, plan, hora) => {
  const r = interpretar(texto, hoy, [], new Date(2026, 11, 29, 8, 0))
  expect([r.titulo, textoPlan({ ...r, fecha: r.fecha ?? hoy }, hoy), r.hora]).toEqual([titulo, plan, hora])
})

it('lo del 31 o el 30 cae el último día en los meses más cortos', () => {
  const r = (t: string, dia: string) => { const { fecha, delMes, cadaMeses } = interpretar(t, dia, []); return { fecha, delMes, cadaMeses } }
  expect(r('cobrar el 31 de cada mes', '2027-02-10')).toEqual({ fecha: '2027-02-28', delMes: 31, cadaMeses: 1 })
  expect(r('cobrar el 30 de cada mes', '2027-02-10')).toEqual({ fecha: '2027-02-28', delMes: 30, cadaMeses: 1 })
  expect(r('cobrar el 30 de cada mes', '2027-01-31')).toEqual({ fecha: '2027-02-28', delMes: 30, cadaMeses: 1 })
  expect(r('cobrar el 30 de cada mes', '2027-01-30')).toEqual({ fecha: '2027-01-30', delMes: undefined, cadaMeses: 1 })
})
