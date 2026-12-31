/** Los enlaces que abren sin sesión, desde un atajo del iPhone o el widget de Android. Cada uno sirve solo para lo suyo. */
export type Enlace = 'siri' | 'alarma' | 'lista'

/** La clave del enlace no se guarda en ningún lado. En la cuenta queda esta fila, con su huella. */
export const filaDeEnlace = async (tipo: Enlace, clave: string) =>
  `${tipo}|${Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clave))), x => x.toString(16).padStart(2, '0')).join('')}`
