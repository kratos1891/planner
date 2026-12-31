// Tus pendientes en texto, para el widget de Android: KWGT muestra lo que contesta una dirección.
//   GET ?k=CLAVE → "HOY\n15:00 Dentista\n• Comprar pan\n\nMAÑANA\n…"
// La clave se crea en el planner (AjustesAndroid.tsx). Acá solo se guarda su huella: ver src/enlaces.ts.
// Con este enlace solo se lee: no anota, no cambia y no ve los otros apartados.
import { filaDeEnlace } from '../../../src/enlaces.ts'
import { ajenos, planDe } from '../../../src/widget/lista.ts'
import { enRenglones } from '../../../src/widget/texto.ts'
import { eventosDe, filasDe } from '../agenda.ts'
import { base, enZona, texto, zonaDe } from '../base.ts'

export async function atender(req: Request): Promise<Response> {
  if (req.method !== 'GET') return texto('', 405)
  try {
    const k = new URL(req.url).searchParams.get('k') ?? ''
    const enlaces = /^[0-9a-f]{48}$/.test(k) ? await base<{ usuario: string; datos: { creada: string; zona: string } }[]>(`elementos?clave=eq.${encodeURIComponent(await filaDeEnlace('lista', k))}&datos=not.is.null&select=usuario,datos`) : []
    // Con 200: es lo que se tiene que leer en el widget
    if (enlaces.length !== 1) return texto('Este widget quedó desconectado. Creá otra fórmula en el planner: Perfil, Cuenta.')
    const [{ usuario, datos }] = enlaces
    const [filas, zona] = await Promise.all([filasDe(usuario), zonaDe(usuario, datos.zona)])
    const ahora = enZona(new Date(), zona), plan = planDe(filas)
    const { eventos } = await eventosDe(usuario, ahora, zona).catch(() => ({ eventos: () => [] }))
    return texto(enRenglones(plan, ahora, ajenos(plan, eventos, ahora)))
  } catch (e) {
    console.error((e as Error).message)
    return texto('El planner no pudo responder.', 500)
  }
}
