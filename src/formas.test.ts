import { expect, it, vi } from 'vitest'
import { crear, plannerInicial, repeticionDe, type Repeticion } from './datos'
import { interpretar, simple } from './frase'
import { responder } from './reglas'

// Cruza miles de frases: en la máquina de Cloudflare, que es más lenta, los 5 segundos de siempre no alcanzan
vi.setConfig({ testTimeout: 60_000 })

// La misma tarea se puede decir de muchas maneras. Acá se cruzan todas: cada forma de decir el día y la hora,
// en cualquier orden, escrita y hablada. Si aparece una que no se entiende, se suma a la lista.
const hoy = '2026-12-29', ahora = new Date(2026, 11, 29, 1, 40) // martes
const tareas = ['casa de chengue', 'reunión con Ana', 'llamar a Juan', 'ir a la casa de Pedro', 'comprar 2 entradas', 'sacar turno para el médico', 'ver a los pibes', 'asado en lo de Leo', 'partido de fútbol 5', 'entregar el informe']
const dias: Record<string, string[]> = {'2026-12-30': ['mañana', 'para mañana', 'mañana mismo', 'mañana miércoles', 'el miércoles', 'miércoles', 'este miércoles', 'para el miércoles', 'el día miércoles', 'el miércoles 30', 'miércoles 30', 'el miércoles 30 de diciembre', 'el 30', 'para el 30', 'el día 30', 'el 30 de diciembre', '30 de diciembre', 'el treinta de diciembre', '30/12', 'el 30/12', '30/12/2026', '30/12/26', '30-12', 'el día de mañana', 'el 30 del 12', 'en un día', 'dentro de un día', 'el próximo miércoles', 'el miércoles próximo'],
  '2026-12-31': ['pasado mañana', 'pasado', 'para pasado', 'el jueves', 'en 2 días', 'en dos días', 'dentro de dos días', 'de acá a dos días', 'el jueves 31', 'a fin de mes', 'fin de mes', 'el último día del mes'],
  '2026-12-29': ['hoy', 'para hoy', 'hoy mismo', 'hoy martes', 'hoy día', 'el día de hoy'],
  '2027-01-01': ['el viernes', 'este viernes', 'el primero de enero', 'el 1 de enero', '1ro de enero', 'el 1ero de enero', '1° de enero', 'en 3 días', 'en tres días', 'el viernes 1', 'el viernes 1 de enero', '1 de enero de 2027', '1 de enero del 2027', '1/1'],
  '2027-01-02': ['el sábado', 'sabado', 'el finde', 'este finde', 'el fin de semana', 'este fin de semana'],
  '2027-01-05': ['en una semana', 'dentro de una semana', 'la semana que viene', 'la próxima semana', 'en 7 días', 'de hoy en ocho', 'el martes', 'el martes que viene', 'la semana próxima', 'el 5', 'el cinco'],
  '2027-01-12': ['en dos semanas', 'dentro de 2 semanas']}
const horas: Record<string, string[]> = {'14:00': ['a las 14', 'a las 14 horas', 'a las 14:00', 'a las 14:00 horas', 'a las 14:00hs', 'a las 14 hs', 'a las 14hs', 'a las 14h', '14hs', '14 hs', '14 horas', '14h', '14 h', '14:00', '14:00 hs', '14:00 horas', '14.00', '14.00 hs', 'a las 14.00', 'a las 2', 'a las 2 de la tarde', '2 de la tarde', 'a las 2pm', '2pm', '2 pm', '2 p.m.', 'a las 2 p.m.', 'a las dos', 'a las dos de la tarde', 'dos de la tarde', 'tipo 14', 'tipo 2', 'tipo dos', 'tipo 14hs', 'a eso de las 2', 'a eso de las 14', 'como a las 2', 'cerca de las 2', 'alrededor de las 14', 'sobre las 14', 'desde las 14', 'a partir de las 14', 'a las 14 en punto', 'a las 2 en punto', 'a la hora 14', 'hora 14', 'para las 14', 'a las catorce', 'a las catorce horas', '14 en punto', 'a las 14 hrs', '14 hrs', 'a las 02:00 pm', '2:00 pm', '2:00pm', 'a las 2 de la tarde en punto', '14:00h', 'a las 14:00 en punto', '@14', 'a las 1400'],
  '14:30': ['a las 14:30', '14:30', '14.30', '14.30hs', 'a las 14.30', 'a las 14 30', 'a las 14 y 30', 'a las 14 y media', 'a las 2 y media', 'a las dos y media', 'dos y media de la tarde', '2 y media de la tarde', 'a las 2:30', '2:30pm', '2.30 pm', 'a las 2 y media de la tarde', '14h30', '14:30hs', 'a las 14:30 horas', 'a las catorce y treinta', 'a las dos y treinta', 'tipo 14:30', 'tipo 2 y media', 'a eso de las dos y media', 'a las 2 y 30', 'a las catorce treinta'],
  '13:45': ['a las 2 menos cuarto', 'a las dos menos cuarto', 'a las 14 menos cuarto', 'a las 13:45', 'a las 2 menos 15', 'cuarto para las 2', 'a las 13 y 45', 'a la una y cuarenta y cinco', 'a las 13 45'],
  '13:00': ['a la una', 'a la 1', 'a la una de la tarde', 'a la 1 pm', '13hs', '1 de la tarde', 'una de la tarde'],
  '12:00': ['al mediodía', 'a las 12', 'a las 12 del mediodía', '12 del mediodía', '12hs', 'a mediodía', 'a las doce', 'a las 12 de la tarde'],
  '09:00': ['a las 9', 'a las 9 de la mañana', '9 de la mañana', '9am', '9 a.m.', '09:00', 'a las 09', 'a las nueve de la mañana', 'a la mañana a las 9', 'por la mañana a las 9', 'a las 9 am'],
  '21:00': ['a las 21', 'a las 9 de la noche', '9 de la noche', 'a la noche a las 9', 'de noche a las 9', '9pm', 'a las nueve de la noche', 'a las 21 hs', 'a las veintiuna', 'a las veintiuna horas', 'por la noche a las 9'],
  '00:00': ['a medianoche', 'a la medianoche', 'a las 12 de la noche', 'a las 00:00', 'a las 0 horas', 'a las 0']}
const ordenes: ((t: string, d: string, h: string) => string)[] = [
  (t, d, h)=>`${t} ${d} ${h}`,
  (t, d, h)=>`${d} ${t} ${h}`,
  (t, d, h)=>`${t} ${h} ${d}`,
  (t, d, h)=>`${h} ${t} ${d}`,
  (t, d, h)=>`${d} ${h} ${t}`,
  (t, d, h)=>`${h} ${d} ${t}`,
  (t, d, h)=>`${d}, ${h}, ${t}`,
  (t, d, h)=>`${t}, ${d}, ${h}`,
]
const antes = ['', 'anotá ', 'anotame ', 'anota ', 'anotá que ', 'anotá que tengo ', 'agendá ', 'agendame ', 'agregá ', 'agregame ', 'recordame ', 'recordame que tengo ', 'tengo ', 'haceme acordar de ', 'haceme acordar que tengo ', 'acordate que tengo ', 'acordate de ', 'poné ', 'ponme ', 'necesito que anotes ', 'quiero que me anotes ', 'podés anotar ', 'me podés anotar ', 'che, anotá ', 'hola, anotame ', 'por favor anotá ', 'no me quiero olvidar de ', 'que no me olvide de ', 'voy a tener ', 'me toca ', 'hay ', 'añadí ', 'añadir ', 'agregar ', 'anotar ', 'agendar ', 'crear tarea ', 'nueva tarea ', 'nueva tarea: ', 'tarea: ', 'recordatorio: ', 'recordar ', 'programá ', 'apuntá ', 'apuntame ', 'quiero anotar ', 'quiero agregar ', 'quisiera agendar ', 'necesito agendar ', 'sumá ']

let turno = 0
const tarea = () => tareas[turno++ % tareas.length]
const escrito = (t: string) => { const r = interpretar(t, hoy, [], ahora); return [simple(r.titulo), r.fecha, r.hora, r.minutos, r.dias].join('|') }
const hablado = (t: string) => {
  const p = responder(t, plannerInicial, ahora, hoy).cambio?.(plannerInicial)
  return p?.actividades.length === 1 ? p.actividades.map(a => [simple(a.titulo), a.desde, a.hora, a.minutos, a.dias].join('|'))[0] : 'no se anotó'
}
const revisar = (frase: string, t: string, dia: string, hora: string, soloHablado = false) => {
  const bien = [simple(t), dia, hora, '', ''].join('|')
  return [...(soloHablado ? [] : [escrito(frase)]), hablado(frase)].filter(x => x !== bien).map(x => `${frase} → ${x}`)
}

it('entiende el día, dicho como sea', () => {
  const mal = Object.entries(dias).flatMap(([dia, formas]) => formas.flatMap(d => ordenes.flatMap(o =>
    [['14:00', 'a las 14 horas'], ['14:30', '2 y media de la tarde'], ['09:00', '9am']].flatMap(([hora, h]) => { const t = tarea(); return revisar(o(t, d, h), t, dia, hora) }))))
  expect(mal).toEqual([])
})

it('entiende la hora, dicha como sea', () => {
  const mal = Object.entries(horas).flatMap(([hora, formas]) => formas.flatMap(h => ordenes.flatMap(o =>
    [['2026-12-30', 'mañana'], ['2027-01-01', 'el viernes'], ['2026-12-31', 'el 31 de diciembre']].flatMap(([dia, d]) => { const t = tarea(); return revisar(o(t, d, h), t, dia, hora) }))))
  expect(mal).toEqual([])
})

it('no confunde el pedido con el nombre de la tarea', () => {
  const mal = antes.flatMap(a => ordenes.flatMap(o => tareas.flatMap(t => revisar(a + o(t, 'mañana', 'a las 14 horas'), t, '2026-12-30', '14:00', true))))
  expect(mal).toEqual([])
})

// Cada cuánto se repite: lo que se guarda, desde qué día, y las formas de decirlo
const cadaCuanto: [Repeticion, string, string[]][] = [
  [{ cadaDias: 3 }, hoy, ['cada 3 días', 'cada tres días']],
  [{ cadaDias: 3 }, '2026-12-30', ['cada 3 días desde mañana', 'cada tres días a partir de mañana', 'desde mañana cada 3 días']],
  [{ cadaDias: 2 }, hoy, ['día por medio', 'un día sí y un día no', 'un día sí y otro no', 'cada dos días', 'cada 2 días', 'día de por medio', 'día sí, día no', 'un día sí, un día no', 'día por medio desde hoy']],
  [{ dias: [2] }, hoy, ['todas las semanas', 'cada semana', 'una vez por semana', 'una vez a la semana', 'semanalmente', 'cada 7 días', 'los martes', 'todos los martes', 'cada martes', 'todas las semanas los martes', 'todas las semanas el martes', 'de forma semanal']],
  [{ dias: [2], cadaSemanas: 2 }, hoy, ['cada 15 días', 'cada quince días', 'quincenalmente', 'semana por medio', 'semana de por medio', 'cada dos semanas', 'cada 2 semanas', 'cada 14 días', 'una semana sí y otra no', 'una semana sí y la otra no',
    'martes por medio', 'un martes sí y otro no', 'cada dos martes', 'martes de por medio', 'semana por medio los martes', 'los martes semana por medio', 'semana por medio el martes', 'cada 15 días los martes', 'los martes cada dos semanas', 'de manera quincenal']],
  [{ dias: [5], cadaSemanas: 2 }, '2027-01-01', ['viernes por medio', 'semana por medio los viernes', 'los viernes cada 15 días', 'cada dos semanas los viernes', 'un viernes sí y otro no', 'cada dos viernes']],
  [{ dias: [1, 4], cadaSemanas: 2 }, '2026-12-31', ['semana por medio los lunes y jueves', 'lunes y jueves semana por medio', 'cada 15 días los lunes y los jueves']],
  [{ dias: [2], cadaSemanas: 3 }, hoy, ['cada 3 semanas', 'cada tres semanas', 'cada 21 días']],
  [{ cadaMeses: 1 }, '2027-01-10', ['el 10 de cada mes', 'todos los meses el 10', 'cada 10 del mes', 'los 10 de cada mes', 'el día 10 de cada mes', 'todos los meses el día 10', 'cada mes el 10', 'el diez de cada mes', 'una vez por mes el 10', 'mensualmente el 10',
    'el 10 de todos los meses', 'todos los días 10 del mes', 'los días 10 de cada mes', 'todos los meses, el 10']],
  [{ cadaMeses: 1 }, hoy, ['todos los meses', 'cada mes', 'una vez por mes', 'una vez al mes', 'mensualmente', 'de forma mensual', 'el 29 de cada mes']],
  [{ cadaMeses: 1 }, '2026-12-31', ['el 31 de cada mes', 'a fin de cada mes', 'cada fin de mes', 'todos los fines de mes', 'el último día de cada mes', 'todos los meses el último día', 'todos los meses a fin de mes', 'el último día del mes todos los meses']],
  [{ cadaMeses: 1 }, '2027-01-01', ['el primero de cada mes', 'el 1 de cada mes', 'a principio de cada mes', 'a principios de cada mes', 'cada principio de mes', 'todos los primero de mes']],
  [{ cadaMeses: 1 }, '2027-01-15', ['a mediados de cada mes', 'a mitad de cada mes', 'los 15 de cada mes']],
  [{ cadaMeses: 1, puesto: 1 }, '2027-01-04', ['el primer lunes de cada mes', 'todos los primeros lunes del mes', 'cada primer lunes', 'cada primer lunes del mes', 'todos los meses el primer lunes', 'el 1er lunes de cada mes', 'los primeros lunes de cada mes', 'el primer lunes de todos los meses', 'primer lunes de mes']],
  [{ cadaMeses: 1, puesto: 2 }, '2027-01-12', ['el segundo martes de cada mes', 'el 2do martes de cada mes', 'todos los meses el segundo martes']],
  [{ cadaMeses: 1, puesto: -1 }, '2027-01-29', ['el último viernes de cada mes', 'todos los últimos viernes del mes', 'cada último viernes', 'los últimos viernes de cada mes', 'todos los meses el último viernes']],
  [{ cadaMeses: 2 }, hoy, ['cada dos meses', 'cada 2 meses', 'mes por medio', 'un mes sí y otro no', 'bimestralmente', 'mes de por medio']],
  [{ cadaMeses: 3 }, hoy, ['cada 3 meses', 'cada tres meses', 'trimestralmente', 'cada trimestre']],
  [{ cadaMeses: 3 }, '2027-01-10', ['cada 3 meses el 10', 'el 10 cada tres meses']],
  [{ cadaMeses: 6 }, hoy, ['cada 6 meses', 'cada seis meses', 'semestralmente', 'cada semestre']],
  [{ cadaMeses: 12 }, '2027-03-05', ['todos los 5 de marzo', 'cada 5 de marzo', 'el 5 de marzo todos los años', 'todos los años el 5 de marzo', 'el 5 de marzo de cada año', 'cada año el 5 de marzo', '5 de marzo todos los años', 'una vez al año el 5 de marzo', 'el 5/3 todos los años', 'todos los 5/3', 'anualmente el 5 de marzo', 'cada cinco de marzo']],
  [{ cadaMeses: 12 }, hoy, ['todos los años', 'cada año', 'anualmente', 'una vez por año', 'cada 12 meses']],
  [{ cadaMeses: 24 }, '2027-03-05', ['cada dos años el 5 de marzo', 'el 5 de marzo cada 2 años', 'año por medio el 5 de marzo']],
  [{ cadaMeses: 12, puesto: 2 }, '2027-05-09', ['el segundo domingo de mayo de cada año', 'todos los años el segundo domingo de mayo', 'todos los segundos domingos de mayo', 'cada segundo domingo de mayo']],
]

it('entiende cada cuánto se repite, dicho como sea', () => {
  const guardado = (a?: { titulo: string; desde: string; hora?: string } & Repeticion) => a ? [simple(a.titulo), a.desde, a.hora, JSON.stringify(repeticionDe(a))].join('|') : 'no se anotó'
  const mal = cadaCuanto.flatMap(([repite, desde, formas]) => formas.flatMap(d => ordenes.flatMap(o => [['14:00', 'a las 14 horas'], ['14:30', 'a las 2 y media de la tarde'], ['', '']].flatMap(([hora, h]) => {
    const t = tarea(), frase = o(t, d, h).replace(/(?:, )+$|^, /g, '').replace(/, , /, ', ').trim(), bien = [simple(t), desde, hora, JSON.stringify(repite)].join('|')
    const r = interpretar(frase, hoy, [], ahora), q = responder(frase, plannerInicial, ahora, hoy).cambio?.(plannerInicial)
    return [guardado(crear(plannerInicial, { ...r, fecha: r.fecha ?? hoy }).actividades[0]), guardado(q?.actividades[0])].filter(x => x !== bien).map(x => `${frase} → ${x}`)
  }))))
  expect(mal).toEqual([])
})
