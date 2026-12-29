// Lo que Siri le pide al planner, desde un atajo de la app Atajos del iPhone.
//   GET ?k=CLAVE&t=lo que se dijo → qué contestar, en texto. Sin nada dicho, cuenta el día.
// También sirve mandar lo dicho en el cuerpo (POST), como texto o dentro de un JSON.
// La clave se crea en el planner (AjustesSiri.tsx). Acá solo se guarda su huella, en una fila de la cuenta: ver filaSiri.
// Usa las mismas reglas que la app. Cuando cambian hay que volver a subirla: ver CLAUDE.md.
import { clave as diaDe, sumarDias } from '../../../src/datos.ts'
import { repartir, type Leido } from '../../../src/eventos.ts'
import { atenderSiri, filaSiri, type Memoria } from '../../../src/siri.ts'
import { armar } from '../../../src/sincronizar.ts'
import type { Fila } from '../../../src/widget/lista.ts'
import { conversar } from '../asistente/groq.ts'
import { traer, type Conectado } from '../calendario/bajar.ts'

declare const Deno: { env: { get: (nombre: string) => string | undefined } }

const texto = (cuerpo: string, status = 200) => new Response(cuerpo, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

/** Con la llave del servidor, que ve las filas de todas las cuentas: cada pedido va siempre con su `usuario`. */
async function base<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  const llave = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default || ''
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/${ruta}`, {
    method: cuerpo ? 'POST' : 'GET', body: cuerpo ? JSON.stringify(cuerpo) : undefined, signal: AbortSignal.timeout(10_000),
    headers: { apikey: llave, ...(llave.startsWith('ey') && { Authorization: `Bearer ${llave}` }), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
  })
  if (!r.ok) throw new Error(`base ${r.status}`)
  return (cuerpo ? undefined : await r.json()) as T
}

/** De a mil, que es lo más que devuelve la base por vez. */
async function filasDe(usuario: string) {
  const todas: Fila[] = []
  for (;;) {
    const mas = await base<Fila[]>(`elementos?usuario=eq.${usuario}&datos=not.is.null&select=clave,datos&order=clave&limit=1000&offset=${todas.length}`)
    todas.push(...mas)
    if (mas.length < 1000) return todas
  }
}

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

/** Esa hora vista desde esa zona, como si fuera la de acá: las reglas del planner trabajan con la hora local. */
const enZona = (d: Date, zona: string) => new Date(d.toLocaleString('sv', { timeZone: zona }).replace(' ', 'T'))
const buenaZona = (z: unknown) => { try { return typeof z === 'string' && !!new Date().toLocaleString('sv', { timeZone: z }) } catch { return false } }

/** Los de Google, si llegan a tiempo: Siri no espera mucho. */
async function eventosDe(usuario: string, ahora: Date, zona: string) {
  const hoy = diaDe(ahora), conectados = await base<Conectado[]>(`calendarios_google?usuario=eq.${usuario}&select=id,nombre,direccion&order=agregado`)
  const tarde = new Promise<undefined>(ok => { setTimeout(ok, 5000) })
  const leidos: Leido[] = await Promise.all(conectados.map(async c => await Promise.race([traer(c, sumarDias(hoy, -1), sumarDias(hoy, 90)), tarde]) ?? { id: c.id, nombre: c.nombre, fallo: 'no-responde' }))
  const mover = (s: string) => /Z$/.test(s) ? enZona(new Date(s), zona).toISOString() : s
  const dias = repartir(leidos.map(c => ({ ...c, eventos: c.eventos?.map(e => 'dia' in e ? e : { ...e, inicio: mover(e.inicio), fin: mover(e.fin) }) })))
  return { eventos: (f: string) => dias.get(f) ?? [], falta: leidos.some(c => c.fallo) }
}

export async function atender(req: Request): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'POST') return texto('', 405)
  try {
    const k = new URL(req.url).searchParams.get('k') ?? ''
    const clave = await filaSiri(k)
    const enlaces = /^[0-9a-f]{48}$/.test(k) ? await base<{ usuario: string; datos: { creada: string; zona: string } & Memoria }[]>(`elementos?clave=eq.${encodeURIComponent(clave)}&datos=not.is.null&select=usuario,datos`) : []
    if (enlaces.length !== 1) return texto('Este enlace ya no funciona. Creá otro en el planner: Perfil, Cuenta.', 404)
    const [{ usuario, datos: { creada, zona: deAlla, ...memoria } }] = enlaces

    const [dicho, filas, moviles, permiso] = await Promise.all([
      loDicho(req), filasDe(usuario),
      base<{ zona: string }[]>(`dispositivos?usuario=eq.${usuario}&select=zona&order=actualizado.desc&limit=1`), // si viajó, el teléfono avisa la zona nueva
      Deno.env.get('GROQ_API_KEY') ? base<unknown[]>(`asistente_usuarios?usuario=eq.${usuario}&select=usuario`) : [],
    ])
    const zona = [moviles[0]?.zona, deAlla].find(buenaZona) ?? 'America/Montevideo', ahora = enZona(new Date(), zona)
    const { eventos, falta } = await eventosDe(usuario, ahora, zona).catch(() => ({ eventos: () => [], falta: true }))
    const plan = armar(Object.fromEntries(filas.map(f => [f.clave, f.datos])))
    const r = await atenderSiri({
      plan, dicho: dicho || 'qué tengo hoy', ahora, nombre: plan.perfil.nombre, eventos, memoria,
      preguntar: permiso.length === 1 ? async p => (await conversar({ ...p, agenda: p.agenda.slice(0, 7000) })).dijo : undefined,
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
