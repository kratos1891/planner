import { useEffect } from 'react'
import { supabaseUrl } from './config'
import type { Ocurrencia, Planner } from './datos'
import { filaDeEnlace } from './enlaces'
import { paqueteDe } from './paquete'

// La app de Android (android/) muestra esta misma página y hace lo que una página no puede: el widget, la alarma y los
// avisos. Se hablan por `PlannerAndroid`, que Android pone solo en la dirección del planner. En un navegador no existe.

/** Lo que contesta la app: qué puede hacer con los permisos que tiene. */
export type EstadoApp = {
  version: number
  llave: boolean // ya tiene con qué preguntar por los pendientes
  avisos: 'activos' | 'apagados' | 'bloqueados'
  alarma: 'lista' | 'sin-permiso' | 'sin-pantalla' // sin-pantalla: suena, pero no se abre sola con el teléfono bloqueado
  widget: boolean // hay uno puesto
}
type Puente = { postMessage: (t: string) => void; onmessage: ((e: { data: string }) => void) | null }

const puente = (globalThis as { PlannerAndroid?: Puente }).PlannerAndroid
export const enApp = !!puente
/** Adónde vuelve Google: abre la app. Tiene que estar en las Redirect URLs de Supabase. */
export const vueltaApp = 'dev.pages.midailyplanner://entrar'

let numero = 0
const esperan = new Map<number, (valor: unknown) => void>()
type Oido = { paso: 'listo' | 'parcial' | 'pensando' | 'fin' | 'error'; texto?: string; confianza?: number; motivo?: string }
const oyentes: { oido?: (id: number, o: Oido) => void; abrir?: (que: string) => void; atras?: () => boolean } = {}
export const avisarApp = (que: string, datos: object = {}) => puente?.postMessage(JSON.stringify({ que, ...datos }))
const preguntar = <T>(que: string, datos: object = {}) => new Promise<T>(ok => {
  esperan.set(++numero, ok as (v: unknown) => void)
  avisarApp(que, { ...datos, id: numero })
})

if (puente) puente.onmessage = e => {
  const m = JSON.parse(e.data) as { que: string; id?: number; valor?: unknown }
  if (m.que === 'respuesta') { esperan.get(m.id!)?.(m.valor); esperan.delete(m.id!) }
  else if (m.que === 'oido') oyentes.oido?.(m.id!, m.valor as Oido)
  else if (m.que === 'abrir') oyentes.abrir?.(String(m.valor))
  else if (m.que === 'atras' && !atras()) avisarApp('salir-de-la-pantalla')
}

/** El botón de volver cierra lo que esté abierto encima; si no hay nada, vuelve al inicio, y recién después sale. */
function atras() {
  const d = Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]')).at(-1)
  if (!d) return oyentes.atras?.() ?? false
  if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close()
  return true
}

export const estadoApp = () => preguntar<EstadoApp>('estado')
export const pedirAvisosApp = () => preguntar<EstadoApp>('avisos-si')
export const apagarAvisosApp = () => preguntar<EstadoApp>('avisos-no')
/** El cartel de Android para poner el widget. Falso: ese teléfono no lo tiene, y se pone a mano. */
export const ofrecerWidget = () => preguntar<boolean>('widget')
export const decirApp = (texto: string) => preguntar<boolean>('decir', { texto })

/** El dictado de Android. Si falla, el error lleva el mismo nombre que le pondría un navegador. */
export function oirApp(al: { listo: () => void; parcial: (t: string) => void; pensando: () => void }) {
  const id = ++numero
  let cortado = false, soltar = () => {}
  const oido = (async () => {
    // La primera APK no traía dictado: no contestaría nunca
    if ((await estadoApp()).version < 2) throw new Error('falta-apk')
    return new Promise<{ texto: string; confianza: number }>((ok, fallo) => {
      soltar = () => ok({ texto: '', confianza: 1 })
      if (cortado) return soltar()
      oyentes.oido = (de, o) => {
        if (de !== id) return
        if (o.paso === 'parcial') al.parcial(o.texto ?? '')
        else if (o.paso === 'fin') ok({ texto: o.texto ?? '', confianza: o.confianza ?? 1 })
        else if (o.paso === 'error') fallo(new Error(o.motivo))
        else al[o.paso]()
      }
      avisarApp('oir', { id })
    })
  })()
  return { oido, terminar: () => avisarApp('oir-basta'), cancelar: () => { cortado = true; avisarApp('oir-nada'); soltar() } }
}

/** Botón de volver, y los toques en el widget o en los atajos del ícono. */
export function useBotonesApp(abrir: (que: string) => void, volver: () => boolean) {
  useEffect(() => { oyentes.abrir = abrir; oyentes.atras = volver })
}

/** Le pasa a la app lo que cambió, para que el widget, los avisos y la alarma no esperen a internet. */
export function usePasarAlTelefono(plan: Planner, ahora: Date, deGoogle: () => Ocurrencia[], listo: boolean) {
  const minuto = Math.floor(ahora.getTime() / 6e4)
  useEffect(() => {
    if (!enApp || !listo) return
    const pasar = () => avisarApp('paquete', { paquete: paqueteDe(plan, new Date(), deGoogle()) })
    // Tapada, la página puede estar atrasada: ahí manda lo que la app trae sola. Al taparse se pasa lo último
    const id = setTimeout(() => { if (!document.hidden) pasar() }, 400)
    const alTapar = () => { if (document.hidden) pasar() }
    document.addEventListener('visibilitychange', alTapar)
    return () => { clearTimeout(id); document.removeEventListener('visibilitychange', alTapar) }
  }, [plan, minuto, listo])
}

const guardada = 'planner-android' // la fila de la clave de este teléfono, para anularla al salir
type Tabla = {
  crear: (fila: string, datos: object) => PromiseLike<{ error: unknown }>
  anular: (fila: string) => PromiseLike<{ error: unknown }>
}

/** Con la sesión abierta, le da a la app una clave propia para preguntar por los pendientes con el planner cerrado. */
export async function conectarApp(tabla: Tabla) {
  if (!enApp || (await estadoApp()).llave) return
  const k = Array.from(crypto.getRandomValues(new Uint8Array(24)), x => x.toString(16).padStart(2, '0')).join('')
  const fila = await filaDeEnlace('android', k)
  const { error } = await tabla.crear(fila, { creada: new Date().toISOString() })
  if (error) throw error
  localStorage.setItem(guardada, fila)
  avisarApp('llave', { k, url: `${supabaseUrl}/functions/v1/android` })
}
/** Anula la clave, con la sesión todavía abierta. Después de salir hay que mandar `salir`, que borra lo que quedó en el teléfono. */
export async function desconectarApp(tabla: Tabla) {
  if (!enApp) return
  const fila = localStorage.getItem(guardada)
  if (fila) await tabla.anular(fila)
  localStorage.removeItem(guardada)
}
