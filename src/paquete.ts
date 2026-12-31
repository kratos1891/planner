import { cuando, textoResumen } from '../supabase/functions/avisos/texto.ts'
import { aFecha, clave, delDia, enMinutos, sumarDias, type Ocurrencia, type Planner } from './datos.ts'
import { despiertaEl } from './dormir.ts'
import { grupos } from './widget/lista.ts'

/**
 * Todo lo que la app de Android necesita para mostrar el widget, avisar y hacer sonar la alarma sin abrir la página.
 * Lo arman la página, apenas algo cambia, y la función `android`, cuando el teléfono pregunta. Las horas van sin
 * zona ("2026-12-31T07:00"): son las del reloj del teléfono.
 */
export type Paquete = {
  dia: string // de qué día es: si ya pasó, el widget lo dice
  faltan: number // de hoy
  total: number
  grupos: { titulo: string; lista: { id: string; fecha: string; titulo: string; hora?: string; color?: string; ajeno?: true }[] }[]
  alarmas: string[]
  avisos: { id: string; cuando: string; titulo: string; texto: string }[]
}

const entran = 40, diasDeAlarma = 14, diasDeAvisos = 3
const masLargo = 7 // un aviso puede ser de una semana antes

const minuto = (d: Date) => `${clave(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
const en = (fecha: string, hora: string, menos = 0) => { const d = aFecha(fecha); d.setHours(0, enMinutos(hora) - menos, 0, 0); return d }

/** Las mismas reglas que privado.avisos_de en supabase/migrations: de noche espera, salvo que para entonces ya haya empezado. */
function momento(inicio: Date, justo: Date, silencio: Planner['perfil']['silencio']) {
  if (!silencio) return justo
  const { desde, hasta } = silencio, hora = minuto(justo).slice(11), dia = clave(justo)
  const fin = desde > hasta ? hora >= desde ? en(sumarDias(dia, 1), hasta) : hora < hasta ? en(dia, hasta) : undefined
    : hora >= desde && hora < hasta ? en(dia, hasta) : undefined
  return fin && fin < inicio ? fin : justo
}

export function avisosDe(p: Planner, ahora: Date): Paquete['avisos'] {
  const hoy = clave(ahora), limite = en(sumarDias(hoy, diasDeAvisos), '00:00'), { perfil } = p
  const salen = new Map<string, Paquete['avisos'][number] & { antes: number }>()
  for (let n = 0; n <= diasDeAvisos + masLargo; n++) {
    const fecha = sumarDias(hoy, n), faltan = delDia(p, fecha).filter(o => !o.estado)
    for (const o of faltan) for (const antes of o.hora ? o.avisos ?? perfil.avisos : []) {
      const inicio = en(fecha, o.hora!), cae = momento(inicio, en(fecha, o.hora!, antes), perfil.silencio)
      if (cae <= ahora || cae >= limite) continue
      const id = `${o.actividad.id}|${fecha}`, k = `${id}|${minuto(cae)}`
      if ((salen.get(k)?.antes ?? Infinity) <= antes) continue // si coinciden dos de lo mismo, sale uno
      const dias = Math.round((aFecha(fecha).getTime() - aFecha(clave(cae)).getTime()) / 864e5)
      salen.set(k, { id, antes, cuando: minuto(cae), titulo: o.titulo.slice(0, 200), texto: cuando({ fecha, hora: o.hora!, faltan: Math.round((inicio.getTime() - cae.getTime()) / 6e4), dias }) })
    }
    if (perfil.resumen && n < diasDeAvisos && faltan.length && en(fecha, perfil.resumen) > ahora) {
      const primeras = [...faltan].sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99')).slice(0, 3).map(o => ({ titulo: o.titulo, hora: o.hora ?? null }))
      salen.set(`resumen|${fecha}`, { id: 'resumen', antes: 0, cuando: `${fecha}T${perfil.resumen}`, titulo: faltan.length === 1 ? 'Hoy tenés 1 actividad' : `Hoy tenés ${faltan.length} actividades`, texto: textoResumen({ total: faltan.length, primeras }) })
    }
  }
  return [...salen.values()].sort((a, b) => a.cuando.localeCompare(b.cuando)).slice(0, 150).map(({ antes: _, ...a }) => a)
}

export function alarmasDe(p: Planner, ahora: Date): string[] {
  if (!p.ajustes.sueño?.alarma) return []
  return Array.from({ length: diasDeAlarma }, (_, n) => sumarDias(clave(ahora), n))
    .flatMap(f => { const h = despiertaEl(p, f); return h && en(f, h) > ahora ? [`${f}T${h}`] : [] })
}

export function paqueteDe(p: Planner, ahora: Date, deGoogle: Ocurrencia[] = []): Paquete {
  const hoy = clave(ahora), armados = grupos(p, ahora, deGoogle)
  const colores = new Map(p.categorias.map(c => [c.id, c.color]))
  let libres = entran
  return {
    dia: hoy,
    faltan: delDia(p, hoy).filter(o => !o.estado).length,
    total: armados.reduce((n, g) => n + g.lista.length, 0),
    grupos: armados.flatMap(g => {
      const van = g.lista.slice(0, libres)
      libres -= van.length
      return van.length ? [{ titulo: g.titulo, lista: van.map(o => ({
        id: o.actividad.id, fecha: o.fecha, titulo: o.titulo.slice(0, 200), hora: o.hora,
        color: o.evento?.color ?? colores.get(o.categoria ?? ''), ...(o.evento && { ajeno: true as const }),
      })) }] : []
    }),
    alarmas: alarmasDe(p, ahora),
    avisos: avisosDe(p, ahora),
  }
}
