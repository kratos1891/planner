import { expect, it } from 'vitest'
import { ajenos, aMano, anotar, atender, buscar, completar, cuandoEs, cuandoEscrito, desmarcar, grupos, hechasHoy, leerCuando, ordenar, planDe, reescribir, tareas, tildarPaso, volverAtras, type Fila } from './lista'
import { alternar, bandeja, borrar, borrarCategoria, camposDe, crear, delDia, editar, marcar, pasar, type Alcance, type Datos, type Planner } from '../datos'
import { repartir, type Eventos } from '../eventos'
import { mezclar, pendientes, type Guardado } from '../sincronizar'

const ahora = new Date(2026, 11, 29, 10, 0)
const filas: Fila[] = [
  { clave: 'categoria|estudio', datos: { id: 'estudio', nombre: 'Estudio', color: '#fff' } },
  { clave: 'actividad|a', datos: { id: 'a', titulo: 'Estudiar', desde: '2026-12-29', hora: '15:00' } },
  { clave: 'actividad|b', datos: { id: 'b', titulo: 'Disco duro', desde: '' } },
  { clave: 'actividad|c', datos: { id: 'c', titulo: 'Correr', desde: '2026-12-01', dias: [2] } },
  { clave: 'registro|c|2026-12-29', datos: { estado: 'hecha' } },
]
const sumar = (f: Fila[], c: Fila[]) => [...f.filter(x => !c.some(y => y.clave === x.clave)), ...c]
const titulos = (f: Fila[]) => tareas(planDe(f), ahora).map(o => o.titulo)

it('muestra lo que falta de hoy y la bandeja', () => expect(titulos(filas)).toEqual(['Estudiar', 'Disco duro']))

it('anota entendiendo el día y la hora, y manda solo lo nuevo', () => {
  const r = anotar(planDe(filas), ['dentista mañana 15:00 #estudio'], ahora)
  expect(r.dichos).toEqual(['Dentista: mañana a las 15:00'])
  expect(r.cambios).toHaveLength(1)
  expect(r.cambios[0].datos).toMatchObject({ desde: '2026-12-30', hora: '15:00', categoria: 'estudio' })
})

it('anota varias juntas y las deja en el orden en que se escribieron', () => {
  const { cambios, dichos } = anotar(planDe(filas), ['comprar pan', '', 'llamar a Ana', 'gimnasio lunes y jueves 19:00'], ahora)
  expect(dichos).toHaveLength(3)
  expect(titulos(sumar(filas, cambios))).toEqual(['Estudiar', 'Gimnasio', 'Comprar pan', 'Llamar a Ana', 'Disco duro']) // la rutina, por la próxima vez que toca
})

it('lo que tiene fecha más adelante también se ve, con su día', () => {
  const f = sumar(filas, anotar(planDe(filas), ['juntada viernes 15:00', 'dentista mañana', 'viaje 20/1'], ahora).cambios)
  expect(tareas(planDe(f), ahora).map(o => `${o.titulo} ${cuandoEs(o, ahora)}`.trim())).toEqual(['Estudiar 15:00', 'Dentista mañana', 'Juntada vie 15:00', 'Viaje 20/1', 'Disco duro'])
})

it('completa lo de hoy y lo de la bandeja', () => {
  let f = filas
  for (const o of tareas(planDe(f), ahora)) f = sumar(f, completar(planDe(f), o, ahora))
  expect(titulos(f)).toEqual([])
  expect(f.find(x => x.clave === 'registro|b|2026-12-29')?.datos).toMatchObject({ estado: 'hecha' })
})

it('hablado: anota, marca y mueve con las reglas del asistente', () => {
  const p = planDe(filas)
  const r = atender(p, 'Anotá dentista mañana a las tres de la tarde.', ahora)
  expect(r.texto).toBe('Anoté Dentista para mañana a las 3 de la tarde.')
  expect(r.cambios).toHaveLength(1)
  expect(r.cambios[0]).toMatchObject({ clave: `actividad|${r.nueva}`, datos: { titulo: 'Dentista', desde: '2026-12-30', hora: '15:00' } })
  expect(titulos(sumar(filas, atender(p, 'ya hice estudiar', ahora).cambios))).toEqual(['Disco duro'])
  expect(atender(p, 'pasá estudiar al viernes', ahora).cambios.length).toBeGreaterThan(0)
  expect(atender(p, 'comprar pan', ahora).cambios[0].datos).toMatchObject({ titulo: 'Comprar pan', desde: '' })
})

it('hablado: contesta sin guardar nada, y no promete lo que el widget no puede', () => {
  const p = planDe(filas), t = (s: string) => { const r = atender(p, s, ahora); expect(r.cambios).toEqual([]); return r.texto }
  expect(t('¿Qué tengo hoy?')).toContain('Estudiar')
  expect(t('borrá disco duro')).toBe('Para borrar, abrí el planner.')
  expect(t('abrí la semana')).toBe('Las pantallas se ven abriendo el planner.')
  expect(t('deshacer')).toBe('Para deshacer, abrí el planner.')
  expect(t('¿Quién ganó el mundial de 1950?')).toContain('Preguntáselo al asistente')
  expect(t('cómo voy')).not.toContain('Llevás')
  expect(t('mostrame el tutorial')).toContain('Ayuda')
})

it('hablado: lo recién anotado se corrige en otro pedido, y no ofrece borrar', () => {
  const r = atender(planDe(filas), 'podar mañana a las 3', ahora), despues = sumar(filas, r.cambios)
  expect(r.ultima).toEqual({ id: r.nueva, fecha: '2026-12-30' })
  const c = atender(planDe(despues), 'no, a las 5', ahora, r.ultima)
  expect([c.cambios.length, c.cambios[0].clave, (c.cambios[0].datos as { hora: string }).hora]).toEqual([1, `actividad|${r.nueva}`, '17:00'])
  expect(atender(planDe(despues), 'mejor no', ahora, r.ultima).texto).toBe('No cambié nada.')
})

const enGoogle: Eventos = (() => {
  const a = (d: number, h: number) => new Date(2026, 11, d, h).toISOString()
  const dias = repartir([{ id: 'c', nombre: 'Trabajo', eventos: [
    { id: 'fin|1', titulo: 'Ya terminó', inicio: a(29, 8), fin: a(29, 9) }, { id: 'reu|1', titulo: 'Reunión', inicio: a(29, 11), fin: a(29, 12) }, { id: 'reu|2', titulo: 'Reunión', inicio: a(30, 11), fin: a(30, 12) },
    { id: 'est|1', titulo: 'estudiar', inicio: a(29, 15), fin: a(29, 16) }, { id: 'via|1', titulo: 'Viaje', dia: '2026-12-31', hasta: '2027-01-03' }, { id: 'lej|1', titulo: 'Lejos', dia: '2027-01-06', hasta: '2027-01-07' },
  ] }])
  return f => dias.get(f) ?? []
})()

it('los eventos de Google van entre las tareas, por hora: cada serie una vez y sin lo que ya copiaste', () => {
  const p = planDe(filas), suyos = ajenos(p, enGoogle, ahora)
  expect(suyos.map(o => `${o.titulo} ${o.fecha}`)).toEqual(['Reunión 2026-12-29', 'Viaje 2026-12-31'])
  expect(tareas(p, ahora, suyos).map(o => o.titulo)).toEqual(['Reunión', 'Estudiar', 'Viaje', 'Disco duro'])
  expect(grupos(p, ahora, suyos).map(g => `${g.titulo}: ${g.lista.map(o => o.titulo).join(', ')}`)).toEqual(['Hoy: Reunión, Estudiar', 'Jueves, 31 de diciembre: Viaje', 'Sin día: Disco duro'])
  const q = ordenar(p, ['b', 'a'])
  expect(tareas(q, ahora, suyos).map(o => o.titulo)).toEqual(['Disco duro', 'Estudiar', 'Reunión', 'Viaje'])
  expect(grupos(q, ahora, suyos).map(g => g.titulo)).toEqual(['En tu orden', 'En Google Calendar'])
})

it('hablado: cuenta los eventos de Google, y dice que no los puede cambiar', () => {
  const p = planDe(filas), r = (t: string) => atender(p, t, ahora, undefined, enGoogle)
  expect(r('qué tengo hoy').texto).toBe('Hoy te quedan 2 cosas. A las 11 de la mañana, Reunión y a las 3 de la tarde, Estudiar.')
  expect(r('ya hice la reunión')).toMatchObject({ cambios: [], texto: expect.stringContaining('es un evento de Google Calendar') as string })
})

const variadas: Fila[] = [
  ['bandeja', { desde: '' }], ['viernes', { desde: '2027-01-01' }], ['mañana sin hora', { desde: '2026-12-30' }], ['mañana 20', { desde: '2026-12-30', dias: [0, 1, 2, 3, 4, 5, 6], hora: '20:00' }],
  ['mañana 15', { desde: '2026-12-30', hora: '15:00' }], ['hoy sin hora', { desde: '2026-12-29' }], ['hoy 18', { desde: '2026-12-29', hora: '18:00' }], ['hoy 11', { desde: '2026-12-01', dias: [2], hora: '11:00' }], ['en un mes', { desde: '2027-01-29' }],
].map(([t, d]) => ({ clave: `actividad|${t}`, datos: { id: t, titulo: t, ...d as object } }))
const enOrden = ['hoy 11', 'hoy 18', 'hoy sin hora', 'mañana 15', 'mañana 20', 'mañana sin hora', 'viernes', 'en un mes', 'bandeja']

it('por tiempo: arriba la que falta menos, y cada rutina una sola vez', () => {
  expect(titulos(variadas)).toEqual(enOrden)
  // La rutina hecha hoy no vuelve a aparecer enseguida como la de la próxima vez
  expect(titulos([...variadas, { clave: 'registro|hoy 11|2026-12-29', datos: { estado: 'hecha' } }])).toEqual(enOrden.slice(1))
})

it('a mano: respeta el orden elegido, lo nuevo va arriba y se puede volver', () => {
  const p = planDe(variadas), al = [...enOrden].reverse()
  const q = ordenar(p, al)
  expect(aMano(p)).toBe(false)
  expect(aMano(q)).toBe(true)
  const ver = (x: typeof p) => tareas(x, ahora).map(o => o.titulo)
  expect(ver(q)).toEqual(al)
  const nueva = anotar(q, ['pan'], ahora).cambios
  expect(ver(planDe([...q.actividades.map(a => ({ clave: `actividad|${a.id}`, datos: a })), ...nueva]))).toEqual(['Pan', ...al])
  // Cambiarle el día a una no la saca de su lugar
  expect(ver(pasar(q, tareas(q, ahora)[0], '2026-12-31'))).toEqual(al)
  expect(ordenar(q).actividades).toEqual(p.actividades)
})

// ---- Lo que se cambia en el planner tiene que verse en el widget, y al revés ----

/** La nube de verdad, con lo que deja pasar `widget_traer` (20261229040000_widget.sql). */
function nube(actividades: object[]) {
  const guardadas = new Map<string, unknown>([['categoria|estudio', { id: 'estudio', nombre: 'Estudio', color: '#fff', orden: 0 }], ...actividades.map(a => [`actividad|${(a as { id: string }).id}`, a] as const)])
  const filasDe = () => [...guardadas].map(([clave, datos]) => ({ clave, datos, actualizado: 'x' }))
  let app: Guardado = mezclar({ plan: planDe([]), nube: { usuario: 'u', base: {}, cursor: null } }, filasDe())
  const viajar = (c: Fila[]) => { for (const f of c) guardadas.set(f.clave, JSON.parse(JSON.stringify(f.datos))) }
  return {
    get plan() { return app.plan },
    enLaApp(f: (p: Planner) => Planner) { app = { ...app, plan: f(app.plan) }; viajar(pendientes(app)); app = mezclar(app, filasDe()) },
    desdeElWidget(f: (p: Planner) => Fila[]) { viajar(f(this.widget)); app = mezclar(app, filasDe()); viajar(pendientes(app)) },
    get widget() { return planDe(filasDe().filter(f => f.datos !== null && (/^(actividad|categoria)/.test(f.clave) || (f.clave.startsWith('registro') && f.clave.slice(-10) >= '2026-12-27')))) },
    get ve() { return grupos(this.widget, ahora).flatMap(g => g.lista.map(o => `${g.titulo}: ${[o.titulo, o.hora].filter(Boolean).join(' ')}`)) },
  }
}
const hoy = '2026-12-29', mañana = '2026-12-30'
const suelta = { id: 's', titulo: 'Casa', desde: hoy, hora: '14:00', orden: 1 }, rutina = { id: 'r', titulo: 'Leer', desde: '2026-12-01', dias: [0, 1, 2, 3, 4, 5, 6], hora: '21:00', orden: 2 }, sinDia = { id: 'b', titulo: 'Disco', desde: '', orden: 3 }
const de = (p: Planner, id: string, f: string) => (f ? delDia(p, f) : bandeja(p)).find(o => o.actividad.id === id)!
const cambio = (id: string, f: string, nuevo: Partial<Datos>, alcance: Alcance = 'siguientes') => (p: Planner) => { const o = de(p, id, f); return editar(p, o, { ...camposDe(o), fecha: f, dias: o.actividad.dias, ...nuevo }, alcance) }

it.each<[string, (p: Planner) => Planner, string[]]>([
  ['el nombre de una tarea', cambio('s', hoy, { titulo: 'Casa de chengue' }), ['Hoy: Casa de chengue 14:00', 'Hoy: Leer 21:00', 'Sin día: Disco']],
  ['el nombre de una de la bandeja', cambio('b', '', { titulo: 'Disco duro' }), ['Hoy: Casa 14:00', 'Hoy: Leer 21:00', 'Sin día: Disco duro']],
  ['el nombre de una rutina en todos sus días', cambio('r', hoy, { titulo: 'Leer 20 páginas' }), ['Hoy: Casa 14:00', 'Hoy: Leer 20 páginas 21:00', 'Sin día: Disco']],
  ['el nombre de una rutina solo por hoy', cambio('r', hoy, { titulo: 'Leer el libro nuevo' }, 'dia'), ['Hoy: Casa 14:00', 'Hoy: Leer el libro nuevo 21:00', 'Sin día: Disco']],
  ['la hora', cambio('s', hoy, { hora: '22:00' }), ['Hoy: Leer 21:00', 'Hoy: Casa 22:00', 'Sin día: Disco']],
  ['sin hora', cambio('s', hoy, { hora: undefined }), ['Hoy: Leer 21:00', 'Hoy: Casa', 'Sin día: Disco']],
  ['el día', cambio('s', hoy, { fecha: mañana }), ['Hoy: Leer 21:00', 'Mañana: Casa 14:00', 'Sin día: Disco']],
  ['pasarla a la bandeja', cambio('s', hoy, { fecha: '', hora: undefined }), ['Hoy: Leer 21:00', 'Sin día: Disco', 'Sin día: Casa']],
  ['darle día a una de la bandeja', cambio('b', '', { fecha: hoy, hora: '16:00' }), ['Hoy: Casa 14:00', 'Hoy: Disco 16:00', 'Hoy: Leer 21:00']],
  ['volverla rutina', cambio('s', hoy, { dias: [3] }), ['Hoy: Leer 21:00', 'Mañana: Casa 14:00', 'Sin día: Disco']],
  ['marcarla hecha', p => alternar(p, de(p, 's', hoy)), ['Hoy: Leer 21:00', 'Sin día: Disco']],
  ['marcarla hecha y desmarcarla', p => { const q = alternar(p, de(p, 's', hoy)); return alternar(q, de(q, 's', hoy)) }, ['Hoy: Casa 14:00', 'Hoy: Leer 21:00', 'Sin día: Disco']],
  ['dejarla sin hacer', p => marcar(p, de(p, 's', hoy), 'sin-hacer'), ['Hoy: Leer 21:00', 'Sin día: Disco']],
  ['borrarla', p => borrar(p, de(p, 's', hoy), 'dia'), ['Hoy: Leer 21:00', 'Sin día: Disco']],
  ['borrar una rutina solo por hoy', p => borrar(p, de(p, 'r', hoy), 'dia'), ['Hoy: Casa 14:00', 'Mañana: Leer 21:00', 'Sin día: Disco']],
  ['borrar una rutina desde hoy', p => borrar(p, de(p, 'r', hoy), 'siguientes'), ['Hoy: Casa 14:00', 'Sin día: Disco']],
  ['pasarla para mañana', p => pasar(p, de(p, 's', hoy), mañana, '09:00'), ['Hoy: Leer 21:00', 'Mañana: Casa 09:00', 'Sin día: Disco']],
  ['sumar otra', p => crear(p, { titulo: 'Pan', fecha: mañana }), ['Hoy: Casa 14:00', 'Hoy: Leer 21:00', 'Mañana: Pan', 'Sin día: Disco']],
  ['el orden a mano', p => ordenar(p, ['b', 'r', 's']), ['En tu orden: Disco', 'En tu orden: Leer 21:00', 'En tu orden: Casa 14:00']],
  ['borrar una categoría', p => borrarCategoria(p, 'estudio'), ['Hoy: Casa 14:00', 'Hoy: Leer 21:00', 'Sin día: Disco']],
])('lo que cambia en el planner llega al widget: %s', (_, f, ve) => {
  const n = nube([suelta, rutina, sinDia])
  n.enLaApp(f)
  expect(n.ve).toEqual(ve)
})

it('dos cambios de nombre seguidos: queda el último, también si estaba ordenada a mano', () => {
  const n = nube([suelta, rutina, sinDia])
  n.enLaApp(p => ordenar(p, ['b', 's', 'r']))
  n.enLaApp(cambio('s', hoy, { titulo: 'Casa de chinge' }))
  n.enLaApp(cambio('s', hoy, { titulo: 'Casa de chengue' }))
  expect(n.ve).toEqual(['En tu orden: Disco', 'En tu orden: Casa de chengue 14:00', 'En tu orden: Leer 21:00'])
})

it('lo que quedó de ayer se ve en la lista hasta resolverlo', () => {
  const n = nube([{ ...suelta, desde: '2026-12-28' }])
  expect(n.ve).toEqual(['Quedó de ayer: Casa 14:00'])
  n.desdeElWidget(p => completar(p, buscar(p, 's', '2026-12-28')!, ahora))
  expect(n.ve).toEqual([])
})

it('desde la lista: editar cambia lo mismo en el planner', () => {
  const n = nube([suelta, rutina, sinDia])
  const editarla = (id: string, f: string, nuevo: Parameters<typeof reescribir>[2]) => n.desdeElWidget(p => reescribir(p, buscar(p, id, f)!, nuevo, ahora))
  editarla('s', hoy, { titulo: ' Casa de chengue ', fecha: mañana, hora: '15:00' })
  editarla('r', hoy, { titulo: 'Leer un rato', fecha: hoy, hora: '' })
  editarla('b', '', { titulo: 'Disco', fecha: '', hora: '18:00' }) // con hora y sin día es de hoy
  expect(n.ve).toEqual(['Hoy: Disco 18:00', 'Hoy: Leer un rato', 'Mañana: Casa de chengue 15:00'])
  expect(delDia(n.plan, mañana).map(o => o.titulo)).toEqual(['Casa de chengue', 'Leer un rato'])
  expect(n.plan.actividades).toHaveLength(3)
  editarla('s', mañana, { titulo: 'Casa de chengue', fecha: '', hora: '' })
  expect(bandeja(n.plan).map(o => o.titulo)).toEqual(['Casa de chengue'])
  expect(reescribir(n.widget, buscar(n.widget, 's', '')!, { titulo: '  ', fecha: '' })).toEqual([])
})

it('desde la lista: una rutina cambiada solo por hoy también se puede renombrar', () => {
  const n = nube([rutina])
  n.enLaApp(cambio('r', hoy, { titulo: 'Leer el diario' }, 'dia'))
  n.desdeElWidget(p => reescribir(p, buscar(p, 'r', hoy)!, { titulo: 'Leer algo', fecha: hoy, hora: '20:00' }, ahora))
  expect(n.ve).toEqual(['Hoy: Leer algo 20:00'])
  expect(delDia(n.plan, mañana)[0]).toMatchObject({ titulo: 'Leer algo', hora: '20:00' })
})

it.each([['s', hoy], ['r', hoy], ['b', '']])('desde la lista: marcar, deshacer y desmarcar dejan todo como estaba (%s)', (id, f) => {
  const n = nube([suelta, rutina, sinDia]), antes = n.ve
  let previo = n.widget, hechos: Fila[] = []
  n.desdeElWidget(p => { previo = p; return hechos = completar(p, buscar(p, id, f)!, ahora) })
  expect(n.ve).toHaveLength(2)
  expect(hechasHoy(n.widget, ahora).map(o => o.actividad.id)).toEqual([id])
  expect(hechasHoy(n.plan, ahora).map(o => o.actividad.id)).toEqual([id])
  n.desdeElWidget(() => volverAtras(previo, hechos))
  expect(n.ve).toEqual(antes)
  expect(Object.values(n.plan.registros).filter(r => r.estado || r.campos)).toEqual([])
  n.desdeElWidget(p => completar(p, buscar(p, id, f)!, ahora))
  n.desdeElWidget(p => desmarcar(p, buscar(p, id, hoy)!))
  expect(n.ve).toHaveLength(3)
  expect(hechasHoy(n.plan, ahora)).toEqual([])
})

it('marcar algo que ya cambió de nombre no le devuelve el viejo', () => {
  const n = nube([sinDia]), vieja = buscar(n.widget, 'b', '')!
  n.enLaApp(cambio('b', '', { titulo: 'Disco nuevo' }))
  n.desdeElWidget(p => completar(p, buscar(p, vieja.actividad.id, vieja.fecha)!, ahora))
  expect(delDia(n.plan, hoy)[0]).toMatchObject({ titulo: 'Disco nuevo', estado: 'hecha' })
  n.enLaApp(p => borrar(p, de(p, 'b', hoy), 'dia'))
  expect(buscar(n.widget, 'b', '')).toBeUndefined()
})

it.each<[string, string, object | undefined]>([
  ['s', 'hoy 14:00', { fecha: hoy, hora: '14:00' }], ['s', '16:30', { fecha: hoy, hora: '16:30' }], ['s', 'mañana', { fecha: mañana, hora: undefined }],
  ['s', 'el viernes a las 6 de la tarde', { fecha: '2027-01-01', hora: '18:00' }], ['s', '15/1 9:00', { fecha: '2027-01-15', hora: '09:00' }], ['s', '', { fecha: '' }],
  ['s', 'cualquier cosa', undefined], ['s', 'mañana pan', undefined], ['s', 'lunes y jueves', undefined],
  ['r', '21:00', { fecha: hoy, hora: '21:00' }], ['r', 'a las 7 de la mañana', { fecha: hoy, hora: '07:00' }], ['r', '', { fecha: hoy }], ['r', 'mañana', undefined],
  ['b', '', { fecha: '', hora: undefined }], ['b', '18:00', { fecha: hoy, hora: '18:00' }],
])('desde la lista: entiende el “cuándo” escrito (%s: “%s”)', (id, texto, da) => {
  const p = nube([suelta, rutina, sinDia]).widget
  expect(leerCuando(texto, buscar(p, id, id === 'b' ? '' : hoy)!, ahora)).toEqual(da)
})

it('desde la lista: el “cuándo” sugerido se vuelve a leer igual', () => {
  for (const [desde, hora] of [[hoy, '14:00'], [mañana, undefined], ['2027-01-03', '09:30'], ['2026-12-28', '10:00'], ['', undefined]] as const) {
    const o = buscar(nube([{ ...suelta, desde, hora }]).widget, 's', desde)!
    expect(leerCuando(cuandoEscrito(o, ahora), o, ahora)).toEqual({ fecha: desde, hora })
    if (desde >= hoy) expect(leerCuando(`${cuandoEscrito(o, ahora)} `, { ...o, hora: 'otra' }, ahora)).toEqual({ fecha: desde, hora })
  }
})

it('lo que se repite por mes aparece una vez, y lo que quedó de ayer también; lo del año que viene, todavía no', () => {
  const mes = { id: 'm', titulo: 'Alquiler', desde: '2026-01-10', cadaMeses: 1, orden: 1 }, luz = { id: 'l', titulo: 'Luz', desde: '2026-01-28', cadaMeses: 1, orden: 2 }
  const n = nube([mes, luz, { id: 'a', titulo: 'Cumple de Leo', desde: '2020-05-03', cadaMeses: 12, orden: 3 }, { id: 'r', titulo: 'Leer', desde: '2026-12-01', dias: [1], orden: 4 }])
  expect(n.ve).toEqual(['Quedó de ayer: Luz', 'Lunes, 4 de enero: Leer', 'Domingo, 10 de enero: Alquiler', 'Jueves, 28 de enero: Luz'])
  n.desdeElWidget(p => completar(p, buscar(p, 'l', '2026-12-28')!, ahora))
  expect(n.ve).toEqual(['Lunes, 4 de enero: Leer', 'Domingo, 10 de enero: Alquiler', 'Jueves, 28 de enero: Luz'])
  n.desdeElWidget(p => reescribir(p, buscar(p, 'm', '2027-01-10')!, { titulo: 'Alquiler nuevo', fecha: '2027-01-10', hora: '10:00' }, ahora))
  expect(n.plan.actividades.find(a => a.id === 'm')).toMatchObject({ titulo: 'Alquiler nuevo', desde: '2026-01-10', cadaMeses: 1, hora: '10:00' })
})

it('desde la lista: tilda pasos, y si cambiaron en el planner no toca otro', () => {
  const n = nube([{ ...suelta, pasos: [{ texto: 'Pan' }, { texto: 'Leche' }] }, { ...rutina, pasos: [{ texto: 'Mate' }] }])
  const listos = (id: string, f: string) => de(n.plan, id, f).pasos?.map(p => !!p.hecho)
  n.desdeElWidget(p => tildarPaso(p, buscar(p, 's', hoy)!, 1))
  n.desdeElWidget(p => tildarPaso(p, buscar(p, 'r', hoy)!, 0))
  expect([listos('s', hoy), listos('r', hoy), listos('r', mañana)]).toEqual([[false, true], [true], [false]])
  n.enLaApp(cambio('s', hoy, { pasos: [{ texto: 'Yerba' }, { texto: 'Pan' }] }))
  expect(tildarPaso(n.widget, buscar(n.widget, 's', hoy)!, 0, 'Pan')).toEqual([])
})

it('anota lo que se repite y cuenta cómo lo entendió', () => {
  const r = anotar(planDe(filas), ['pagar el alquiler el 10 de cada mes', 'regar cada 3 días'], ahora)
  expect(r.dichos).toEqual(['Pagar el alquiler: todos los meses, el 10', 'Regar: cada 3 días, desde hoy'])
  expect(r.cambios.map(c => c.datos)).toEqual([expect.objectContaining({ desde: '2027-01-10', cadaMeses: 1 }), expect.objectContaining({ desde: hoy, cadaDias: 3 })])
  expect(atender(planDe(filas), 'anotá pagar la luz el último viernes de cada mes', ahora).texto).toBe('Anoté Pagar la luz todos los meses, el último viernes.')
})

it('la hora de una rutina o de otro día se toma como se escribió, aunque hoy ya haya pasado', () => {
  const n = nube([suelta, { ...suelta, id: 'x', desde: mañana }, rutina]), tarde = new Date(2026, 11, 29, 14, 0)
  const lee = (id: string, f: string) => leerCuando('9:00', buscar(n.widget, id, f)!, tarde)?.hora
  expect([lee('r', hoy), lee('x', mañana), lee('s', hoy)]).toEqual(['09:00', '09:00', '21:00'])
})
