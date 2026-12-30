// Habla con Groq en nombre del planner. La clave vive en los secretos de Supabase
// (GROQ_API_KEY) y nunca llega al navegador.
//   GET                → { listo: true } si la cuenta está habilitada y hay clave
//   POST con audio     → { texto, seguro }; `pista` son palabras que suele decir la persona
//   POST con JSON      → { respuesta, acciones }

import { conversar, groq, motivo, type Mensaje } from './groq.ts'
import { leerOido } from './oido.ts'

const cabeceras = {
  'Access-Control-Allow-Origin': '*', // el acceso lo decide la sesión, no el sitio
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Content-Type': 'application/json',
}
const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: cabeceras })

async function transcribir(audio: File, pista: string) {
  let r: Response | undefined
  // Primero el que entiende mejor. Cada modelo tiene su propio cupo
  for (const modelo of ['whisper-large-v3', 'whisper-large-v3-turbo']) {
    const f = new FormData()
    f.append('file', audio, audio.name || 'voz.webm')
    f.append('model', modelo)
    f.append('language', 'es')
    f.append('temperature', '0')
    f.append('response_format', 'verbose_json')
    if (pista) f.append('prompt', pista)
    r = await groq('audio/transcriptions', { method: 'POST', body: f }).catch(() => undefined)
    if (r?.ok) return responder(leerOido(await r.json(), pista))
    console.error(modelo, r?.status ?? 'sin respuesta', r ? (await r.text()).slice(0, 400) : '')
    if (r?.status === 401) break
  }
  return falla(r)
}

const falla = (r?: Response) => responder({ error: motivo(r) }, r?.status === 429 ? 429 : 502)

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabeceras })
  try {
    // Supabase valida la sesión y sus reglas devuelven, a lo sumo, la fila de esta cuenta
    const sesion = req.headers.get('Authorization')
    if (!sesion) return responder({ error: 'sin-sesion' }, 401)
    const apikey = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY')!
    const permiso = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/asistente_usuarios?select=usuario`, { headers: { apikey, Authorization: sesion } })
    if (!permiso.ok) return responder({ error: 'sin-sesion' }, 401)
    if ((await permiso.json()).length !== 1) return responder({ error: 'sin-permiso' }, 403)
    if (!Deno.env.get('GROQ_API_KEY')) return responder({ error: 'sin-clave' }, 503)

    if (req.method === 'GET') return responder({ listo: true })
    if (Number(req.headers.get('Content-Length') ?? 0) > 5_000_000) return responder({ error: 'muy-largo' }, 413)
    if (req.headers.get('Content-Type')?.startsWith('multipart/')) {
      const f = await req.formData(), audio = f.get('audio')
      return audio instanceof File && audio.size <= 5_000_000 ? await transcribir(audio, String(f.get('pista') ?? '').slice(0, 500)) : responder({ error: 'pedido' }, 400)
    }
    const c = await req.json()
    const pregunta = String(c.pregunta ?? '').trim().slice(0, 600)
    if (!pregunta) return responder({ error: 'pedido' }, 400)
    const historial = (Array.isArray(c.historial) ? c.historial : []).slice(-6)
      .map((m: Mensaje): Mensaje => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content).slice(0, 600) }))
    const { dijo, fallo } = await conversar({ pregunta, dictado: c.dictado === true, agenda: String(c.agenda ?? '').slice(0, 7000), historial })
    return dijo ? responder(dijo) : falla(fallo)
  } catch (e) {
    console.error(e)
    return responder({ error: 'pedido' }, 400)
  }
})
