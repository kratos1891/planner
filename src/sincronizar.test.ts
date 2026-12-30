import { beforeEach, expect, it } from 'vitest'
import { alternar, borrar, borrarCategoria, completar, crear, delDia, plannerInicial, type Planner } from './datos'
import { aplanar, armar, sincronizar, sinPerder, type Cambio, type Fila, type Guardado, type Remoto } from './sincronizar'

const hoy = '2026-12-29'
let filas: Map<string, Fila>, reloj: number, subidas: Cambio[][]

const remoto: Remoto = {
  traer: async desde => [...filas.values()].filter(f => !desde || f.actualizado >= desde)
    .sort((a, b) => a.actualizado.localeCompare(b.actualizado)),
  // como jsonb, no respeta el orden de las propiedades
  subir: async cambios => {
    subidas.push(cambios)
    for (const c of cambios) {
      const datos = c.datos && typeof c.datos === 'object'
        ? Object.fromEntries(Object.entries(JSON.parse(JSON.stringify(c.datos))).reverse()) : c.datos
      filas.set(c.clave, { clave: c.clave, datos, actualizado: new Date(reloj += 1000).toISOString() })
    }
  },
}

const aparato = (plan: Planner = plannerInicial) => {
  let g: Guardado = { plan }
  const almacen = { leer: () => g, cambiar: (f: (g: Guardado) => Guardado) => { g = f(g) } }
  return {
    editar: (f: (p: Planner) => Planner) => almacen.cambiar(x => ({ ...x, plan: f(x.plan) })),
    sync: (r = remoto, usuario = 'yo') => sincronizar(almacen, r, usuario),
    get plan() { return g.plan },
    get guardado() { return g },
    set guardado(x: Guardado) { g = x },
    hoy: () => delDia(g.plan, hoy).map(o => [o.titulo, o.estado]),
  }
}
const nueva = (titulo: string) => (p: Planner) => crear(p, { titulo, fecha: hoy })
const marcar = (titulo: string) => (p: Planner) => alternar(p, delDia(p, hoy).find(o => o.titulo === titulo)!)

beforeEach(() => { filas = new Map(); reloj = Date.parse('2026-12-29T00:00:00Z'); subidas = [] })

it('aplanar y armar son inversas', () => {
  const p = marcar('A')(nueva('A')(plannerInicial))
  expect(armar(aplanar(p))).toEqual(p)
})

it('dos dispositivos terminan iguales', async () => {
  const pc = aparato(), cel = aparato()
  pc.editar(nueva('Desde la PC'))
  cel.editar(nueva('Desde el celular'))
  await pc.sync(); await cel.sync(); await pc.sync()
  expect(pc.hoy().map(x => x[0]).sort()).toEqual(['Desde el celular', 'Desde la PC'])
  expect(cel.hoy()).toEqual(pc.hoy())
  cel.editar(marcar('Desde la PC'))
  await cel.sync(); await pc.sync()
  expect(pc.hoy()).toContainEqual(['Desde la PC', 'hecha'])
})

it('no sube nada si no hubo cambios', async () => {
  const pc = aparato()
  await pc.sync()
  subidas = []
  await pc.sync(); await pc.sync()
  expect(subidas).toEqual([])
})

it('lo borrado se borra en el otro y no revive', async () => {
  const pc = aparato(), cel = aparato()
  pc.editar(nueva('A'))
  await pc.sync(); await cel.sync()
  cel.editar(p => borrar(p, delDia(p, hoy)[0], 'dia'))
  await cel.sync(); await pc.sync(); await cel.sync()
  expect(pc.hoy()).toEqual([])
  expect(cel.hoy()).toEqual([])
})

it('desmarcar y volver a marcar enseguida no se pierde', async () => {
  const pc = aparato()
  pc.editar(nueva('A')); pc.editar(marcar('A')); await pc.sync()
  pc.editar(marcar('A')); await pc.sync()
  pc.editar(marcar('A')); await pc.sync()
  expect(pc.hoy()).toEqual([['A', 'hecha']])
})

it('un cambio hecho mientras se baja no se pisa', async () => {
  const pc = aparato(), cel = aparato()
  pc.editar(nueva('A')); await pc.sync(); await cel.sync()
  await cel.sync({ ...remoto, traer: async d => { const f = await remoto.traer(d); cel.editar(marcar('A')); return f } })
  await pc.sync()
  expect(pc.hoy()).toEqual([['A', 'hecha']])
})

it('un cambio sin internet se conserva y sube después', async () => {
  const pc = aparato(), cel = aparato()
  pc.editar(nueva('A')); await pc.sync(); await cel.sync()
  cel.editar(marcar('A'))
  await expect(cel.sync({ ...remoto, subir: async () => { throw new Error('sin red') } })).rejects.toThrow()
  await cel.sync(); await pc.sync()
  expect(pc.hoy()).toEqual([['A', 'hecha']])
})

it('un dispositivo nuevo respeta las categorías ya editadas', async () => {
  const pc = aparato()
  pc.editar(p => borrarCategoria(p, 'social'))
  pc.editar(p => ({ ...p, categorias: p.categorias.map(c => c.id === 'ocio' ? { ...c, nombre: 'Juegos' } : c) }))
  await pc.sync()
  const cel = aparato()
  await cel.sync()
  expect(cel.plan.categorias.map(c => c.nombre)).toContain('Juegos')
  await pc.sync()
  expect(pc.plan).toEqual(cel.plan)
})

it('los datos de una cuenta no pasan a otra', async () => {
  const pc = aparato()
  pc.editar(nueva('Privado')); await pc.sync()
  filas = new Map(); subidas = []
  await pc.sync(remoto, 'otra')
  expect(pc.hoy()).toEqual([])
  expect(JSON.stringify(subidas)).not.toContain('Privado')
})

it('el perfil viaja, y una versión anterior de la app no lo pisa', async () => {
  const pc = aparato()
  pc.editar(p => ({ ...p, perfil: { ...p.perfil, nombre: 'Kratos', tema: 'bosque' } }))
  await pc.sync()
  // un dispositivo que ya sincronizaba cuando el perfil no existía
  const viejo = aparato()
  await sincronizar({
    leer: () => viejo.guardado,
    cambiar: f => { viejo.guardado = f(viejo.guardado) },
  }, remoto, 'yo')
  const n = viejo.guardado.nube!
  viejo.guardado = { plan: plannerInicial, nube: { ...n, tipos: undefined } }
  subidas = []
  await viejo.sync()
  expect(viejo.plan.perfil).toMatchObject({ nombre: 'Kratos', tema: 'bosque' })
  expect(subidas).toEqual([])
})

it('no toca filas de un tipo que no conoce', async () => {
  const pc = aparato()
  await pc.sync()
  await remoto.subir([{ clave: 'futuro|1', datos: { a: 1 } }])
  subidas = []
  await pc.sync(); await pc.sync()
  expect(subidas).toEqual([])
})

const conApartados = (p: Planner): Planner => ({
  ...p,
  apartados: [{ id: 'gimnasio', nombre: 'Pesas', orden: 0 }, { id: 'mio-1', nombre: 'Lecturas', orden: 3, fichas: [{ id: 'f1', tipo: 'lista', nombre: 'Libros' }] }],
  ajustes: { inicio: 'sueño', sueño: { alarma: true, solo: { [hoy]: '' } } }, noches: { [hoy]: { acosto: '23:30', desperto: '07:00' } },
  rutinas: [{ id: 'g1', nombre: 'Piernas', ejercicios: [], orden: 1 }], comidas: { [`${hoy}|cena`]: { texto: 'Pizza' } }, platos: [{ id: 'x1', nombre: 'Tuco', orden: 1 }],
  renglones: [{ id: 'r1', lista: 'compras', texto: 'Leche', orden: 1 }], anotado: { [`f2|${hoy}`]: 0, f3: 'algo' },
})

it('los apartados y lo que se anota en ellos viajan, y se borran en todos lados', async () => {
  const p = conApartados(plannerInicial)
  expect(armar(aplanar(p))).toEqual(p)
  const pc = aparato(), cel = aparato()
  pc.editar(conApartados)
  await pc.sync(); await cel.sync()
  expect(cel.plan).toEqual(pc.plan)
  cel.editar(x => ({ ...x, noches: {}, comidas: {}, ajustes: { ...x.ajustes, inicio: undefined }, apartados: x.apartados.slice(0, 1) }))
  await cel.sync(); await pc.sync()
  expect(pc.plan).toMatchObject({ noches: {}, comidas: {}, ajustes: { sueño: { alarma: true } }, rutinas: [{ nombre: 'Piernas' }] })
  expect(pc.plan.apartados).toHaveLength(1)
})

it('una pestaña vieja que guarda el plan sin los apartados no los borra', async () => {
  const pc = aparato()
  pc.editar(conApartados)
  await pc.sync()
  // Así lo deja la versión anterior: con las partes que conoce, y lo que sabía de la nube intacto
  const { actividades, registros, categorias, metas, entrenos, perfil } = pc.plan
  const crudo = { ...pc.guardado, plan: crear({ actividades, registros, categorias, metas, entrenos, perfil } as Planner, { titulo: 'De la vieja', fecha: hoy }) }
  subidas = []
  const g = sinPerder(crudo)
  pc.guardado = { ...g, plan: completar(g.plan) }
  await pc.sync()
  expect(subidas.flat().filter(c => c.datos === null)).toEqual([])
  expect(pc.plan).toMatchObject({ noches: { [hoy]: { acosto: '23:30' } }, rutinas: [{ nombre: 'Piernas' }], anotado: { f3: 'algo' } })
  expect(pc.hoy()).toEqual([['De la vieja', undefined]])
  expect(sinPerder(pc.guardado)).toBe(pc.guardado)
})
