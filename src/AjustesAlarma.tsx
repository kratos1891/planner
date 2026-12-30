import { useEffect, useState, type ReactNode } from 'react'
import { supabaseUrl } from './config'
import { clave, nombreDia, sumarDias, type Planner } from './datos'
import { alarmaParaPoner } from './dormir'
import { filaDeEnlace } from './enlaces'
import { useMovil } from './useMovil'
import { anularEnlace, nube } from './useNube'

type Datos = { creada: string; vista?: string; dijo?: string }
const atajo = 'Alarma del planner'

function cuando(iso: string) {
  const f = new Date(iso), dia = clave(f), hoy = clave(new Date())
  return `${dia === hoy ? 'hoy' : dia === sumarDias(hoy, -1) ? 'ayer' : `el ${nombreDia(dia)}`} a las ${f.toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit', hour12: false })}`
}

/** Una página no puede poner alarmas: el iPhone le pregunta la hora a este enlace y la pone él. Acá se crea, y se ve si anda. */
export default function AjustesAlarma({ plan, ahora }: { plan: Planner; ahora: Date }) {
  const movil = useMovil()
  const [datos, setDatos] = useState<Datos | null>() // sin valor = todavía no se sabe
  const [enlace, setEnlace] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [mensaje, setMensaje] = useState('')

  useEffect(() => {
    let vale = true
    const mirar = () => { if (!document.hidden) void nube!.from('elementos').select('datos').like('clave', 'alarma|%').not('datos', 'is', null).limit(1).then(({ data, error }) => { if (vale && !error) setDatos(data[0]?.datos ?? null) }) }
    mirar()
    document.addEventListener('visibilitychange', mirar) // al volver de Atajos
    return () => { vale = false; document.removeEventListener('visibilitychange', mirar) }
  }, [])

  const crear = async () => {
    setOcupado(true)
    const k = Array.from(crypto.getRandomValues(new Uint8Array(24)), x => x.toString(16).padStart(2, '0')).join('')
    const nuevo = { creada: new Date().toISOString(), zona: Intl.DateTimeFormat().resolvedOptions().timeZone }
    const fallo = (await anularEnlace('alarma')).error ?? (await nube!.from('elementos').insert({ clave: await filaDeEnlace('alarma', k), datos: nuevo })).error
    setOcupado(false)
    if (fallo) return setMensaje('No se pudo crear. Revisá tu conexión y probá de nuevo.')
    setEnlace(`${supabaseUrl}/functions/v1/alarma?k=${k}`)
    setDatos(nuevo)
    setMensaje('')
  }
  const copiar = (t: string) => navigator.clipboard.writeText(t).then(() => setMensaje('Copiado.'), () => setMensaje('No se pudo copiar solo. Mantené apretado el enlace y elegí Copiar.'))
  const anular = async () => {
    if ((await anularEnlace('alarma')).error) return setMensaje('No se pudo anular. Probá de nuevo.')
    setDatos(null)
    setEnlace('')
    setMensaje('Anulado. El iPhone ya no recibe la hora: la alarma que haya quedado en Reloj, sacala ahí.')
  }

  const anda = !!datos?.vista, puesta = datos?.dijo?.includes(':') ? datos.dijo : undefined, toca = alarmaParaPoner(plan, ahora)
  const accion = (nombre: string, ...datos: string[]) => (
    <li className="flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-xl border border-linea bg-ficha px-3 py-2"><b>{nombre}</b>{datos.map(d => <span key={d} className="rounded-md bg-acento/15 px-1.5 text-sm font-medium text-acento">{d}</span>)}</li>
  )
  const nota = (x: ReactNode) => <span className="mt-1.5 block text-sm text-suave">{x}</span>
  return (
    <div data-guia="alarma-iphone" className="mt-3 border-t border-linea pt-3 text-sm">
      {anda ? <>
        <p><span className="text-[#3fc380]">✓</span> Tu iPhone la leyó {cuando(datos!.vista!)}{puesta ? <> y recibió las <b>{puesta}</b></> : ', y no había ninguna para poner'}.</p>
        {toca !== puesta && (toca
          ? <p className="mt-1">La próxima ahora es a las <b>{toca}</b>. La recibe cuando vuelva a leerla{movil ? ', o tocá el botón.' : '.'}</p>
          : <p className="mt-1">Ahora no hay ninguna para las próximas 24 horas. Si en Reloj quedó puesta la de las {puesta}, sacala ahí.</p>)}
      </> : <p>El planner no puede hacer sonar tu iPhone solo. Conectalo una vez, y cada noche tu iPhone pone la alarma en Reloj. <b>Hasta que la veas sonar, dejá también la de siempre.</b></p>}
      {movil && datos && <a href={`shortcuts://run-shortcut?name=${encodeURIComponent(atajo)}`} className="boton mt-2 inline-block">Poner la alarma ahora</a>}
      {datos !== undefined && (
        <details className="mt-2" open={enlace ? true : undefined}>
          <summary className="cursor-pointer py-1.5 font-bold text-acento">{anda ? 'Ver los pasos o cambiar el enlace' : 'Conectar con mi iPhone'}</summary>
          <ol className="mt-2 list-decimal space-y-3.5 pl-5 text-base">
            <li>{movil ? 'Creá tu enlace y copialo.' : 'Desde el iPhone, para poder pegarlo ahí, creá tu enlace y copialo.'}
              <span className="mt-2 flex flex-wrap gap-2">
                {enlace ? <button onClick={() => void copiar(enlace)} className="boton-fuerte">Copiar enlace</button>
                  : <button disabled={ocupado} onClick={() => void crear()} className="boton-fuerte">{ocupado ? 'Creando…' : datos ? 'Crear otro enlace de alarma' : 'Crear enlace de alarma'}</button>}
                {datos && <button onClick={() => void anular()} className="boton">Anular el enlace de alarma</button>}
              </span>
              {datos && !enlace && nota('Ya tenés uno. Si creás otro, el anterior deja de funcionar.')}
              {enlace && <input readOnly value={enlace} aria-label="Enlace para la alarma" onFocus={e => e.target.select()} className="campo mt-2 font-mono text-xs" />}
              {mensaje && <span role="status" className="mt-2 block">{mensaje}</span>}
            </li>
            <li>En la app <b>Atajos</b> tocá <b>+</b> y agregá estas acciones, en este orden:
              <ul aria-label="Cómo queda el atajo" className="mt-2 space-y-1.5">
                {accion('Obtener contenido de URL', 'tu enlace')}
                {accion('Si', 'Contenido de URL', 'contiene', ':')}
                <li><ul className="space-y-1.5 border-l-2 border-linea pl-3">
                  {accion('Buscar alarmas', 'Etiqueta', 'es', 'Planner')}
                  {accion('Eliminar alarmas', 'Alarmas')}
                  {accion('Crear alarma', 'hora: Contenido de URL', 'nombre: Planner')}
                </ul></li>
                {accion('Fin de Si')}
              </ul>
              {nota(<>Según la versión del iPhone, algún nombre puede cambiar un poco, como “Borrar” en vez de “Eliminar”. El filtro <b>Etiqueta es Planner</b> es importante: así toca solo esa alarma y no las tuyas.</>)}
            </li>
            <li>Ponele de nombre <b>{atajo}</b>, exactamente así.
              <button onClick={() => void copiar(atajo)} className="mt-1 block py-1 text-sm font-bold text-acento">Copiar el nombre</button></li>
            <li>Tocá ▶ y aceptá los permisos con <b>Permitir siempre</b>. Fijate en Reloj que haya aparecido la alarma <b>Planner</b> con la hora correcta. Tocá ▶ otra vez: tiene que quedar una sola.
              {nota(<>Si al borrar la anterior te pide confirmar, en <b>Configuración</b>, <b>Atajos</b>, <b>Avanzado</b>, activá la opción que permite eliminar sin confirmar.</>)}</li>
            <li>Para que lo haga solo: en Atajos, pestaña <b>Automatización</b>, <b>+</b>, <b>Hora del día</b>. Poné las 21:00, <b>Diario</b> y <b>Ejecutar inmediatamente</b>, y elegí <b>{atajo}</b>.
              {nota('Si solés cambiar la hora más tarde, sumá otra automatización cerca de cuando te acostás.')}</li>
          </ol>
          <p className="mt-3 text-suave">Necesita internet a esa hora. Si no hay, no se cambia nada y queda la alarma que estaba. Este enlace solo dice tu hora de despertar y puede anotar cuándo dormiste: no muestra tus actividades.</p>
          {enlace && <p className="mt-2 text-suave"><b className="text-texto">Opcional, para anotar el sueño solo:</b> otro atajo con <b>Obtener contenido de URL</b> y tu enlace con <b>&a=duermo</b> al final, o <b>&a=desperte</b> para cuando te levantás. Podés engancharlos a una automatización de <b>Sueño</b> o de <b>Alarma</b>.</p>}
        </details>
      )}
    </div>
  )
}
