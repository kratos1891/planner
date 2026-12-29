// Manda los avisos a los dispositivos.
//   GET                     → { clave } pública, para suscribir un dispositivo
//   POST con sesión         → aviso de prueba al dispositivo { destino }
//   POST con x-secreto      → { avisos }, desde privado.revisar_avisos() en la base; puede traer el resumen del día
import { crearClaves, enviar, type Claves, type Destino } from './push.ts'
import { cuando, mensaje, textoResumen, type Aviso, type Resumen } from './texto.ts'

const cabeceras = {
  'Access-Control-Allow-Origin': '*', // el acceso lo decide la sesión, no el sitio
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Content-Type': 'application/json',
}
const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: cabeceras })

const llave = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default || ''
const base = async (ruta: string, init: RequestInit = {}, credenciales: Record<string, string> = { apikey: llave, ...(llave.startsWith('ey') && { Authorization: `Bearer ${llave}` }) }) => {
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/${ruta}`, {
    ...init, headers: { 'Content-Type': 'application/json', Prefer: 'return=representation', ...credenciales },
  })
  if (!r.ok) throw new Error(`base ${r.status} ${(await r.text()).slice(0, 200)}`)
  return r.json()
}

type Fila = Destino & { usuario: string; sitio: string }
type Config = { secreto: string; claves: Claves }

async function config(): Promise<Config> {
  const [c] = await base('avisos_config?select=secreto,claves')
  if (c.claves) return c
  // Si dos pedidos llegan juntos, vale la primera que se guardó
  await base('avisos_config?claves=is.null', { method: 'PATCH', body: JSON.stringify({ claves: await crearClaves() }) })
  return (await base('avisos_config?select=secreto,claves'))[0]
}

async function mandar(d: Fila, m: object, claves: Claves, segundos: number) {
  const estado = await enviar(d, m, claves, segundos)
  if (estado === 404 || estado === 410) await base(`dispositivos?destino=eq.${encodeURIComponent(d.destino)}`, { method: 'DELETE' })
  return estado
}
const salio = (estado: number) => estado >= 200 && estado < 300

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabeceras })
  try {
    if (req.method === 'GET') return responder({ clave: (await config()).claves.publica })

    const secreto = req.headers.get('x-secreto')
    if (secreto) {
      const c = await config()
      if (secreto !== c.secreto) return responder({ error: 'sin-permiso' }, 403)
      const { avisos } = await req.json() as { avisos: (Aviso | Resumen)[] }
      const usuarios = [...new Set(avisos.map(a => a.usuario))]
      const filas: Fila[] = await base(`dispositivos?select=usuario,destino,p256dh,auth,sitio&usuario=in.(${usuarios.join()})`)
      const estados = await Promise.all(avisos.flatMap(a => filas.filter(d => d.usuario === a.usuario).map(async d => {
        try {
          if ('total' in a) return await mandar(d, mensaje(a.total === 1 ? 'Hoy tenés 1 actividad' : `Hoy tenés ${a.total} actividades`, textoResumen(a), 'resumen', d.sitio), c.claves, 4 * 3600)
          return await mandar(d, mensaje(a.titulo, cuando(a), `${a.id}|${a.fecha}`, d.sitio), c.claves, Math.max(300, a.faltan * 60))
        } catch (e) {
          console.error('aviso', e) // un dato roto de una cuenta no frena a las demás
          return 0
        }
      })))
      const enviados = estados.filter(salio).length
      console.log(`avisos ${avisos.length}, envíos ${enviados} de ${estados.length}`)
      return responder({ enviados, total: estados.length })
    }

    // Con las credenciales de quien pide, las reglas de la base solo devuelven sus dispositivos
    const Authorization = req.headers.get('Authorization'), apikey = req.headers.get('apikey')
    if (!Authorization || !apikey) return responder({ error: 'sin-sesion' }, 401)
    const { destino } = await req.json()
    const [d]: Fila[] = await base(`dispositivos?select=usuario,destino,p256dh,auth,sitio&destino=eq.${encodeURIComponent(String(destino))}`, {}, { apikey, Authorization })
    if (!d) return responder({ error: 'sin-dispositivo' }, 404)
    const estado = await mandar(d, mensaje('Los avisos funcionan', 'Así te voy a avisar antes de cada actividad.', 'prueba', d.sitio), (await config()).claves, 300)
    return salio(estado) ? responder({ listo: true }) : responder({ error: 'envio', estado }, 502)
  } catch (e) {
    console.error(e)
    return responder({ error: 'pedido' }, 500)
  }
})
