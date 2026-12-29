import { useState } from 'react'

type Props = { cambiar: (clave: string) => Promise<string>; listo?: () => void }

export default function FormClave({ cambiar, listo }: Props) {
  const [ver, setVer] = useState(false)
  const [fallo, setFallo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  return (
    <form className="mt-5" onSubmit={async e => {
      e.preventDefault()
      const clave = String(new FormData(e.currentTarget).get('clave'))
      setOcupado(true)
      const p = await cambiar(clave)
      setOcupado(false)
      setFallo(p)
      if (!p) listo?.()
    }}>
      <input name="clave" type={ver ? 'text' : 'password'} required minLength={8} maxLength={72} autoFocus autoComplete="new-password"
        aria-label="Contraseña nueva" placeholder="Contraseña nueva (mínimo 8)" className="campo" />
      <label className="mt-3 flex items-center gap-2 text-sm text-suave">
        <input type="checkbox" checked={ver} onChange={e => setVer(e.target.checked)} className="size-4 accent-acento" />Mostrar contraseña
      </label>
      {fallo && <p role="alert" className="mt-3">{fallo}</p>}
      <button disabled={ocupado} className="boton-fuerte mt-4 w-full">{ocupado ? 'Guardando…' : 'Guardar contraseña'}</button>
    </form>
  )
}
