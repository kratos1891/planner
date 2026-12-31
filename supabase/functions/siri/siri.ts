// Lo que Siri le pide al planner, desde un atajo de la app Atajos del iPhone.
//   GET ?k=CLAVE&t=lo que se dijo → qué contestar, en texto. Sin nada dicho, cuenta el día.
// También sirve mandar lo dicho en el cuerpo (POST), como texto o dentro de un JSON.
// La clave se crea en el planner (AjustesSiri.tsx). Acá solo se guarda su huella, en una fila de la cuenta: ver src/enlaces.ts.
// Usa las mismas reglas que la app. Cuando cambian hay que volver a subirla: ver CLAUDE.md.
import { filaDeEnlace } from '../../../src/enlaces.ts'
import { atenderSiri, type Memoria } from '../../../src/siri.ts'
import { armar } from '../../../src/sincronizar.ts'
import { eventosDe, filasDe } from '../agenda.ts'
import { base, enZona, texto, zonaDe } from '../base.ts'
import { conversar } from '../asistente/groq.ts'

declare const Deno: { env: { get: (nombre: string) => string | undefined } }

/** De a tramos: un “50%” suelto no arruina el resto. */
const enTexto = (s: string) => s.replace(/(?:%[0-9a-f]{2})+/gi, x => { try { return decodeURIComponent(x) } catch { return x } })
/** Lo dicho, tal como venga: puede traer signos, estar codificado dos veces o venir en el cuerpo. */
export async function loDicho(req: Request) {
  let t = enTexto(enTexto(/[?&]t=(.*)$/.exec(new URL(req.url).search)?.[1] ?? ''))
  if (!t.trim() && req.method === 'POST') {
    t = (await req.text()).slice(0, 4000)
    try { t = String(Object.values(JSON.parse(t) as object).find(x => typeof x === 'string') ?? '') } catch { /* es el texto solo */ }
  }
  return t.replace(/\s+/g, ' ').trim().slice(0, 400)
}

export async function atender(req: Request): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'POST') return texto('', 405)
  try {
    const k = new URL(req.url).searchParams.get('k') ?? ''
    const clave = await filaDeEnlace('siri', k)
    const enlaces = /^[0-9a-f]{48}$/.test(k) ? await base<{ usuario: string; datos: { creada: string; zona: string } & Memoria }[]>(`elementos?clave=eq.${encodeURIComponent(clave)}&datos=not.is.null&select=usuario,datos`) : []
    if (enlaces.length !== 1) return texto('Este enlace ya no funciona. Creá otro en el planner: Perfil, Cuenta.', 404)
    const [{ usuario, datos: { creada, zona: deAlla, ...memoria } }] = enlaces

    const [dicho, filas, zona, permiso] = await Promise.all([
      loDicho(req), filasDe(usuario),
      zonaDe(usuario, deAlla),
      Deno.env.get('GROQ_API_KEY') ? base<unknown[]>(`asistente_usuarios?usuario=eq.${usuario}&select=usuario`) : [],
    ])
    const ahora = enZona(new Date(), zona)
    const { eventos, falta } = await eventosDe(usuario, ahora, zona).catch(() => ({ eventos: () => [], falta: true }))
    const plan = armar(Object.fromEntries(filas.map(f => [f.clave, f.datos])))
    const r = await atenderSiri({
      plan, dicho: dicho || 'qué tengo hoy', ahora, nombre: plan.perfil.nombre, eventos, memoria,
      preguntar: permiso.length === 1 ? async p => (await conversar({ ...p, dictado: true, agenda: p.agenda.slice(0, 7000) })).dijo : undefined,
    })
    // Lo que se deshace no puede ser más grande que lo que entra en una fila
    const recuerdo = JSON.stringify(r.memoria.antes ?? []).length > 7000 ? { ...r.memoria, antes: undefined } : r.memoria
    await base('elementos?on_conflict=usuario,clave', [...r.cambios, { clave, datos: { creada, zona: deAlla, ...recuerdo } }].map(f => ({ usuario, clave: f.clave, datos: f.datos })))
    return texto(falta && !r.cambios.length ? `${r.texto} No pude mirar Google Calendar.` : r.texto)
  } catch (e) {
    console.error((e as Error).message)
    return texto('El planner no pudo responder. Probá de nuevo en un rato.', 500)
  }
}
