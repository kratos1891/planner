import { expect, it } from 'vitest'
import { leerOido } from '../supabase/functions/asistente/oido'
import { pistaDe } from './pista'
import { crear, plannerInicial, type Planner } from './datos'
import { responder } from './reglas'

const HOY = '2026-12-30', ahora = new Date('2026-12-30T10:00:00')
const vacio: Planner = { ...plannerInicial, actividades: [], registros: {} }
const con = crear(crear(vacio, { titulo: 'Alarma planner', fecha: HOY }), { titulo: 'Servidor', fecha: HOY, hora: '14:00' })
const trozo = (text: string, avg_logprob = -0.2, no_speech_prob = 0.01, compression_ratio = 1) => ({ text, avg_logprob, no_speech_prob, compression_ratio })

it('acepta lo que se oyó claro y duda de lo que no', () => {
  expect(leerOido({ segments: [trozo(' Dentista mañana'), trozo(' a las 5.')] })).toEqual({ texto: 'Dentista mañana a las 5.', seguro: true })
  expect(leerOido({ segments: [trozo('Yo no veo', -0.9)] })).toEqual({ texto: 'Yo no veo', seguro: false })
  expect(leerOido({ segments: [trozo('pan pan pan pan pan pan pan', -0.2, 0, 3.1)] }).seguro).toBe(false)
  expect(leerOido({ text: 'Pagar la luz' })).toEqual({ texto: 'Pagar la luz', seguro: true })
})
it.each(['Subtítulos realizados por la comunidad de Amara.org', '¡Gracias por ver el video!', 'Suscríbete al canal.', '[Música]', '...', ''])('descarta lo que Whisper inventa con silencio: %s', t => {
  expect(leerOido({ segments: [trozo(t)] }).texto).toBe('')
})
it('saca el invento del final y deja lo que se dijo', () => {
  expect(leerOido({ segments: [trozo('Comprar pan.'), trozo(' Gracias por ver el video.')] }).texto).toBe('Comprar pan.')
  expect(leerOido({ segments: [trozo('Anotame dentista mañana a las 15:30.')] }, 'Anotame dentista mañana a las 15:30. ¿Qué tengo hoy?').texto).toBe('')
  expect(leerOido({ segments: [trozo('Gracias por todo')] }).texto).toBe('Gracias por todo')
})
it('la pista lleva las palabras de la persona, sin frases largas y sin pasarse', () => {
  const p = ['Nikolatoy', 'Casa del chengue', 'Algo que ayuda a mejorar el sueño a controlar el sueño'].reduce((q, titulo) => crear(q, { titulo, fecha: '' }), vacio), pista = pistaDe(p)
  expect(pista).toContain('Nikolatoy')
  expect(pista).toContain('Casa del chengue')
  expect(pista).not.toContain('Algo que')
  expect(pistaDe(Array.from({ length: 90 }, (_, i) => `Palabra número ${i}`).reduce((q, titulo) => crear(q, { titulo, fecha: '' }), vacio)).length).toBeLessThanOrEqual(481)
})
// Frases que quedaron mal anotadas de verdad, y sus parecidas
it.each(['marcar como hecha alarma planner', 'marcar alarma planner como hecha', 'tachar alarma planner', 'alarma planner lista', 'Eh, marcá alarma planner'])('marca lo que ya está: %s', t => {
  const r = responder(t, con, ahora, HOY), q = r.cambio!(con)
  expect(q.actividades).toHaveLength(2)
  expect(Object.values(q.registros).map(x => x.estado)).toEqual(['hecha'])
})
it.each([['mover servidor a mañana', '2026-12-31', '14:00'], ['cambiar servidor para las 16', HOY, '16:00']])('mueve lo que ya está: %s', (t, fecha, hora) => {
  const q = responder(t, con, ahora, HOY).cambio!(con)
  expect(q.actividades.find(a => a.titulo === 'Servidor')).toMatchObject({ desde: fecha, hora })
})
it.each([['cambiar la lámpara mañana', 'Cambiar la lámpara'], ['terminar el servidor nuevo mañana', 'Terminar el servidor nuevo'], ['borrar fotos del celular', 'Borrar fotos del celular'], ['sacar la basura', 'Sacar la basura'], ['este viernes dentista', 'Dentista'], ['este, dentista', 'Dentista'], ['eh anotame protector', 'Protector']])('anota lo que es para hacer: %s', (t, titulo) => {
  const q = responder(t, con, ahora, HOY).cambio!(con)
  expect(q.actividades.at(-1)!.titulo).toBe(titulo)
})
it.each(['dermatóloga marzo 17', 'dermatóloga en marzo el 17', 'dermatóloga marzo, el 17 de marzo', 'dermatóloga 17 marzo', 'marzo 17 dermatóloga'])('la fecha no deja palabras sueltas: %s', t => {
  expect(responder(t, vacio, ahora, HOY).cambio!(vacio).actividades[0]).toMatchObject({ titulo: 'Dermatóloga', desde: '2027-03-17' })
})
it('no confunde un mes con una fecha', () => {
  expect(responder('en marzo 3 reuniones', vacio, ahora, HOY).cambio!(vacio).actividades[0]).toMatchObject({ titulo: 'En marzo 3 reuniones', desde: '' })
})
