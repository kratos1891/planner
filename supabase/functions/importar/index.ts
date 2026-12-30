// Convierte un enlace, un texto o una foto en rutinas o en platos.
//   POST { que: 'rutina' | 'platos', enlace | texto | imagen, inventar? }
//     → { rutinas | platos, titulo?, url?, video? }  o, si es una planilla, { tabla }: la ordena la app

import { motivo } from '../asistente/groq.ts'
import { frenar, responder } from '../sesion.ts'
import { leer, maximoTexto } from './leer.ts'
import { ordenar, type Que } from './ordenar.ts'

const deEnlace = ['enlace', 'no-es-texto', 'no-abre', 'privado']
const resolver = (nombre: string, tipo: 'A' | 'AAAA') => Deno.resolveDns(nombre, tipo) as Promise<string[]>

Deno.serve(async req => {
  try {
    const no = await frenar(req)
    if (no) return no
    if (Number(req.headers.get('Content-Length') ?? 0) > 5_000_000) return responder({ error: 'muy-largo' }, 413)
    const c = await req.json(), que: Que | undefined = c.que === 'rutina' || c.que === 'platos' ? c.que : undefined
    const imagen = typeof c.imagen === 'string' && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(c.imagen) && c.imagen.length < 4_000_000 ? c.imagen as string : undefined
    let texto = String(c.texto ?? '').trim().slice(0, maximoTexto), sale: { titulo?: string; url?: string; video?: boolean } = {}
    if (!que || (!c.enlace && !texto && !imagen)) return responder({ error: 'pedido' }, 400)
    if (c.enlace) {
      const l = await leer(String(c.enlace).slice(0, 2000), resolver)
      sale = { titulo: l.titulo, url: l.url, video: l.video }
      if (l.tabla) return responder({ ...sale, tabla: l.tabla })
      if (que === 'platos' && l.receta) return responder({ ...sale, platos: [{ ...l.receta, momento: null, dia: null }] })
      texto = [l.titulo, l.texto].filter(Boolean).join('\n')
      if (texto.replace(/#\S+/g, '').trim().length < 15) return responder({ ...sale, [que === 'rutina' ? 'rutinas' : 'platos']: [] })
    }
    const { dijo, fallo } = await ordenar({ que, texto, imagen, inventar: c.inventar === true && que === 'platos' })
    return dijo ? responder({ ...dijo, ...sale }) : responder({ error: motivo(fallo) }, fallo?.status === 429 ? 429 : 502)
  } catch (e) {
    const que = e instanceof Error ? e.message : ''
    console.error(que)
    return deEnlace.includes(que) ? responder({ error: que }, 422) : responder({ error: e instanceof Error && e.name === 'TimeoutError' ? 'no-abre' : 'pedido' }, 400)
  }
})
