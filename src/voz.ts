import { useSyncExternalStore } from 'react'
import { avisarApp, decirApp, enApp, oirApp } from './android'
import { pedirAsistente } from './useNube'
import { enFrases, vozPara } from './voces'

/** Preferencias de este dispositivo: Voice Studio corre en una PC, no en todas. */
export type AjustesDeVoz = {
  saludar: boolean // contar el día al abrir
  hablar: boolean  // responder en voz alta
  studio: string   // dirección de Voice Studio; vacío = la voz del navegador
  voz: string      // id de la voz en Voice Studio
  propia: string   // la voz elegida de este navegador; vacío = la mejor que haya
  groq: boolean    // preguntas libres y dictado con Groq
}
const nombre = 'planner-voz'
const deFabrica: AjustesDeVoz = { saludar: true, hablar: true, studio: '', voz: 'default', propia: '', groq: true }
let ajustes: AjustesDeVoz = (() => {
  try { return { ...deFabrica, ...JSON.parse(localStorage.getItem(nombre) ?? '{}') } } catch { return deFabrica }
})()
const oyentes = new Set<() => void>()
export function ajustar(x: Partial<AjustesDeVoz>) {
  ajustes = { ...ajustes, ...x }
  try { localStorage.setItem(nombre, JSON.stringify(ajustes)) } catch { /* sin espacio o bloqueado */ }
  oyentes.forEach(f => f())
}
export const leerAjustes = () => ajustes
export const useAjustesDeVoz = () => useSyncExternalStore(f => { oyentes.add(f); return () => { oyentes.delete(f) } }, leerAjustes)

// ---- Groq ----

export type EstadoGroq = 'buscando' | 'listo' | 'sin-sesion' | 'sin-clave' | 'sin-permiso' | 'error'
let groq: EstadoGroq = 'buscando'
export const useGroq = () => useSyncExternalStore(f => { oyentes.add(f); return () => { oyentes.delete(f) } }, () => groq)
export const conGroq = () => ajustes.groq && groq === 'listo'
export async function revisarGroq() {
  try { groq = await pedirAsistente() ? 'listo' : 'sin-sesion' } catch (e) {
    const m = (e as Error).message
    groq = m === 'sin-clave' || m === 'sin-permiso' || m === 'sin-sesion' ? m : 'error'
  }
  oyentes.forEach(f => f())
}
export async function transcribirConGroq(audio: Blob, pista: string): Promise<Oido> {
  const f = new FormData()
  if (pista) f.append('pista', pista)
  f.append('audio', audio, audio.type.includes('mp4') ? 'voz.mp4' : audio.type.includes('wav') ? 'voz.wav' : 'voz.webm')
  const r = await pedirAsistente(f)
  return { texto: String(r?.texto ?? ''), seguro: r?.seguro !== false }
}

// ---- Voice Studio ----
// Habla el mismo idioma que la API de audio de OpenAI: /v1/audio/speech y /v1/audio/transcriptions.

export const direccionStudio = 'http://127.0.0.1:3900'
const pedir = (base: string, ruta: string, opciones: RequestInit = {}, ms = 60_000) =>
  // Chrome deja que una página https hable con un programa de la misma PC si se le avisa, y pide permiso una vez
  fetch(base + ruta, { signal: AbortSignal.timeout(ms), ...opciones, targetAddressSpace: 'loopback' } as RequestInit)

export type Voz = { id: string; nombre: string }
export type Conexion = { ok: true; voces: Voz[] } | { ok: false; motivo: 'apagado' | 'sin-permiso' | 'bloqueado' | 'otro' }

export async function conectar(base: string): Promise<Conexion> {
  try {
    const r = await pedir(base, '/v1/audio/voices', {}, 15_000)
    if (!r.ok) return { ok: false, motivo: r.status === 403 ? 'sin-permiso' : 'otro' }
    const { voices = [] } = await r.json() as { voices?: { voice_id: string; name: string; type?: string }[] }
    return { ok: true, voces: voices.filter(v => v.type !== 'openai_alias').map(v => ({ id: v.voice_id, nombre: v.name })) }
  } catch { /* puede estar apagado, o prendido sin aceptar a esta página */ }
  try {
    // Sin CORS no se puede leer la respuesta, pero alcanza para saber que hay algo prendido
    await pedir(base, '/v1/audio/voices', { mode: 'no-cors' }, 8000)
    return { ok: false, motivo: 'sin-permiso' }
  } catch { /* no contesta nadie, o el navegador no dejó salir el pedido */ }
  const permiso = await navigator.permissions?.query({ name: 'loopback-network' as PermissionName }).catch(() => undefined)
  return { ok: false, motivo: permiso?.state === 'denied' ? 'bloqueado' : 'apagado' }
}

async function audioDeStudio(texto: string) {
  const r = await pedir(ajustes.studio, '/v1/audio/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'tts-1', input: texto.slice(0, 4000), voice: ajustes.voz || 'default', language: 'es', response_format: 'mp3' }),
  }, 90_000)
  if (!r.ok) throw new Error(`Voice Studio respondió ${r.status}`)
  return r.blob()
}

async function transcribir(audio: Blob) {
  const f = new FormData()
  f.append('file', audio, audio.type.includes('mp4') ? 'voz.mp4' : audio.type.includes('wav') ? 'voz.wav' : 'voz.webm')
  f.append('model', 'whisper-1')
  f.append('language', 'es')
  const r = await pedir(ajustes.studio, '/v1/audio/transcriptions', { method: 'POST', body: f }, 90_000)
  if (!r.ok) throw new Error(`Voice Studio respondió ${r.status}`)
  return String((await r.json()).text ?? '').trim()
}

// ---- Hablar ----

const parlante = new Audio()
let turno = 0
export function callar() {
  turno++
  parlante.pause()
  window.speechSynthesis?.cancel()
  avisarApp('callar')
}

/** iOS solo deja sonar lo que se habilitó durante un toque. */
export function habilitarSonido() {
  const s = window.speechSynthesis
  if (s && !s.speaking) s.speak(new SpeechSynthesisUtterance(''))
}

const conNavegador = (texto: string) => enApp ? decirApp(texto).then(ok => { if (!ok) throw new Error('sin voz') }) : new Promise<void>((listo, fallo) => {
  const s = window.speechSynthesis
  if (!s) return fallo(new Error('sin voz'))
  s.cancel()
  const voz = vozPara(s.getVoices(), ajustes.propia)
  const frases = enFrases(texto)
  if (!frases.length) return listo()
  frases.forEach((frase, i) => {
    const u = new SpeechSynthesisUtterance(frase)
    u.voice = voz ?? null
    u.lang = voz?.lang ?? 'es-UY'
    if (i === frases.length - 1) u.onend = () => listo()
    u.onerror = e => e.error === 'not-allowed' ? fallo(new DOMException('', 'NotAllowedError')) : listo()
    s.speak(u)
  })
})

const primerToque = () => new Promise<void>(listo => {
  const f = () => { removeEventListener('click', f, true); removeEventListener('keydown', f, true); listo() }
  addEventListener('click', f, true)
  addEventListener('keydown', f, true)
})

/**
 * Dice el texto con Voice Studio, o con la voz del navegador si no está conectado o falla.
 * Los navegadores no dejan sonar una página recién abierta: ahí se espera el primer toque.
 */
export async function decir(texto: string, esperando: () => void, empezar: () => void): Promise<{ conStudio: boolean }> {
  callar()
  const mio = turno
  const sigue = () => mio === turno
  let audio: Blob | undefined
  if (ajustes.studio) {
    try { audio = await audioDeStudio(texto) } catch (e) { console.warn('Voice Studio no respondió; habla el navegador', e) }
  }
  const sonar = async () => {
    if (!sigue()) return
    if (!audio) {
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) throw new DOMException('', 'NotAllowedError')
      empezar()
      return conNavegador(texto)
    }
    const url = URL.createObjectURL(audio)
    try {
      parlante.src = url
      const fin = new Promise<void>(r => { parlante.onended = parlante.onpause = parlante.onerror = () => r() })
      await parlante.play()
      empezar()
      await fin
    } finally { URL.revokeObjectURL(url) }
  }
  try { await sonar() } catch (e) {
    if ((e as Error).name !== 'NotAllowedError') throw e
    esperando()
    await primerToque()
    await sonar()
  }
  return { conStudio: !!audio }
}

// ---- Escuchar ----

type Reconocedor = {
  lang: string; interimResults: boolean; start(): void; stop(): void; abort(): void
  onstart: (() => void) | null
  onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string; confidence: number } }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
const Reconocimiento = () => {
  const w = window as unknown as Record<string, (new () => Reconocedor) | undefined>
  return enApp ? undefined : w.SpeechRecognition ?? w.webkitSpeechRecognition
}
// Dentro de la app de Android el dictado del navegador está, pero no contesta: ahí escucha la app
export const puedeEscuchar = () => enApp || !!Reconocimiento() || ((!!ajustes.studio || conGroq()) && !!navigator.mediaDevices)

/** `seguro`: si se entendió bien. Si no, conviene mostrarlo antes de hacer nada. */
export type Oido = { texto: string; seguro: boolean }
export type Escucha = { oido: Promise<Oido>; terminar: () => void; cancelar: () => void }
/** `listo`: el micrófono ya está grabando. Lo que se diga antes se pierde. */
type AlOir = { pista: string; listo: () => void; parcial: (t: string) => void; pensando: () => void }

export const escuchar = (al: AlOir): Escucha => (ajustes.studio || conGroq()) && navigator.mediaDevices ? grabar(al) : enApp ? conAndroid(al) : reconocer(al)

function conAndroid(al: AlOir): Escucha {
  const e = oirApp(al)
  return { ...e, oido: e.oido.then(({ texto, confianza }) => ({ texto, seguro: confianza > 0.6 })) }
}

function reconocer({ parcial, listo: empezo }: AlOir): Escucha {
  const R = Reconocimiento()
  if (!R) return { oido: Promise.reject(new Error('sin-soporte')), terminar: () => {}, cancelar: () => {} }
  const r = new R()
  r.lang = 'es-UY'
  r.interimResults = true
  let texto = '', confianza = 1, cancelado = false
  const oido = new Promise<Oido>((listo, fallo) => {
    r.onstart = empezo
    r.onresult = e => {
      const trozos = Array.from(e.results, x => x[0])
      texto = trozos.map(x => x.transcript).join('')
      confianza = Math.min(...trozos.map(x => x.confidence || 1)) // cero es que no lo dice
      parcial(texto)
    }
    r.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') fallo(new Error(e.error)) }
    r.onend = () => listo({ texto: cancelado ? '' : texto, seguro: confianza > 0.6 })
    try { r.start() } catch (e) { fallo(e) }
  })
  return { oido, terminar: () => r.stop(), cancelar: () => { cancelado = true; r.abort() } }
}

/** Con Voice Studio el audio no sale de la PC; si no responde, o no está, lo pasa a texto Groq. */
async function aTexto(audio: Blob, pista: string): Promise<Oido> {
  if (!ajustes.studio) return transcribirConGroq(audio, pista)
  try { return { texto: await transcribir(audio), seguro: true } } catch (e) {
    if (!conGroq()) throw e
    console.warn('Voice Studio no transcribió; lo hace Groq', e)
    return transcribirConGroq(audio, pista)
  }
}

/** Graba hasta que se hace silencio y lo pasa a texto. */
function grabar({ pista, listo, pensando }: AlOir): Escucha {
  let cortar = () => {}, cancelado = false, pedido = false
  const terminar = () => { pedido = true; cortar() }
  const nada: Oido = { texto: '', seguro: true }
  const tarea = async () => {
    const micro = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })
    const contexto = new AudioContext()
    let reloj = 0
    try {
      if (cancelado) return nada
      const medidor = contexto.createAnalyser()
      contexto.createMediaStreamSource(micro).connect(medidor)
      const onda = new Float32Array(medidor.fftSize)
      const tipo = ['audio/webm;codecs=opus', 'audio/mp4'].find(x => MediaRecorder.isTypeSupported(x))
      const g = new MediaRecorder(micro, { ...(tipo && { mimeType: tipo }), audioBitsPerSecond: 64_000 })
      const partes: Blob[] = []
      g.ondataavailable = e => { partes.push(e.data) }
      const fin = new Promise<void>(r => { g.onstop = () => r() })
      cortar = () => { if (g.state !== 'inactive') g.stop() }
      g.start()
      listo()
      const inicio = performance.now()
      let ruido = 0.01, habloA = 0
      reloj = window.setInterval(() => {
        medidor.getFloatTimeDomainData(onda)
        const nivel = Math.sqrt(onda.reduce((s, v) => s + v * v, 0) / onda.length)
        const t = performance.now()
        // El ambiente es lo más bajo que se oye: baja enseguida y sube de a poco. Así, hablar de entrada no pasa por ruido
        ruido = Math.min(0.03, Math.max(0.002, nivel < ruido ? nivel : ruido + (nivel - ruido) * 0.004))
        if (nivel > ruido * 2.5 + 0.004) habloA = t
        // Menos que esto corta a quien frena para pensar
        if ((habloA && t - habloA > 1900) || (!habloA && t - inicio > 7000) || t - inicio > 30_000) cortar()
      }, 60)
      if (pedido) cortar()
      await fin
      if (cancelado || (!habloA && !pedido)) return nada
      pensando()
      return await aTexto(new Blob(partes, { type: g.mimeType }), pista)
    } finally {
      clearInterval(reloj)
      micro.getTracks().forEach(x => x.stop())
      void contexto.close()
    }
  }
  return { oido: tarea(), terminar, cancelar: () => { cancelado = true; cortar() } }
}
