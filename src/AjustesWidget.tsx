import { useEffect, useState } from 'react'
import type { Planner } from './datos'
import OrdenWidget from './OrdenWidget'
import { nube } from './useNube'
import { codigoWidget } from './widget/codigo'

/** Crea la clave del widget y muestra cómo ponerlo en la pantalla de inicio del iPhone. */
export default function AjustesWidget({ plan, cambiar }: { plan: Planner; cambiar: (f: (p: Planner) => Planner, aviso?: string) => void }) {
  const [creada, setCreada] = useState<string | null>() // cuándo; nulo = no hay
  const [codigo, setCodigo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [mensaje, setMensaje] = useState('')

  useEffect(() => {
    let vale = true
    void nube!.from('widget_claves').select('creada').maybeSingle().then(({ data }) => { if (vale) setCreada(data?.creada ?? null) })
    return () => { vale = false }
  }, [])

  const crear = async () => {
    setOcupado(true)
    const { data, error } = await nube!.rpc('widget_crear')
    setOcupado(false)
    if (error || typeof data !== 'string') return setMensaje('No se pudo crear. Revisá tu conexión y probá de nuevo.')
    setCodigo(codigoWidget(data, new URL('.', location.href).href))
    setCreada(new Date().toISOString())
    setMensaje('')
  }
  const copiar = () => navigator.clipboard.writeText(codigo).then(() => setMensaje('Copiado. Ahora pegalo en Scriptable.'), () => setMensaje('No se pudo copiar solo. Mantené apretado el código y elegí Copiar.'))
  const anular = async () => {
    const { error } = await nube!.from('widget_claves').delete().not('creada', 'is', null)
    if (error) return setMensaje('No se pudo desconectar. Probá de nuevo.')
    setCreada(null)
    setCodigo('')
    setMensaje('Desconectado. El widget ya no puede ver ni anotar nada.')
  }

  const orden = <OrdenWidget plan={plan} cambiar={cambiar} />
  return (
    <section data-guia="widget" className="mt-8">
      <div data-guia="widget-que">
        <h2 className="mb-1 text-lg font-bold">Widget para el iPhone</h2>
        <p className="text-sm text-suave">Tus tareas en la pantalla de inicio. Al tocarlo se abre la lista completa para marcar, editar, escribir o decir una nueva. Lo que cambiás acá puede tardar media hora en verse en el widget; en la lista está al momento.</p>
      </div>
      {/* Con el widget ya puesto, el orden importa más que los pasos para instalarlo */}
      {creada && orden}
      <ol className="mt-3 list-decimal space-y-3 rounded-2xl border border-linea bg-panel p-4 pl-9">
        <li>Instalá <a href="https://apps.apple.com/app/id1405459188" target="_blank" rel="noopener noreferrer" className="font-bold text-acento underline underline-offset-4">Scriptable</a> en el iPhone. Es gratis.</li>
        <li>Desde el iPhone, creá tu código y copialo.
          <span className="mt-2 flex flex-wrap gap-2">
            {codigo ? <button onClick={() => void copiar()} className="boton-fuerte">Copiar código</button>
              : <button disabled={ocupado} onClick={() => void crear()} className="boton-fuerte">{ocupado ? 'Creando…' : creada ? 'Crear un código nuevo' : 'Crear mi código'}</button>}
            {creada && <button onClick={() => void anular()} className="boton">Desconectar</button>}
          </span>
          {creada && !codigo && <span className="mt-2 block text-sm text-suave">Ya creaste uno. Si creás otro, el anterior deja de funcionar.</span>}
          {codigo && <textarea readOnly value={codigo} rows={3} aria-label="Código del widget" onFocus={e => e.target.select()} className="campo mt-2 font-mono text-xs" />}
        </li>
        <li>En Scriptable tocá <b>+</b>, pegá el código, ponele de nombre <b>Planner</b> arriba y tocá <b>Done</b>.</li>
        <li>En la pantalla de inicio, mantené apretado un lugar vacío, tocá <b>Editar</b>, <b>Agregar widget</b> y elegí Scriptable.</li>
        <li>Mantené apretado el widget, tocá <b>Editar widget</b> y en <b>Script</b> elegí <b>Planner</b>.</li>
      </ol>
      <p className="mt-3"><b>Para hablarle directo:</b> en ese mismo <b>Editar widget</b>, escribí <b>voz</b> donde dice <b>Parameter</b>. Al tocar el widget chico empieza a escuchar. El mediano, el grande y la lista ya traen un micrófono aparte.</p>
      {mensaje && <p role="status" className="mt-3">{mensaje}</p>}
      <p className="mt-2 text-sm text-suave">El código lleva una clave que permite ver y anotar tus tareas. No lo compartas; si se te escapa, tocá Desconectar.</p>
      {!creada && orden}
    </section>
  )
}
