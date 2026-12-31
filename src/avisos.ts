import { useSyncExternalStore } from 'react'
import { apagarAvisosApp, avisarApp, enApp, estadoApp, pedirAvisosApp } from './android'
import { supabaseClave, supabaseUrl } from './config'
import { esIphone } from './telefono'
import { nube } from './useNube'

/** Minutos antes de cada actividad. */
export const avisosPosibles = [10080, 2880, 1440, 720, 180, 60, 30, 10, 0]

export const textoAviso = (m: number) => {
  if (m === 0) return 'Al empezar'
  const [n, uno, varios] = m % 10080 === 0 ? [m / 10080, 'semana', 'semanas'] : m % 1440 === 0 ? [m / 1440, 'día', 'días'] : m % 60 === 0 ? [m / 60, 'hora', 'horas'] : [m, 'minuto', 'minutos']
  return `${n} ${n === 1 ? uno : varios}`
}
export const textoAvisos = (avisos: number[]) => {
  if (!avisos.length) return 'Sin aviso'
  const orden = [...avisos].sort((a, b) => b - a)
  const antes = orden.filter(m => m).map(textoAviso)
  const lista = [...(antes.length ? [`${antes.join(', ')} antes`] : []), ...(orden.includes(0) ? [antes.length ? 'al empezar' : 'Al empezar'] : [])]
  return lista.join(' y ')
}

export type EstadoAvisos =
  | 'buscando' | 'activos' | 'apagados'
  | 'instalar'     // iPhone: solo funcionan desde el ícono de la pantalla de inicio
  | 'sin-soporte' | 'bloqueados' | 'sin-sesion'

const instalada = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const marca = 'planner-avisos' // este dispositivo los quiere, aunque el navegador haya perdido la suscripción

let estado: EstadoAvisos = 'buscando'
const oyentes = new Set<() => void>()
const poner = (e: EstadoAvisos) => { estado = e; oyentes.forEach(f => f()) }
export const useAvisos = () => useSyncExternalStore(f => { oyentes.add(f); return () => { oyentes.delete(f) } }, () => estado)

const querido = (v?: boolean) => {
  try {
    if (v === undefined) return localStorage.getItem(marca) === '1'
    if (v) localStorage.setItem(marca, '1')
    else localStorage.removeItem(marca)
  } catch { /* bloqueado */ }
  return !!v
}

const pedir = async (cuerpo?: object) => {
  const { data } = await nube!.auth.getSession()
  const r = await fetch(`${supabaseUrl}/functions/v1/avisos`, {
    method: cuerpo ? 'POST' : 'GET',
    signal: AbortSignal.timeout(25_000),
    headers: { apikey: supabaseClave, ...(cuerpo && { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` }) },
    body: cuerpo && JSON.stringify(cuerpo),
  })
  if (!r.ok) throw new Error(`avisos ${r.status}`)
  return r.json()
}

const registro = async () => {
  const listo = await Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, no) => setTimeout(() => no(new Error('sin service worker')), 10_000))])
  return listo.pushManager
}

/** La dirección a la que llegan los avisos de este dispositivo, si están activos. */
export const esteDispositivo = async () =>
  (await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription())?.endpoint

async function suscribir() {
  const push = await registro()
  const s = await push.getSubscription() ?? await push.subscribe({ userVisibleOnly: true, applicationServerKey: (await pedir()).clave })
  const { endpoint, keys } = s.toJSON()
  const { error } = await nube!.rpc('registrar_dispositivo', {
    destino: endpoint, p256dh: keys!.p256dh, auth: keys!.auth,
    zona: Intl.DateTimeFormat().resolvedOptions().timeZone, sitio: new URL('.', location.href).href,
  })
  if (error) throw error
}

/** Al abrir la app con una cuenta: mira cómo está y renueva el registro de este dispositivo. */
export async function revisarAvisos(conSesion: boolean) {
  if (enApp) return poner((await estadoApp()).avisos)
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return poner(esIphone && !instalada ? 'instalar' : 'sin-soporte')
  if (Notification.permission === 'denied') return poner('bloqueados')
  if (!conSesion) return poner('sin-sesion')
  if (Notification.permission !== 'granted' || !querido()) return poner('apagados')
  poner('activos')
  await suscribir().catch(e => console.error('No se pudo renovar el registro de avisos', e))
}

/** Devuelve el problema, o vacío si quedó activo. El permiso se pide primero: iPhone lo exige pegado al toque. */
export async function activarAvisos() {
  if (enApp) { poner((await pedirAvisosApp()).avisos); return '' }
  const permiso = await Notification.requestPermission()
  if (permiso === 'denied') { poner('bloqueados'); return '' }
  if (permiso !== 'granted') return 'Falta tu permiso para mostrar avisos. Tocá Activar de nuevo y elegí Permitir.'
  try {
    await suscribir()
    querido(true)
    poner('activos')
    return ''
  } catch (e) {
    console.error('No se pudieron activar los avisos', e)
    return 'No se pudieron activar. Revisá tu conexión y probá de nuevo.'
  }
}

export async function apagarAvisos() {
  if (enApp) return poner((await apagarAvisosApp()).avisos)
  try {
    const s = await (await registro()).getSubscription()
    if (s) {
      await nube!.from('dispositivos').delete().eq('destino', s.endpoint)
      await s.unsubscribe() // aunque no se haya podido borrar, a este dispositivo ya no le llega nada
    }
  } catch (e) { console.error('No se pudo apagar', e) }
  querido(false)
  if (estado === 'activos') poner('apagados')
}

export async function probarAviso() {
  if (enApp) { avisarApp('avisos-probar'); return 'Enviado. Tiene que aparecer enseguida.' }
  try {
    const s = await (await registro()).getSubscription()
    if (!s) throw new Error('sin suscripción')
    await pedir({ destino: s.endpoint })
    return 'Enviado. Tiene que aparecer en unos segundos.'
  } catch (e) {
    console.error('No se pudo probar', e)
    return 'No se pudo enviar. Apagá los avisos, volvé a activarlos y probá otra vez.'
  }
}
