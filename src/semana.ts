import { enMinutos, type Ocurrencia } from './datos'

export const PASO = 15 // minutos a los que se ajusta el arrastre
export const SIN_DURACION = 30 // alto con el que se dibuja lo que no dice cuánto dura

export type Lugar = { o: Ocurrencia; inicio: number; fin: number; columna: number; columnas: number }

/** Reparte en columnas lo que se superpone, para que nada tape a nada. */
export function acomodar(os: Ocurrencia[]): Lugar[] {
  const lugares = os.filter(o => o.hora).map(o => {
    const inicio = enMinutos(o.hora!)
    return { o, inicio, fin: Math.min(1440, inicio + Math.max(o.minutos ?? SIN_DURACION, 20)), columna: 0, columnas: 1 }
  }).sort((a, b) => a.inicio - b.inicio || b.fin - a.fin)
  let grupo: Lugar[] = [], fin = 0
  const cerrar = () => {
    const n = Math.max(0, ...grupo.map(l => l.columna)) + 1
    for (const l of grupo) l.columnas = n
    grupo = []
  }
  for (const l of lugares) {
    if (l.inicio >= fin) cerrar()
    while (grupo.some(x => x.columna === l.columna && x.fin > l.inicio)) l.columna++
    grupo.push(l)
    fin = Math.max(fin, l.fin)
  }
  cerrar()
  return lugares
}

export const lunesDe = (dia: Date) => new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() - ((dia.getDay() + 6) % 7))
