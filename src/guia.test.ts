import { expect, it } from 'vitest'
import { edicion, pasosDe, temas } from './guia'
import { cambiarApartado } from './apartados'
import { plannerInicial, vistas } from './datos'

// Estos controles corren antes de publicar: si algo de la app quedó sin explicar en el tutorial, no se publica.
const app = import.meta.glob<string>(['./**/*.{ts,tsx}', '!./**/*.test.ts'], { query: '?raw', import: 'default', eager: true })
const afuera = import.meta.glob<string>(['../supabase/functions/**/*.ts', '../public/*.js', '../index.html'], { query: '?raw', import: 'default', eager: true })
// Se lee del texto: importar la pantalla arrastra la conexión, que necesita un navegador
const secciones = [.../const secciones = \[(.+?)\]/.exec(app['./PantallaPerfil.tsx'])![1].matchAll(/'(.+?)'/g)].map(m => m[1])
const pasos = temas.flatMap(t => t.pasos)
const titulos = pasos.map(p => p.titulo)

/** Cada pantalla o pieza de la app, y el paso que la explica. `null`: no hay nada que explicar. */
const piezas: Record<string, string | null> = {
  App: null, main: null, iconos: null, Rescate: null, Ilustracion: null, Entrada: null, Avatar: null, Actualizacion: 'Cloudflare: la página',
  Navegacion: 'El menú', BarraMovil: 'El menú', Ayuda: 'Volver a esta ayuda', Recorrido: 'Este es tu planner',
  Buscar: 'Buscar', CargaRapida: 'Agregar algo', Editor: 'Escribir con atajos', Repetir: 'Que se repita', Pasos: 'Notas y pasos',
  Hoy: 'Tu día', Fila: 'Tu día', Tarjeta: 'Tu día', Temporizador: 'Enfocarte', BloquesDeHoy: 'Tus horarios', Evento: 'Tus eventos de Google', AjustesGoogle: 'Google Calendar: ver tus eventos', Costado: 'Hábitos', TambienHoy: 'También hoy', Pregunta: 'Cerrar el día',
  Semana: 'Acomodar arrastrando', Vistas: 'Filtros', Bandeja: 'Anotar sin pensar', Calendario: 'El mes', Progreso: 'Tu semana en números',
  Asistente: 'Hablarle', Preguntar: 'Hablarle', AjustesVoz: 'Voz y respuestas',
  AjustesAvisos: 'Activarlos', ElegirAvisos: 'Cuánto antes',
  PantallaPerfil: 'Vos', EncuadrarFoto: 'Vos', Aspecto: 'Aspecto', Categorias: 'Categorías', Cuenta: 'Tu cuenta', FormClave: 'Tu cuenta', Copias: 'Recuperar algo borrado', SegundoPaso: 'App de códigos: el segundo paso', AjustesWidget: 'Widget del iPhone', EnElTelefono: 'Widget del iPhone', AjustesAndroid: 'KWGT: el widget de Android', AjustesSiri: 'Siri: pedirle sin abrirlo', OrdenWidget: 'Ordenar el widget',
  Apartados: 'Armar tu menú', Propio: 'Crear un apartado', Interruptor: null, Consejos: 'Recomendaciones',
  Dormir: 'Tus noches', Noche: 'Anotar una noche', Despertador: 'A qué hora despertarte', AjustesAlarma: 'Atajos: la alarma del iPhone',
  Gimnasio: 'Tus rutinas', EditorRutina: 'Tus rutinas', Entrenar: 'Entrenar', Comidas: 'Planear la semana', ElegirComida: 'Planear la semana', Lista: 'Las compras',
  Salud: 'Cómo estás hoy', DatosSalud: 'Tus datos y tu objetivo', Linea: 'Cómo venís', Importar: 'Cargar una rutina',
}

/** Cada servicio externo que usa la app, y cómo empieza el título del paso que dice qué es y por qué está. */
const servicios: Record<string, string> = {
  'afgxyxxnobldqaxcesei.supabase.co': 'Supabase', 'api.groq.com': 'Groq', 'console.groq.com': 'Groq', 'api.open-meteo.com': 'Open-Meteo',
  'api.pwnedpasswords.com': 'Have I Been Pwned', 'calendar.google.com': 'Google Calendar', 'apps.apple.com': 'Scriptable', 'play.google.com': 'KWGT', 'kratos1891.github.io': 'GitHub', 'midailyplanner.pages.dev': 'Cloudflare', '127.0.0.1': 'Voice Studio', localhost: 'Voice Studio',
  'www.youtube.com': 'YouTube, TikTok y Google Drive', 'www.tiktok.com': 'YouTube, TikTok y Google Drive', 'docs.google.com': 'YouTube, TikTok y Google Drive',
  ...Object.fromEntries(['pmc.ncbi.nlm.nih.gov', 'medlineplus.gov', 'www.qxmd.com', 'www.ocu.org', 'www.who.int', 'nutritionsource.hsph.harvard.edu', 'www.comunidad.madrid', 'www.paho.org', 'www.fda.gov', 'aprendemosjuntos.bbva.com', 'www.ted.com', 'www.consumer.es', 'www.unav.edu'].map(h => [h, 'Guías de salud'])),
  'www.cdc.gov': 'Guías de salud', 'odphp.health.gov': 'Guías de salud', 'pubmed.ncbi.nlm.nih.gov': 'Guías de salud', 'www.gub.uy': 'Guías de salud',
}
const noSonServicios = ['meet.google.com', 'www.w3.org'] // ejemplo en un campo y formato de los dibujos

it('cada pantalla y pieza de la app tiene su paso', () => {
  const archivos = Object.keys(app).filter(f => f.endsWith('.tsx')).map(f => f.replace(/^.*\/|\.tsx$/g, ''))
  expect(archivos.filter(f => !(f in piezas)), 'Pieza nueva sin explicar: sumá su paso en guia.ts y anotala en piezas').toEqual([])
  expect(Object.keys(piezas).filter(f => !archivos.includes(f)), 'Pieza que ya no existe').toEqual([])
  expect(Object.values(piezas).filter(t => t && !titulos.includes(t)), 'Paso que ya no existe').toEqual([])
})

it('cada servicio externo está explicado, con su porqué', () => {
  const usados = new Set(Object.values({ ...app, ...afuera }).flatMap(t => [...t.matchAll(/https?:\/\/([a-z0-9][a-z0-9.-]*)/gi)].map(m => m[1])))
  expect([...usados].filter(h => !(h in servicios) && !noSonServicios.includes(h)), 'Servicio nuevo sin explicar en el tema “externos”').toEqual([])
  const externos = temas.find(t => t.id === 'externos')!.pasos
  for (const s of new Set([...Object.values(servicios), 'Google', 'Brevo', 'Atajos'])) // estos no los llama la página
    expect(externos.find(p => p.titulo.startsWith(`${s}:`))?.porque, `Falta explicar ${s} y por qué se usa`).toBeTruthy()
  expect(externos.filter(p => !p.porque).map(p => p.titulo)).toEqual([])
})

it('cada pantalla y cada sección del perfil aparece en el recorrido, en PC y en celular', () => {
  for (const movil of [false, true]) {
    const p = pasosDe(movil)
    expect(vistas.filter(v => !p.some(x => x.vista === v))).toEqual([])
    expect(secciones.filter(s => !(movil && s === 'categorías') && !p.some(x => x.seccion === s))).toEqual([])
  }
})

it('lo que el tutorial señala existe, y todo lo marcado se explica', () => {
  const codigo = Object.entries(app).filter(([f]) => f !== './guia.ts').map(([, t]) => t).join('\n')
  const señalados = new Set(pasos.flatMap(p => p.en ?? []).flatMap(s => s.match(/data-guia="([^"]+)"/)?.[1] ?? []))
  const marcados = new Set([...codigo.matchAll(/data-guia=(?:"([^"]+)"|\{([^}]+)\})/g)].flatMap(m => m[1] ?? [...m[2].matchAll(/'([^']+)'/g)].map(x => x[1])))
  expect([...señalados].filter(m => !marcados.has(m)), 'El tutorial señala algo que ya no está').toEqual([])
  expect([...marcados].filter(m => !señalados.has(m)), 'Marcado en la app pero sin paso').toEqual([])
  expect(new Set(pasos.map(p => `${p.titulo}|${p.solo ?? ''}`)).size, 'Títulos repetidos').toBe(pasos.length)
})

it('“lo nuevo” muestra solo lo que se sumó después de lo que ya vio', () => {
  expect(pasosDe(false, 'nuevo', edicion)).toEqual([])
  const nuevos = pasosDe(false, 'nuevo', edicion - 1)
  expect(nuevos.length).toBeGreaterThan(0)
  expect(nuevos.every(p => p.desde === edicion)).toBe(true)
})

it('en Android no se manda a nadie a Scriptable, Siri ni Atajos, y en el iPhone no se habla de KWGT', () => {
  const de = (tel: 'iphone' | 'android') => pasosDe(true, undefined, 0, undefined, tel).map(p => p.titulo).join('\n')
  expect(de('android')).not.toMatch(/Scriptable|Siri|Atajos|iPhone/)
  expect(de('android')).toMatch(/KWGT/)
  expect(de('iphone')).not.toMatch(/KWGT|Android/)
  expect(de('iphone')).toMatch(/Scriptable/)
})

it('de un apartado escondido no se cuenta nada', () => {
  const p = cambiarApartado(plannerInicial, 'sueño', { oculto: true })
  expect(pasosDe(false, undefined, 0, p).filter(x => x.vista === 'sueño')).toEqual([])
  expect(pasosDe(false, 'gimnasio', 0, p).length).toBeGreaterThan(0)
})
