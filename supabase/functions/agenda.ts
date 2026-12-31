// Lo que hay anotado en una cuenta, para las funciones que contestan sin sesión: Siri y el widget de Android.
import { clave as diaDe, sumarDias } from '../../src/datos.ts'
import { repartir, type Leido } from '../../src/eventos.ts'
import type { Fila } from '../../src/widget/lista.ts'
import { base, enZona } from './base.ts'
import { traer, type Conectado } from './calendario/bajar.ts'

/** De a mil, que es lo más que devuelve la base por vez. */
export async function filasDe(usuario: string) {
  const todas: Fila[] = []
  for (;;) {
    const mas = await base<Fila[]>(`elementos?usuario=eq.${usuario}&datos=not.is.null&select=clave,datos&order=clave&limit=1000&offset=${todas.length}`)
    todas.push(...mas)
    if (mas.length < 1000) return todas
  }
}

/** Los de Google, si llegan a tiempo: del otro lado no esperan mucho. */
export async function eventosDe(usuario: string, ahora: Date, zona: string) {
  const hoy = diaDe(ahora), conectados = await base<Conectado[]>(`calendarios_google?usuario=eq.${usuario}&select=id,nombre,direccion&order=agregado`)
  const tarde = new Promise<undefined>(ok => { setTimeout(ok, 5000) })
  const leidos: Leido[] = await Promise.all(conectados.map(async c => await Promise.race([traer(c, sumarDias(hoy, -1), sumarDias(hoy, 90)), tarde]) ?? { id: c.id, nombre: c.nombre, fallo: 'no-responde' }))
  const mover = (s: string) => /Z$/.test(s) ? enZona(new Date(s), zona).toISOString() : s
  const dias = repartir(leidos.map(c => ({ ...c, eventos: c.eventos?.map(e => 'dia' in e ? e : { ...e, inicio: mover(e.inicio), fin: mover(e.fin) }) })))
  return { eventos: (f: string) => dias.get(f) ?? [], falta: leidos.some(c => c.fallo) }
}
