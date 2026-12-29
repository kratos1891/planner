import { leer, type Evento } from './leer.ts'

const tope = 6_000_000
/** Baja el archivo de Google. La dirección es secreta: no va a los registros ni adentro de los errores. */
export async function bajar(direccion: string) {
  let r: Response
  try { r = await fetch(direccion, { redirect: 'error', signal: AbortSignal.timeout(15_000), headers: { Accept: 'text/calendar' } }) } catch { throw new Error('no-responde') }
  if (!r.ok || !r.body) {
    await r.body?.cancel()
    throw new Error(r.status === 404 || r.status === 403 ? 'no-existe' : 'no-responde')
  }
  const lector = r.body.getReader(), decodificar = new TextDecoder()
  let t = '', bytes = 0
  for (;;) {
    const { done, value } = await lector.read()
    if (done) return t + decodificar.decode()
    if ((bytes += value.length) > tope) { await lector.cancel(); throw new Error('muy-grande') }
    t += decodificar.decode(value, { stream: true })
  }
}
// En una agenda propia, el calendario se llama como el correo de su dueño
const duenio = (direccion: string) => decodeURIComponent(direccion.split('/')[5] ?? '').toLowerCase()
export const motivo = (e: unknown) => ['no-existe', 'no-responde', 'muy-grande'].find(m => m === (e as Error).message) ?? 'ilegible'

export type Conectado = { id: string; nombre: string; direccion: string }
/** Los eventos de ese calendario entre dos días, o por qué no se pudieron leer. */
export async function traer({ id, nombre, direccion }: Conectado, desde: string, hasta: string): Promise<{ id: string; nombre: string; eventos?: Evento[]; fallo?: string }> {
  try {
    const { eventos, cortado } = leer(await bajar(direccion), desde, hasta, duenio(direccion))
    if (cortado) console.warn('calendario cortado')
    return { id, nombre, eventos }
  } catch (e) { return { id, nombre, fallo: motivo(e) } }
}
