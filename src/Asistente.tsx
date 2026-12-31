import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { pideTutorial, responder, saludo, type Ultima } from './reglas'
import type { Pantalla, Planner } from './datos'
import type { Eventos } from './eventos'
import { pistaDe } from './pista'
import { agenda, preparar } from './libre'
import { enApp } from './android'
import { Microfono } from './Navegacion'
import { pedirAsistente } from './useNube'
import { callar, conGroq, decir, escuchar, habilitarSonido, leerAjustes, puedeEscuchar, revisarGroq, type Escucha } from './voz'

type Props = {
  plan: Planner
  eventos: Eventos
  hoy: string
  nombre: string
  listo: boolean // los datos ya bajaron: antes no se sabe qué hay para hoy
  usuario?: string
  boton?: 'pildora' | 'micro' // cómo aparece en el celular; en PC está en el menú
  ir: (v: Pantalla) => void
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  deshacer?: () => void
  tutorial: () => void
}
type Estado = 'quieto' | 'preparando' | 'escuchando' | 'pensando' | 'hablando' | 'espera'

const textos: Record<Estado, string> = {
  quieto: '', preparando: 'Preparando el micrófono…', escuchando: 'Te escucho. Hablá tranquilo, espero a que termines.', pensando: 'Un momento…', hablando: 'Hablando', espera: 'Tocá en cualquier lado para escucharlo',
}
const sinPermiso = enApp
  ? 'El planner no tiene permiso para usar el micrófono. Mantené apretado su ícono, tocá la “i” y permitilo en Permisos.'
  : 'El navegador no tiene permiso para usar el micrófono. Permitilo desde el candado, al lado de la dirección.'
const problemas: Record<string, string> = {
  NotAllowedError: sinPermiso,
  'not-allowed': sinPermiso,
  NotFoundError: 'No encuentro un micrófono conectado.',
  'audio-capture': 'No encuentro un micrófono conectado.',
  network: 'El dictado necesita internet.',
  'falta-apk': 'Para hablarle hace falta la versión nueva de la app. Instalala encima de esta, no perdés nada. Mientras tanto, escribime acá abajo.',
  'sin-dictado': 'Este teléfono no tiene dictado. Instalá o actualizá la app “Google” desde Play Store, o escribime acá abajo.',
  'sin-soporte': 'Este navegador no puede escuchar. Podés escribirme acá abajo.',
}
export type Mando = { hablar: () => void; preguntar: (texto: string) => void; cerrar: () => void }

const cada = 30 * 60_000 // no repite el saludo al recargar

export default forwardRef<Mando, Props>(function Asistente({ plan, eventos, hoy, nombre, listo, usuario, boton, ir, cambiar, deshacer, tutorial }, mando) {
  const [abierto, setAbierto] = useState(false)
  const [estado, setEstado] = useState<Estado>('quieto')
  const [dicho, setDicho] = useState('')
  const [respuesta, setRespuesta] = useState('')
  // Lo dictado que no quedó claro: se muestra para corregirlo antes de hacer nada
  const [duda, setDuda] = useState<{ texto: string; porque: string }>()
  const [corregible, setCorregible] = useState(false)
  const hizo = useRef(false)
  const campo = useRef<HTMLInputElement>(null)
  const escucha = useRef<Escucha>()
  const ultima = useRef<Ultima>()
  const charla = useRef<{ role: 'user' | 'assistant'; content: string }[]>([])
  const vuelta = useRef(0)
  // Entre que se habla y se responde pueden cambiar los datos: se usan los últimos
  const datos = useRef({ plan, eventos, hoy, nombre, deshacer })
  datos.current = { plan, eventos, hoy, nombre, deshacer }

  const contar = async (texto: string) => {
    const mia = ++vuelta.current
    const si = (e: Estado) => { if (mia === vuelta.current) setEstado(e) }
    setRespuesta(texto)
    if (!leerAjustes().hablar) return si('quieto')
    si(leerAjustes().studio ? 'pensando' : 'hablando')
    try { await decir(texto, () => si('espera'), () => si('hablando')) } catch (e) { console.warn('No se pudo hablar', e) }
    si('quieto')
  }

  /** Lo que las reglas no saben lo responde Groq. Devuelve false si no pudo. */
  const preguntar = async (texto: string, dictado = false) => {
    const { plan, eventos, hoy, nombre } = datos.current
    const mia = ++vuelta.current
    setEstado('pensando')
    setRespuesta('')
    const { texto: filas, refs } = agenda(plan, new Date(), hoy, nombre, eventos)
    try {
      const r = await pedirAsistente({ pregunta: texto, dictado, agenda: filas, historial: charla.current })
      const dicho = typeof r?.respuesta === 'string' ? r.respuesta.trim() : ''
      if (mia !== vuelta.current) return true
      if (!dicho) return false
      const { cambio, vista, cuantos } = preparar(r!.acciones, refs, datos.current.plan, hoy)
      hizo.current = !!cambio
      if (cambio) cambiar(cambio, cuantos === 1 ? 'Cambio hecho por el asistente' : `${cuantos} cambios hechos por el asistente`)
      if (vista) ir(vista)
      charla.current = [...charla.current, { role: 'user' as const, content: texto }, { role: 'assistant' as const, content: dicho }].slice(-6)
      void contar(dicho)
      return true
    } catch (e) {
      if (mia !== vuelta.current) return true
      const m = (e as Error).message
      console.warn('Groq no respondió', m)
      if (m !== 'sin-cupo') return false
      void contar('Se terminó el cupo gratis de Groq por ahora. Igual puedo anotar, mover y contarte lo que tenés.')
      return true
    }
  }

  const confirmar = (texto: string, porque: string) => {
    setDicho('')
    setDuda({ texto, porque })
    void contar(porque)
  }

  const atender = async (texto: string, voz?: { seguro: boolean }) => {
    const { plan, eventos, hoy, nombre, deshacer } = datos.current
    setDicho(texto)
    setDuda(undefined)
    setCorregible(!!voz)
    hizo.current = false
    if (voz && !voz.seguro) return confirmar(texto, 'No te escuché del todo bien. ¿Dijiste esto?')
    if (pideTutorial(texto)) { cerrar(); return tutorial() }
    const r = responder(texto, plan, new Date(), hoy, nombre, ultima.current, eventos)
    if (r.dudosa && conGroq() && await preguntar(texto, !!voz)) return
    if (voz && r.dudosa && r.cambio) return confirmar(texto, '¿Lo anoto así?')
    charla.current = [...charla.current, { role: 'user' as const, content: texto }, { role: 'assistant' as const, content: r.texto }].slice(-6)
    if (r.ultima) ultima.current = r.ultima
    hizo.current = !!r.cambio
    if (r.cambio) cambiar(r.cambio, r.aviso ?? 'Listo')
    if (r.vista) ir(r.vista)
    if (r.deshacer) deshacer?.()
    void contar(r.deshacer && !deshacer ? 'No hay nada reciente para deshacer.' : r.texto)
  }

  const parar = () => {
    vuelta.current++
    escucha.current?.cancelar()
    escucha.current = undefined
    callar()
    setEstado('quieto')
  }
  const cerrar = () => { parar(); setDuda(undefined); setAbierto(false) }
  /** Deshace lo que hizo con lo mal oído y lo deja escrito para arreglarlo. */
  const corregir = () => {
    const texto = dicho
    parar()
    if (hizo.current) datos.current.deshacer?.()
    hizo.current = false
    setCorregible(false)
    setDicho('')
    setRespuesta('')
    setDuda({ texto, porque: 'Corregilo y tocá Listo.' })
  }

  const hablar = async () => {
    if (estado === 'escuchando' || estado === 'preparando') return escucha.current?.terminar()
    parar()
    habilitarSonido()
    setAbierto(true)
    setDicho('')
    setDuda(undefined)
    setCorregible(false)
    setRespuesta('')
    const mia = ++vuelta.current
    const sigue = () => mia === vuelta.current
    setEstado('preparando')
    const e = escucha.current = escuchar({ pista: pistaDe(datos.current.plan), listo: () => { if (sigue()) setEstado('escuchando') }, parcial: t => { if (sigue()) setDicho(t) }, pensando: () => { if (sigue()) setEstado('pensando') } })
    try {
      const { texto, seguro } = await e.oido
      if (!sigue()) return
      if (texto.trim()) return void atender(texto.trim(), { seguro })
      setRespuesta('No escuché nada. Tocá el micrófono y probá de nuevo.')
    } catch (x) {
      if (!sigue()) return
      const error = x as Error
      setRespuesta(problemas[error.name] ?? problemas[error.message]
        ?? (leerAjustes().studio ? 'Voice Studio no pudo pasar tu voz a texto. Fijate que esté abierto, o escribime acá abajo.' : error.message === 'sin-cupo' ? 'Se terminó el cupo gratis de Groq por ahora. Podés escribirme acá abajo.' : 'No te pude escuchar. Probá de nuevo o escribime acá abajo.'))
    }
    setEstado('quieto')
  }
  const alHablar = useRef(hablar)
  alHablar.current = hablar

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const ocupado = e.target instanceof HTMLElement && e.target.closest('input, textarea, select, dialog')
      if (e.key.toLowerCase() !== 'v' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || ocupado) return
      e.preventDefault()
      void alHablar.current()
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [])

  // Al entrar, cuenta el día una sola vez
  const saludado = useRef(false)
  useEffect(() => { void revisarGroq() }, [usuario])
  useEffect(() => {
    if (!listo || saludado.current) return
    saludado.current = true
    if (!leerAjustes().saludar || !leerAjustes().hablar) return
    try {
      if (Date.now() - Number(localStorage.getItem('planner-saludo') ?? 0) < cada) return
      localStorage.setItem('planner-saludo', String(Date.now()))
    } catch { /* sin guardar, saluda igual */ }
    setAbierto(true)
    void contar(saludo(plan, new Date(), hoy, nombre, eventos))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo])
  useEffect(() => () => { escucha.current?.cancelar(); callar() }, [])

  const escribir = (texto: string) => {
    parar()
    habilitarSonido()
    setAbierto(true)
    void atender(texto)
  }
  useImperativeHandle(mando, () => ({ hablar: () => void hablar(), preguntar: escribir, cerrar }))

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const campo = e.currentTarget.elements.namedItem('pedido') as HTMLInputElement
    const texto = campo.value.trim()
    if (!texto) return
    if (!duda) campo.value = ''
    escribir(texto)
  }

  return (
    <>
      {boton && (
        <div data-guia="voz" className={`fixed right-21 bottom-18 z-30 mb-[env(safe-area-inset-bottom)] flex items-center md:hidden ${boton === 'pildora' ? 'pregunta rounded-full' : ''}`}>
          <button onClick={() => void hablar()} aria-label={estado === 'escuchando' || estado === 'preparando' ? 'Terminar de hablar' : 'Hablarle al planner'}
            className={`relative grid size-12 place-items-center rounded-full ${boton === 'micro' ? 'border border-linea shadow-xl' : ''} ${estado === 'escuchando' ? 'bg-acento text-fondo' : boton === 'micro' ? 'bg-panel text-acento' : 'text-suave'}`}>
            {estado === 'escuchando' && <span className="oyendo absolute inset-0 rounded-full bg-acento" />}
            <Microfono />
          </button>
          {boton === 'pildora' && <button onClick={() => { flushSync(() => setAbierto(true)); campo.current?.focus() }} className="h-12 pr-5 text-[0.95rem] text-suave">Preguntar a Planner AI…</button>}
        </div>
      )}
      {abierto && (
        <section aria-label="Asistente" className="entra fixed inset-x-4 bottom-34 z-30 mb-[env(safe-area-inset-bottom)] rounded-3xl border border-linea bg-panel p-4 shadow-2xl md:left-auto md:right-6 md:bottom-20 md:w-96">
          <div className="flex items-start gap-3">
            <p role="status" className="min-h-6 flex-1 text-sm font-bold text-acento">{textos[estado]}</p>
            {(estado === 'hablando' || estado === 'pensando') && <button onClick={parar} className="text-sm text-suave underline underline-offset-4">Callar</button>}
            <button onClick={cerrar} aria-label="Cerrar asistente" className="-mt-1 grid size-8 place-items-center rounded-full text-xl text-suave hover:text-texto">×</button>
          </div>
          {dicho && (
            <p className="mt-1 break-words text-suave">“{dicho}”
              {corregible && (estado === 'quieto' || estado === 'hablando' || estado === 'espera') && <button onClick={corregir} className="ml-2 py-1 text-sm font-bold whitespace-nowrap text-acento">No dije eso</button>}
            </p>
          )}
          {respuesta && !duda && <p aria-live="polite" className="mt-2 max-h-52 overflow-y-auto text-lg leading-snug break-words">{respuesta}</p>}
          {duda && (
            <form key={duda.texto} onSubmit={enviar} className="mt-1">
              <p id="duda" aria-live="polite" className="text-lg leading-snug">{duda.porque}</p>
              <input name="pedido" aria-labelledby="duda" defaultValue={duda.texto} autoComplete="off" maxLength={300} className="campo mt-2" />
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button className="boton-fuerte py-2">Listo</button>
                <button type="button" onClick={() => void hablar()} className="boton px-4 py-2">Decirlo de nuevo</button>
                <button type="button" onClick={cerrar} className="px-2 py-2 text-suave">No hacer nada</button>
              </div>
            </form>
          )}
          {!dicho && !respuesta && !duda && <p className="mt-1 text-suave">{puedeEscuchar() ? 'Decime algo como “estudiar mañana a las 3” o “qué tengo hoy”.' : problemas['sin-soporte']}</p>}
          {!duda && <form onSubmit={enviar} className="mt-3 flex gap-2">
            <input ref={campo} name="pedido" aria-label="Escribile al planner" placeholder="O escribilo acá" autoComplete="off" maxLength={300} className="campo" />
            <button className="boton">Enviar</button>
          </form>}
        </section>
      )}
    </>
  )
})
