import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient, type AuthError, type Session } from '@supabase/supabase-js'
import { cambiar, leer } from './almacen'
import { supabaseClave, supabaseUrl } from './config'
import { plannerInicial, type Planner } from './datos'
import { pendientes, sincronizar, type Fila, type Remoto } from './sincronizar'

/** Lo que trae la dirección al volver de Google o de un enlace del correo. Se lee una vez y se limpia. */
const vuelta = (() => {
  const datos = new URLSearchParams(`${location.hash.slice(1)}&${location.search.slice(1)}`)
  const access_token = datos.get('access_token'), refresh_token = datos.get('refresh_token')
  const error = datos.get('error_code') ?? datos.get('error')
  if (access_token || error) history.replaceState(null, '', location.pathname)
  return {
    llaves: access_token && refresh_token ? { access_token, refresh_token } : undefined,
    recuperar: datos.get('type') === 'recovery',
    error,
  }
})()

export const nube = supabaseUrl && supabaseClave
  ? createClient(supabaseUrl, supabaseClave, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true } })
  : null

// Con PKCE, el enlace del correo solo sirve en el navegador que lo pidió. En el celular el
// correo suele abrirse en otro, así que los enlaces se piden sin PKCE.
const nubeCorreo = nube && createClient(supabaseUrl, supabaseClave, {
  auth: { flowType: 'implicit', storageKey: 'planner-correo', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
})

const explicaciones: Record<string, string> = {
  invalid_credentials: 'El correo o la contraseña no coinciden.',
  email_not_confirmed: 'Falta confirmar tu correo. Abre el enlace que te enviamos.',
  email_address_invalid: 'Ese correo no es válido.',
  email_address_not_authorized: 'Por ahora no podemos enviar correos a esa dirección. Entra con Google.',
  over_email_send_rate_limit: 'Ya se enviaron varios correos. Espera una hora y prueba de nuevo.',
  over_request_rate_limit: 'Demasiados intentos seguidos. Espera unos minutos.',
  weak_password: 'Esa contraseña es fácil de adivinar. Prueba con una más larga.',
  same_password: 'Esa ya es tu contraseña. Elige otra.',
  user_already_exists: 'Ese correo ya tiene cuenta. Inicia sesión o recupera la contraseña.',
  reauthentication_needed: 'Por seguridad, cierra sesión, vuelve a entrar y prueba otra vez.',
  otp_expired: 'El enlace venció o ya se usó. Pide uno nuevo.',
  access_denied: 'No se completó el ingreso. Prueba de nuevo.',
}
const explicar = (codigo?: string | null) => explicaciones[codigo ?? ''] ?? 'No se pudo completar. Revisa tu conexión y prueba de nuevo.'
/** Texto del problema, o vacío si salió bien. */
const problema = (error: AuthError | null) => {
  if (!error) return ''
  if (/not authorized/i.test(error.message)) return explicar('email_address_not_authorized')
  return explicar(error.code)
}
let falloAlVolver = vuelta.error ? explicar(vuelta.error) : ''
const listo = nube && vuelta.llaves
  ? nube.auth.setSession(vuelta.llaves).then(({ error }) => { if (error) falloAlVolver = explicar('otp_expired') })
  : Promise.resolve()

const aca = () => new URL('.', location.href).href

export type EstadoNube = 'al-dia' | 'sincronizando' | 'sin-conexion' | 'error'

/** La función de Supabase que habla con Groq. Devuelve null si no hay sesión o no está disponible. */
export async function pedirAsistente(cuerpo?: FormData | object): Promise<Record<string, unknown> | null> {
  const { data } = await nube?.auth.getSession() ?? {}
  if (!data?.session) return null
  const esForm = cuerpo instanceof FormData
  const r = await fetch(`${supabaseUrl}/functions/v1/asistente`, {
    method: cuerpo ? 'POST' : 'GET',
    signal: AbortSignal.timeout(40_000),
    headers: { Authorization: `Bearer ${data.session.access_token}`, apikey: supabaseClave, ...(cuerpo && !esForm && { 'Content-Type': 'application/json' }) },
    body: esForm ? cuerpo : cuerpo && JSON.stringify(cuerpo),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(String(j.error ?? r.status))
  return j
}

const porPagina = 1000
const remotoDe = (usuario: string): Remoto => ({
  async traer(desde) {
    const filas: Fila[] = []
    for (;;) {
      let q = nube!.from('elementos').select('clave,datos,actualizado').eq('usuario', usuario)
      if (desde) q = q.gte('actualizado', desde)
      const { data, error } = await q.order('actualizado').order('clave').limit(porPagina)
      if (error) throw error
      filas.push(...(data as Fila[]))
      const ultima = data.at(-1)?.actualizado
      if (data.length < porPagina || ultima === desde) return filas
      desde = ultima
    }
  },
  async subir(cambios) {
    const { error } = await nube!.from('elementos')
      .upsert(cambios.map(c => ({ ...c, usuario })), { onConflict: 'usuario,clave' })
    if (error) throw error
  },
})

/** Una sola sincronización a la vez, aunque haya varias pestañas abiertas. */
const enTurno = async (f: () => Promise<void>) => {
  if (navigator.locks) await navigator.locks.request('planner-nube', f)
  else await f()
}

/** `alSalir` corre con la sesión todavía abierta. */
export function useNube(plan: Planner, alSalir: () => Promise<void>) {
  const [sesion, setSesion] = useState<Session | null>()
  const [estado, setEstado] = useState<EstadoNube>('sincronizando')
  const [recuperando, setRecuperando] = useState(vuelta.recuperar && !!vuelta.llaves)
  const usuario = sesion?.user.id
  const enCurso = useRef<Promise<boolean> | null>(null)
  const otraVez = useRef(false)

  useEffect(() => {
    if (!nube) return setSesion(null)
    const { auth } = nube
    let cortar = () => {}
    let vivo = true
    void listo.then(() => {
      if (!vivo) return
      const { data } = auth.onAuthStateChange((_, s) => setSesion(s))
      cortar = () => data.subscription.unsubscribe()
    })
    return () => { vivo = false; cortar() }
  }, [])

  // Le pide al navegador que no borre la sesión ni los datos para hacer lugar
  useEffect(() => { if (usuario) void navigator.storage?.persist?.().catch(() => {}) }, [usuario])

  const correr = useCallback((): Promise<boolean> => {
    if (!usuario) return Promise.resolve(false)
    if (enCurso.current) {
      otraVez.current = true
      return enCurso.current
    }
    const tarea = async () => {
      try {
        do {
          otraVez.current = false
          setEstado('sincronizando')
          await enTurno(() => sincronizar({ leer, cambiar }, remotoDe(usuario), usuario))
        } while (otraVez.current)
        setEstado('al-dia')
        return true
      } catch (e) {
        console.error('No se pudo sincronizar', e)
        setEstado(navigator.onLine ? 'error' : 'sin-conexion')
        return false
      } finally { enCurso.current = null }
    }
    return (enCurso.current = tarea())
  }, [usuario])

  // Al entrar, al volver a la app, al recuperar internet y cuando cambia otro dispositivo
  useEffect(() => {
    if (!nube || !usuario) return
    const visible = () => { if (!document.hidden) void correr() }
    visible()
    const id = setInterval(visible, 60_000)
    document.addEventListener('visibilitychange', visible)
    addEventListener('online', visible)
    const canal = nube.channel('elementos')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'elementos', filter: `usuario=eq.${usuario}` }, visible)
      .subscribe()
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', visible)
      removeEventListener('online', visible)
      void nube.removeChannel(canal)
    }
  }, [usuario, correr])

  // Un momento después de cada cambio propio
  useEffect(() => {
    if (!usuario || !pendientes(leer()).length) return
    const id = setTimeout(() => void correr(), 800)
    return () => clearTimeout(id)
  }, [plan, usuario, correr])

  return {
    disponible: !!nube,
    sesion,
    estado,
    nombre: String(sesion?.user.user_metadata.full_name ?? sesion?.user.user_metadata.name ?? '').split(' ')[0],
    foto: sesion?.user.user_metadata.avatar_url as string | undefined,
    entrar: async () => {
      const { error } = await nube!.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: aca(), queryParams: { prompt: 'select_account' } },
      })
      return problema(error)
    },
    falloAlVolver,
    recuperando,
    entrarConClave: async (email: string, password: string) =>
      problema((await nube!.auth.signInWithPassword({ email, password })).error),
    registrar: async (nombre: string, email: string, password: string) => {
      const { data, error } = await nubeCorreo!.auth.signUp({ email, password, options: { data: { full_name: nombre }, emailRedirectTo: aca() } })
      if (error) return problema(error)
      if (data.user && !data.user.identities?.length) return explicar('user_already_exists')
      if (data.session) await nube!.auth.setSession(data.session)
      return ''
    },
    pedirClave: async (email: string) =>
      problema((await nubeCorreo!.auth.resetPasswordForEmail(email, { redirectTo: aca() })).error),
    cambiarClave: async (password: string) => {
      const p = problema((await nube!.auth.updateUser({ password })).error)
      if (!p) setRecuperando(false)
      return p
    },
    /** Devuelve false, sin salir, si quedan cambios que no se pudieron subir. */
    salir: async () => {
      await correr()
      if (pendientes(leer()).length) return false
      await alSalir()
      await nube!.auth.signOut({ scope: 'local' })
      cambiar(() => ({ plan: plannerInicial }))
      return true
    },
  }
}
