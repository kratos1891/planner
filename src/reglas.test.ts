import { expect, it } from 'vitest'
import { limpiar, pideTutorial, responder, saludo } from './reglas'
import { bandeja, crear, delDia, plannerInicial, type Planner } from './datos'

const hoy = '2026-12-29', ahora = new Date(2026, 11, 29, 14, 0) // martes
const base = [
  { titulo: 'Estudiar química', hora: '15:00', minutos: 60, fecha: hoy },
  { titulo: 'Pagar la luz', fecha: hoy },
  { titulo: 'Gimnasio', hora: '08:00', fecha: hoy, dias: [1, 3, 5] },
  { titulo: 'Dentista', hora: '10:30', fecha: '2026-12-31' },
  { titulo: 'Comprar auriculares', fecha: '' },
].reduce((q, d) => crear(q, d), plannerInicial)
const di = (t: string, p: Planner = base) => responder(t, p, ahora, hoy, 'Kratos')
const tras = (t: string) => di(t).cambio!(base)
const ver = (p: Planner, f: string) => delDia(p, f).map(o => [o.titulo, o.hora, o.estado].filter(Boolean).join(' '))

it.each([
  ['Estudiar a las tres y media de la tarde.', 'Estudiar a las 3:30 de la tarde'],
  ['a las cinco menos cuarto', 'a las 4:45'],
  ['Leer veinte minutos', 'Leer 20 minutos'],
  ['reunión a las 5 p.m.', 'reunión a las 5 pm'],
  ['a las 15.30', 'a las 15:30'],
  ['cumple el tres de marzo', 'cumple el 3 de marzo'],
])('limpia %s', (a, b) => expect(limpiar(a)).toBe(b))

it.each([
  ['Estudiar física mañana a las tres de la tarde una hora', '2026-12-30', 'Estudiar física 15:00'],
  ['Anotá llamar al banco el viernes a las 11', '2027-01-01', 'Llamar al banco 11:00'],
  ['Tengo que sacar la basura hoy', hoy, 'Sacar la basura'],
  ['¿Podés agregarme una tarea para mañana, regar las plantas?', '2026-12-30', 'Regar las plantas'],
  ['Recordame comprar pan esta tarde', hoy, 'Comprar pan'],
])('anota: %s', (t, f, esperado) => expect(ver(tras(t), f)).toContain(esperado))

it('sin día va a la bandeja, y puede anotar varias', () => {
  expect(bandeja(tras('anotá arreglar la bici')).map(o => o.titulo)).toContain('Arreglar la bici')
  const p = tras('anotá correr mañana a las 7 y también llamar a Ana hoy')
  expect([ver(p, '2026-12-30'), ver(p, hoy)].flat()).toEqual(expect.arrayContaining(['Correr 07:00', 'Llamar a Ana']))
})
it('mueve por nombre, conservando lo que no se dijo', () => {
  expect(ver(tras('pasá estudiar al viernes'), '2027-01-01')).toContain('Estudiar química 15:00')
  expect(ver(tras('cambiá el dentista a las 4 de la tarde'), '2026-12-31')).toContain('Dentista 16:00')
  expect(ver(tras('pasá el gimnasio del miércoles al jueves'), '2026-12-31')).toContain('Gimnasio 08:00')
  expect(ver(tras('mové comprar auriculares para mañana'), '2026-12-30')).toContain('Comprar auriculares')
})
it('marca, borra y sigue la charla', () => {
  expect(ver(tras('ya pagué la luz'), hoy)).toContain('Pagar la luz hecha')
  expect(ver(tras('marcá pagar la luz como hecha'), hoy)).toContain('Pagar la luz hecha')
  expect(ver(responder('marcala como hecha', base, ahora, hoy, '', di('qué sigue').ultima).cambio!(base), hoy)).toContain('Estudiar química 15:00 hecha')
  expect(ver(tras('ya hice estudiar química'), hoy)).toContain('Estudiar química 15:00 hecha')
  expect(ver(tras('borrá el dentista'), '2026-12-31')).toEqual([])
  const r = di('¿cuándo es el dentista?')
  const p = responder('pasala para mañana', base, ahora, hoy, '', r.ultima).cambio!(base)
  expect(ver(p, '2026-12-30')).toContain('Dentista 10:30')
  expect(di('borrá la reunión con Marta').cambio).toBeUndefined()
})
// Recién anotada, se corrige sin decir otra vez el nombre
it.each([
  ['no, a las 5', '2026-12-30', 'Podar 17:00'], ['mejor a las cinco y media', '2026-12-30', 'Podar 17:30'], ['a las 5', '2026-12-30', 'Podar 17:00'], ['que sea el jueves', '2026-12-31', 'Podar 15:00'],
  ['perdón, el jueves a las 5', '2026-12-31', 'Podar 17:00'], ['no, pasala al jueves', '2026-12-31', 'Podar 15:00'], ['dejala sin hora', '2026-12-30', 'Podar'], ['no, para las 5', '2026-12-30', 'Podar 17:00'],
])('corrige lo último: %s', (t, f, esperado) => {
  const r = di('podar mañana a las 3'), p = r.cambio!(base)
  expect(ver(p, '2026-12-30')).toContain('Podar 15:00')
  const q = responder(t, p, ahora, hoy, '', r.ultima).cambio!(p)
  expect(ver(q, f)).toContain(esperado)
  expect(q.actividades).toHaveLength(p.actividades.length)
})
it('sin nada que corregir pregunta, y arrepentirse no anota', () => {
  for (const t of ['no, a las 5', 'a las 5', 'mejor el jueves', 'todos los lunes a las 5']) expect([di(t).cambio, di(t).texto]).toEqual([undefined, 'No sé de qué actividad hablás. Decime el nombre y la hora, todo junto.'])
  for (const t of ['no', 'mejor no', 'nada', 'no sé', 'cancelar']) expect([di(t).cambio, di(t).texto]).toEqual([undefined, 'No cambié nada. Para sacar lo último, decime “borrala”.'])
  const r = di('podar mañana a las 3'), p = r.cambio!(base)
  expect(responder('¿a las 5?', p, ahora, hoy, '', r.ultima).cambio).toBeUndefined()
  expect(ver(responder('mejor borrala', p, ahora, hoy, '', r.ultima).cambio!(p), '2026-12-30')).not.toContain('Podar 15:00')
  expect(ver(responder('no tomar café', p, ahora, hoy, '', r.ultima).cambio!(p), '2026-12-30')).toContain('Podar 15:00')
  // De una rutina recién anotada no se sabe si es un día o todos
  expect(di('podar los lunes a las 3').ultima).toBeUndefined()
})
it.each([
  ['hoy', 'Hoy tenés 2 cosas.'], ['¿mañana?', 'Mañana tenés 1 cosa.'], ['mañana qué tengo', 'Mañana tenés 1 cosa.'], ['y el jueves', 'El jueves, 31 de diciembre tenés 1 cosa.'], ['esta semana', 'Hoy: Estudiar química y Pagar la luz. Mañana: Gimnasio. El jueves, 31 de diciembre: Dentista.'],
  ['el finde', 'No tenés nada anotado para el fin de semana.'], ['la semana que viene', 'El lunes, 4 de enero: Gimnasio.'],
])('un día o una semana, dichos solos, preguntan: %s', (t, empieza) => {
  expect(di(t).texto.slice(0, empieza.length)).toBe(empieza)
  expect(di(t).cambio).toBeUndefined()
})
it('el finde: sábado y domingo, lo que quede de este o el que viene', () => {
  const p = [2, 3, 9, 10].reduce((q, d) => crear(q, { titulo: `Día ${d}`, fecha: `2027-01-${String(d).padStart(2, '0')}` }), plannerInicial)
  const el = (dia: number, t = 'qué tengo el finde') => [...responder(t, p, new Date(2027, 0, dia, 10), `2027-01-0${dia}`).texto.matchAll(/Día \d+/g)].join()
  expect([el(1), el(2), el(3), el(4), el(2, 'el finde que viene'), el(1, 'el finde que viene')]).toEqual(['Día 2,Día 3', 'Día 2,Día 3', 'Día 3', 'Día 9,Día 10', 'Día 9,Día 10', 'Día 2,Día 3'])
})
it.each([
  ['¿Qué tengo hoy?', 'Hoy tenés 2 cosas. A las 3 de la tarde, Estudiar química. Sin hora: Pagar la luz.'],
  ['qué tengo mañana', 'Mañana tenés 1 cosa. A las 8 de la mañana, Gimnasio.'],
  ['qué hay el domingo', 'El domingo, 3 de enero no tenés nada anotado.'],
  ['qué sigue', 'Lo próximo es Estudiar química, hoy a las 3 de la tarde.'],
  ['a qué hora tengo dentista', 'Dentista es el jueves, 31 de diciembre a las 10 y media de la mañana.'],
  ['estoy libre hoy a las 3 y cuarto', 'No, hoy a las 3 de la tarde tenés Estudiar química.'],
  ['tengo libre mañana a las 5', 'Sí, mañana a las 5 de la tarde estás libre.'],
  ['qué hay en la bandeja', 'En la bandeja hay 1 cosa: Comprar auriculares.'],
  ['qué hora es', 'Son las 2 de la tarde.'],
])('responde: %s', (t, esperado) => {
  const r = di(t)
  expect(r.texto).toBe(esperado)
  expect(r.cambio).toBeUndefined()
})
it('lo que no sabe lo dice, sin anotar nada', () => {
  const r = di('¿Quién ganó el mundial?')
  expect(r.texto).toMatch(/^Eso todavía no lo sé/)
  expect(r.cambio).toBeUndefined()
})
it('abre pantallas y saluda con el día', () => {
  expect(di('mostrame la semana').vista).toBe('semana')
  expect(saludo(base, ahora, hoy, 'Kratos')).toBe('Buenas tardes, Kratos. Hoy tenés 2 cosas. A las 3 de la tarde, Estudiar química. Sin hora: Pagar la luz.')
})

it.each([
  ['qué tengo hoy', false], ['¿Qué tengo mañana?', false], ['estudiar mañana a las 3', false], ['anotá comprar pan', false], ['contame mi día', false],
  ['estoy cansado', true], ['¿qué puedo hacer para dormir mejor?', true], ['qué hay de nuevo en el mundo', true], ['y el viernes', true], ['¿cuánto es 15 por 8?', true],
])('sabe cuándo duda: %s', (t, duda) => expect(!!di(t).dudosa).toBe(duda))

it('reconoce el pedido del tutorial sin confundirlo con una actividad', () => {
  for (const x of ['tutorial', '¡Ayuda!', 'Mostrame el tutorial', 'abrí la guía', 'ver el recorrido guiado']) expect(pideTutorial(x)).toBe(true)
  for (const x of ['ver tutorial de react mañana', 'comprar guía de viaje', 'ayuda a mamá el lunes']) expect(pideTutorial(x)).toBe(false)
})

it.each([
  ['hay partido el sábado a las 5', '2027-01-02', 'Partido 17:00'],
  ['que no me olvide de llamar a Ana mañana', '2026-12-30', 'Llamar a Ana'],
  ['agregar cine mañana a las 21 y también llamar a Leo el viernes a las dos', '2027-01-01', 'Llamar a Leo 14:00'],
  ['poné una reunión con Leo de 14 a 16 el jueves', '2026-12-31', 'Reunión con Leo 14:00'],
])('anota aunque se diga distinto: %s', (t, f, esperado) => expect(ver(tras(t), f)).toContain(esperado))
it('una pregunta sigue siendo una pregunta', () => {
  for (const t of ['¿hay partido el sábado a las 5?', 'hay algo mañana', 'tengo algo mañana']) expect(di(t).cambio).toBeUndefined()
  expect(di('a qué hora es el dentista').texto).toMatch(/^Dentista es el jueves/)
})
it('al mover con dos horas, la última es el destino', () => {
  expect(ver(tras('cambiá estudiar de hoy a las 15 a las 17 horas'), hoy)).toContain('Estudiar química 17:00')
  expect(di('ir a la casa de Pedro esta semana').vista).toBeUndefined()
})

it('anota lo que se repite y encuentra lo que falta mucho', () => {
  expect(di('anotá pagar el alquiler el 10 de cada mes').texto).toBe('Anoté Pagar el alquiler todos los meses, el 10.')
  expect(di('regar las plantas cada tres días').texto).toBe('Anoté Regar las plantas cada 3 días, desde hoy.')
  const p = tras('anotá cumple de Leo el 3 de marzo todos los años')
  expect(di('¿cuándo es el cumple de Leo?', p).texto).toBe('Cumple de Leo es el miércoles, 3 de marzo, sin hora.')
  expect(responder('borrá cumple de Leo', p, ahora, hoy).texto).toBe('Borré Cumple de Leo, solo el miércoles, 3 de marzo.')
})

it('a la tarde, "a las 9" es de la noche si es de hoy y de la mañana si es de otro día', () => {
  expect(ver(tras('pasá el dentista a las 9'), '2026-12-31')).toContain('Dentista 09:00')
  expect(ver(tras('pasá estudiar a las 9'), hoy)).toContain('Estudiar química 21:00')
  expect(ver(tras('pasá estudiar al viernes a las 9'), '2027-01-01')).toContain('Estudiar química 09:00')
})

it('“buscá” encuentra también en las notas, y “buscar” sigue siendo algo para hacer', () => {
  const p = [{ titulo: 'Turno del pediatra', hora: '09:30', fecha: '2027-01-05', notas: 'Llevar la cédula.' }, { titulo: 'Comprar pan', fecha: hoy }, { titulo: 'Comprar pintura', fecha: '' }].reduce((q, d) => crear(q, d), base)
  expect(di('buscá la cédula', p).texto).toBe('Turno del pediatra, el martes, 5 de enero a las 9 y media de la mañana. Dice: Llevar la cédula.')
  expect(di('¿dónde anoté lo de la cédula?', p).texto).toMatch(/^Turno del pediatra/)
  expect(di('buscame comprar', p).texto).toBe('Encontré 3 cosas. Comprar pan, hoy. Comprar pintura, en la bandeja, sin día. Comprar auriculares, en la bandeja, sin día.')
  expect(di('buscá el pasaporte', p)).toEqual({ dudosa: true, texto: 'No encontré “el pasaporte” en tu planner.' })
  expect(ver(tras('buscar a Leo a las 17'), hoy)).toContain('Buscar a Leo 17:00')
  expect(ver(tras('buscá a Leo a las 17'), hoy).join()).toMatch(/a Leo 17:00/)
  expect(di('buscar el paquete').cambio).toBeDefined()
})
