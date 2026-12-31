import { useEffect, useRef, useState, type FormEvent } from 'react'
import { esAndroid } from './telefono'
import { claseHoja, useHoja } from './useHoja'
import { useMovil } from './useMovil'
import { nube, problema } from './useNube'

type Alta = { id: string; dibujo: string; clave: string; enlace: string }
const sinConexion = 'No se pudo conectar. Revisá tu internet y probá de nuevo.'

/** Activa o quita el segundo paso. Es opcional: quien lo activa escribe, al entrar, el número que muestra su app de códigos. */
export default function SegundoPaso({ inicial, avisar }: { inicial: boolean; avisar: (mensaje: string) => void }) {
  const [activo, setActivo] = useState(inicial)
  const [abierto, setAbierto] = useState(false)

  useEffect(() => {
    let vale = true
    void nube!.auth.mfa.listFactors().then(({ data }) => { if (vale && data) setActivo(data.totp.length > 0) })
    return () => { vale = false }
  }, [])

  return (
    <div data-guia="segundo-paso" className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-linea bg-panel p-4">
      <div className="min-w-0 flex-1 basis-64">
        <p className="font-medium">Segundo paso al entrar{activo && <span className="ml-2 rounded-full border border-[#3fc380]/50 bg-[#3fc380]/15 px-2.5 py-0.5 text-xs font-bold">Activado</span>}</p>
        <p className="text-sm text-suave">{activo ? 'Al entrar en un dispositivo nuevo hace falta el número de tu app de códigos.' : 'Suma un número que cambia cada 30 segundos en tu teléfono. Con tu contraseña sola nadie puede entrar.'}</p>
      </div>
      <button className="boton" onClick={() => { avisar(''); setAbierto(true) }}>{activo ? 'Quitar' : 'Activar'}</button>
      {abierto && (activo
        ? <Quitar cerrar={() => setAbierto(false)} listo={() => { setActivo(false); setAbierto(false); avisar('Listo, ya no se pide el segundo paso.') }} />
        : <Activar cerrar={() => setAbierto(false)} listo={() => { setActivo(true); setAbierto(false); avisar('Segundo paso activado. En tus otros dispositivos hay que volver a entrar.') }} />)}
    </div>
  )
}

function Activar({ cerrar, listo }: { cerrar: () => void; listo: () => void }) {
  const { hoja, salir } = useHoja(cerrar)
  const movil = useMovil()
  const [alta, setAlta] = useState<Alta>()
  const [fallo, setFallo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [copiada, setCopiada] = useState(false)
  const pedido = useRef(false)

  useEffect(() => {
    if (pedido.current) return
    pedido.current = true
    void (async () => {
      const { mfa } = nube!.auth
      // Lo que se empezó otra vez y no se terminó
      const { data: antes } = await mfa.listFactors()
      for (const f of antes?.all ?? []) if (f.status === 'unverified') await mfa.unenroll({ factorId: f.id })
      const { data, error } = await mfa.enroll({ factorType: 'totp', issuer: 'Planner' })
      if (error) return setFallo(problema(error))
      const { qr_code, secret, uri } = data.totp
      // Sin viewBox, el dibujo no se agranda ni se achica con la pantalla
      const svg = qr_code.slice(qr_code.indexOf('<svg')).replace(/^<svg width="(\d+)" height="(\d+)"/, '<svg viewBox="0 0 $1 $2"')
      setAlta({ id: data.id, clave: secret, enlace: uri, dibujo: `data:image/svg+xml,${encodeURIComponent(svg)}` })
    })().catch(() => setFallo(sinConexion))
  }, [])

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const code = String(new FormData(e.currentTarget).get('codigo')).replace(/\D/g, '')
    setOcupado(true)
    const p = await nube!.auth.mfa.challengeAndVerify({ factorId: alta!.id, code }).then(r => problema(r.error), () => sinConexion)
    setOcupado(false)
    setFallo(p)
    if (!p) listo()
  }

  const dibujo = alta && <img src={alta.dibujo} alt="Código QR para tu app de códigos" className="mt-3 size-44 rounded-xl bg-white p-2" />
  return (
    <dialog {...hoja} aria-label="Activar el segundo paso" className={claseHoja}>
      <h2 className="text-xl font-bold">Activar el segundo paso</h2>
      {!alta && !fallo && <p role="status" className="mt-3 text-suave">Preparando tu código…</p>}
      {alta && (
        <ol className="mt-3 list-decimal space-y-4 pl-5">
          <li>{movil ? <>Tocá el botón y elegí tu cuenta en la app de códigos. {esAndroid ? 'Si no tenés ninguna, sirve Google Authenticator.' : <>El iPhone ya trae una: <b>Contraseñas</b>. También sirve Google Authenticator.</>}
            <a href={alta.enlace} className="boton-fuerte mt-3 block text-center">Agregar a mi app de códigos</a>
            <details className="mt-2"><summary className="cursor-pointer py-1 text-sm text-suave">Usar otro teléfono</summary>{dibujo}</details></>
            : <>Con la cámara del teléfono, apuntá a este dibujo y tocá lo que aparece. El iPhone lo guarda en su app <b>Contraseñas</b>. También sirve Google Authenticator.{dibujo}</>}
          </li>
          <li>Guardá esta clave en un lugar seguro. Si cambiás o perdés el teléfono, con ella volvés a tener los códigos.
            <span className="mt-2 block rounded-xl border border-linea bg-ficha px-3 py-2 font-mono text-sm break-all select-all">{alta.clave.replace(/(.{4})(?=.)/g, '$1 ')}</span>
            <button type="button" onClick={() => void navigator.clipboard.writeText(alta.clave).then(() => setCopiada(true), () => {})} className="mt-2 text-sm font-bold text-acento">{copiada ? 'Copiada ✓' : 'Copiar la clave'}</button>
          </li>
          <li>Escribí el número de 6 cifras que muestra la app para Planner.
            <form onSubmit={e => void enviar(e)} className="mt-2">
              <input name="codigo" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} title="Son 6 números"
                aria-label="Número de 6 cifras" placeholder="000000" className="campo text-center text-xl font-bold tracking-[0.3em] tabular-nums" />
              <button disabled={ocupado} className="boton-fuerte mt-3 w-full">{ocupado ? 'Un momento…' : 'Activar'}</button>
            </form>
          </li>
        </ol>
      )}
      {fallo && <p role="alert" className="mt-3">{fallo}</p>}
      <button onClick={() => void salir()} className="boton mt-3 w-full">Cancelar</button>
    </dialog>
  )
}

function Quitar({ cerrar, listo }: { cerrar: () => void; listo: () => void }) {
  const { hoja, salir } = useHoja(cerrar)
  const [fallo, setFallo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const quitar = async () => {
    setOcupado(true)
    const { mfa } = nube!.auth
    const p = await (async () => {
      const { data, error } = await mfa.listFactors()
      if (error) return problema(error)
      for (const f of data.all) {
        const r = await mfa.unenroll({ factorId: f.id })
        if (r.error) return problema(r.error)
      }
      await nube!.auth.refreshSession()
      return ''
    })().catch(() => sinConexion)
    setOcupado(false)
    setFallo(p)
    if (!p) listo()
  }
  return (
    <dialog {...hoja} aria-label="Quitar el segundo paso" className={claseHoja}>
      <h2 className="text-xl font-bold">Quitar el segundo paso</h2>
      <p className="mt-2 text-suave">Para entrar va a alcanzar con tu contraseña o con Google. Si cambiaste de teléfono, quitalo y activalo de nuevo con el que tenés ahora. Después borrá la cuenta de Planner de tu app de códigos.</p>
      {fallo && <p role="alert" className="mt-3">{fallo}</p>}
      <button disabled={ocupado} onClick={() => void quitar()} className="boton-fuerte mt-4 w-full">{ocupado ? 'Un momento…' : 'Quitar'}</button>
      <button onClick={() => void salir()} className="boton mt-3 w-full">Cancelar</button>
    </dialog>
  )
}
