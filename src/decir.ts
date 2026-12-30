import { nombreDia, sumarDias, type Ocurrencia } from './datos.ts'

// Cómo se dice en voz alta.

export function horaHablada(hora: string) {
  const h = Number(hora.slice(0, 2)), m = Number(hora.slice(3))
  const doce = h % 12 || 12
  const min = m === 0 ? '' : m === 30 ? ' y media' : m === 15 ? ' y cuarto' : ` y ${m}`
  const momento = h < 6 ? 'de la madrugada' : h < 12 ? 'de la mañana' : h === 12 ? 'del mediodía' : h < 20 ? 'de la tarde' : 'de la noche'
  return `${doce === 1 ? 'la' : 'las'} ${doce}${min} ${momento}`
}
export const cuando = (f: string, hoy: string) =>
  f === hoy ? 'hoy' : f === sumarDias(hoy, 1) ? 'mañana' : f === sumarDias(hoy, -1) ? 'ayer' : `el ${nombreDia(f)}`
export const duracion = (n: number) => {
  const h = Math.floor(n / 60), m = n % 60
  return [h && `${h} ${h === 1 ? 'hora' : 'horas'}`, m && `${m} ${m === 1 ? 'minuto' : 'minutos'}`].filter(Boolean).join(' y ')
}
export const lista = (xs: string[], max = 8) => {
  const v = xs.length > max ? [...xs.slice(0, max), `${xs.length - max} más`] : xs
  return v.length < 2 ? v.join('') : `${v.slice(0, -1).join(', ')} y ${v.at(-1)}`
}
export const cosas = (n: number) => n === 1 ? '1 cosa' : `${n} cosas`
export const conHora = (o: Ocurrencia) => o.hora ? `a ${horaHablada(o.hora)}, ${o.titulo}` : o.titulo
