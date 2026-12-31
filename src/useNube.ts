import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient, type AuthError, type Session, type User } from '@supabase/supabase-js'
import { cambiar, leer, vaciar } from './almacen'
import { avisarApp, conectarApp, desconectarApp, enApp, vueltaApp } from './android'
import { supabaseClave, supabaseUrl } from './config'
import type { Planner } from './datos'
import type { Enlace } from './enlaces'
import { pendientes, sincronizar, type Fila, type Remoto } from './sincronizar'

/** Lo que trae la dirección al volver de Google o de un enlace del correo. Se lee una vez y se limpia. */
const vuelta = (() => {
  const datos = new URLSearchParams(`${location.hash.slice(1)}&${location.search.slice(1)}`)
  const access_token = datos.get('access_token'), refresh_token = datos.get('refresh_token'), tipo = datos.get('type')
  const error = datos.get('error_code') ?? datos.get('error')
  if (access_token || error) history.replaceState(null, '', location.pathname)
  return {
    // Una sesión que llega en la dirección solo sirve para elegir otra contraseña, nunca para entrar: si no,
    // un enlace ajeno podría dejarte dentro de la cuenta de otra persona sin que lo notes.
    llaves: tipo === 'recovery' && access_token && refresh_token ? { access_token, refresh_token } : undefined,
    confirmo: tipo === 'signup' && !!access_token,
    error,
  }
})()

export const nube = supabaseUrl && supabaseClave
  ? createClient(supabaseUrl, supabaseClave, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true } })
  : null

// Lo que llega por correo va por una conexión aparte, que no guarda nada. Es sin PKCE porque
// si el correo trae un enlace, se puede abrir en otro dispositivo.
const nubeCorreo = nube && createClient(supabaseUrl, supabaseClave, {
  auth: { flowType: 'implicit', storageKey: 'planner-correo', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
})

// Sin internet la sesión sigue guardada; si la cerraron desde otro lado, supabase-js la borra
const hayLlave = () => { try { return localStorage.getItem(`sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`) !== null } catch { return false } }

const explicaciones: Record<string, string> = {
  invalid_credentials: 'El correo o la contraseña no coinciden.',
  email_not_confirmed: 'Falta confirmar tu correo.',
  email_address_invalid: 'Ese correo no es válido.',
  email_address_not_authorized: 'Por ahora no podemos enviar correos a esa dirección. Entra con Google.',
  correo_caido: 'Ahora no podemos enviar correos. Entra con Google o prueba más tarde.',
  over_email_send_rate_limit: 'Ya se enviaron varios correos. Espera un rato, hasta una hora, y prueba de nuevo.',
  over_request_rate_limit: 'Demasiados intentos seguidos. Espera unos minutos.',
  weak_password: 'Esa contraseña es fácil de adivinar. Prueba con una más larga, con letras y números.',
  filtrada: 'Esa contraseña ya apareció en robos de datos de otras páginas. Elige otra.',
  same_password: 'Esa ya es tu contraseña. Elige otra.',
  user_already_exists: 'Ese correo ya tiene cuenta. Inicia sesión o recupera la contraseña.',
  signup_disabled: 'Este planner no acepta cuentas nuevas. Si ya tienes una, inicia sesión con el mismo correo.',
  reauthentication_needed: 'Por seguridad, cierra sesión, vuelve a entrar y prueba otra vez.',
  mfa_verification_failed: 'Ese número no es el correcto. Cambia cada 30 segundos: usa el que se ve ahora.',
  otp_expired: 'Ese enlace ya se usó o venció. Si era para confirmar tu correo, prueba iniciar sesión. Si era para la contraseña, pide otro.',
  access_denied: 'No se completó el ingreso. Prueba de nuevo.',
}
const explicar = (codigo?: string | null) => explicaciones[codigo ?? ''] ?? 'No se pudo completar. Revisa tu conexión y prueba de nuevo.'
/** Texto del problema, o vacío si salió bien. */
export const problema = (error: AuthError | null) => {
  if (!error) return ''
  if (/not authorized/i.test(error.message)) return explicar('email_address_not_authorized')
  if (/error sending/i.test(error.message)) return explicar('correo_caido') // Brevo caído o con la clave vencida
  return explicar(error.code)
}
const alVolver = { fallo: vuelta.error ? explicar(vuelta.error) : '', aviso: vuelta.confirmo ? 'Tu correo quedó confirmado. Ya puedes iniciar sesión.' : '' }
const problemaDeCodigo = (error: AuthError | null) =>
  error?.code === 'otp_expired' ? 'Ese código no es correcto o ya venció. Fíjate que sea el del último correo.' : problema(error)

/** Los del segundo paso: apps de códigos que ya se confirmaron. */
export const pasosDe = (u?: User | null) => (u?.factors ?? []).filter(f => f.status === 'verified')
/** Quien activó el segundo paso entró a medias hasta escribir el código: la base todavía no le muestra nada. */
const faltaPaso = (s: Session | null) => {
  if (!s || !pasosDe(s.user).length) return false
  try { return JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).aal !== 'aal2' } catch { return true }
}
/** Completa la entrada de esa conexión con el código de la app. */
async function darPaso(conexion: NonNullable<typeof nube>, code: string) {
  const { data } = await conexion.auth.getSession()
  let error: AuthError | null = null
  for (const f of pasosDe(data.session?.user)) {
    error = (await conexion.auth.mfa.challengeAndVerify({ factorId: f.id, code })).error
    if (!error) return ''
  }
  return problema(error)
}

export type Recuperando = { correo: string; paso: boolean } // la cuenta que está eligiendo otra contraseña, y si también hay que pedirle el código de su app
let recuperada: Recuperando | undefined
const listo = nubeCorreo && vuelta.llaves
  ? nubeCorreo.auth.setSession(vuelta.llaves).then(({ data, error }) => {
    if (error) alVolver.fallo = explicar('otp_expired')
    else recuperada = { correo: data.user?.email ?? '', paso: faltaPaso(data.session) }
  })
  : Promise.resolve()

const aca = () => new URL('.', location.href).href

/**
 * ¿Está en las listas de contraseñas robadas? Viaja solo el principio de su huella, así que nadie
 * puede saber cuál es. Si el servicio no responde, se acepta.
 */
async function filtrada(clave: string) {
  try {
    const huella = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(clave))), b => b.toString(16).padStart(2, '0')).join('').toUpperCase()
    const r = await fetch(`https://api.pwnedpasswords.com/range/${huella.slice(0, 5)}`, { signal: AbortSignal.timeout(5000) })
    return r.ok && (await r.text()).includes(`${huella.slice(5)}:`)
  } catch { return false }
}

/** Un enlace es una fila más de la cuenta, y las filas no se borran: queda sin datos y deja de valer. */
export const anularEnlace = (tipo: Enlace) => nube!.from('elementos').update({ datos: null }).like('clave', `${tipo}|%`).not('datos', 'is', null)

/** La clave de este teléfono, cuando el planner corre dentro de la app de Android. */
const claveDeApp = {
  crear: (clave: string, datos: object) => nube!.from('elementos').insert({ clave, datos }),
  anular: (clave: string) => nube!.from('elementos').update({ datos: null }).eq('clave', clave),
}

export type EstadoNube = 'al-dia' | 'sincronizando' | 'sin-conexion' | 'error'

/** Llama a una de las funciones de Supabase. Devuelve null si no hay sesión. */
export async function pedir(ruta: string, cuerpo?: FormData | object): Promise<Record<string, unknown> | null> {
  const { data } = await nube?.auth.getSession() ?? {}
  if (!data?.session) return null
  const esForm = cuerpo instanceof FormData
  const r = await fetch(`${supabaseUrl}/functions/v1/${ruta}`, {
    method: cuerpo ? 'POST' : 'GET',
    signal: AbortSignal.timeout(40_000),
    headers: { Authorization: `Bearer ${data.session.access_token}`, apikey: supabaseClave, ...(cuerpo && !esForm && { 'Content-Type': 'application/json' }) },
    body: esForm ? cuerpo : cuerpo && JSON.stringify(cuerpo),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(String(j.error ?? r.status))
  return j
}
/** La que habla con Groq. */
export const pedirAsistente = (cuerpo?: FormData | object) => pedir('asistente', cuerpo)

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
  const [recuperando, setRecuperando] = useState<Recuperando>()
  const [pasoDos, setPasoDos] = useState(false) // puso bien la contraseña y falta el código
  const [volvio, setVolvio] = useState(false) // había pedido borrar la cuenta y entró de nuevo
  const [cerrada, setCerrada] = useState(false) // la terminó el servidor, no es falta de internet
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
      setRecuperando(recuperada)
      const { data } = auth.onAuthStateChange((evento, s) => {
        if (evento === 'MFA_CHALLENGE_VERIFIED') void nube!.realtime.setAuth() // si no, seguiría con la llave de antes
        if (s) alVolver.fallo = alVolver.aviso = ''
        const falta = faltaPaso(s)
        setPasoDos(falta)
        setSesion(falta ? null : s)
        setCerrada(!s && !hayLlave())
      })
      cortar = () => data.subscription.unsubscribe()
    })
    return () => { vivo = false; cortar() }
  }, [])

  // Le pide al navegador que no borre la sesión ni los datos para hacer lugar
  useEffect(() => { if (usuario) void navigator.storage?.persist?.().catch(() => {}) }, [usuario])

  // Entrar de nuevo cancela el pedido de borrar la cuenta. La base sabe si esta sesión es de después
  useEffect(() => { if (usuario) void nube!.rpc('cancelar_baja').then(({ data }) => { if (data === true) setVolvio(true) }) }, [usuario])

  useEffect(() => {
    if (!enApp || !usuario) return
    const conectar = () => { if (!document.hidden) void conectarApp(claveDeApp).catch(e => console.warn('La app no quedó conectada', e)) }
    conectar()
    document.addEventListener('visibilitychange', conectar) // pudo desconectarse desde otro dispositivo
    return () => document.removeEventListener('visibilitychange', conectar)
  }, [usuario])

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
    const abrir = () => {
      visible()
      if (!document.hidden) void nube!.auth.getUser().catch(() => {}) // si cerraron esta sesión desde otro lado, sale acá
    }
    abrir()
    const id = setInterval(visible, 60_000)
    document.addEventListener('visibilitychange', abrir)
    addEventListener('online', visible)
    const canal = nube.channel('elementos')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'elementos', filter: `usuario=eq.${usuario}` }, visible)
      .subscribe()
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', abrir)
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
      const { data, error } = await nube!.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: enApp ? vueltaApp : aca(), skipBrowserRedirect: enApp, queryParams: { prompt: 'select_account' } },
      })
      // Google no deja entrar desde adentro de una app: se abre en el navegador del teléfono, y vuelve
      if (enApp && data.url) avisarApp('google', { url: data.url })
      return problema(error)
    },
    alVolver,
    recuperando,
    pasoDos,
    darPaso: (codigo: string) => darPaso(nube!, codigo),
    /** Para entrar con otra cuenta cuando no se tiene el código. */
    dejarPaso: async () => { await nube!.auth.signOut({ scope: 'local' }) },
    volvio,
    cerrarVolvio: () => setVolvio(false),
    cerrada,
    faltaConfirmar: explicaciones.email_not_confirmed,
    entrarConClave: async (email: string, password: string) =>
      problema((await nube!.auth.signInWithPassword({ email, password })).error),
    registrar: async (nombre: string, email: string, password: string) => {
      if (await filtrada(password)) return explicar('filtrada')
      const { data, error } = await nubeCorreo!.auth.signUp({ email, password, options: { data: { full_name: nombre }, emailRedirectTo: aca() } })
      if (error) return problema(error)
      if (data.user && !data.user.identities?.length) return explicar('user_already_exists')
      if (data.session) await nube!.auth.setSession(data.session)
      return ''
    },
    /** El código que llega al crear la cuenta. Si está bien, entra. */
    confirmar: async (email: string, token: string) =>
      problemaDeCodigo((await nube!.auth.verifyOtp({ email, token, type: 'email' })).error),
    /** ¿Se confirmó desde otro dispositivo? Si es así, entra. `null`: todavía no. */
    confirmado: async (email: string, password: string) => {
      const { error } = await nube!.auth.signInWithPassword({ email, password })
      if (!error) return ''
      // Sin conexión, o si se preguntó demasiado, se vuelve a probar más tarde
      if (!error.status || error.status === 429 || error.status >= 500 || error.code === 'email_not_confirmed') return null
      return error.code === 'invalid_credentials' ? 'Ese correo ya se había registrado con otra contraseña. Inicia sesión con esa, o recupérala.' : problema(error)
    },
    reenviar: async (email: string) =>
      problema((await nubeCorreo!.auth.resend({ type: 'signup', email, options: { emailRedirectTo: aca() } })).error),
    pedirClave: async (email: string) =>
      problema((await nubeCorreo!.auth.resetPasswordForEmail(email, { redirectTo: aca() })).error),
    /** El código para recuperar la contraseña. Si está bien, deja elegir otra. */
    verificarClave: async (email: string, token: string) => {
      const { data, error } = await nubeCorreo!.auth.verifyOtp({ email, token, type: 'recovery' })
      if (!error) setRecuperando({ correo: email, paso: faltaPaso(data.session) })
      return problemaDeCodigo(error)
    },
    /** Guarda la contraseña elegida al recuperarla y deja lista la conexión para la próxima. */
    recuperar: async (password: string, codigo = '') => {
      if (await filtrada(password)) return explicar('filtrada')
      // Si ya se dio el paso y falló otra cosa, no se vuelve a pedir
      const paso = faltaPaso((await nubeCorreo!.auth.getSession()).data.session) ? await darPaso(nubeCorreo!, codigo) : ''
      const p = paso || problema((await nubeCorreo!.auth.updateUser({ password })).error)
      if (p) return p
      // Con el código, se escribió el correo acá mismo: puede entrar. Con un enlace, inicia sesión
      const { session } = (await nubeCorreo!.auth.getSession()).data
      if (recuperada || !session) await nubeCorreo!.auth.signOut({ scope: 'local' })
      else await nube!.auth.setSession(session)
      recuperada = undefined
      setRecuperando(undefined)
      return ''
    },
    /** Al cambiarla, los demás dispositivos tienen que volver a entrar con la nueva. */
    cambiarClave: async (password: string) => {
      if (await filtrada(password)) return explicar('filtrada')
      const p = problema((await nube!.auth.updateUser({ password })).error)
      if (!p) await nube!.auth.signOut({ scope: 'others' })
      return p
    },
    /**
     * Deja la cuenta abierta solo acá: cierra las demás sesiones, apaga sus avisos y desconecta el widget, Siri, la alarma y el enlace del calendario.
     * `avisosDeAca` es la dirección de avisos de este dispositivo, que se conserva. Devuelve si salió bien.
     */
    cerrarOtras: async (avisosDeAca = '') => {
      const r = await Promise.all([
        nube!.auth.signOut({ scope: 'others' }),
        nube!.from('dispositivos').delete().neq('destino', avisosDeAca),
        nube!.from('widget_claves').delete().not('creada', 'is', null),
        nube!.from('calendario_claves').delete().not('creada', 'is', null),
        anularEnlace('siri'), anularEnlace('alarma'), anularEnlace('lista'), anularEnlace('android'),
      ])
      if (enApp) { avisarApp('sin-llave'); await conectarApp(claveDeApp).catch(() => {}) } // la de este teléfono se hace de nuevo
      return r.every(x => !x.error)
    },
    /** Pide borrar la cuenta, que se cumple a los siete días, y sale en todos lados. */
    pedirBaja: async (): Promise<'listo' | 'sin-salir' | 'fallo'> => {
      if ((await nube!.rpc('pedir_baja')).error) return 'fallo'
      await Promise.all([nube!.from('calendario_claves').delete().not('creada', 'is', null), anularEnlace('siri'), anularEnlace('alarma'), anularEnlace('lista'), anularEnlace('android')])
      await alSalir()
      await desconectarApp(claveDeApp)
      alVolver.aviso = 'Tu cuenta se va a borrar en siete días. Si te arrepientes, inicia sesión antes y se cancela.'
      if ((await nube!.auth.signOut({ scope: 'global' })).error) {
        alVolver.aviso = ''
        return 'sin-salir'
      }
      vaciar()
      avisarApp('salir')
      return 'listo'
    },
    /** Devuelve false, sin salir, si quedan cambios que no se pudieron subir. */
    salir: async () => {
      await correr()
      if (pendientes(leer()).length) return false
      await alSalir()
      await desconectarApp(claveDeApp)
      await nube!.auth.signOut({ scope: 'local' })
      vaciar()
      avisarApp('salir')
      return true
    },
  }
}
