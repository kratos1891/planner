// Política de seguridad de la página. vite.config.ts la escribe en index.html al publicar: si algo
// malicioso se colara, el navegador no lo ejecuta ni le deja mandar datos a otro lado.

/** Con quién puede hablar la página, además de Supabase. Un servicio que falte acá no va a responder. */
export const conexiones = [
  'https://api.open-meteo.com',
  'https://api.pwnedpasswords.com',
  'http://127.0.0.1:*', 'http://localhost:*', 'https://*.ts.net', // Voice Studio en esta PC, o en otra por Tailscale
]

/** `programa` y `estilo` son las huellas de lo único que puede correr dentro de la página. */
export const politica = (nube: string, programa: string, estilo: string) => [
  "default-src 'none'",
  `script-src 'self' ${programa}`,
  `style-src ${estilo}`,
  "img-src 'self' data: blob: https://*.googleusercontent.com", // la foto de Google
  "font-src 'self' data:", // las letras más chicas quedan dentro de la página
  'media-src blob:',
  `connect-src ${["'self'", nube, nube.replace(/^http/, 'ws'), ...conexiones].join(' ')}`,
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')
