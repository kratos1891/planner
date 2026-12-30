import { useEffect, useState, type ReactNode } from 'react'
import { supabaseUrl } from './config'
import { filaDeEnlace } from './enlaces'
import { useMovil } from './useMovil'
import { anularEnlace, nube } from './useNube'

/** Crea el enlace privado con el que un atajo del iPhone le habla al planner, y muestra cómo armar ese atajo. */
export default function AjustesSiri() {
  const movil = useMovil()
  const [creado, setCreado] = useState<boolean>() // sin valor = todavía no se sabe
  const [enlace, setEnlace] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [mensaje, setMensaje] = useState('')

  useEffect(() => {
    let vale = true
    void nube!.from('elementos').select('clave').like('clave', 'siri|%').not('datos', 'is', null).limit(1).then(({ data }) => { if (vale) setCreado(!!data?.length) })
    return () => { vale = false }
  }, [])

  const crear = async () => {
    setOcupado(true)
    const clave = Array.from(crypto.getRandomValues(new Uint8Array(24)), x => x.toString(16).padStart(2, '0')).join('')
    const datos = { creada: new Date().toISOString(), zona: Intl.DateTimeFormat().resolvedOptions().timeZone }
    const fallo = (await anularEnlace('siri')).error ?? (await nube!.from('elementos').insert({ clave: await filaDeEnlace('siri', clave), datos })).error
    setOcupado(false)
    if (fallo) return setMensaje('No se pudo crear. Revisá tu conexión y probá de nuevo.')
    setEnlace(`${supabaseUrl}/functions/v1/siri?k=${clave}&t=`)
    setCreado(true)
    setMensaje('')
  }
  const copiar = () => navigator.clipboard.writeText(enlace).then(() => setMensaje('Copiado. Ahora armá el atajo.'), () => setMensaje('No se pudo copiar solo. Mantené apretado el enlace y elegí Copiar.'))
  const anular = async () => {
    if ((await anularEnlace('siri')).error) return setMensaje('No se pudo anular. Probá de nuevo.')
    setCreado(false)
    setEnlace('')
    setMensaje('Anulado. Ese atajo ya no puede ver ni anotar nada.')
  }

  const accion = 'flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-xl border border-linea bg-ficha px-3 py-2'
  const dato = (texto: ReactNode) => <span className="rounded-md bg-acento/15 px-1.5 text-sm font-medium text-acento">{texto}</span>
  return (
    <section className="mt-8">
      <div data-guia="siri">
        <h2 className="mb-1 text-lg font-bold">Siri</h2>
        <p className="text-sm text-suave">Decís “Oye Siri, mi agenda” y le hablás al planner sin abrirlo: “qué tengo mañana”, “dentista el jueves a las 5”, “ya hice gimnasio”. Siri te contesta. Se prepara una sola vez.</p>
      </div>
      <ol className="mt-3 list-decimal space-y-4 rounded-2xl border border-linea bg-panel p-4 pl-9">
        <li>{movil ? 'Creá tu enlace y copialo.' : 'Desde el iPhone, para poder pegarlo ahí, creá tu enlace y copialo.'}
          <span className="mt-2 flex flex-wrap gap-2">
            {enlace ? <button onClick={() => void copiar()} className="boton-fuerte">Copiar enlace</button>
              : <button disabled={ocupado || creado === undefined} onClick={() => void crear()} className="boton-fuerte">{ocupado ? 'Creando…' : creado ? 'Crear otro enlace para Siri' : 'Crear enlace para Siri'}</button>}
            {creado && <button onClick={() => void anular()} className="boton">Anular el enlace de Siri</button>}
          </span>
          {creado && !enlace && <span className="mt-2 block text-sm text-suave">Ya tenés uno andando. Si creás otro, el anterior deja de funcionar.</span>}
          {enlace && <input readOnly value={enlace} aria-label="Enlace para Siri" onFocus={e => e.target.select()} className="campo mt-2 font-mono text-xs" />}
          {mensaje && <span role="status" className="mt-2 block">{mensaje}</span>}
        </li>
        <li>En el iPhone abrí la app <b>Atajos</b>, tocá <b>+</b> y agregá estas cuatro acciones, buscándolas por su nombre. Tiene que quedar así:
          <ul aria-label="Cómo queda el atajo" className="mt-2 space-y-1.5">
            <li className={accion}><b>Dictar texto</b></li>
            <li className={accion}><b>Codificar URL</b> {dato('Texto dictado')}</li>
            <li className={accion}><b>Obtener contenido de URL</b> {dato('tu enlace')}{dato('Texto codificado')}</li>
            <li className={accion}><b>Mostrar resultado</b> {dato('Contenido de URL')}</li>
          </ul>
        </li>
        <li>En la tercera, pegá tu enlace y dejá <b>Texto codificado</b> justo al final, sin espacios. Si no está, sumalo desde la barra de arriba del teclado. ¿No te aparece la acción <b>Codificar URL</b>? Seguí sin ella y dejá ahí <b>Texto dictado</b>.</li>
        <li>Tocá el nombre de arriba, <b>Renombrar</b>, y ponele <b>Mi agenda</b>. Probalo una vez con ▶ y aceptá los permisos que pida.</li>
        <li>Listo. Decí “Oye Siri, mi agenda”, esperá a que escuche y hablá.</li>
      </ol>
      <p className="mt-3"><b>Para que te cuente el día sin preguntarle nada:</b> hacé otro atajo, <b>Mi día</b>, solo con <b>Obtener contenido de URL</b>, con el enlace y nada más, y <b>Mostrar resultado</b>.</p>
      <p className="mt-2 text-sm text-suave">Quien tenga el enlace puede ver tus actividades, anotar y cambiarlas, aunque no borrar las que ya tenías. No lo compartas; si se te escapa, anulalo.</p>
    </section>
  )
}
