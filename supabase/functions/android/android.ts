// Lo que muestra y hace sonar la app de Android con el planner cerrado (android/ en el repositorio).
//   POST { k, zona, hechas: [{ id, fecha }] } → marca esas como hechas y contesta el paquete (src/paquete.ts).
// La clave la crea la página dentro de la app (src/android.ts). Acá solo se guarda su huella: ver src/enlaces.ts.
// Con ella no se borra, no se anota y no se ven los otros apartados, salvo a qué hora despertar.
import { filaDeEnlace } from '../../../src/enlaces.ts'
import { paqueteDe } from '../../../src/paquete.ts'
import { ajenos, buscar, completar, planDe } from '../../../src/widget/lista.ts'
import { eventosDe, filasDe } from '../agenda.ts'
import { base, enZona } from '../base.ts'

const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
const buenaZona = (z: unknown): z is string => { try { return typeof z === 'string' && !!new Date().toLocaleString('sv', { timeZone: z }) } catch { return false } }

export async function atender(req: Request): Promise<Response> {
  if (req.method !== 'POST') return responder({ error: 'metodo' }, 405)
  try {
    const pedido = await req.json().catch(() => null) as { k?: unknown; zona?: unknown; hechas?: unknown } | null
    const k = typeof pedido?.k === 'string' && /^[0-9a-f]{48}$/.test(pedido.k) ? pedido.k : undefined
    const enlaces = k ? await base<{ usuario: string }[]>(`elementos?clave=eq.${encodeURIComponent(await filaDeEnlace('android', k))}&datos=not.is.null&select=usuario`) : []
    // La app borra su clave solo con este 401: cualquier otra falla la deja como estaba
    if (enlaces.length !== 1) return responder({ error: 'desconectada' }, 401)
    const [{ usuario }] = enlaces, zona = buenaZona(pedido!.zona) ? pedido!.zona : 'America/Montevideo'
    const ahora = enZona(new Date(), zona), filas = await filasDe(usuario)
    let plan = planDe(filas)
    const hechas = Array.isArray(pedido!.hechas) ? pedido!.hechas.slice(0, 50) as { id?: unknown; fecha?: unknown }[] : []
    const cambios = new Map<string, unknown>()
    for (const h of hechas) {
      const o = typeof h?.id === 'string' && typeof h.fecha === 'string' && /^(\d{4}-\d\d-\d\d)?$/.test(h.fecha) ? buscar(plan, h.id, h.fecha) : undefined
      if (!o || o.estado) continue // ya no está, o se resolvió en otro lado
      for (const c of completar(plan, o, ahora)) cambios.set(c.clave, c.datos)
      plan = planDe([...filas.filter(f => !cambios.has(f.clave)), ...[...cambios].map(([clave, datos]) => ({ clave, datos }))])
    }
    if (cambios.size) await base('elementos?on_conflict=usuario,clave', [...cambios].map(([clave, datos]) => ({ usuario, clave, datos })))
    const { eventos } = await eventosDe(usuario, ahora, zona).catch(() => ({ eventos: () => [] }))
    return responder(paqueteDe(plan, ahora, ajenos(plan, eventos, ahora)))
  } catch (e) {
    console.error((e as Error).message)
    return responder({ error: 'pedido' }, 500)
  }
}
