import { useEffect, useState } from 'react'
import { avisarApp, enApp, estadoApp, ofrecerWidget, type EstadoApp } from './android'
import { supabaseUrl } from './config'
import type { Planner } from './datos'
import { alarmaParaPoner } from './dormir'
import { filaDeEnlace } from './enlaces'
import OrdenWidget from './OrdenWidget'
import { esAndroid, useInstalar } from './telefono'
import { anularEnlace, nube } from './useNube'

type Props = { plan: Planner; cambiar: (f: (p: Planner) => Planner, aviso?: string) => void }
const cuadro = 'mt-3 rounded-2xl border border-linea bg-panel p-4'

/** Cómo está el teléfono, y otra vez al volver de sus ajustes. */
function useEstadoApp() {
  const [estado, setEstado] = useState<EstadoApp>()
  useEffect(() => {
    if (!enApp) return
    let vale = true
    const mirar = () => { if (!document.hidden) void estadoApp().then(e => { if (vale) setEstado(e) }) }
    mirar()
    document.addEventListener('visibilitychange', mirar)
    return () => { vale = false; document.removeEventListener('visibilitychange', mirar) }
  }, [])
  return estado
}

export default function AjustesAndroid(p: Props) { return enApp ? <EnLaApp {...p} /> : <SinLaApp {...p} /> }

/** Dentro de la app de Android el widget y los atajos ya vienen incluidos. */
function EnLaApp({ plan, cambiar }: Props) {
  const estado = useEstadoApp()
  const [aMano, setAMano] = useState(false)
  return (
    <section>
      <div data-guia="app-android" className={cuadro}>
        <h3 className="font-bold">Widget con tu lista</h3>
        <p className="mt-0.5 text-sm text-suave">Muestra lo próximo que tenés. Tocá el círculo para marcar algo como hecho, <b>+</b> para anotar y el micrófono para hablarle.</p>
        {estado?.widget ? <p className="mt-3">Ya está en tu pantalla de inicio. Mantenelo apretado para moverlo o cambiarle el tamaño.</p>
          : <button onClick={() => void ofrecerWidget().then(ok => setAMano(!ok))} className="boton-fuerte mt-3">Poner el widget</button>}
        {aMano && <p role="status" className="mt-2">En la pantalla de inicio, mantené apretado un lugar vacío, tocá <b>Widgets</b>, buscá Planner y arrastralo.</p>}
        <p className="mt-3 text-sm text-suave">Lo que cambiás en este teléfono se ve enseguida. Lo de otro dispositivo puede tardar una media hora.</p>
        <OrdenWidget plan={plan} cambiar={cambiar} />
      </div>
      <div data-guia="icono-android" className={cuadro}>
        <h3 className="font-bold">Anotar y hablarle desde el ícono</h3>
        <p className="mt-0.5 text-sm text-suave">Mantené apretado el ícono del planner: aparecen <b>Anotar</b> y <b>Hablarle</b>. Si arrastrás uno a la pantalla de inicio, lo tenés a un toque.</p>
      </div>
    </section>
  )
}

/** Scriptable, Siri y Atajos son del iPhone. En un navegador de Android, el ícono abre directo para anotar y KWGT muestra la lista. */
function SinLaApp({ plan, cambiar }: Props) {
  const instalar = useInstalar()
  const [creado, setCreado] = useState<boolean>() // sin valor = todavía no se sabe
  const [formula, setFormula] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [mensaje, setMensaje] = useState('')

  useEffect(() => {
    let vale = true
    void nube!.from('elementos').select('clave').like('clave', 'lista|%').not('datos', 'is', null).limit(1).then(({ data }) => { if (vale) setCreado(!!data?.length) })
    return () => { vale = false }
  }, [])

  const crear = async () => {
    setOcupado(true)
    const k = Array.from(crypto.getRandomValues(new Uint8Array(24)), x => x.toString(16).padStart(2, '0')).join('')
    const datos = { creada: new Date().toISOString(), zona: Intl.DateTimeFormat().resolvedOptions().timeZone }
    const fallo = (await anularEnlace('lista')).error ?? (await nube!.from('elementos').insert({ clave: await filaDeEnlace('lista', k), datos })).error
    setOcupado(false)
    if (fallo) return setMensaje('No se pudo crear. Revisá tu conexión y probá de nuevo.')
    setFormula(`$wg("${supabaseUrl}/functions/v1/lista?k=${k}", raw)$`)
    setCreado(true)
    setMensaje('')
  }
  const copiar = () => navigator.clipboard.writeText(formula).then(() => setMensaje('Copiada. Ahora pegala en KWGT.'), () => setMensaje('No se pudo copiar sola. Mantené apretada la fórmula y elegí Copiar.'))
  const anular = async () => {
    if ((await anularEnlace('lista')).error) return setMensaje('No se pudo desconectar. Probá de nuevo.')
    setCreado(false)
    setFormula('')
    setMensaje('Desconectado. Ese widget ya no muestra tus tareas.')
  }

  const pasos = 'mt-3 list-decimal space-y-3 pl-5'
  return (
    <section>
      <div data-guia="app-android" className={cuadro}>
        <h3 className="font-bold">La app del planner</h3>
        <p className="mt-0.5 text-sm text-suave">Si en el Android instalaste la app con el archivo planner.apk, abrí el planner desde ahí: el widget, los avisos y la alarma ya vienen incluidos, y lo de acá abajo no hace falta.</p>
      </div>

      <div data-guia="icono-android" className={cuadro}>
        <h3 className="font-bold">Anotar y hablarle desde el ícono</h3>
        <p className="mt-0.5 text-sm text-suave">Un toque y ya estás escribiendo o hablando.</p>
        <ol className={pasos}>
          <li>{esAndroid ? 'Instalá el planner.' : 'En el Android, abrí el planner con Chrome e instalalo.'} {instalar
            ? <button onClick={instalar} className="boton-fuerte mt-2 block">Instalar el planner</button>
            : <>En Chrome tocá <b>⋮</b>, <b>Agregar a la pantalla principal</b> y después <b>Instalar</b>. Si ya tenés el ícono, seguí.</>}</li>
          <li>Mantené apretado el ícono del planner: aparecen <b>Anotar</b> y <b>Hablarle</b>.</li>
          <li>Para tenerlos siempre a la vista, mantené apretado uno de los dos y arrastralo a la pantalla de inicio.</li>
        </ol>
      </div>

      <div data-guia="widget-android" className={cuadro}>
        <h3 className="font-bold">Widget con tu lista</h3>
        <p className="mt-0.5 text-sm text-suave">Muestra lo próximo que tenés, separado por día. Se arma una sola vez con KWGT, una app para hacer widgets. Para marcar o cambiar algo, lo tocás y se abre el planner.</p>
        <ol className={pasos}>
          <li>Instalá <a href="https://play.google.com/store/apps/details?id=org.kustom.widget" target="_blank" rel="noopener noreferrer" className="font-bold text-acento underline underline-offset-4">KWGT</a>. Con la versión gratis alcanza.</li>
          <li>{esAndroid ? 'Creá tu fórmula y copiala.' : 'Desde el Android, para poder pegarla ahí, creá tu fórmula y copiala.'}
            <span className="mt-2 flex flex-wrap gap-2">
              {formula ? <button onClick={() => void copiar()} className="boton-fuerte">Copiar fórmula</button>
                : <button disabled={ocupado || creado === undefined} onClick={() => void crear()} className="boton-fuerte">{ocupado ? 'Creando…' : creado ? 'Crear otra fórmula' : 'Crear mi fórmula'}</button>}
              {creado && <button onClick={() => void anular()} className="boton">Desconectar el widget</button>}
            </span>
            {creado && !formula && <span className="mt-2 block text-sm text-suave">Ya creaste una. Si creás otra, la anterior deja de funcionar.</span>}
            {formula && <textarea readOnly value={formula} rows={3} aria-label="Fórmula para KWGT" onFocus={e => e.target.select()} className="campo mt-2 font-mono text-xs" />}
            {mensaje && <span role="status" className="mt-2 block">{mensaje}</span>}
          </li>
          <li>En la pantalla de inicio, mantené apretado un lugar vacío, tocá <b>Widgets</b>, buscá KWGT y arrastrá uno de los grandes.</li>
          <li>Tocá el cuadro vacío y creá un diseño nuevo.</li>
          <li>Con <b>+</b> agregá un <b>Texto</b>. Tocalo, abrí su campo <b>Texto</b>, borrá lo que trae, pegá tu fórmula y confirmá con <b>✓</b>. Tienen que aparecer tus tareas.</li>
          <li>Ajustá el tamaño de la letra si hace falta, y tocá el botón de guardar.</li>
          <li>Para que al tocarlo se abra el planner: en la pestaña del toque (<b>Touch</b>), elegí <b>Abrir app</b> y Planner.</li>
        </ol>
        <p className="mt-3 text-sm text-suave">Según el teléfono, algún nombre puede cambiar o estar en inglés. Lo nuevo puede tardar una media hora en verse. Si deja de actualizarse, en los ajustes del teléfono sacale a KWGT el ahorro de batería.</p>
        <p className="mt-2 text-sm text-suave">Con esa fórmula se pueden ver tus tareas, pero no cambiarlas. No la compartas; si se te escapa, tocá Desconectar el widget.</p>
        {creado && <OrdenWidget plan={plan} cambiar={cambiar} />}
      </div>
    </section>
  )
}

/** La app hace sonar la alarma ella misma. En un navegador la pone la persona, con la hora a la vista. */
export function AlarmaAndroid({ plan, ahora }: { plan: Planner; ahora: Date }) {
  const estado = useEstadoApp()
  const hora = alarmaParaPoner(plan, ahora)
  if (enApp) return (
    <div data-guia="alarma-app" className="mt-3 border-t border-linea pt-3 text-sm">
      {estado?.alarma === 'sin-permiso' ? <p role="alert">Falta un permiso para que la alarma suene a su hora y se pueda apagar.</p>
        : estado?.alarma === 'sin-pantalla' ? <p>Suena en este teléfono, pero Android no la deja aparecer sola con la pantalla bloqueada: se apaga desde el aviso.</p>
          : <p>Suena en este teléfono, también en silencio y sin internet. Tiene que estar prendido.</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {estado && estado.alarma !== 'lista' && <button onClick={() => avisarApp('permisos')} className="boton-fuerte">Dar el permiso</button>}
        <button onClick={() => avisarApp('alarma-probar')} className="boton">Probar cómo suena</button>
      </div>
    </div>
  )
  return (
    <p data-guia="alarma-android" className="mt-3 border-t border-linea pt-3 text-sm">
      {esAndroid ? 'Tu Android' : '¿Tenés Android? Ese teléfono'} no deja que el planner ponga la alarma. {hora
        ? <>Poné las <b>{hora}</b> en <b>Reloj</b>, o decile al asistente del teléfono: “poné una alarma a las {hora}”.</>
        : <>Para las próximas 24 horas no hay ninguna que poner.</>} Si te levantás siempre a la misma hora, en Reloj podés hacer que se repita.
    </p>
  )
}
