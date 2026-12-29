export type Aviso = { usuario: string; id: string; titulo: string; fecha: string; hora: string; faltan: number; dias: number }

/** "En 1 hora, a las 15:00", "Mañana a las 9:00". Lo cercano se dice en tiempo; lo lejano, por el día. */
export function cuando({ fecha, hora, faltan, dias }: Pick<Aviso, 'fecha' | 'hora' | 'faltan' | 'dias'>) {
  const h = hora.replace(/^0/, '')
  const alas = `a ${/^1:/.test(h) ? 'la' : 'las'} ${h}`
  if (faltan <= 1) return `Es ahora, ${alas}`
  if (faltan < 60) return `En ${faltan} minutos, ${alas}`
  if (faltan < 180) {
    const horas = Math.floor(faltan / 60), min = faltan % 60
    return `En ${horas} hora${horas > 1 ? 's' : ''}${min ? ` y ${min} min` : ''}, ${alas}`
  }
  if (dias === 0) return `Hoy ${alas}`
  if (dias === 1) return `Mañana ${alas}`
  const dia = new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-UY', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(',', '')
  return `El ${dia} ${alas}`
}

/** Formato de Declarative Web Push: Safari lo muestra solo; en los demás lo lee public/avisos.js. */
export const mensaje = (titulo: string, cuerpo: string, tag: string, sitio: string) => ({
  web_push: 8030,
  notification: { title: titulo.slice(0, 200), body: cuerpo, tag, lang: 'es', navigate: sitio, icon: new URL('icono-192.png', sitio).href },
})
