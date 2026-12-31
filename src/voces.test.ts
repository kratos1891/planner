import { expect, it } from 'vitest'
import { enEspanol, enFrases, nombreDeVoz, vozPara } from './voces'

const v = (name: string, lang: string, localService = true) => ({ name, lang, localService, voiceURI: name })
const sabina = v('Microsoft Sabina - Spanish (Mexico)', 'es-MX'), google = v('Google español', 'es-ES', false)
const valentina = v('Microsoft Valentina Online (Natural) - Spanish (Uruguay)', 'es-UY', false), elena = v('Microsoft Elena Online (Natural) - Spanish (Argentina)', 'es-AR', false)
const ingles = v('Microsoft David', 'en-US')
const todas = [ingles, google, elena, sabina, valentina]

it('solo las que hablan español, primero las de acá', () => {
  expect(enEspanol(todas)).toEqual([valentina, elena, sabina, google])
})
it('usa la elegida, y si no está, la mejor', () => {
  expect(vozPara(todas, google.voiceURI)).toBe(google)
  expect(vozPara(todas, 'de otro navegador')).toBe(valentina)
  expect(vozPara([ingles, google, sabina], '')).toBe(sabina)
  expect(vozPara([ingles], '')).toBeUndefined()
})
it('nombres que se entienden', () => {
  expect([valentina, sabina, google].map(nombreDeVoz)).toEqual(['Valentina, Uruguay (natural)', 'Sabina, México', 'Google español, España'])
  expect(nombreDeVoz(v('Paulina', 'es-MX'))).toBe('Paulina, México')
})
it('parte en frases sin perder nada', () => {
  const t = 'Hoy tenés tres cosas. '.repeat(30).trim()
  const p = enFrases(t)
  expect(p.join(' ')).toBe(t)
  expect(Math.max(...p.map(x => x.length))).toBeLessThanOrEqual(180)
  expect(p.every(x => x.endsWith('.'))).toBe(true)
  expect(enFrases('')).toEqual([])
})
