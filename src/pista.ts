import { menuDe } from './apartados.ts'
import type { Planner } from './datos.ts'
import { simple } from './frase.ts'

const largo = 480 // Whisper lee unas 220 fichas; lo que pase de ahí lo rechaza

/** Cómo se le habla al planner y las palabras propias de cada persona, para que el dictado las reconozca y las escriba igual. */
export function pistaDe(p: Planner): string {
  const vistas = new Set<string>(), nombres: string[] = []
  const recientes = [...p.actividades].sort((a, b) => (b.orden ?? 0) - (a.orden ?? 0) || b.desde.localeCompare(a.desde)).map(a => a.titulo)
  for (const x of [...recientes.slice(0, 40), ...menuDe(p).map(a => a.nombre), ...p.rutinas.map(r => r.nombre), ...p.platos.map(x => x.nombre), ...p.categorias.map(c => c.nombre)]) {
    const t = x.replace(/\s+/g, ' ').trim(), k = simple(t)
    // Una frase larga no enseña ninguna palabra, y si se dictó mal repetiría el error
    if (!t || t.length > 32 || t.split(' ').length > 4 || vistas.has(k)) continue
    vistas.add(k)
    nombres.push(t)
  }
  let t = 'Anotame dentista mañana a las 15:30. ¿Qué tengo hoy? Marcá gimnasio como hecho. Pasá la reunión al viernes. '
  for (const n of nombres) { if (t.length + n.length + 2 > largo) break; t += `${n}, ` }
  return t.replace(/, $/, '.').trim()
}
