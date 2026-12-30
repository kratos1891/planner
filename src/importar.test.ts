import { describe, expect, test } from 'vitest'
import { comidaDe } from './comidas'
import { plannerInicial, semanaDe } from './datos'
import { programada } from './gimnasio'
import { ejercicioDe, guardarPlatos, guardarRutinas, platosDeHojas, platosDeTexto, queComprar, revisarPlatos, revisarRutinas, rutinasDeHojas, rutinasDeTexto } from './importar'
import { leerArchivo, leerTabla } from './leerArchivo'

const corto = (l: string) => { const e = ejercicioDe(l); return e && [e.nombre, `${e.series}x${e.reps}${e.en ?? ''}`, e.peso, e.descanso] }

test('un renglón, escrito de cualquier forma', () => {
  expect(corto('Press de banca 4x8-10 60kg descanso 90s')).toEqual(['Press de banca', '4x8-10', 60, 90])
  expect(corto('3 series de 12 sentadillas')).toEqual(['Sentadillas', '3x12', undefined, undefined])
  expect(corto('1) Remo con barra: 4 series x 10 repeticiones con 40 kg')).toEqual(['Remo con barra', '4x10', 40, undefined])
  expect(corto('- plancha 3 x 40 seg')).toEqual(['Plancha', '3x40seg', undefined, undefined])
  expect(corto('✅ HIP THRUST 4 X 12')).toEqual(['Hip thrust', '4x12', undefined, undefined])
  expect(corto('Curl de bíceps — 3 x 12, 10, 8 (descanso 1:30)')).toEqual(['Curl de bíceps', '3x8-12', undefined, 90])
  expect(corto('Bicicleta 20 min')).toEqual(['Bicicleta', '1x20min', undefined, undefined])
  expect(corto('Vuelos laterales 3x15 60s de descanso')).toEqual(['Vuelos laterales', '3x15', undefined, 60])
  expect(corto('Estocadas 12 reps por pierna')?.[1]).toBe('3x12')
  expect(ejercicioDe('Flexiones 3 series al fallo')).toMatchObject({ nombre: 'Flexiones', series: 3, nota: 'Hasta el fallo' })
  expect(ejercicioDe('Dominadas')).toMatchObject({ nombre: 'Dominadas', supuesto: true })
})
test('lo que no es un ejercicio no se inventa', () => {
  for (const l of ['Hola a todos, hoy les traigo mi rutina favorita de piernas.', '#gym #fitness', 'Seguime para más', 'https://ejemplo.com/3x10', 'Lunes', '2026']) expect(ejercicioDe(l)).toBeUndefined()
})
test('un texto con días', () => {
  const { rutinas, claro } = rutinasDeTexto('Lunes: Empuje\nPress de banca 4x8\nPress militar 3x10\n\nMiércoles - Pierna\nSentadillas 5x5 80kg\nPrensa 3x12')
  expect(claro).toBe(true)
  expect(rutinas.map(r => [r.nombre, r.dias, r.ejercicios.length])).toEqual([['Lunes: Empuje', [1], 2], ['Miércoles - Pierna', [3], 2]])
})
test('una charla larga queda para Groq', () => {
  expect(rutinasDeTexto('Hola gente cómo andan. Bueno, hoy vamos a hacer pecho.\nPrimero calentamos bien los hombros.\nNo se olviden de tomar agua.\nPress de banca 4x8').claro).toBe(false)
})

const hoja = (nombre: string, t: string) => ({ nombre, filas: t.split('\n').map(f => f.split('|').map(c => c.trim())) })
describe('rutinas en una planilla', () => {
  test('una tabla con encabezados y una hoja por día', () => {
    const r = rutinasDeHojas([hoja('Lunes', 'Mi rutina\nEjercicio|Series|Reps|Peso|Descanso|Notas\nPress de banca|4|8-10|60|90|Bajar lento\nFondos|3|12||1:30|'), hoja('Jueves', 'EJERCICIO|SERIES|REPETICIONES\nSentadilla libre|4|45879')])
    expect(r).toHaveLength(2)
    expect(r[0]).toMatchObject({ nombre: 'Mi rutina', dias: [1], ejercicios: [{ nombre: 'Press de banca', series: 4, reps: '8-10', peso: 60, descanso: 90, nota: 'Bajar lento' }, { nombre: 'Fondos', series: 3, reps: '12', descanso: 90 }] })
    expect(r[1]).toMatchObject({ nombre: 'Jueves', dias: [4], ejercicios: [{ nombre: 'Sentadilla libre', series: 4, reps: '8-10' }] })
  })
  test('con una columna de día, y con títulos en el medio', () => {
    expect(rutinasDeHojas([hoja('Hoja1', 'Día|Ejercicio|Series|Reps\nLunes|Press de banca|4|8\n|Aperturas|3|12\nMartes|Sentadillas|4|10')]).map(r => [r.nombre, r.dias, r.ejercicios.length])).toEqual([['Lunes', [1], 2], ['Martes', [2], 1]])
    expect(rutinasDeHojas([hoja('Hoja1', 'DÍA 1 - PECHO\nEjercicio|Series|Reps\nPress de banca|4|8\nDÍA 2 - ESPALDA\nEjercicio|Series|Reps\nDominadas|4|8')]).map(r => r.nombre)).toEqual(['Día 1 - pecho', 'Día 2 - espalda'])
  })
  test('un día por columna, y sin encabezados', () => {
    const r = rutinasDeHojas([hoja('', 'Lunes|Miércoles|Viernes\nPecho|Pierna|Espalda\nPress de banca 4x8|Sentadillas 4x10|Dominadas 3x8\nFondos 3x10|Prensa 3x12|')])
    expect(r.map(x => [x.nombre, x.dias, x.ejercicios.length])).toEqual([['Pecho', [1], 2], ['Pierna', [3], 2], ['Espalda', [5], 1]])
    expect(rutinasDeHojas([hoja('Pierna', 'Sentadillas|4|10\nPrensa|3|12')])[0]).toMatchObject({ nombre: 'Pierna', ejercicios: [{ series: 4, reps: '10' }, { series: 3, reps: '12' }] })
  })
  test('dos tablas al lado', () => {
    const r = rutinasDeHojas([hoja('', 'Lunes|||Martes||\nEjercicio|Series|Reps|Ejercicio|Series|Reps\nPress de banca|4|8|Sentadillas|5|5')])
    expect(r.map(x => [x.nombre, x.ejercicios.map(e => e.nombre)])).toEqual([['Lunes', ['Press de banca']], ['Martes', ['Sentadillas']]])
  })
})

describe('comidas', () => {
  test('qué comprar, sin la cantidad', () => {
    expect(['200 g de harina 0000, tamizada', '2 huevos', '1/2 taza de leche', 'Sal a gusto', '1 cebolla picada', '½ kg de carne', 'un chorrito de aceite de oliva', 'Tomates', '3 dientes de ajo'].map(queComprar)).toEqual(['Harina 0000', 'Huevos', 'Leche', 'Sal', 'Cebolla', 'Carne', 'Aceite de oliva', 'Tomates', 'Ajo'])
  })
  test('una receta escrita', () => {
    const { platos, claro } = platosDeTexto('Receta de tarta de atún\nIngredientes:\n- 2 latas de atún\n- 1 cebolla\nPreparación:\nMezclar todo y al horno 30 minutos.')
    expect(claro).toBe(true)
    expect(platos[0]).toMatchObject({ nombre: 'Tarta de atún', ingredientes: ['Atún', 'Cebolla'] })
    expect(platos[0].preparacion).toContain('2 latas de atún')
    expect(platos[0].preparacion).toContain('Mezclar todo')
  })
  test('un menú en planilla, con los días arriba o al costado', () => {
    const uno = platosDeHojas([hoja('', '|Lunes|Martes\nAlmuerzo|Tarta|Guiso\nCena|Sopa|')]), dos = platosDeHojas([hoja('', 'Día|Almuerzo|Cena\nLunes|Tarta|Sopa\nMartes|Guiso|')])
    const que = (ps: typeof uno) => ps.map(p => `${p.dia} ${p.momento} ${p.nombre}`).sort()
    expect(que(uno)).toEqual(['1 almuerzo Tarta', '1 cena Sopa', '2 almuerzo Guiso'])
    expect(que(dos)).toEqual(que(uno))
  })
  test('una lista de platos y un menú escrito', () => {
    expect(platosDeHojas([hoja('', 'Plato|Ingredientes\nTortilla|Papa, Huevos')])).toEqual([{ nombre: 'Tortilla', ingredientes: ['Papa', 'Huevos'] }])
    expect(platosDeTexto('Lunes\nAlmuerzo: tarta de verdura\nCena: sopa\nMartes\nAlmuerzo: guiso').platos.map(p => [p.dia, p.momento, p.nombre])).toEqual([[1, 'almuerzo', 'Tarta de verdura'], [1, 'cena', 'Sopa'], [2, 'almuerzo', 'Guiso']])
  })
})

test('lo que manda Groq se revisa igual', () => {
  expect(revisarRutinas([{ nombre: 'A', dias: [1, 9, 'x'], ejercicios: [{ nombre: 'Prensa', series: 900, reps: '10', en: null, peso: -4, descanso: null, nota: null }, { nombre: '' }, null] }, { ejercicios: [] }, 4])).toEqual([{ nombre: 'A', dias: [1], ejercicios: [{ nombre: 'Prensa', series: 3, reps: '10' }] }])
  expect(revisarRutinas([{ nombre: 'B', ejercicios: [{ nombre: 'Circuito de abdominales', reps: null, en: 'min', nota: '10 minutos' }] }])[0].ejercicios[0]).toEqual({ nombre: 'Circuito de abdominales', series: 1, reps: '10', en: 'min', nota: '10 minutos' })
  expect(revisarRutinas('nada')).toEqual([])
  expect(revisarPlatos([{ nombre: 'Sopa', ingredientes: ['Agua', 3, ''], preparacion: null, momento: 'brunch', dia: 12 }, {}, null])).toEqual([{ nombre: 'Sopa', ingredientes: ['Agua'] }])
})

test('guardar suma y no pisa', () => {
  const p = guardarRutinas(plannerInicial, [{ nombre: 'Pierna', dias: [3], ejercicios: [{ nombre: 'Prensa', series: 3, reps: '10', supuesto: true }] }], '2026-12-30', 'https://ejemplo.com/v')
  expect(p.rutinas[0]).toMatchObject({ nombre: 'Pierna', enlace: 'https://ejemplo.com/v', ejercicios: [{ nombre: 'Prensa', series: 3, reps: '10' }] })
  expect(p.rutinas[0].ejercicios[0]).not.toHaveProperty('supuesto')
  expect(programada(p, p.rutinas[0].id, '2026-12-30')?.dias).toEqual([3])
  const semana = semanaDe('2026-12-30'), q = guardarPlatos(plannerInicial, [{ nombre: 'Tarta', ingredientes: ['Huevos'], momento: 'cena', dia: 5 }, { nombre: 'tarta', ingredientes: [] }], semana)
  expect(q.platos).toHaveLength(1)
  expect(comidaDe(q, semana.find(f => new Date(`${f}T12:00`).getDay() === 5)!, 'cena')).toEqual({ texto: 'Tarta', plato: q.platos[0].id })
})

// ---- Archivos ----

/** Un zip mínimo, comprimido como lo hace Excel. */
async function zip(archivos: Record<string, string>): Promise<ArrayBuffer> {
  const partes: Uint8Array[] = [], indice: Uint8Array[] = []
  let lugar = 0
  for (const [nombre, texto] of Object.entries(archivos)) {
    const n = new TextEncoder().encode(nombre), d = new Uint8Array(await new Response(new Blob([texto]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
    const local = new DataView(new ArrayBuffer(30)), central = new DataView(new ArrayBuffer(46))
    local.setUint32(0, 0x04034b50, true); local.setUint16(8, 8, true); local.setUint32(18, d.length, true); local.setUint16(26, n.length, true)
    central.setUint32(0, 0x02014b50, true); central.setUint16(10, 8, true); central.setUint32(20, d.length, true); central.setUint16(28, n.length, true); central.setUint32(42, lugar, true)
    partes.push(new Uint8Array(local.buffer), n, d); indice.push(new Uint8Array(central.buffer), n)
    lugar += 30 + n.length + d.length
  }
  const fin = new DataView(new ArrayBuffer(22))
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(10, Object.keys(archivos).length, true); fin.setUint32(16, lugar, true)
  return new Blob([...partes, ...indice, new Uint8Array(fin.buffer)] as BlobPart[]).arrayBuffer()
}
test('un Excel de verdad por dentro', async () => {
  const { hojas } = await leerArchivo('rutina.xlsx', await zip({
    'xl/workbook.xml': '<workbook><sheets><sheet name="Lunes &amp; más" sheetId="1" r:id="rId1"/><sheet name="Oculta" state="hidden" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/sharedStrings.xml': '<sst><si><t>Ejercicio</t></si><si><r><t xml:space="preserve">Press </t></r><r><t>de banca</t></r></si></sst>',
    'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Reps</t></is></c></row><row r="2"/><row r="3"><c r="A3" t="s"><v>1</v></c><c r="B3" s="1"/><c r="C3"><v>10</v></c></row></sheetData></worksheet>',
  }))
  expect(hojas).toEqual([{ nombre: 'Lunes & más', filas: [['Ejercicio', '', 'Reps'], [], ['Press de banca', '', '10']] }])
})
test('un Word, con una tabla', async () => {
  const p = (t: string) => `<w:p><w:r><w:t>${t}</w:t></w:r></w:p>`
  expect((await leerArchivo('r.docx', await zip({ 'word/document.xml': `<w:document>${p('Lunes')}<w:tbl><w:tr><w:tc>${p('Prensa')}</w:tc><w:tc>${p('3x10')}</w:tc></w:tr></w:tbl></w:document>` }))).texto).toBe('Lunes\nPrensa\t3x10')
})
test('los que no se pueden leer dicen por qué', async () => {
  const con = (...b: number[]) => leerArchivo('x', new Uint8Array(b).buffer)
  await expect(con(0xd0, 0xcf, 0x11, 0xe0)).rejects.toThrow('viejo')
  await expect(con(0x25, 0x50, 0x44, 0x46)).rejects.toThrow('pdf')
  await expect(con(0x50, 0x4b, 3, 4)).rejects.toThrow('roto')
})
test('csv con comillas, punto y coma y tildes de Excel', async () => {
  expect(leerTabla('a;"b;c"\r\n"d ""x""";e')).toEqual([['a', 'b;c'], ['d "x"', 'e']])
  expect((await leerArchivo('r.csv', new Uint8Array([0x44, 0xed, 0x61, 0x3b, 0x31]).buffer)).hojas![0].filas).toEqual([['Día', '1']])
})
