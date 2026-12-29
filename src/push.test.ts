import { afterEach, describe, expect, it, vi } from 'vitest'
import { autorizar, b64, cifrar, crearClaves, enviar } from '../supabase/functions/avisos/push'
import { cuando, textoResumen } from '../supabase/functions/avisos/texto'

const de64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const destino = async () => {
  const k = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair
  return { k, d: { destino: 'https://fcm.googleapis.com/fcm/send/x', p256dh: b64(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey))), auth: b64(crypto.getRandomValues(new Uint8Array(16))) } }
}

describe('avisos', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('arma el sobre cifrado y no repite la sal', async () => {
    const { d } = await destino()
    const [a, b] = [await cifrar('hola', d), await cifrar('hola', d)]
    expect(a[20]).toBe(65)
    expect(a.length).toBe(16 + 4 + 1 + 65 + 4 + 1 + 16)
    expect(b64(a.slice(0, 16))).not.toBe(b64(b.slice(0, 16)))
  })

  it('firma con la clave que anuncia', async () => {
    const c = await crearClaves()
    const m = /^vapid t=(.+)\.(.+), k=(.+)$/.exec(await autorizar('https://web.push.apple.com/abc', c))!
    expect(m[3]).toBe(c.publica)
    const k = await crypto.subtle.importKey('raw', de64(m[3]), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, de64(m[2]), new TextEncoder().encode(m[1]))).toBe(true)
    expect(JSON.parse(atob(m[1].split('.')[1])).aud).toBe('https://web.push.apple.com')
  })

  it('reintenta una vez si el servicio falla, y no si el dispositivo ya no está', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { d } = await destino(), c = await crearClaves()
    const con = (...estados: number[]) => { const f = vi.fn(async () => new Response('', { status: estados.shift() })); vi.stubGlobal('fetch', f); return f }
    let f = con(503, 201)
    expect(await enviar(d, {}, c, 60)).toBe(201)
    f = con(410)
    expect(await enviar(d, {}, c, 60)).toBe(410)
    expect(f).toHaveBeenCalledTimes(1)
  })

  it('dice cuándo es', () => {
    const t = (faltan: number, dias: number, hora = '15:00') => cuando({ fecha: '2027-01-04', hora, faltan, dias })
    expect(t(0, 0)).toBe('Es ahora, a las 15:00')
    expect(t(10, 0, '09:05')).toBe('En 10 minutos, a las 9:05')
    expect(t(60, 0, '01:30')).toBe('En 1 hora, a la 1:30')
    expect(t(150, 0)).toBe('En 2 horas y 30 min, a las 15:00')
    expect(t(720, 0)).toBe('Hoy a las 15:00')
    expect(t(1440, 1)).toBe('Mañana a las 15:00')
    expect(t(4320, 3)).toBe('El lunes 4 de enero a las 15:00')
  })

  it('resume el día', () => {
    const p = (titulo: string, hora: string | null = null) => ({ titulo, hora })
    expect(textoResumen({ total: 1, primeras: [p('Dentista', '09:30')] })).toBe('9:30 Dentista')
    expect(textoResumen({ total: 3, primeras: [p('Dentista', '09:30'), p('Gimnasio', '18:00'), p('Comprar pan, leche')] })).toBe('9:30 Dentista, 18:00 Gimnasio y Comprar pan, leche')
    expect(textoResumen({ total: 5, primeras: [p('Dentista', '09:30'), p('Gimnasio', '18:00'), p('x'.repeat(90))] })).toBe(`9:30 Dentista, 18:00 Gimnasio, ${'x'.repeat(59)}… y 2 más`)
  })
})
