import { describe, expect, it } from 'vitest'
import { cambiarApartado, crearApartado } from './apartados'
import { comidaDe, ponerComida } from './comidas'
import { crear, delDia, plannerInicial as p0, sumarDias, type Planner } from './datos'
import { proximaAlarma } from './dormir'
import { plantillas, usarPlantilla } from './gimnasio'
import { agenda, preparar } from './libre'
import { compras, renglonesDe } from './listas'
import { responder } from './reglas'
import { atenderSiri } from './siri'
import { atender } from './widget/lista'

const hoy = '2026-12-30', manana = '2026-12-31' // miércoles
const di = (dicho: string, p: Planner = p0, h = '09:00') => { const r = responder(dicho, p, new Date(`${hoy}T${h}:00`), hoy); return { ...r, p: r.cambio?.(p) ?? p } }

describe('sueño', () => {
  it('se anota de muchas formas', () => {
    for (const d of ['dormí de 11 a 7', 'me dormí a las 11 y me desperté a las 7', 'dormí de once a siete', 'anoche me acosté a las 11 de la noche y me levanté a las 7 de la mañana', 'Dormí desde las 23 hasta las 7.'])
      expect([d, di(d).p.noches[hoy]]).toEqual([d, { acosto: '23:00', desperto: '07:00' }])
    expect(di('dormí de 12 y media a 8:15').p.noches[hoy]).toEqual({ acosto: '00:30', desperto: '08:15' })
    expect(di('me dormí a la 1').p.noches[hoy]).toEqual({ acosto: '01:00' })
    expect(di('dormí mal').p.noches[hoy]).toEqual({ calidad: 2 })
    expect(di('me voy a dormir', p0, '23:10').p.noches[manana]).toEqual({ acosto: '23:10' })
    expect(di('ya me levanté', { ...p0, noches: { [hoy]: { acosto: '01:00' } } }).texto).toBe('¡Buen día! Dormiste 8 horas.')
    expect(di('¿cuánto dormí?', { ...p0, noches: { [hoy]: { acosto: '23:00', desperto: '07:00' } } }).texto).toBe('Dormiste 8 horas, de las 11 de la noche a las 7 de la mañana.')
  })
  it('lo que no es de anoche sigue siendo una actividad', () => {
    for (const d of ['dormir la siesta mañana a las 15', 'me voy a dormir a lo de Ana el viernes', 'comprar despertador', 'poneme una alarma a las 3 para llamar a Juan'])
      expect([d, di(d).p.actividades.length, di(d).p.noches, di(d).p.ajustes.sueño]).toEqual([d, 1, {}, undefined])
    expect(di('dormí de 11 a 7', cambiarApartado(p0, 'sueño', { oculto: true })).p.noches).toEqual({})
  })
  it('la alarma', () => {
    const suena = (p: Planner, h = '09:00') => { const a = proximaAlarma(p, new Date(`${hoy}T${h}:00`)); return a && `${a.fecha} ${a.hora}` }
    for (const d of ['despertame a las 7', 'despertame mañana a las 7', 'poné la alarma para las 7', 'poneme una alarma a las 7 de la mañana', 'alarma a las siete', 'mañana despertame a las 7'])
      expect([d, suena(di(d).p)]).toEqual([d, `${manana} 07:00`])
    expect(suena(di('despertame a las 7 y media', p0, '02:00').p, '02:00')).toBe(`${hoy} 07:30`)
    // Una sola vez no prende la de todos los días
    expect(proximaAlarma(di('despertame a las 7').p, new Date(`${manana}T09:00:00`))).toBeUndefined()
    const p = di('despertame de lunes a viernes a las 6:30').p
    expect(p.ajustes.sueño).toMatchObject({ alarma: true, despertar: [null, '06:30', '06:30', '06:30', '06:30', '06:30', null] })
    expect(suena(di('sacá la alarma de mañana', p).p)).toBe('2027-01-01 06:30')
    expect(di('¿a qué hora suena la alarma?', p).texto).toBe('Te levantás mañana a las 6 y media de la mañana.')
  })
})

describe('comidas y compras', () => {
  const p = ponerComida(ponerComida(p0, hoy, 'cena', 'Pizza'), manana, 'almuerzo', 'Tarta')
  it('pregunta', () => {
    for (const d of ['qué hay de cena', '¿qué ceno hoy?', 'que hay para cenar', 'qué tengo de cena hoy']) expect([d, di(d, p).texto]).toEqual([d, 'Hoy, cena: Pizza.'])
    expect(di('¿qué almuerzo mañana?', p).texto).toBe('Mañana, almuerzo: Tarta.')
    expect(di('qué comemos mañana', p).texto).toBe('Mañana: almuerzo, Tarta.')
    expect(di('qué ceno mañana', p).dudosa).toBe(true)
  })
  it('planea sin confundirse con una salida', () => {
    expect(comidaDe(di('de cena mañana milanesas').p, manana, 'cena')?.texto).toBe('Milanesas')
    expect(comidaDe(di('poné para el almuerzo del jueves tarta de atún').p, manana, 'almuerzo')?.texto).toBe('Tarta de atún')
    for (const d of ['cena con Leo mañana a las 21', 'comprar pan para la cena', 'para la cena comprar vino']) expect([d, di(d).p.comidas, di(d).p.actividades.length]).toEqual([d, {}, 1])
  })
  it('la lista de compras', () => {
    const q = di('agregá leche, pan y huevos a las compras').p
    expect(renglonesDe(q, compras).map(r => r.texto)).toEqual(['Leche', 'Pan', 'Huevos'])
    expect(di('anotá yerba en la lista del super', q).p.renglones).toHaveLength(4)
    const r = di('tachá el pan de las compras', q)
    expect(r.texto).toBe('Taché pan de las compras.')
    expect(di('¿qué tengo que comprar?', r.p).texto).toBe('Las compras: leche y huevos.')
    expect(di('comprar leche').p.actividades).toHaveLength(1)
  })
})

it('gimnasio', () => {
  const p = { ...usarPlantilla(p0, plantillas[0], hoy), entrenos: [{ id: 1, fecha: '2026-12-28', texto: 'x', ejercicios: [{ nombre: 'Sentadillas', series: [{ n: 8, peso: 62.5 }] }] }] }
  expect(di('¿qué me toca entrenar?', p).texto).toMatch(/^Hoy toca Cuerpo entero: sentadillas, press de banca/)
  expect(di('cuánto levanto en sentadillas', p).texto).toBe('Tu mejor marca en sentadillas es 62,5 kilos por 8 repeticiones, el lunes, 28 de diciembre.')
  expect(di('cuántas veces entrené esta semana', p).texto).toBe('Esta semana entrenaste 1 vez.')
  expect(di('abrí el gimnasio').vista).toBe('gimnasio')
  expect(di('ir al gimnasio').p.actividades).toHaveLength(1)
})

const propio = crearApartado(p0, { nombre: 'Mis cosas', icono: '⭐', fichas: [
  { id: 'a', tipo: 'cantidad', nombre: 'Vasos de agua', unidad: 'vasos', meta: 8 }, { id: 'g', tipo: 'cantidad', nombre: 'Gastado', unidad: '$', cada: 'mes', tope: true, meta: 20000 },
  { id: 'd', tipo: 'dia', nombre: 'Tomé la pastilla' }, { id: 'l', tipo: 'lista', nombre: 'Por leer' }] }, 'mio-1')
it('apartados propios', () => {
  expect(di('tomé dos vasos de agua', propio).texto).toBe('Sumé 2. Vasos de agua: 2 de 8 vasos.')
  expect(di('gasté 1.500 pesos', propio).p.anotado[`g|${hoy}`]).toBe(1500)
  expect(di('¿cuánto gasté este mes?', di('gasté 1500', propio).p).texto).toBe('Gastado: $ 1.500 de 20.000 este mes.')
  expect(di('ya tomé la pastilla', propio).p.anotado[`d|${hoy}`]).toBe(1)
  expect(di('agregá Rayuela a por leer', propio).p.renglones[0]).toMatchObject({ lista: 'l', texto: 'Rayuela' })
  expect(di('abrí mis cosas', propio).vista).toBe('mio-1')
  expect(di('anotá 3 entradas para el cine', propio).p.actividades).toHaveLength(1)
})

it('Siri guarda lo de los apartados y lo deshace; el widget avisa que no los conoce', async () => {
  const pedir = (plan: Planner, dicho: string, memoria = {}) => atenderSiri({ plan, dicho, ahora: new Date(`${hoy}T09:00:00`), nombre: '', eventos: () => [], memoria, reloj: 1e12 })
  const r = await pedir(p0, 'agregá leche a las compras')
  expect(r.cambios.map(c => c.clave.split('|')[0])).toEqual(['renglon'])
  expect((await pedir(p0, 'deshacer', r.memoria)).cambios).toEqual([{ clave: r.cambios[0].clave, datos: null }])
  expect((await pedir(p0, 'despertame a las 7')).cambios.map(c => c.clave)).toEqual(['ajuste|sueño'])
  expect(atender(p0, 'agregá leche a las compras', new Date(`${hoy}T09:00:00`))).toMatchObject({ cambios: [], texto: expect.stringContaining('apartados') })
})

it('el modelo conoce los apartados y puede planear, sin pasarse del largo', () => {
  let p = usarPlantilla(ponerComida(propio, hoy, 'cena', 'Pizza'), plantillas[1], hoy)
  const { texto, refs } = agenda(p, new Date(`${hoy}T09:00:00`), hoy, '')
  expect(texto).toMatch(/Sueño \(meta 8 h\)[\s\S]*Rutina Torso[\s\S]*Cena Pizza[\s\S]*Mis cosas: Vasos/)
  const vacia = { minutos: null, cada: null, puesto: null, dias: null, pasos: null }
  const { cambio, vista } = preparar([{ ...vacia, tipo: 'comida', titulo: 'Guiso', fecha: manana, momento: 'cena' }, { ...vacia, tipo: 'comprar', pasos: ['Lentejas'] }, { ...vacia, tipo: 'despertar', fecha: manana, hora: '06:45' }, { ...vacia, tipo: 'abrir', vista: 'Mis cosas' }], refs, p, hoy)
  expect(vista).toBe('mio-1')
  const q = cambio!(p)
  expect([comidaDe(q, manana, 'cena')?.texto, renglonesDe(q, compras)[0].texto, proximaAlarma(q, new Date(`${hoy}T09:00:00`))]).toEqual(['Guiso', 'Lentejas', { fecha: manana, hora: '06:45' }])
  for (let i = 0; i < 90; i++) p = crear(p, { titulo: `Actividad larga para llenar la agenda número ${i} `.repeat(3), fecha: sumarDias(hoy, i % 14), notas: 'n'.repeat(120) })
  expect(delDia(p, hoy).length).toBeGreaterThan(5)
  expect(agenda(p, new Date(`${hoy}T09:00:00`), hoy, '').texto.length).toBeLessThanOrEqual(7000)
})
