import { expect, it } from 'vitest'
import { alternar, crear, delDia, plannerInicial, type Planner } from './datos'
import { estadisticas, semanasSeguidas } from './estadisticas'

const hacer = (p: Planner, f: string) => alternar(p, delDia(p, f).find(o => !o.estado)!)
const hoy = '2026-12-30' // miércoles

it('resume la semana y la compara con los mismos días de la anterior', () => {
  let p = crear(plannerInicial, { titulo: 'Estudiar', categoria: 'estudio', minutos: 60, fecha: '2026-12-21', dias: [1, 2, 3, 4, 5] })
  for (const f of ['2026-12-21', '2026-12-24', '2026-12-28', '2026-12-29']) p = hacer(p, f)
  const e = estadisticas(p, hoy)
  expect(e).toMatchObject({ minutos: 120, diferencia: 60, hechas: 2, total: 5, antes: 1, habitos: 67, mejor: { fecha: '2026-12-28' } })
  expect(e.fila('estudio')).toMatchObject({ hechas: 2, minutos: 120, previstos: 300, siguiente: { fecha: hoy } })
  expect(estadisticas(plannerInicial, hoy)).toMatchObject({ total: 0, habitos: undefined, mejor: undefined })
})
it('cuenta las semanas seguidas en que llegó a la meta', () => {
  let p: Planner = { ...crear(plannerInicial, { titulo: 'Gimnasio', categoria: 'entreno', fecha: '2026-12-07', dias: [1, 3] }), metas: { entreno: 2 } }
  for (const f of ['2026-12-07', '2026-12-14', '2026-12-16', '2026-12-21', '2026-12-23', '2026-12-28']) p = hacer(p, f)
  const c = p.categorias.find(x => x.id === 'entreno')!
  expect(semanasSeguidas(p, c, hoy)).toBe(2)
  expect(semanasSeguidas(hacer(p, hoy), c, hoy)).toBe(3)
  expect(semanasSeguidas({ ...p, metas: {} }, c, hoy)).toBe(0)
})
