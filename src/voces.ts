/** Las voces que trae el navegador. En Edge hay naturales y gratis; en Chrome con Windows, las de Windows y las de Google. */
export type VozNavegador = Pick<SpeechSynthesisVoice, 'voiceURI' | 'name' | 'lang' | 'localService'>

const natural = (v: VozNavegador) => /natural|neural|premium|enhanced|mejorada/i.test(v.name)
const pais = (v: VozNavegador) => /[-_](\w{2,3})$/.exec(v.lang)?.[1].toUpperCase() ?? ''
/** Primero las de acá, después las de América, y al final el resto. */
const cerca = (v: VozNavegador) => { const p = pais(v); return p === 'UY' ? 0 : p === 'AR' ? 1 : /^(419|MX|US)$/.test(p) ? 2 : p === 'ES' ? 4 : 3 }

export const enEspanol = <V extends VozNavegador>(todas: V[]) => todas.filter(v => /^es\b/i.test(v.lang.replace('_', '-')))
  .sort((a, b) => cerca(a) - cerca(b) || Number(natural(b)) - Number(natural(a)) || a.name.localeCompare(b.name))

/** La elegida, o la mejor si no se eligió ninguna o este navegador no la tiene. */
export const vozPara = <V extends VozNavegador>(todas: V[], elegida: string): V | undefined => {
  const voces = enEspanol(todas)
  return voces.find(v => v.voiceURI === elegida) ?? voces[0]
}

const paises = new Intl.DisplayNames('es', { type: 'region' })
/** “Microsoft Valentina Online (Natural) - Spanish (Uruguay)” queda en “Valentina, Uruguay (natural)”. */
export function nombreDeVoz(v: VozNavegador) {
  const corto = v.name.replace(/^Microsoft /, '').replace(/ - .*$/, '').replace(/ Online| ?\((Natural|Premium|Enhanced|Mejorada)\)| Desktop/gi, '').trim()
  let donde = ''
  try { donde = pais(v) ? paises.of(pais(v)) ?? '' : '' } catch { /* una región que no existe */ }
  return `${corto}${donde && !corto.toLowerCase().includes(donde.toLowerCase()) ? `, ${donde}` : ''}${natural(v) ? ' (natural)' : ''}`
}

/** Chrome corta a los 15 segundos lo que dicen las voces por internet: el texto va de a frases. */
export function enFrases(texto: string, largo = 180) {
  const partes: string[] = []
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    const ultima = partes.at(-1)
    if (ultima === undefined || ultima.length + palabra.length + 1 > largo || (ultima.length > largo / 3 && /[.!?:;]$/.test(ultima))) partes.push(palabra)
    else partes[partes.length - 1] = `${ultima} ${palabra}`
  }
  return partes
}
