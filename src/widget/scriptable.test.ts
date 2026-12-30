import { afterAll, beforeEach, expect, test, vi } from 'vitest'

// Scriptable de mentira. Es estricto donde el de verdad sorprende: leer un archivo que no existe da null, sin avisar.
// Con lo demás acepta cualquier cosa, y anota los textos que se verían.
let archivos: Record<string, string>, vistos: string[], presentada: number, google: () => string, tareas: () => string

const pieza = (): any => new Proxy(function () { /* nada */ }, { // eslint-disable-line @typescript-eslint/no-explicit-any
  get: (_, p) => {
    if (p === 'then') return // no es una promesa
    if (p === 'addText' || p === 'addButton') return (...t: string[]) => { vistos.push(...t.filter(Boolean)); return pieza() }
    if (p === 'present') return async () => { presentada++ }
    return () => pieza()
  },
  set: () => true,
  construct: () => pieza(),
})
class Pedido {
  response?: { statusCode: number }
  constructor(readonly url: string) {}
  async loadString() {
    const texto = (this.url.includes('/calendario') ? google : tareas)()
    this.response = { statusCode: 200 }
    return texto
  }
}
for (const n of ['ListWidget', 'Font', 'Color', 'LinearGradient', 'Point', 'SFSymbol', 'Size', 'UITable', 'UITableRow', 'Alert', 'Script', 'App']) vi.stubGlobal(n, pieza())
vi.stubGlobal('Request', Pedido)
vi.stubGlobal('Timer', { schedule: () => { /* acá nada tarda */ } })
vi.stubGlobal('URLScheme', { forRunningScript: () => 'scriptable:///run/Planner' })
vi.stubGlobal('FileManager', { local: () => ({
  libraryDirectory: () => '/l', joinPath: (a: string, b: string) => `${a}/${b}`,
  fileExists: (a: string) => a in archivos, readString: (a: string) => archivos[a] ?? null, writeString: (a: string, t: string) => { archivos[a] = t },
}) })
vi.stubGlobal('args', { queryParameters: {}, widgetParameter: null })
afterAll(() => vi.unstubAllGlobals())

const { correr } = await import('./scriptable')
const caer = () => { throw new Error('sin conexión') }
const enWidget = async (widgetFamily: string) => { vi.stubGlobal('config', { runsInWidget: true, widgetFamily }); await correr(conexion, false) }
const enLista = async () => { vi.stubGlobal('config', {}); await correr(conexion, false) }
const conexion = { nube: 'https://nube', publica: 'p', clave: 'c' }

beforeEach(() => {
  archivos = {}
  vistos = []
  presentada = 0
  google = () => '{"calendarios":[]}'
  tareas = () => JSON.stringify([{ clave: 'actividad|a', datos: { id: 'a', titulo: 'Pagar la luz', desde: '', orden: 0 } }])
})

test.each(['small', 'medium', 'large', 'accessoryRectangular', 'accessoryInline'])('la primera vez, sin nada guardado, el widget %s muestra las tareas', async tamaño => {
  await enWidget(tamaño)
  expect(vistos.join()).toContain('Pagar la luz')
})
test('la primera vez, sin nada guardado, la lista muestra las tareas', async () => {
  await enLista()
  expect([presentada, vistos.includes('Pagar la luz')]).toEqual([1, true])
})
test('la primera vez y sin internet, avisa en vez de fallar', async () => {
  tareas = google = caer
  await enWidget('medium')
  expect(vistos).toContain('Sin conexión')
  await enLista()
  expect(vistos).toContain('Sin conexión. Esto es lo último que se bajó.')
})

test.each<[string, () => string]>([['no responde', caer], ['da error', () => '{"error":"pedido"}'], ['manda otra cosa', () => '<html>'], ['manda null', () => 'null'], ['manda algo roto', () => '{"calendarios":[null]}']])(
  'si lo de Google %s, las tareas se ven igual', async (_, responde) => {
    google = responde
    await enWidget('medium')
    await enLista()
    expect(vistos.filter(t => t.startsWith('Pagar la luz')).length).toBe(2)
  })
test.each(['', '{"cuando":', 'null'])('un archivo guardado que quedó en %j no frena nada', async roto => {
  archivos = { '/l/planner-datos.json': roto, '/l/planner-google.json': roto }
  await enWidget('medium')
  await enLista()
  expect(vistos.filter(t => t.startsWith('Pagar la luz')).length).toBe(2)
})

// Hablarle: lo que no dice cuándo se muestra antes de anotarlo
const hablar = async (dicho: string, contesta: { boton: number; texto?: string }) => {
  const avisos: string[] = [], pedidos: unknown[] = []
  vi.stubGlobal('Dictation', { start: async () => dicho })
  vi.stubGlobal('Alert', class {
    textos: string[] = []
    title = ''
    addTextField(_: string, t = '') { this.textos.push(t) }
    addAction() { /* nada */ }
    addDestructiveAction() { /* nada */ }
    addCancelAction() { /* nada */ }
    async presentAlert() { avisos.push(this.title, ...this.textos); return contesta.boton }
    textFieldValue(i: number) { return contesta.texto ?? this.textos[i] }
  })
  vi.stubGlobal('Request', class extends Pedido {
    body = ''
    async loadString() { if (this.url.endsWith('widget_guardar')) pedidos.push(...JSON.parse(this.body).p_cambios); return super.loadString() }
  })
  vi.stubGlobal('args', { queryParameters: { accion: 'hablar' }, widgetParameter: null })
  vi.stubGlobal('config', {})
  try { await correr(conexion, false) } finally {
    vi.stubGlobal('Alert', pieza()); vi.stubGlobal('Request', Pedido); vi.stubGlobal('args', { queryParameters: {}, widgetParameter: null })
  }
  return { avisos, guardado: pedidos.map(p => (p as { datos?: { titulo?: string } }).datos?.titulo) }
}
test('lo dictado sin día ni hora se confirma, y se puede corregir', async () => {
  expect(await hablar('yo no veo', { boton: 0, texto: 'comprar pan mañana' })).toEqual({ avisos: ['¿Lo anoto así?', 'yo no veo'], guardado: ['Comprar pan'] })
})
test('si contesta que no, no se anota', async () => {
  expect((await hablar('yo no veo', { boton: -1 })).guardado).toEqual([])
})
test('lo que dice cuándo se anota sin preguntar', async () => {
  expect(await hablar('dentista mañana a las 5', { boton: -1 })).toEqual({ avisos: [], guardado: ['Dentista'] })
})
