// La lista que se abre al tocar el widget. Es una página dentro de Scriptable (ver `ver` en scriptable.ts):
// habla sola con la nube, y a Scriptable solo le pide el dictado.
import { anotar, buscar, completar, cuandoEs, desmarcar, grupos, hechasHoy, planDe, reescribir, volverAtras, type Fila } from './lista'
import { conectar, explicar, type Arranque, type Aviso } from './nube'
import { clave, sumarDias, textoDias, type Ocurrencia, type Planner } from '../datos'

const inicio = (window as unknown as { arranque: Arranque }).arranque
const { traer, guardar } = conectar(inicio, async (url, headers, body) => {
  const corte = new AbortController(), reloj = setTimeout(() => corte.abort(), 15_000)
  try {
    const r = await fetch(url, { method: 'POST', headers, body, signal: corte.signal })
    return { estado: r.status, texto: await r.text() }
  } finally { clearTimeout(reloj) }
})

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const lista = $('lista'), estado = $('estado'), aviso = $('aviso'), nueva = $<HTMLFormElement>('nueva')
const escrito = nueva.elements.namedItem('texto') as HTMLInputElement, guardarNueva = nueva.querySelector('button')!

let plan: Planner = planDe(inicio.filas)
let conocido = JSON.stringify(inicio.filas)
let cargo = inicio.filas.length > 0
let abierta = inicio.abierta ? `${inicio.abierta.id}|${inicio.abierta.fecha}` : ''
let recien = '', ocupado = 0, reloj = 0
const tachadas = new Set<string>()
const llave = (o: Ocurrencia) => `${o.actividad.id}|${o.fecha}`

function crear<K extends keyof HTMLElementTagNameMap>(tipo: K, datos: Partial<HTMLElementTagNameMap[K]> = {}, ...hijos: (Node | string)[]) {
  const e = document.createElement(tipo)
  Object.assign(e, datos)
  e.append(...hijos)
  return e
}
const boton = (texto: string, clase: string, tocar: () => void) => {
  const b = crear('button', { type: 'button', className: clase }, texto)
  b.addEventListener('click', tocar)
  return b
}

function avisar(texto: string, accion?: { texto: string; hacer: () => void }) {
  clearTimeout(reloj)
  aviso.replaceChildren(crear('span', {}, texto), ...(accion ? [boton(accion.texto, '', () => { aviso.hidden = true; accion.hacer() })] : []))
  aviso.hidden = false
  reloj = window.setTimeout(() => { aviso.hidden = true }, accion ? 9000 : 6000)
}

/** Lee lo último, le aplica el cambio y lo guarda: así no pisa lo que se tocó mientras tanto desde el planner. */
async function cambiar(cambio: (p: Planner) => Fila[]) {
  try {
    const { filas, plan: antes } = await traer()
    const hechos = cambio(antes)
    await guardar(hechos)
    const nuevas = [...filas.filter(f => !hechos.some(h => h.clave === f.clave)), ...hechos]
    plan = planDe(nuevas)
    conocido = JSON.stringify(nuevas)
    estado.textContent = 'Guardado'
    return { antes, hechos }
  } catch (e) { avisar(explicar(e)) }
}
// De a uno: dos toques seguidos no se pisan
let turno: Promise<unknown> = Promise.resolve()
function hacer(cambio: (p: Planner) => Fila[]) {
  ocupado++
  const r = turno.then(() => cambiar(cambio)).finally(() => { ocupado-- })
  turno = r
  return r
}
const sobre = (o: Ocurrencia, cambio: (p: Planner, actual: Ocurrencia) => Fila[]) => (p: Planner) => {
  const actual = buscar(p, o.actividad.id, o.fecha)
  return actual ? cambio(p, actual) : []
}

async function actualizar() {
  if (ocupado || document.hidden) return
  if (!cargo) estado.textContent = 'Cargando…'
  try {
    const { filas, plan: p } = await traer()
    if (ocupado) return
    cargo = true
    const texto = JSON.stringify(filas)
    estado.textContent = 'Al día'
    // Con el editor abierto no se redibuja: se perdería lo que está escribiendo
    if (texto === conocido || lista.querySelector('.editar')) return
    conocido = texto
    plan = p
    dibujar()
  } catch (e) {
    estado.textContent = (e as Error).message === 'anulada' ? 'Desconectado' : 'Sin conexión: esto es lo último que se bajó'
    if ((e as Error).message === 'anulada') avisar(explicar(e))
  }
}

async function marcar(o: Ocurrencia) {
  const k = llave(o)
  if (tachadas.has(k)) return
  if (o.estado === 'hecha') { if (await hacer(sobre(o, desmarcar))) dibujar(); return }
  tachadas.add(k)
  dibujar()
  const [r] = await Promise.all([hacer(sobre(o, (p, x) => completar(p, x))), new Promise(ok => setTimeout(ok, 450))])
  tachadas.delete(k)
  dibujar()
  if (r && !r.hechos.length) avisar('Esa tarea cambió en el planner. Ya la actualicé.')
  else if (r) avisar(`Hecha: ${o.titulo}`, { texto: 'Deshacer', hacer: () => void hacer(() => volverAtras(r.antes, r.hechos)).then(dibujar) })
}

function editor(o: Ocurrencia) {
  const rutina = o.actividad.dias, hoy = clave(new Date())
  const titulo = crear('input', { name: 'titulo', value: o.titulo, autocomplete: 'off', enterKeyHint: 'done' })
  const fecha = crear('input', { name: 'fecha', type: 'date', value: o.fecha })
  const hora = crear('input', { name: 'hora', type: 'time', value: o.hora ?? '' })
  const listo = crear('button', { className: 'fuerte' }, 'Guardar')
  const f = crear('form', { className: 'editar' },
    crear('label', {}, 'Nombre', titulo),
    rutina ? crear('label', {}, 'Hora', hora) : crear('div', { className: 'dos' }, crear('label', {}, 'Día', fecha), crear('label', {}, 'Hora', hora)),
    crear('div', { className: 'botones' },
      ...(rutina ? [] : [
        boton('Hoy', 'suave chico', () => { fecha.value = hoy }),
        boton('Mañana', 'suave chico', () => { fecha.value = sumarDias(hoy, 1) }),
        boton('Sin día', 'suave chico', () => { fecha.value = ''; hora.value = '' }),
      ]),
      ...(rutina ? [boton('Sin hora', 'suave chico', () => { hora.value = '' })] : [])),
    ...(rutina ? [crear('p', { className: 'nota' }, `Se repite ${textoDias(rutina)}. El cambio vale para todos sus días.`)] : []),
    crear('div', { className: 'botones' }, listo, boton('Cancelar', 'suave', () => { abierta = ''; dibujar() })),
  )
  f.addEventListener('submit', async e => {
    e.preventDefault()
    if (!titulo.value.trim()) return titulo.focus()
    listo.disabled = true
    listo.textContent = 'Guardando…'
    const datos = { titulo: titulo.value, fecha: fecha.value, hora: hora.value }
    const r = await hacer(sobre(o, (p, x) => reescribir(p, x, datos)))
    listo.disabled = false
    listo.textContent = 'Guardar'
    if (!r) return
    abierta = ''
    recien = o.actividad.id
    dibujar()
    avisar(r.hechos.length ? 'Guardado, también en el planner.' : 'No había nada para cambiar.')
  })
  return f
}

const tilde = () => {
  const i = crear('i')
  i.innerHTML = '<svg viewBox="0 0 24 24"><path d="m5 13 4.5 4.5L19 7"/></svg>'
  return i
}

function fila(o: Ocurrencia, conDia: boolean) {
  const k = llave(o), hecha = o.estado === 'hecha' || tachadas.has(k), categoria = plan.categorias.find(c => c.id === o.categoria)
  const marca = boton('', 'marca', () => void marcar(o))
  marca.setAttribute('aria-label', `${hecha ? 'Desmarcar' : 'Marcar como hecha'}: ${o.titulo}`)
  marca.append(tilde())
  marca.style.setProperty('--c', categoria?.color ?? '#8aa2ff')
  const debajo = [o.prioridad === 'alta' && 'Importante', categoria?.nombre, o.actividad.dias && `se repite ${textoDias(o.actividad.dias)}`].filter(Boolean).join(' · ')
  const nombre = boton('', 'nombre', () => { abierta = abierta === k ? '' : k; recien = ''; dibujar() })
  nombre.append(crear('b', {}, o.titulo), ...(debajo ? [crear('small', {}, debajo)] : []))
  nombre.setAttribute('aria-expanded', String(abierta === k))
  const cuando = conDia ? cuandoEs(o) : o.hora ?? ''
  const li = crear('li', { className: [hecha && 'hecha', recien === o.actividad.id && 'recien'].filter(Boolean).join(' ') },
    crear('div', { className: 'fila' }, marca, nombre, ...(cuando ? [crear('span', { className: 'cuando' }, cuando)] : [])))
  if (abierta === k && !hecha) li.append(editor(o))
  return li
}

function dibujar() {
  const armados = grupos(plan), hechas = hechasHoy(plan)
  const seccion = (titulo: string, ocurrencias: Ocurrencia[], conDia = false) =>
    [crear('h2', {}, titulo), crear('ul', {}, ...ocurrencias.map(o => fila(o, conDia)))]
  lista.replaceChildren(
    ...(armados.length ? armados.flatMap(g => seccion(g.titulo, g.lista, g.titulo === 'En tu orden'))
      : [crear('p', { className: 'vacio' }, cargo ? 'No queda nada pendiente.' : 'Cargando tus tareas…')]),
    ...(hechas.length ? seccion(`Hechas hoy (${hechas.length})`, hechas) : []),
  )
  lista.querySelector('.editar, .recien')?.scrollIntoView({ block: 'nearest' })
}

nueva.addEventListener('submit', async e => {
  e.preventDefault()
  const texto = escrito.value.trim()
  if (!texto || guardarNueva.disabled) return
  guardarNueva.disabled = true
  let dicho = ''
  const r = await hacer(p => {
    const a = anotar(p, [texto])
    dicho = a.dichos[0] ?? ''
    recien = a.cambios[0]?.clave.split('|')[1] ?? ''
    return a.cambios
  })
  guardarNueva.disabled = false
  if (!r) return // sin conexión: lo escrito se conserva
  if (!dicho) return avisar('Falta decir qué querés hacer.')
  escrito.value = ''
  guardarNueva.hidden = true
  dibujar()
  avisar(dicho)
})
escrito.addEventListener('input', () => { guardarNueva.hidden = !escrito.value.trim() })

/** Lo que respondió el dictado, que lo resuelve Scriptable. */
function mostrar(a: Aviso) {
  if (a.escrito) { escrito.value = a.escrito; guardarNueva.hidden = false }
  recien = a.nueva ?? ''
  dibujar()
  const id = a.nueva
  avisar(a.texto, id ? { texto: 'Corregir', hacer: () => {
    const o = grupos(plan).flatMap(g => g.lista).find(x => x.actividad.id === id)
    if (o) { abierta = llave(o); dibujar() }
  } } : undefined)
}

// El puente con Scriptable: espera un pedido, lo atiende y vuelve a esperar
let oyente: ((pedido: string) => void) | undefined
const pedir = (pedido: string) => { const f = oyente; oyente = undefined; f?.(pedido); return !!f }
Object.assign(window, { planner: {
  esperar: (f: (pedido: string) => void) => { oyente = f },
  aviso: (a: Aviso) => { void actualizar().then(() => mostrar(a)) },
} })
$('hablar').addEventListener('click', () => {
  if (pedir('hablar')) return
  escrito.focus()
  avisar('Tocá el micrófono del teclado y decí la tarea.')
})

// Al irse se le avisa a Scriptable, que es quien hace redibujar el widget
const abierto = Date.now()
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) void actualizar()
  else if (Date.now() - abierto > 1500) pedir('salio')
})
setInterval(() => void actualizar(), 20_000)

dibujar()
if (inicio.aviso) mostrar(inicio.aviso)
void actualizar()
