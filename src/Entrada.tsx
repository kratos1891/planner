import { useEffect, useState, type FormEvent } from 'react'
import FormClave from './FormClave'
import Ilustracion from './Ilustracion'
import { claseHoja, useHoja } from './useHoja'
import type { useNube } from './useNube'

type Paso = 'entrar' | 'registro' | 'olvido'
type Props = { nube: ReturnType<typeof useNube>; volver?: () => void }

const textos: Record<Paso, { titulo: string; bajada: string; boton: string }> = {
  entrar: { titulo: 'Iniciar sesión en Planner', bajada: 'Organiza tu semana y tareas', boton: 'Iniciar sesión' },
  registro: { titulo: 'Crear cuenta en Planner', bajada: 'Tu semana, igual en la PC y en el celular', boton: 'Crear cuenta' },
  olvido: { titulo: 'Recuperar contraseña', bajada: 'Te enviamos un código para elegir una nueva', boton: 'Enviar código' },
}

const sinConexion = 'No se pudo conectar. Prueba de nuevo.'

const paginas: Record<string, string> = {
  'Acerca de': 'Planner es un organizador personal para la semana, las tareas y las rutinas, en la PC y en el celular.',
  Ayuda: 'Al crear una cuenta, o si tocas “¿Has olvidado la contraseña?”, llega un código a tu correo. Escríbelo en la pantalla donde lo pediste. Revisa también el correo no deseado. Si entraste con Google, usa siempre ese botón. Una vez dentro, el planner tiene su propio tutorial en Ayuda.',
  Privacidad: 'Se guardan tu correo, el nombre y la foto de tu cuenta, y lo que cargas en el planner, con una copia de cada noche. Cada cuenta solo puede ver lo suyo. No hay publicidad ni seguimiento. Si borras la cuenta, a los siete días se borra todo, también las copias. Los datos se guardan en Supabase, y la contraseña queda cifrada: nadie puede leerla. Los códigos por correo los reparte Brevo, que recibe tu dirección. Al elegir una contraseña se revisa si fue robada en otras páginas: a Have I Been Pwned viaja solo el principio de su huella, nunca la contraseña. Si usas el dictado del navegador, Google o Apple pueden procesar ese audio. Si el asistente está conectado a Groq, recibe tus preguntas libres, las actividades cercanas y, sin Voice Studio, tu voz.',
  Términos: 'Planner es un proyecto personal y gratuito, sin garantías. Desde Perfil, Cuenta, puedes descargar una copia de tus datos cuando quieras, o borrar la cuenta.',
  Contacto: 'Para avisar de un problema, abre un aviso en la página del proyecto: github.com/kratos1891/planner/issues',
  Características: 'Vista de hoy, semana con arrastre, bandeja de pendientes, rutinas, carga en una línea, temporizador, racha y temas.',
}

/** Lo que hace falta mientras se espera el código del correo. La contraseña queda solo en memoria. */
type Espera = { tipo: 'registro' | 'olvido'; email: string; clave: string; enviado: number }

export default function Entrada({ nube, volver }: Props) {
  const [paso, setPaso] = useState<Paso>('entrar')
  const [correo, setCorreo] = useState('')
  const [fallo, setFallo] = useState(nube.alVolver.fallo)
  const [aviso, setAviso] = useState(nube.alVolver.aviso)
  const [ocupado, setOcupado] = useState(false)
  const [pagina, setPagina] = useState<string>()
  const [espera, setEspera] = useState<Espera>()
  const t = textos[paso]

  const ir = (p: Paso) => { setPaso(p); setFallo(''); setAviso('') }
  const intentar = async (f: () => Promise<string>, alFinal?: () => void) => {
    setOcupado(true)
    setFallo('')
    setAviso('')
    const p = await f().catch(() => sinConexion)
    setOcupado(false)
    setFallo(p)
    if (!p) alFinal?.()
  }
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const clave = String(d.get('clave') ?? ''), email = correo.trim()
    const esperar = (tipo: Espera['tipo'], enviado = Date.now()) => setEspera({ tipo, email, clave, enviado })
    if (paso === 'registro') void intentar(() => nube.registrar(String(d.get('nombre')).trim(), email, clave), () => esperar('registro'))
    else if (paso === 'olvido') void intentar(() => nube.pedirClave(email), () => esperar('olvido'))
    else void intentar(async () => {
      const p = await nube.entrarConClave(email, clave)
      if (p !== nube.faltaConfirmar) return p
      esperar('registro', 0) // el código se mandó al crear la cuenta: se puede pedir otro ya
      return ''
    })
  }

  const enlace = 'text-[#7ea6ff] hover:underline'
  const marca = <p className="flex items-center gap-2.5 text-2xl font-bold lg:text-[1.75rem]"><img src={`${import.meta.env.BASE_URL}logo.png`} alt="" className="w-11" />Planner</p>
  const pie = (
    <ul className="flex flex-wrap justify-center gap-y-2 text-sm text-suave">
      {Object.keys(paginas).map(p => <li key={p} className="after:mx-2 after:content-['·']"><button onClick={() => setPagina(p)} className="hover:text-texto">{p}</button></li>)}
      <li>Idioma: Español</li>
    </ul>
  )

  return (
    <div className="entrada min-h-dvh bg-fondo text-texto lg:grid lg:grid-cols-[1fr_minmax(24rem,33.800%)]">
      <section className="relative hidden min-h-dvh flex-col p-8 lg:flex">
        {marca}
        <div className="my-auto flex flex-col items-center py-4">
          <h1 className="text-center text-[clamp(2.25rem,3.500vw,3.750rem)] leading-[1.150] font-bold tracking-tight">
            Organiza tu semana,<br />conquista <span className="metas">tus metas</span>.
          </h1>
          <div className="mt-4 w-[min(100%,41vw,calc((100dvh-20rem)*1.300))] min-w-80"><Ilustracion /></div>
        </div>
        {pie}
      </section>

      <section className="flex min-h-dvh flex-col border-linea bg-[#111622] px-6 py-8 lg:border-l lg:px-9">
        <div className="lg:hidden">{marca}<p className="mt-6 text-3xl leading-tight font-bold tracking-tight">Organiza tu semana, conquista <span className="metas">tus metas</span>.</p></div>
        <div key={nube.recuperando ? 'clave' : nube.pasoDos ? 'paso' : espera ? 'codigo' : paso} className="entra mx-auto my-auto w-full max-w-md py-8 lg:max-w-none">
          {nube.recuperando ? (
            <>
              <h2 className="text-2xl font-bold">Elige una contraseña nueva</h2>
              <p className="mt-1 break-words text-suave">Para {nube.recuperando.correo}{nube.recuperando.paso && '. Esa cuenta tiene segundo paso: también hace falta el número de tu app de códigos.'}</p>
              <FormClave cambiar={nube.recuperar} paso={nube.recuperando.paso} listo={() => { setEspera(undefined); ir('entrar'); setAviso('Contraseña guardada. Inicia sesión con ella.') }} />
            </>
          ) : nube.pasoDos ? (
            <PedirPaso nube={nube} enlace={enlace} salir={() => { setEspera(undefined); ir('entrar'); void nube.dejarPaso() }} />
          ) : espera ? (
            <PedirCodigo nube={nube} {...espera} enlace={enlace}
              cambiar={() => { setEspera(undefined); ir(espera.tipo) }}
              entrar={fallo => { setEspera(undefined); ir('entrar'); setFallo(fallo) }} />
          ) : (
            <>
              <h2 className="text-2xl font-bold">{t.titulo}</h2>
              <p className="mt-1 text-suave">{t.bajada}</p>
              <form onSubmit={enviar} className="mt-5 space-y-3">
                {paso === 'registro' && <input name="nombre" required maxLength={40} autoComplete="given-name" aria-label="Nombre" placeholder="Nombre" className="campo" />}
                <input name="correo" type="email" required value={correo} onChange={e => setCorreo(e.target.value)} autoComplete="username" autoCapitalize="none"
                  aria-label="Correo electrónico" placeholder="Correo electrónico" className="campo" />
                {paso !== 'olvido' && <input name="clave" type="password" required minLength={paso === 'registro' ? 8 : undefined} maxLength={72}
                  autoComplete={paso === 'registro' ? 'new-password' : 'current-password'} aria-label="Contraseña"
                  placeholder={paso === 'registro' ? 'Contraseña (mínimo 8)' : 'Contraseña'} className="campo" />}
                {fallo && <p role="alert" className="rounded-xl border border-[#f08a8a]/50 bg-[#f08a8a]/10 px-3 py-2">{fallo}</p>}
                {aviso && <p role="status" className="rounded-xl border border-[#5fd6a8]/50 bg-[#5fd6a8]/10 px-3 py-2">{aviso}</p>}
                <button disabled={ocupado} className="mt-2 w-full rounded-xl bg-[#1a66f5] py-3 font-bold text-white hover:bg-[#2f76ff] disabled:opacity-60">{ocupado ? 'Un momento…' : t.boton}</button>
              </form>
              {paso === 'entrar' && <p className="mt-4 text-center"><button onClick={() => ir('olvido')} className={enlace}>¿Has olvidado la contraseña?</button></p>}
              {paso === 'olvido' ? <p className="mt-4 text-center"><button onClick={() => ir('entrar')} className={enlace}>Volver a iniciar sesión</button></p> : (
                <>
                  <p className="my-4 flex items-center gap-4 text-suave before:h-px before:flex-1 before:bg-linea after:h-px after:flex-1 after:bg-linea">O iniciar sesión con</p>
                  <button onClick={() => void intentar(nube.entrar)} className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-linea bg-panel py-3 font-bold hover:border-suave">
                    <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
                      <path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" />
                      <path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" />
                      <path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z" />
                      <path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" />
                    </svg>Continuar con Google
                  </button>
                  <p className="mt-4 text-center text-suave">
                    {paso === 'entrar' ? '¿No tienes cuenta? ' : '¿Ya tienes cuenta? '}
                    <button onClick={() => ir(paso === 'entrar' ? 'registro' : 'entrar')} className={enlace}>{paso === 'entrar' ? 'Regístrate' : 'Inicia sesión'}</button>
                  </p>
                </>
              )}
              {volver && <p className="mt-4 text-center"><button onClick={volver} className={enlace}>Seguir sin sincronizar</button></p>}
            </>
          )}
        </div>
        <div className="mb-4 lg:hidden">{pie}</div>
        <p className="text-center text-sm text-suave">© 2026 Planner Inc.</p>
      </section>
      {pagina && <Pagina titulo={pagina} cerrar={() => setPagina(undefined)} />}
    </div>
  )
}

const casilla = 'campo text-center text-2xl font-bold tracking-[0.35em] tabular-nums placeholder:font-normal placeholder:text-suave/40'

/** El segundo paso, para quien lo activó: el número que muestra su app de códigos. */
function PedirPaso({ nube, enlace, salir }: { nube: Props['nube']; enlace: string; salir: () => void }) {
  const [fallo, setFallo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [perdido, setPerdido] = useState(false)
  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const codigo = String(new FormData(e.currentTarget).get('codigo')).replace(/\D/g, '')
    setOcupado(true)
    setFallo(await nube.darPaso(codigo).catch(() => sinConexion))
    setOcupado(false)
  }
  return (
    <>
      <h2 className="text-2xl font-bold">Falta un paso</h2>
      <p className="mt-1 text-suave">Escribe el número de 6 cifras que muestra tu app de códigos.</p>
      <form onSubmit={e => void enviar(e)} className="mt-5 space-y-3">
        <input name="codigo" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} title="Son 6 números"
          aria-label="Número de tu app de códigos" placeholder="000000" className={casilla} />
        {fallo && <p role="alert" className="rounded-xl border border-[#f08a8a]/50 bg-[#f08a8a]/10 px-3 py-2">{fallo}</p>}
        <button disabled={ocupado} className="mt-2 w-full rounded-xl bg-[#1a66f5] py-3 font-bold text-white hover:bg-[#2f76ff] disabled:opacity-60">{ocupado ? 'Un momento…' : 'Confirmar'}</button>
      </form>
      <p className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2">
        <button onClick={() => setPerdido(!perdido)} aria-expanded={perdido} className={enlace}>No tengo el teléfono</button>
        <button onClick={salir} className={enlace}>Entrar con otra cuenta</button>
      </p>
      {perdido && <p className="entra mt-4 rounded-xl border border-linea bg-panel px-3 py-2 text-suave">Si guardaste la clave que apareció al activarlo, cárgala en otra app de códigos y sirve igual. Si tu cuenta sigue abierta en otro dispositivo, quita el segundo paso desde ahí, en Perfil, Cuenta. Si no, pídele a quien administra el planner que lo quite.</p>}
    </>
  )
}

const minuto = 60_000

type PropsCodigo = Espera & { nube: Props['nube']; enlace: string; cambiar: () => void; entrar: (fallo: string) => void }

/**
 * Pide el código que llegó por correo. Al crear la cuenta, además pregunta cada pocos segundos si ya se
 * confirmó desde otro dispositivo: en ese caso entra sola.
 */
function PedirCodigo({ nube, tipo, email, clave, enviado: alEntrar, enlace, cambiar, entrar }: PropsCodigo) {
  const [enviado, setEnviado] = useState(alEntrar)
  const [ahora, setAhora] = useState(Date.now)
  const [fallo, setFallo] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const registro = tipo === 'registro'
  const faltan = Math.ceil((enviado + minuto - ahora) / 1000) // Supabase manda uno por minuto como mucho

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const codigo = String(new FormData(e.currentTarget).get('codigo')).replace(/\D/g, '')
    setOcupado(true)
    setAviso('')
    setFallo(await (registro ? nube.confirmar : nube.verificarClave)(email, codigo).catch(() => sinConexion))
    setOcupado(false)
  }
  const reenviar = async () => {
    setFallo('')
    const p = await (registro ? nube.reenviar : nube.pedirClave)(email).catch(() => sinConexion)
    if (p) return setFallo(p)
    setEnviado(Date.now())
    setAhora(Date.now())
    setAviso('Enviamos otro. Usa el del último correo.')
  }

  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (!registro) return
    const desde = Date.now()
    let id = 0, vivo = true, mirando = false
    const mirar = async () => {
      if (mirando || !vivo) return
      mirando = true
      clearTimeout(id)
      const r = await nube.confirmado(email, clave).catch(() => null)
      mirando = false
      if (!vivo || r === '') return
      if (r) return entrar(r)
      const paso = Date.now() - desde // a los 15 minutos el código vence
      if (paso < 15 * minuto) id = window.setTimeout(() => void mirar(), paso < 10 * minuto ? 5000 : 20_000)
    }
    const visible = () => { if (!document.hidden) void mirar() }
    id = window.setTimeout(() => void mirar(), 1500)
    document.addEventListener('visibilitychange', visible)
    return () => { vivo = false; clearTimeout(id); document.removeEventListener('visibilitychange', visible) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enviado])

  return (
    <>
      <h2 className="text-2xl font-bold">Revisa tu correo</h2>
      <p className="mt-1 break-words text-suave">{registro
        ? <>Escribe el código que enviamos a <b className="text-texto">{email}</b></>
        : <>Si <b className="text-texto">{email}</b> tiene cuenta, le enviamos un código. Escríbelo aquí.</>}</p>
      <form onSubmit={e => void enviar(e)} className="mt-5 space-y-3">
        <input name="codigo" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,12}" maxLength={12} title="El código tiene solo números"
          aria-label="Código" placeholder="00000000" className={casilla} />
        {fallo && <p role="alert" className="rounded-xl border border-[#f08a8a]/50 bg-[#f08a8a]/10 px-3 py-2">{fallo}</p>}
        {aviso && <p role="status" className="rounded-xl border border-[#5fd6a8]/50 bg-[#5fd6a8]/10 px-3 py-2">{aviso}</p>}
        <button disabled={ocupado} className="mt-2 w-full rounded-xl bg-[#1a66f5] py-3 font-bold text-white hover:bg-[#2f76ff] disabled:opacity-60">{ocupado ? 'Un momento…' : 'Confirmar'}</button>
      </form>
      <p className="mt-5 text-center text-suave">¿No llegó? Mira en el correo no deseado.</p>
      <p className="mt-1 flex flex-wrap justify-center gap-x-5 gap-y-2">
        <button disabled={faltan > 0} onClick={() => void reenviar()} className={`${enlace} tabular-nums disabled:text-suave disabled:no-underline`}>{faltan > 0 ? `Enviar otro en ${faltan} s` : 'Enviar otro'}</button>
        <button onClick={cambiar} className={enlace}>Cambiar el correo</button>
      </p>
    </>
  )
}

function Pagina({ titulo, cerrar }: { titulo: string; cerrar: () => void }) {
  const { hoja, salir } = useHoja(cerrar)
  return (
    <dialog {...hoja} aria-label={titulo} className={claseHoja}>
      <h2 className="text-xl font-bold">{titulo}</h2>
      <p className="mt-3 break-words">{paginas[titulo]}</p>
      <button onClick={() => void salir()} className="boton mt-5 w-full">Cerrar</button>
    </dialog>
  )
}
