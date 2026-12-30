// Lo que devuelve Whisper no siempre es lo que se dijo. Acá se decide si sirve, si hay que confirmarlo o si no hay nada.

type Trozo = { text?: string; avg_logprob?: number; no_speech_prob?: number; compression_ratio?: number }
export type Oido = { texto: string; seguro: boolean }

/** Whisper aprendió de videos subtitulados: con silencio o ruido, escribe sus despedidas. */
const inventos = /^(?:subt[ií]tulos?\b.*|.*amara\.org.*|(?:muchas )?gracias por (?:ver|mirar|su atenci[oó]n)\b.*|suscr[ií]b\w*\b.*|(?:nos vemos|hasta) (?:en )?el pr[oó]ximo video.*|m[uú]sica|\[.*\]|\(.*\)|♪.*)$/i

export function leerOido(r: { text?: string; segments?: Trozo[] }, pista = ''): Oido {
  const limpio = (s?: string) => (s ?? '').replace(/\s+/g, ' ').trim(), sirve = (s: string) => /[\p{L}\p{N}]/u.test(s) && !inventos.test(s.replace(/^[¡¿\s]+|[.!…]+$/g, ''))
  const trozos = (r.segments ?? []).filter(t => sirve(limpio(t.text)) && !((t.no_speech_prob ?? 0) > 0.6 && (t.avg_logprob ?? 0) < -0.7))
  const texto = r.segments ? trozos.map(t => limpio(t.text)).join(' ') : limpio(r.text)
  // Sin voz clara a veces repite la pista que se le dio
  if (!sirve(texto) || (texto.length > 20 && pista.includes(texto))) return { texto: '', seguro: false }
  const largo = trozos.reduce((n, t) => n + limpio(t.text).length, 0)
  const confianza = largo ? trozos.reduce((n, t) => n + (t.avg_logprob ?? 0) * limpio(t.text).length, 0) / largo : 0
  return { texto, seguro: confianza > -0.55 && !trozos.some(t => (t.compression_ratio ?? 0) > 2.4 || (t.no_speech_prob ?? 0) > 0.6) }
}
