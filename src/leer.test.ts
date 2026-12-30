import { expect, test } from 'vitest'
import { aTexto, bajar, deSubtitulos, enlaceBueno, leer, recetaDe } from '../supabase/functions/importar/leer'

test('solo enlaces de internet', () => {
  expect(enlaceBueno('www.tiktok.com/@a/video/1')?.href).toBe('https://www.tiktok.com/@a/video/1')
  expect(enlaceBueno('http://ejemplo.com.uy/x?y=1')?.href).toBe('https://ejemplo.com.uy/x?y=1')
  for (const malo of ['http://127.0.0.1/', 'http://2130706433/', 'http://0x7f.1/', 'https://[::1]/', 'http://localhost/', 'https://algo.internal/', 'https://metadata.google.internal/x', 'https://u:p@ejemplo.com/', 'https://ejemplo.com:8080/', 'file:///etc/passwd', 'ftp://ejemplo.com/', 'https://10.0.0.1.nip.io/', 'javascript:alert(1)', 'hola']) expect(enlaceBueno(malo), malo).toBeUndefined()
})
const pagina = (cuerpo: string, tipo = 'text/html') => new Response(cuerpo, { headers: { 'content-type': tipo } })
const manda = (a: string) => new Response(null, { status: 302, headers: { location: a } })
test('ni con una redirección ni con un nombre se llega a algo interno', async () => {
  await expect(bajar(new URL('https://ejemplo.com/'), undefined, async () => manda('http://169.254.169.254/latest'))).rejects.toThrow('enlace')
  const toques: string[] = []
  await expect(bajar(new URL('https://trampa.com/'), async () => ['10.1.2.3'], async u => { toques.push(String(u)); return pagina('x') })).rejects.toThrow('enlace')
  expect(toques).toEqual([])
  await expect(bajar(new URL('https://a.com/'), undefined, async () => manda('https://a.com/'))).rejects.toThrow('no-abre')
  await expect(bajar(new URL('https://a.com/'), undefined, async () => pagina('x', 'application/pdf'))).rejects.toThrow('no-es-texto')
})
test('de una página queda lo que se lee', () => {
  expect(aTexto('<html><head><title>x</title></head><body><nav>Menú</nav><h1>Rutina</h1><ul><li>Prensa&nbsp;3x10</li><li>Fl&eacute;xiones</li></ul><script>mal()</script><table><tr><td>A</td><td>1</td></tr></table></body></html>')).toBe('Rutina\nPrensa 3x10\nFléxiones\nA\t1')
})
test('la receta ordenada de una página', () => {
  const html = `<script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":["Recipe"],"name":"Tarta","recipeIngredient":["2 huevos","Sal"],"recipeInstructions":[{"@type":"HowToStep","text":"Batir."},{"@type":"HowToSection","itemListElement":[{"text":"Hornear."}]}]}]}</script>`
  expect(recetaDe(html)).toEqual({ nombre: 'Tarta', ingredientes: ['2 huevos', 'Sal'], preparacion: 'Batir.\nHornear.' })
  expect(recetaDe('<script type="application/ld+json">{roto</script>')).toBeUndefined()
})
test('YouTube, TikTok y Google', async () => {
  const yt = await leer('https://youtu.be/abcdefghijk?si=1', undefined, async u => { expect(String(u)).toContain('watch?v=abcdefghijk'); return pagina('<meta property="og:title" content="Pierna en casa"><script>{"attributedDescription":{"content":"Sentadillas 3x10\\nPrensa"}}</script>') })
  expect(yt).toMatchObject({ url: 'https://www.youtube.com/watch?v=abcdefghijk', titulo: 'Pierna en casa', texto: 'Sentadillas 3x10\nPrensa', video: true })
  const tt = await leer('https://vm.tiktok.com/ZM1/', undefined, async u => {
    const h = String(u)
    if (h.includes('vm.')) return manda('https://www.tiktok.com/@gym/video/12?x=1')
    if (h.includes('cdn')) return pagina('WEBVTT\n\n00:00.0 --> 00:01.0\nhola\n\n00:01.0 --> 00:02.0\nsentadillas', 'text/vtt')
    return pagina('<script>{"uniqueId":"gym","desc":"Rutina \\u00fanica #gym","subtitleInfos":[{"LanguageCodeName":"spa-ES","Url":"https:\\u002F\\u002Fv16.tiktokcdn.com\\u002Fa"}]}</script>')
  })
  expect(tt).toMatchObject({ url: 'https://www.tiktok.com/@gym/video/12', autor: 'gym', texto: 'Rutina única #gym\nLo que dice en el video: hola sentadillas', video: true })
  const id = 'a'.repeat(30)
  expect(await leer(`https://docs.google.com/spreadsheets/d/${id}/edit#gid=7`, undefined, async u => { expect(String(u)).toBe(`https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=7`); return pagina('a,b', 'text/csv') })).toMatchObject({ tabla: 'a,b' })
  await expect(leer(`https://docs.google.com/spreadsheets/d/${id}/edit`, undefined, async () => pagina('<!DOCTYPE html>'))).rejects.toThrow('privado')
})
test('subtítulos sin tiempos ni repetidos', () => expect(deSubtitulos('WEBVTT\n\n1\n00:00 --> 00:01\n<c>hola</c>\n\n2\n00:01 --> 00:02\nhola\nqué tal')).toBe('hola qué tal'))
