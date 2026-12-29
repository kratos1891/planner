// Une el planner con Google Calendar, en los dos sentidos y sin pedirle permisos a Google.
//   GET  /planner.ics?k=CLAVE      → el planner como calendario, para suscribirse desde Google o el iPhone
//   GET  ?desde=&hasta= con sesión → { calendarios: [{ id, nombre, eventos } | { id, nombre, fallo }] }
//   POST { direccion } con sesión  → { id, nombre }, y ese calendario queda conectado
// En vez de la sesión también vale la clave del widget (x-widget), que solo puede leer.
import { escribir, type Vez } from './escribir.ts'
import { direccionValida, leer } from './leer.ts'

const cabeceras = {
  'Access-Control-Allow-Origin': '*', // el acceso lo decide la sesión, no el sitio
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store',
}
const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { ...cabeceras, 'Content-Type': 'application/json' } })
const texto = (cuerpo: string, status: number, tipo = 'text/plain') => new Response(cuerpo, { status, headers: { ...cabeceras, 'Content-Type': `${tipo}; charset=utf-8`, 'X-Robots-Tag': 'noindex' } })

const deEntorno = (vieja: string, nuevas: string): string => Deno.env.get(vieja) || JSON.parse(Deno.env.get(nuevas) || '{}').default || ''
const publica = deEntorno('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS'), servidor = deEntorno('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS')
const conLlave = (llave: string) => ({ apikey: llave, ...(llave.startsWith('ey') && { Authorization: `Bearer ${llave}` }) })
const base = (ruta: string, quien: Record<string, string>, init: RequestInit = {}) => fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/${ruta}`, {
  ...init, signal: AbortSignal.timeout(10_000), headers: { 'Content-Type': 'application/json', Prefer: 'return=representation', ...quien },
})

async function quienPide(req: Request): Promise<string | undefined> {
  const widget = req.headers.get('x-widget')
  if (widget) {
    if (req.method !== 'GET' || !/^[0-9a-f]{32,96}$/.test(widget)) return
    const huella = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(widget))), x => x.toString(16).padStart(2, '0')).join('')
    const r = await base(`widget_claves?huella=eq.${huella}&select=usuario`, conLlave(servidor))
    return r.ok ? (await r.json())[0]?.usuario : undefined
  }
  const Authorization = req.headers.get('Authorization')
  if (!Authorization) return
  const r = await base('rpc/quien_soy', { apikey: req.headers.get('apikey') || publica, Authorization }, { method: 'POST', body: '{}' })
  return r.ok ? await r.json() ?? undefined : undefined
}

const tope = 6_000_000
/** Baja el archivo de Google. La dirección es secreta: no va a los registros ni adentro de los errores. */
async function bajar(direccion: string) {
  let r: Response
  try { r = await fetch(direccion, { redirect: 'error', signal: AbortSignal.timeout(15_000), headers: { Accept: 'text/calendar' } }) } catch { throw new Error('no-responde') }
  if (!r.ok || !r.body) {
    await r.body?.cancel()
    throw new Error(r.status === 404 || r.status === 403 ? 'no-existe' : 'no-responde')
  }
  const lector = r.body.getReader(), decodificar = new TextDecoder()
  let t = '', bytes = 0
  for (;;) {
    const { done, value } = await lector.read()
    if (done) return t + decodificar.decode()
    if ((bytes += value.length) > tope) { await lector.cancel(); throw new Error('muy-grande') }
    t += decodificar.decode(value, { stream: true })
  }
}
// En una agenda propia, el calendario se llama como el correo de su dueño
const duenio = (direccion: string) => decodeURIComponent(direccion.split('/')[5] ?? '').toLowerCase()
const motivo = (e: unknown) => ['no-existe', 'no-responde', 'muy-grande'].find(m => m === (e as Error).message) ?? 'ilegible'

const dia = (s: string | null) => s && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : undefined

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabeceras })
  try {
    const url = new URL(req.url), clave = url.searchParams.get('k')
    if (clave !== null && (req.method === 'GET' || req.method === 'HEAD')) {
      const r = /^[0-9a-f]{48}$/.test(clave) ? await base('rpc/calendario_ver', conLlave(publica), { method: 'POST', body: JSON.stringify({ p_clave: clave }) }) : undefined
      if (r && !r.ok) throw new Error(`base ${r.status}`)
      const veces: Vez[] | null = r ? await r.json() : null
      if (!veces) return texto('Este enlace ya no funciona. Crea otro en el planner: Perfil, Cuenta.', 404)
      return texto(escribir(veces, new Date()), 200, 'text/calendar')
    }

    const usuario = await quienPide(req)
    if (!usuario) return responder({ error: 'sin-sesion' }, 401)

    if (req.method === 'POST') {
      const direccion = String((await req.json().catch(() => ({}))).direccion ?? '').trim()
      if (!direccionValida(direccion)) return responder({ error: 'direccion' }, 400)
      const hoy = new Date().toISOString().slice(0, 10)
      let nombre: string
      try { nombre = leer(await bajar(direccion), hoy, hoy).nombre || 'Google Calendar' } catch (e) { return responder({ error: motivo(e) }, 422) }
      const r = await base('calendarios_google?select=id,nombre', conLlave(servidor), { method: 'POST', body: JSON.stringify({ usuario, direccion, nombre }) })
      if (r.ok) return responder((await r.json())[0])
      const { code } = await r.json().catch(() => ({}))
      if (code === '23505' || code === '54000') return responder({ error: code === '23505' ? 'repetido' : 'cinco' }, 409)
      throw new Error(`guardar ${r.status} ${code}`)
    }

    const desde = dia(url.searchParams.get('desde')), hasta = dia(url.searchParams.get('hasta'))
    if (!desde || !hasta || hasta < desde || Date.parse(hasta) - Date.parse(desde) > 400 * 864e5) return responder({ error: 'pedido' }, 400)
    const r = await base(`calendarios_google?usuario=eq.${usuario}&select=id,nombre,direccion&order=agregado`, conLlave(servidor))
    if (!r.ok) throw new Error(`calendarios ${r.status}`)
    const calendarios: { id: string; nombre: string; direccion: string }[] = await r.json()
    const archivos = await Promise.all(calendarios.map(c => bajar(c.direccion).catch(e => ({ fallo: motivo(e) }))))
    return responder({
      calendarios: calendarios.map(({ id, nombre, direccion }, i) => {
        const a = archivos[i]
        if (typeof a !== 'string') return { id, nombre, ...a }
        try {
          const { eventos, cortado } = leer(a, desde, hasta, duenio(direccion))
          if (cortado) console.warn('calendario cortado', a.length)
          return { id, nombre, eventos }
        } catch { return { id, nombre, fallo: 'ilegible' } }
      }),
    })
  } catch (e) {
    console.error((e as Error).message)
    return responder({ error: 'pedido' }, 500)
  }
})
