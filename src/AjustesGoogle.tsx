import { useCallback, useEffect, useState } from 'react'
import { supabaseUrl } from './config'
import type { Google } from './google'
import { claseHoja, useHoja } from './useHoja'
import { esAndroid } from './telefono'
import { useMovil } from './useMovil'
import { nube, pedir } from './useNube'

type Conectado = { id: string; nombre: string }

const alConectar: Record<string, string> = {
  direccion: 'Esa no es la dirección secreta. Empieza con https://calendar.google.com/calendar/ical/ y termina en basic.ics.',
  'no-existe': 'Google no encuentra esa dirección. Copiala entera otra vez, y fijate que sea la secreta y no la pública.',
  'no-responde': 'Google no respondió. Probá de nuevo en un rato.',
  'muy-grande': 'Ese calendario es demasiado grande para traerlo.',
  ilegible: 'Google respondió algo que no se pudo leer. Probá de nuevo en un rato.',
  repetido: 'Ese calendario ya está conectado.',
  cinco: 'Se pueden conectar hasta cinco. Quitá uno para sumar otro.',
}
const alLeer: Record<string, string> = {
  'no-existe': 'Google ya no reconoce su dirección. Quitalo y conectalo de nuevo.',
  'muy-grande': 'Es demasiado grande para traerlo.',
}

/** Los dos sentidos: ver acá los eventos de Google, y ver el planner en Google o en el iPhone. */
export default function AjustesGoogle({ google }: { google: Google }) {
  const movil = useMovil()
  const [lista, setLista] = useState<Conectado[]>()
  const [conectando, setConectando] = useState(false)
  const [creado, setCreado] = useState<string | null>() // cuándo se creó el enlace; nulo = no hay
  const [enlace, setEnlace] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [mensajeEnlace, setMensajeEnlace] = useState('')

  const cargar = useCallback(() => nube!.from('calendarios_google').select('id,nombre').order('agregado').then(({ data }) => { if (data) setLista(data) }), [])
  useEffect(() => {
    void cargar()
    let vale = true
    void nube!.from('calendario_claves').select('creada').maybeSingle().then(({ data }) => { if (vale) setCreado(data?.creada ?? null) })
    return () => { vale = false }
  }, [cargar])

  const revisar = async () => {
    setOcupado(true)
    const r = await google.actualizar(true)
    setMensaje(!r ? 'No se pudo revisar. Probá de nuevo en un rato.' : r.some(c => c.fallo) ? '' : 'Listo, ya están al día.')
    setOcupado(false)
  }
  const quitar = async (c: Conectado) => {
    const { error } = await nube!.from('calendarios_google').delete().eq('id', c.id)
    if (error) return setMensaje('No se pudo quitar. Revisá tu conexión y probá de nuevo.')
    setLista(lista?.filter(x => x.id !== c.id))
    setMensaje(`Listo, los eventos de “${c.nombre}” ya no se ven acá. En Google siguen igual.`)
    void google.actualizar(true)
  }

  const crear = async () => {
    setOcupado(true)
    const { data, error } = await nube!.rpc('calendario_crear', { p_zona: Intl.DateTimeFormat().resolvedOptions().timeZone })
    setOcupado(false)
    if (error || typeof data !== 'string') return setMensajeEnlace('No se pudo crear. Revisá tu conexión y probá de nuevo.')
    setEnlace(`${supabaseUrl}/functions/v1/calendario/planner.ics?k=${data}`)
    setCreado(new Date().toISOString())
    setMensajeEnlace('')
  }
  const copiar = () => navigator.clipboard.writeText(enlace).then(() => setMensajeEnlace('Copiado.'), () => setMensajeEnlace('No se pudo copiar solo. Mantené apretado el enlace y elegí Copiar.'))
  const anular = async () => {
    const { error } = await nube!.from('calendario_claves').delete().not('creada', 'is', null)
    if (error) return setMensajeEnlace('No se pudo anular. Probá de nuevo.')
    setCreado(null)
    setEnlace('')
    setMensajeEnlace('Anulado. Ese enlace ya no muestra nada.')
  }

  const suscribir = enlace.replace(/^https/, 'webcal')
  const enGoogle = <a href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(suscribir)}`} target="_blank" rel="noopener noreferrer" className={movil && !esAndroid ? 'boton' : 'boton-fuerte'}>Agregar a Google Calendar</a>
  const enIphone = <a href={suscribir} className="boton-fuerte">Agregar al calendario del iPhone</a>
  const cuadro = 'mt-3 rounded-2xl border border-linea bg-panel p-4'

  return (
    <section className="mt-8">
      <h2 className="mb-1 text-lg font-bold">Google Calendar</h2>
      <p className="text-sm text-suave">Se conecta con direcciones secretas, sin darle al planner permisos sobre tu cuenta de Google.</p>

      <div data-guia="google-ver" className={cuadro}>
        <h3 className="font-medium">Ver acá tus eventos de Google</h3>
        <p className="text-sm text-suave">Aparecen en Hoy, Semana y Calendario, distintos de tus actividades.</p>
        {!!lista?.length && (
          <ul className="mt-3 space-y-2">
            {lista.map(c => {
              const fallo = google.calendarios?.find(x => x.id === c.id)?.fallo
              return (
                <li key={c.id} className="flex items-center gap-3 rounded-xl border border-linea bg-ficha py-1.5 pr-1.5 pl-3">
                  <span className="min-w-0 flex-1"><span className="block truncate">{c.nombre}</span>
                    {fallo && <span className="block text-sm text-alerta">{alLeer[fallo] ?? 'Google no respondió. Se ve lo último que se trajo.'}</span>}</span>
                  <button onClick={() => void quitar(c)} aria-label={`Quitar ${c.nombre}`} className="boton px-3 py-1.5 text-sm">Quitar</button>
                </li>
              )
            })}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {(lista?.length ?? 0) < 5 && <button onClick={() => { setMensaje(''); setConectando(true) }} className={lista?.length ? 'boton' : 'boton-fuerte'}>{lista?.length ? 'Conectar otro' : 'Conectar un calendario'}</button>}
          {!!lista?.length && <button disabled={ocupado} onClick={() => void revisar()} className="boton">Traer lo último</button>}
        </div>
        {mensaje && <p role="status" className="mt-3 text-sm">{mensaje}</p>}
      </div>

      <div data-guia="google-enlace" className={cuadro}>
        <h3 className="font-medium">{esAndroid ? 'Ver tu planner en Google Calendar' : 'Ver tu planner en Google o en el iPhone'}</h3>
        <p className="text-sm text-suave">Tus actividades aparecen también en ese calendario. Allá solo se ven; se cambian desde acá.</p>
        {enlace ? (
          <>
            <div className="mt-3 flex flex-wrap gap-2">{movil && !esAndroid && enIphone}{enGoogle}<button onClick={() => void copiar()} className="boton">Copiar enlace</button></div>
            <input readOnly value={enlace} aria-label="Enlace de tu planner" onFocus={e => e.target.select()} className="campo mt-2 font-mono text-xs" />
            <p className="mt-2 text-sm text-suave">{esAndroid ? 'Google te pregunta si querés agregarlo: aceptá.' : movil ? 'El iPhone te pregunta si querés suscribirte: aceptá.' : <>Google te pregunta si querés agregarlo: aceptá. Para el iPhone, entrá acá desde el teléfono, o pegá el enlace en <b>Calendario</b>, <b>Calendarios</b>, <b>Agregar calendario</b>, <b>Agregar calendario de suscripción</b>.</>} Guardalo ahora si lo vas a usar en otro lado: por seguridad no se vuelve a mostrar.</p>
          </>
        ) : creado && <p className="mt-3 text-sm">Ya tenés un enlace andando. Si creás otro, el anterior deja de funcionar.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {!enlace && creado !== undefined && <button disabled={ocupado} onClick={() => void crear()} className={creado ? 'boton' : 'boton-fuerte'}>{ocupado ? 'Creando…' : creado ? 'Crear otro enlace' : 'Crear mi enlace'}</button>}
          {creado && <button onClick={() => void anular()} className="boton">Anular el enlace</button>}
        </div>
        {mensajeEnlace && <p role="status" className="mt-3 text-sm">{mensajeEnlace}</p>}
        {creado && <p className="mt-3 text-sm text-suave">Google lo revisa pocas veces por día, así que lo nuevo puede tardar en verse allá. Quien tenga el enlace puede ver tus actividades: no lo compartas, y si se te escapa, anulalo.</p>}
      </div>

      {conectando && <Conectar cerrar={() => setConectando(false)} listo={c => {
        setConectando(false)
        setLista([...(lista ?? []), c])
        setMensaje(`Conectado “${c.nombre}”. Trayendo los eventos…`)
        void google.actualizar(true).then(r => setMensaje(r?.some(x => x.id === c.id && !x.fallo) ? `Listo, los eventos de “${c.nombre}” ya se ven en tu planner.` : `“${c.nombre}” quedó conectado, pero los eventos no llegaron todavía. Se vuelve a intentar solo.`))
      }} />}
    </section>
  )
}

function Conectar({ cerrar, listo }: { cerrar: () => void; listo: (c: Conectado) => void }) {
  const { hoja, salir } = useHoja(cerrar)
  const movil = useMovil()
  const [direccion, setDireccion] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [fallo, setFallo] = useState('')

  const conectar = async () => {
    setOcupado(true)
    setFallo('')
    try {
      const r = await pedir('calendario', { direccion: direccion.trim().replace(/^webcal:/, 'https:') })
      if (r?.id) return listo(r as Conectado)
      setFallo('Tu sesión se cerró. Volvé a entrar y probá otra vez.')
    } catch (e) { setFallo(alConectar[(e as Error).message] ?? 'No se pudo conectar. Revisá tu internet y probá de nuevo.') }
    setOcupado(false)
  }

  return (
    <dialog {...hoja} aria-label="Conectar un calendario de Google" className={claseHoja}>
      <h2 className="text-xl font-bold">Conectar un calendario</h2>
      <p className="mt-1 text-suave">{movil ? 'Google solo muestra esta dirección en una computadora. Hacelo desde ahí una vez, y después los eventos se ven también en el celular.' : 'Se hace una sola vez, y después los eventos se ven también en el celular.'}</p>
      <ol className="mt-4 list-decimal space-y-3 pl-5">
        <li>Abrí <a href="https://calendar.google.com/" target="_blank" rel="noopener noreferrer" className="font-bold text-acento underline underline-offset-4">Google Calendar</a> en la computadora.</li>
        <li>A la izquierda, en <b>Mis calendarios</b>, pasá el mouse por el tuyo, tocá los tres puntos y elegí <b>Configuración y uso compartido</b>.</li>
        <li>Bajá hasta <b>Integrar el calendario</b> y copiá la <b>Dirección secreta en formato iCal</b>.</li>
        <li>Pegala acá:
          <form onSubmit={e => { e.preventDefault(); void conectar() }} className="mt-2">
            <input required value={direccion} onChange={e => setDireccion(e.target.value)} aria-label="Dirección secreta en formato iCal" placeholder="https://calendar.google.com/calendar/ical/…"
              inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={600} className="campo text-sm" />
            <button disabled={ocupado} className="boton-fuerte mt-3 w-full">{ocupado ? 'Conectando…' : 'Conectar'}</button>
          </form>
        </li>
      </ol>
      {fallo && <p role="alert" className="mt-3">{fallo}</p>}
      <p className="mt-4 text-sm text-suave">Con esa dirección se puede leer ese calendario, nada más. Se guarda en tu cuenta y no se vuelve a mostrar. Si no te aparece, puede ser una cuenta de trabajo o de estudio que no la permite.</p>
      <button onClick={() => void salir()} className="boton mt-3 w-full">Cancelar</button>
    </dialog>
  )
}
