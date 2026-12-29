import type { Mensaje } from '../supabase/functions/asistente/groq.ts'
import { clave, seRepite, type Planner } from './datos.ts'
import type { Eventos } from './eventos.ts'
import { agenda, preparar } from './libre.ts'
import { pideTutorial, responder, type Ultima } from './reglas.ts'
import { aplanar } from './sincronizar.ts'
import { cambios, type Fila } from './widget/lista.ts'

/** Lo que el enlace de Siri recuerda de un pedido al otro. Se guarda junto con él. */
export type Memoria = { cuando?: number; dicho?: string; texto?: string; ultima?: Ultima; antes?: Fila[]; creadas?: string[]; charla?: Mensaje[] }
type Pedido = {
  plan: Planner; dicho: string; ahora: Date; nombre: string; eventos: Eventos; memoria: Memoria; reloj?: number
  /** Groq, si la cuenta lo tiene. Sin respuesta, no pudo. */
  preguntar?: (p: { pregunta: string; agenda: string; historial: Mensaje[] }) => Promise<{ respuesta: unknown; acciones: unknown } | undefined>
}

const rato = 10 * 60_000

/** La clave del enlace no se guarda en ningún lado. En la cuenta queda esta fila, con su huella. */
export const filaSiri = async (clave: string) =>
  `siri|${Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clave))), x => x.toString(16).padStart(2, '0')).join('')}`

/**
 * Un pedido dicho a Siri, con las mismas reglas que el asistente de la app. Devuelve qué contestar y qué guardar;
 * con `datos` nulos la fila se borra. El enlace se puede escapar, así que no borra lo que ya estaba,
 * solo lo que se anotó por acá hace un rato.
 */
export async function atenderSiri({ plan: p, dicho, ahora, nombre, eventos, memoria, preguntar, reloj = Date.now() }: Pedido): Promise<{ texto: string; cambios: Fila[]; memoria: Memoria }> {
  const hoy = clave(ahora), previas = aplanar(p)
  const reciente: Memoria = memoria.cuando && reloj - memoria.cuando < rato ? memoria : {}
  // Si se corta la conexión el iPhone lo manda otra vez: no se hace dos veces
  if (reciente.texto && reciente.dicho === dicho && reloj - reciente.cuando! < 20_000) return { texto: reciente.texto, cambios: [], memoria }

  const decir = (texto: string, hechos: Fila[] = [], ultima = reciente.ultima, nuevas: string[] = []) => ({
    texto,
    cambios: hechos,
    memoria: {
      cuando: reloj, dicho, texto, ultima,
      antes: hechos.length ? hechos.map(f => ({ clave: f.clave, datos: previas[f.clave] ?? null })) : reciente.antes,
      creadas: [...(reciente.creadas ?? []), ...nuevas].slice(-20),
      charla: [...(reciente.charla ?? []), { role: 'user' as const, content: dicho }, { role: 'assistant' as const, content: texto.slice(0, 600) }].slice(-6),
    },
  })
  const hacer = (texto: string, cambio: (q: Planner) => Planner, ultima?: Ultima) => {
    const q = cambio(p), quedan = aplanar(q), borradas = Object.keys(previas).filter(k => !(k in quedan))
    if (borradas.some(k => k.startsWith('actividad|') && !reciente.creadas?.includes(k.slice(10)))) return decir('Para borrar, abrí el planner.')
    const nuevas = q.actividades.filter(a => !p.actividades.some(b => b.id === a.id))
    return decir(texto, [...cambios(p, q), ...borradas.map(k => ({ clave: k, datos: null }))],
      ultima ?? (nuevas.length === 1 && !seRepite(nuevas[0]) ? { id: nuevas[0].id, fecha: nuevas[0].desde } : undefined), nuevas.map(a => a.id))
  }

  if (pideTutorial(dicho)) return decir('El tutorial está en el planner, en Ayuda.')
  const r = responder(dicho, p, ahora, hoy, nombre, reciente.ultima, eventos)
  if (r.vista) return decir('Las pantallas se ven abriendo el planner.')
  if (r.deshacer) return reciente.antes ? decir(r.texto, reciente.antes) : decir('No hay nada reciente para deshacer.')
  if (r.dudosa && preguntar) {
    const { texto, refs } = agenda(p, ahora, hoy, nombre, eventos)
    const m = await preguntar({ pregunta: dicho, agenda: texto, historial: reciente.charla ?? [] }).catch(() => undefined)
    const respuesta = typeof m?.respuesta === 'string' ? m.respuesta.trim() : ''
    if (respuesta) {
      const { cambio } = preparar(m!.acciones, refs, p, hoy)
      return cambio ? hacer(respuesta, cambio) : decir(respuesta)
    }
  }
  if (r.cambio) return hacer(r.texto, r.cambio, r.ultima)
  return decir(/^Eso todavía/.test(r.texto) ? 'Eso todavía no lo sé responder.' : r.texto, [], r.ultima)
}
