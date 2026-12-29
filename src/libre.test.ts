import { expect, it } from 'vitest'
import { bandeja, crear, delDia, plannerInicial } from './datos'
import { agenda, preparar } from './libre'

const hoy = '2026-12-29', ahora = new Date(2026, 11, 29, 14, 0)
const p = [
  { titulo: 'Estudiar', hora: '15:00', minutos: 60, fecha: hoy },
  { titulo: 'Gimnasio', hora: '08:00', fecha: hoy, dias: [3, 4] },
  { titulo: 'Idea | rara', fecha: '' },
].reduce(crear, plannerInicial)
const { texto, refs } = agenda(p, ahora, hoy, 'Ana')
const id = (t: string) => [...refs].find(([, o]) => o.titulo.startsWith(t))![0]
const con = (...a: unknown[]) => preparar(a, refs, p, hoy)

it('describe la agenda en pocas líneas', () => {
  expect(texto).toContain('| 2026-12-29 | 15:00 | 60 | Estudiar | pendiente')
  expect(texto).toContain('Idea   rara')
})
it('aplica varias acciones juntas', () => {
  const q = con(
    { tipo: 'anotar', titulo: 'Pan', fecha: null, hora: null, categoria: 'inventada' },
    { tipo: 'cambiar', id: id('Estudiar'), hora: '17:00' },
    { tipo: 'completar', id: id('Idea') },
    { tipo: 'borrar', id: id('Gimnasio') },
    { tipo: 'abrir', vista: 'semana' },
  )
  const r = q.cambio!(p)
  expect(q.vista).toBe('semana')
  expect(bandeja(r).map(o => [o.titulo, o.categoria])).toEqual([['Pan', undefined]])
  expect(delDia(r, hoy).map(o => [o.titulo, o.hora, o.minutos, o.estado])).toEqual([['Estudiar', '17:00', 60, undefined], ['Idea | rara', undefined, undefined, 'hecha']])
  expect(['2026-12-30', '2026-12-31'].map(f => delDia(r, f).length)).toEqual([0, 1])
})
it('ignora lo que no existe o no tiene sentido', () => {
  expect(con({ tipo: 'borrar', id: 'a99' }, { tipo: 'anotar', titulo: ' ' }, { tipo: 'explotar', id: id('Estudiar') }, null, 7).cambio).toBeUndefined()
  expect(preparar('nada', refs, p, hoy).cambio).toBeUndefined()
  const r = con({ tipo: 'anotar', titulo: 'X', fecha: '2026-02-31', hora: '25:00', minutos: -4, dias: [9] }).cambio!(p)
  expect(bandeja(r).find(o => o.titulo === 'X')).toMatchObject({ hora: undefined, minutos: undefined })
})
