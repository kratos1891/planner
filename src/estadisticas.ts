import { delDia, esHabito, semanaDe, sumarDias, type Categoria, type Ocurrencia, type Planner } from './datos'

const minutos = (os: Ocurrencia[]) => os.reduce((n, o) => n + (o.minutos ?? 0), 0)
const hechas = (os: Ocurrencia[]) => os.filter(o => o.estado === 'hecha')

export function estadisticas(p: Planner, hoy: string) {
  const dias = semanaDe(hoy).map(f => ({ fecha: f, todas: delDia(p, f) }))
  const todas = dias.flatMap(d => d.todas), si = hechas(todas)
  // Contra la semana pasada hasta el mismo día, para que un lunes no parezca una caída
  const antes = semanaDe(sumarDias(hoy, -7)).filter(f => f <= sumarDias(hoy, -7)).flatMap(f => hechas(delDia(p, f)))
  const habitos = dias.filter(d => d.fecha <= hoy).flatMap(d => d.todas.filter(o => esHabito(o.actividad)))
  const mejor = dias.map(d => ({ fecha: d.fecha, minutos: minutos(hechas(d.todas)), cantidad: hechas(d.todas).length }))
    .filter(d => d.cantidad).sort((a, b) => b.minutos - a.minutos || b.cantidad - a.cantidad)[0]
  const fila = (id: string | undefined) => {
    const de = todas.filter(o => o.categoria === id), listas = hechas(de)
    return {
      hechas: listas.length, minutos: minutos(listas), previstos: minutos(de),
      siguiente: de.find(o => !o.estado && o.fecha >= hoy),
    }
  }
  return {
    minutos: minutos(si), diferencia: minutos(si) - minutos(antes),
    hechas: si.length, total: todas.length, antes: antes.length,
    habitos: habitos.length ? Math.round((hechas(habitos).length / habitos.length) * 100) : undefined,
    mejor, fila,
  }
}

/** Semanas seguidas llegando a la meta. La actual suma si ya llegó, y no corta si todavía no. */
export function semanasSeguidas(p: Planner, c: Categoria, hoy: string) {
  const meta = p.metas[c.id] ?? 0
  if (!meta) return 0
  const porId = new Map(p.actividades.map(a => [a.id, a]))
  const cuenta = new Map<string, number>()
  for (const [k, r] of Object.entries(p.registros)) {
    if (r.estado !== 'hecha') continue
    const [id, f] = k.split('|')
    if ((r.campos ?? porId.get(id))?.categoria !== c.id) continue
    const lunes = semanaDe(f)[0]
    cuenta.set(lunes, (cuenta.get(lunes) ?? 0) + 1)
  }
  const lunes = semanaDe(hoy)[0]
  const llego = (f: string) => (cuenta.get(f) ?? 0) >= meta
  let n = llego(lunes) ? 1 : 0
  for (let f = sumarDias(lunes, -7); llego(f); f = sumarDias(f, -7)) n++
  return n
}
