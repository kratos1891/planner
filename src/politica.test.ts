import { expect, it } from 'vitest'
import { conexiones, politica } from './politica'

const app = import.meta.glob<string>(['./*.{ts,tsx}', '!./*.test.ts'], { query: '?raw', import: 'default', eager: true })

it('la página puede hablar con cada servicio que consulta', () => {
  const consultados = Object.values(app).flatMap(t => [...t.matchAll(/fetch\(\s*[`'"](https?:\/\/[^/`'"$]+)/g)].map(m => m[1]))
  expect(consultados.length).toBeGreaterThan(1)
  expect(consultados.filter(s => !conexiones.includes(s)), 'Falta en `conexiones`: publicada, la app no podría consultarlo').toEqual([])
})

it('solo corre el programa publicado, y no hay otra salida para los datos', () => {
  const p = politica('https://x.supabase.co', "'sha256-a'", "'sha256-b'")
  expect(p).toContain("default-src 'none'; script-src 'self' 'sha256-a'; style-src 'sha256-b';")
  expect(p).toContain("connect-src 'self' https://x.supabase.co wss://x.supabase.co https://")
  expect(p).not.toContain('unsafe')
})
