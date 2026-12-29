// Web Push con lo que trae el navegador: cifrado RFC 8291 y firma VAPID RFC 8292.
// Usa solo WebCrypto, así que se prueba igual en Node (src/push.test.ts).

export type Destino = { destino: string; p256dh: string; auth: string }
export type Claves = { publica: string; privada: JsonWebKey }

const texto = new TextEncoder()
export const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const de64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const unir = (...p: Uint8Array[]) => {
  const r = new Uint8Array(p.reduce((n, x) => n + x.length, 0))
  p.reduce((n, x) => (r.set(x, n), n + x.length), 0)
  return r
}
const curva = { name: 'ECDH', namedCurve: 'P-256' }
const firma = { name: 'ECDSA', namedCurve: 'P-256' }

export async function crearClaves(): Promise<Claves> {
  const k = await crypto.subtle.generateKey(firma, true, ['sign', 'verify']) as CryptoKeyPair
  return {
    publica: b64(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey))),
    privada: await crypto.subtle.exportKey('jwk', k.privateKey),
  }
}

async function derivar(sal: Uint8Array, secreto: Uint8Array, info: Uint8Array, largo: number) {
  const k = await crypto.subtle.importKey('raw', secreto as BufferSource, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal as BufferSource, info: info as BufferSource }, k, largo * 8))
}

export async function cifrar(mensaje: string, d: Destino) {
  const suya = de64(d.p256dh)
  const mia = await crypto.subtle.generateKey(curva, true, ['deriveBits']) as CryptoKeyPair
  const publica = new Uint8Array(await crypto.subtle.exportKey('raw', mia.publicKey))
  const compartido = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'ECDH', public: await crypto.subtle.importKey('raw', suya as BufferSource, curva, false, []) }, mia.privateKey, 256))
  const base = await derivar(de64(d.auth), compartido, unir(texto.encode('WebPush: info\0'), suya, publica), 32)
  const sal = crypto.getRandomValues(new Uint8Array(16))
  const clave = await derivar(sal, base, texto.encode('Content-Encoding: aes128gcm\0'), 16)
  const iv = await derivar(sal, base, texto.encode('Content-Encoding: nonce\0'), 12)
  const aes = await crypto.subtle.importKey('raw', clave as BufferSource, 'AES-GCM', false, ['encrypt'])
  const cuerpo = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, aes, unir(texto.encode(mensaje), Uint8Array.of(2)) as BufferSource))
  return unir(sal, Uint8Array.of(0, 0, 16, 0, publica.length), publica, cuerpo) // registros de 4096
}

export async function autorizar(destino: string, c: Claves, ahora = Date.now()) {
  const parte = (o: object) => b64(texto.encode(JSON.stringify(o)))
  const dato = `${parte({ typ: 'JWT', alg: 'ES256' })}.${parte({ aud: new URL(destino).origin, exp: Math.floor(ahora / 1000) + 12 * 3600, sub: 'https://kratos1891.github.io/planner/' })}`
  const k = await crypto.subtle.importKey('jwk', c.privada, firma, false, ['sign'])
  const f = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, texto.encode(dato))
  return `vapid t=${dato}.${b64(new Uint8Array(f))}, k=${c.publica}`
}

/** Devuelve el estado HTTP del servicio del navegador; 404 y 410 quieren decir que ese dispositivo ya no está. */
export async function enviar(d: Destino, mensaje: object, claves: Claves, segundos: number): Promise<number> {
  const cuerpo = await cifrar(JSON.stringify(mensaje), d)
  const pedir = async () => {
    const r = await fetch(d.destino, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: await autorizar(d.destino, claves), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
        TTL: String(segundos), Urgency: 'high',
      },
      body: cuerpo as BodyInit,
    })
    if (!r.ok) console.error('push', new URL(d.destino).host, r.status, (await r.text()).slice(0, 200))
    return r.status
  }
  const primero = await pedir().catch(e => (console.error('push', String(e)), 0))
  return primero && primero < 500 && primero !== 429 ? primero : pedir().catch(() => 0)
}
