// Lo que comparten las funciones a las que llama un atajo del iPhone o el widget de Android.
declare const Deno: { env: { get: (nombre: string) => string | undefined } }

export const texto = (cuerpo: string, status = 200) => new Response(cuerpo, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

/** Con la llave del servidor, que ve las filas de todas las cuentas: cada pedido va siempre con su `usuario`. */
export async function base<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  const llave = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default || ''
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/${ruta}`, {
    method: cuerpo ? 'POST' : 'GET', body: cuerpo ? JSON.stringify(cuerpo) : undefined, signal: AbortSignal.timeout(10_000),
    headers: { apikey: llave, ...(llave.startsWith('ey') && { Authorization: `Bearer ${llave}` }), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
  })
  if (!r.ok) throw new Error(`base ${r.status}`)
  return (cuerpo ? undefined : await r.json()) as T
}

/** Esa hora vista desde esa zona, como si fuera la de acá: las reglas del planner trabajan con la hora local. */
export const enZona = (d: Date, zona: string) => new Date(d.toLocaleString('sv', { timeZone: zona }).replace(' ', 'T'))
const buenaZona = (z: unknown) => { try { return typeof z === 'string' && !!new Date().toLocaleString('sv', { timeZone: z }) } catch { return false } }
/** Si viajó, el teléfono avisa la zona nueva: esa manda sobre la de cuando se creó el enlace. */
export async function zonaDe(usuario: string, delEnlace: string) {
  const moviles = await base<{ zona: string }[]>(`dispositivos?usuario=eq.${usuario}&select=zona&order=actualizado.desc&limit=1`)
  return [moviles[0]?.zona, delEnlace].find(buenaZona) ?? 'America/Montevideo'
}
