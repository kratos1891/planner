import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient, type Session } from '@supabase/supabase-js'
import { cambiar, leer } from './almacen'
import { supabaseClave, supabaseUrl } from './config'
import { plannerInicial, type Planner } from './datos'
import { pendientes, sincronizar, type Fila, type Remoto } from './sincronizar'

const nube = supabaseUrl && supabaseClave
  ? createClient(supabaseUrl, supabaseClave, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true } })
  : null

export type EstadoNube = 'al-dia' | 'sincronizando' | 'sin-conexion' | 'error'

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

export function useNube(plan: Planner) {
  const [sesion, setSesion] = useState<Session | null>()
  const [estado, setEstado] = useState<EstadoNube>('sincronizando')
  const usuario = sesion?.user.id
  const enCurso = useRef<Promise<boolean> | null>(null)
  const otraVez = useRef(false)

  useEffect(() => {
    if (!nube) return setSesion(null)
    const { data } = nube.auth.onAuthStateChange((_, s) => setSesion(s))
    return () => data.subscription.unsubscribe()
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
        options: { redirectTo: new URL('.', location.href).href, queryParams: { prompt: 'select_account' } },
      })
      return !error
    },
    /** Devuelve false, sin salir, si quedan cambios que no se pudieron subir. */
    salir: async () => {
      await correr()
      if (pendientes(leer()).length) return false
      await nube!.auth.signOut({ scope: 'local' })
      cambiar(() => ({ plan: plannerInicial }))
      return true
    },
  }
}
