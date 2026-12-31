import { useEffect, useState } from 'react'
import { enApp } from './android'
import { enEspanol, nombreDeVoz, vozPara } from './voces'
import { ajustar, callar, conectar, decir, direccionStudio, revisarGroq, useAjustesDeVoz, useGroq, type Conexion, type EstadoGroq } from './voz'

const origenes = [...new Set([location.origin, 'https://midailyplanner.pages.dev', 'https://kratos1891.github.io'])]
const linea = `OMNIVOICE_ALLOWED_ORIGINS=${origenes.join(',')},http://localhost:3901,http://127.0.0.1:3901,app://voicestudio`
const comando = `$f="$HOME\\.config\\omnivoice\\env"; New-Item -ItemType Directory -Force (Split-Path $f) | Out-Null; Add-Content $f "\`n${linea}"`

const textoGroq: Record<EstadoGroq, string> = {
  buscando: 'Revisando…',
  listo: 'Conectado. Podés preguntarle lo que quieras.',
  'sin-sesion': 'Entrá con tu cuenta para usarlo.',
  'sin-clave': 'Falta cargar la clave de Groq en Supabase.',
  'sin-permiso': 'Tu cuenta no está habilitada para usarlo.',
  error: 'No responde. Mientras tanto entiende solo pedidos del planner.',
}

/** Llegan un rato después de abrir la página. */
function useVoces() {
  const s = enApp ? undefined : window.speechSynthesis
  const [voces, setVoces] = useState(() => enEspanol(s?.getVoices() ?? []))
  useEffect(() => {
    const mirar = () => setVoces(enEspanol(s?.getVoices() ?? []))
    mirar()
    s?.addEventListener?.('voiceschanged', mirar)
    return () => s?.removeEventListener?.('voiceschanged', mirar)
  }, [s])
  return voces
}

export default function AjustesVoz() {
  const voces = useVoces()
  const groq = useGroq()
  const a = useAjustesDeVoz()
  const [direccion, setDireccion] = useState(a.studio || direccionStudio)
  const [conexion, setConexion] = useState<Conexion>()
  const [ocupado, setOcupado] = useState('')
  const [mensaje, setMensaje] = useState('')
  const enPc = matchMedia('(hover: hover) and (pointer: fine)').matches

  const probarConexion = async (base: string) => {
    setOcupado('conectar')
    const c = await conectar(base)
    setConexion(c)
    setOcupado('')
    return c
  }
  useEffect(() => { if (a.studio) void probarConexion(a.studio) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /** Al elegir suena enseguida, aunque la anterior no haya terminado. */
  const escucharla = () => decir('Hola, así voy a sonar cuando te cuente tu día.', () => {}, () => {}).catch(() => setMensaje('No se pudo reproducir la voz.'))
  const probar = async () => {
    setOcupado('probar')
    setMensaje('')
    try {
      const { conStudio } = await decir('Hola, así voy a sonar cuando te cuente tu día.', () => {}, () => {})
      setMensaje(a.studio && !conStudio ? 'Voice Studio no pudo generar el audio, así que habló el navegador. Fijate en Voice Studio que haya un modelo de voz instalado.' : '')
    } catch { setMensaje('No se pudo reproducir la voz.') }
    setOcupado('')
  }

  return (
    <div className="mt-6 space-y-6">
      <fieldset className="space-y-3">
        <legend className="mb-3 text-lg font-bold">Asistente</legend>
        {([['hablar', 'Responder en voz alta'], ['saludar', 'Contarme el día al entrar']] as const).map(([k, t]) => (
          <label key={k} className="flex items-center justify-between gap-4 rounded-2xl border border-linea bg-panel p-4">{t}
            <input type="checkbox" checked={a[k] && (k === 'hablar' || a.hablar)} disabled={k === 'saludar' && !a.hablar} onChange={e => { ajustar({ [k]: e.target.checked }); callar() }} className="size-5 accent-acento" />
          </label>
        ))}
        <p className="text-sm text-suave">Tocá el micrófono, o la tecla V, y hablale. Estos ajustes son de este dispositivo.</p>
      </fieldset>

      <section data-guia="voz-propia">
        <h2 className="text-lg font-bold">La voz</h2>
        {enApp ? <p className="mt-1 text-suave">Es la del teléfono. Se cambia en Ajustes de Android, buscando “Texto a voz”. La de Google suele sonar mejor que la de fábrica.</p>
          : voces.length ? <>
            <label className="mt-3 block text-sm text-suave">{a.studio ? 'Si Voice Studio no responde, habla' : 'Con qué voz te hablo'}
              <select value={vozPara(voces, a.propia)?.voiceURI} onChange={e => { ajustar({ propia: e.target.value }); if (!a.studio) void escucharla() }} className="campo mt-1 text-texto">
                {voces.map(v => <option key={v.voiceURI} value={v.voiceURI}>{nombreDeVoz(v)}</option>)}
              </select>
            </label>
            {!a.studio && <button disabled={!!ocupado} onClick={() => void probar()} className="boton mt-3">{ocupado === 'probar' ? 'Sonando…' : 'Escucharla'}</button>}
            <p className="mt-2 text-sm text-suave">Son las que trae este navegador, y vale para este dispositivo.{enPc && ' En la PC, las que menos suenan a robot están en Edge: abrí el planner ahí y vas a ver las que dicen “natural”. Son gratis.'}</p>
          </> : <p className="mt-1 text-suave">Este navegador no trae voces en español.</p>}
      </section>

      <section data-guia="groq">
        <h2 className="text-lg font-bold">Preguntas libres</h2>
        <label className="mt-3 flex items-center justify-between gap-4 rounded-2xl border border-linea bg-panel p-4">
          <span>Usar Groq<span role="status" className="block text-sm text-suave">{a.groq ? textoGroq[groq] : 'Apagado'}</span></span>
          <input type="checkbox" checked={a.groq} onChange={e => ajustar({ groq: e.target.checked })} className="size-5 accent-acento" />
        </label>
        {a.groq && groq !== 'listo' && groq !== 'buscando' && <button onClick={() => void revisarGroq()} className="boton mt-3">Revisar de nuevo</button>}
        <p className="mt-2 text-sm text-suave">Cuando le preguntás algo que no sabe resolver solo, manda a Groq tu pregunta y las actividades cercanas. Si no hay Voice Studio, también le manda tu voz para pasarla a texto.</p>
      </section>

      <section data-guia="studio">
        <h2 className="text-lg font-bold">Voice Studio</h2>
        {!enPc && <p className="mt-1 text-suave">Se conecta desde la PC donde está instalado. En este dispositivo se usa la voz propia.</p>}
        {a.studio ? (
          <div className="mt-3 space-y-4 rounded-2xl border border-linea bg-panel p-4">
            <div className="flex items-center gap-3">
              <p role="status" className="mr-auto">{ocupado === 'conectar' ? 'Buscando Voice Studio…' : conexion?.ok ? 'Conectado' : 'No responde. Mientras tanto habla el navegador.'}</p>
              <button className="boton" onClick={() => { ajustar({ studio: '' }); setConexion(undefined) }}>Desconectar</button>
            </div>
            {conexion?.ok && (
              <label className="block text-sm text-suave">Voz
                <select value={a.voz} onChange={e => ajustar({ voz: e.target.value })} className="campo mt-1 text-texto">
                  <option value="default">La predeterminada de Voice Studio</option>
                  {conexion.voces.map(v => <option key={v.id} value={v.id}>{v.nombre}</option>)}
                </select>
              </label>
            )}
          </div>
        ) : (
          <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={async e => {
            e.preventDefault()
            const base = direccion.trim().replace(/\/+$/, '')
            if ((await probarConexion(base)).ok) ajustar({ studio: base })
          }}>
            <label className="min-w-56 flex-1 text-sm text-suave">Dirección
              <input type="url" required value={direccion} onChange={e => setDireccion(e.target.value)} className="campo mt-1 text-texto" />
            </label>
            <button disabled={!!ocupado} className="boton-fuerte">{ocupado === 'conectar' ? 'Conectando…' : 'Conectar'}</button>
          </form>
        )}

        {conexion && !conexion.ok && (
          <div role="alert" className="mt-4 rounded-2xl border border-acento p-4">
            {conexion.motivo === 'apagado' && <p>No encuentro Voice Studio en esa dirección. Abrilo, esperá a que termine de cargar y probá de nuevo. Si el navegador pregunta si esta página puede acceder a tu dispositivo o red local, tocá Permitir.</p>}
            {conexion.motivo === 'bloqueado' && <p>El navegador tiene bloqueado el acceso a programas de tu PC. Tocá el ícono a la izquierda de la dirección, habilitá el acceso a la red local y probá de nuevo.</p>}
            {conexion.motivo === 'otro' && <p>Hay algo en esa dirección, pero no responde como Voice Studio.</p>}
            {conexion.motivo === 'sin-permiso' && (
              <>
                <p>Voice Studio está abierto, pero falta decirle que esta página puede usarlo. Es una sola vez:</p>
                <ol className="mt-3 list-decimal space-y-2 pl-5">
                  <li>Abrí PowerShell, pegá esto y apretá Enter.
                    <code className="mt-2 block max-h-28 overflow-auto rounded-xl bg-fondo p-3 text-sm break-all">{comando}</code>
                    <button className="boton mt-2" onClick={() => void navigator.clipboard.writeText(comando).then(() => setMensaje('Copiado.'), () => setMensaje('No se pudo copiar. Seleccioná el texto a mano.'))}>Copiar</button>
                  </li>
                  <li>Cerrá Voice Studio del todo y volvé a abrirlo.</li>
                  <li>Tocá Conectar otra vez.</li>
                </ol>
              </>
            )}
          </div>
        )}
        <button disabled={!!ocupado} onClick={() => void probar()} className="boton mt-4">{ocupado === 'probar' ? 'Preparando la voz…' : 'Probar la voz'}</button>
        {mensaje && <p role="status" className="mt-3">{mensaje}</p>}
        <p className="mt-4 text-sm text-suave">{a.studio
          ? 'Con Voice Studio conectado, tu voz se procesa en tu PC. Si no responde y Groq está activo, la procesa Groq.'
          : a.groq && groq === 'listo' ? 'Sin Voice Studio, tu voz la pasa a texto Groq y responde la voz del dispositivo.'
          : enApp ? 'Tu voz la pasa a texto el dictado de Android, que puede enviar el audio a Google.'
          : 'Sin Voice Studio, el dictado es el del navegador, que puede enviar el audio a Google o Apple para pasarlo a texto.'}</p>
      </section>
    </div>
  )
}
