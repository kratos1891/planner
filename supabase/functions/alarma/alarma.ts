// A qué hora despertar, para que un atajo del iPhone ponga esa alarma en Reloj.
//   GET ?k=CLAVE → "07:00", o "no" si en las próximas 24 horas no suena ninguna.
//   GET ?k=CLAVE&a=duermo, o &a=desperte → anota esa hora en el sueño, y contesta qué anotó.
// La clave se crea en el planner (AjustesAlarma.tsx). Acá solo se guarda su huella: ver src/enlaces.ts.
// Este enlace no ve nada más de la cuenta, y si algo falla contesta sin hora, para que el atajo deje la alarma como está.
import { ajustar, type Ajustes } from '../../../src/apartados.ts'
import { clave as diaDe, enHora, plannerInicial } from '../../../src/datos.ts'
import { acostarse, alarmaParaPoner, levantarse, nocheActual, type Noche } from '../../../src/dormir.ts'
import { filaDeEnlace } from '../../../src/enlaces.ts'
import { base, enZona, texto, zonaDe } from '../base.ts'

type Datos = { creada: string; zona: string; vista?: string; dijo?: string }

export async function atender(req: Request): Promise<Response> {
  if (req.method !== 'GET') return texto('', 405)
  try {
    const u = new URL(req.url), k = u.searchParams.get('k') ?? '', pide = u.searchParams.get('a') ?? ''
    const clave = await filaDeEnlace('alarma', k)
    const enlaces = /^[0-9a-f]{48}$/.test(k) ? await base<{ usuario: string; datos: Datos }[]>(`elementos?clave=eq.${encodeURIComponent(clave)}&datos=not.is.null&select=usuario,datos`) : []
    if (enlaces.length !== 1) return texto('Este enlace ya no funciona. Creá otro en el planner, en Sueño.', 404)
    const [{ usuario, datos }] = enlaces
    const ahora = enZona(new Date(), await zonaDe(usuario, datos.zona))
    const guardar = (fila: string, contenido: unknown) => base('elementos?on_conflict=usuario,clave', [{ usuario, clave: fila, datos: contenido }])
    const leer = async <T>(fila: string) => (await base<{ datos: T }[]>(`elementos?usuario=eq.${usuario}&clave=eq.${encodeURIComponent(fila)}&datos=not.is.null&select=datos`))[0]?.datos

    if (pide === 'duermo' || pide === 'desperte') {
      const fecha = pide === 'duermo' ? nocheActual(ahora) : diaDe(ahora), era = await leer<Noche>(`noche|${fecha}`)
      const reloj = enHora(ahora.getHours() * 60 + ahora.getMinutes())
      if (pide === 'desperte' && era?.desperto) return texto(`Ya estaba anotado que te despertaste a las ${era.desperto}.`)
      const p = { ...plannerInicial, noches: era ? { [fecha]: era } : {} }
      await guardar(`noche|${fecha}`, (pide === 'duermo' ? acostarse : levantarse)(p, ahora).noches[fecha])
      return texto(pide === 'duermo' ? `Anotado: te dormiste a las ${reloj}.` : `Anotado: te despertaste a las ${reloj}.`)
    }

    const sueño = await leer<Ajustes['sueño']>('ajuste|sueño')
    const hora = alarmaParaPoner(ajustar(plannerInicial, 'sueño', sueño), ahora) ?? 'no'
    // Queda anotado para que el planner muestre si el iPhone la está leyendo. Si esto falla, la hora sirve igual
    await guardar(clave, { ...datos, vista: new Date().toISOString(), dijo: hora }).catch(() => {})
    return texto(hora)
  } catch (e) {
    console.error((e as Error).message)
    return texto('El planner no pudo responder.', 500)
  }
}
