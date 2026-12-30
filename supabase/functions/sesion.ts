// Lo que comparten las funciones que usa la app con la sesión abierta y que gastan el cupo de Groq.
declare const Deno: { env: { get: (nombre: string) => string | undefined } }

export const cabeceras = {
  'Access-Control-Allow-Origin': '*', // el acceso lo decide la sesión, no el sitio
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Content-Type': 'application/json',
}
export const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: cabeceras })

/** Por qué no puede pasar, si no puede: Supabase valida la sesión y sus reglas devuelven, a lo sumo, la fila de esta cuenta. */
export async function frenar(req: Request): Promise<Response | undefined> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabeceras })
  const sesion = req.headers.get('Authorization')
  if (!sesion) return responder({ error: 'sin-sesion' }, 401)
  const apikey = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY')!
  const permiso = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/asistente_usuarios?select=usuario`, { headers: { apikey, Authorization: sesion } })
  if (!permiso.ok) return responder({ error: 'sin-sesion' }, 401)
  if ((await permiso.json()).length !== 1) return responder({ error: 'sin-permiso' }, 403)
  if (!Deno.env.get('GROQ_API_KEY')) return responder({ error: 'sin-clave' }, 503)
}
