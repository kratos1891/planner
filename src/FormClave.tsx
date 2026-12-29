import { useState } from 'react'

type Props = {
  cambiar: (clave: string, codigo: string) => Promise<string>
  listo?: () => void
  paso?: boolean // la cuenta tiene segundo paso y todavía no se dio
}

export default function FormClave({ cambiar, listo, paso }: Props) {
  const [ver, setVer] = useState(false)
  const [fallo, setFallo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  return (
    <form className="mt-5" onSubmit={async e => {
      e.preventDefault()
      const d = new FormData(e.currentTarget)
      setOcupado(true)
      const p = await cambiar(String(d.get('clave')), String(d.get('codigo') ?? '').replace(/\D/g, ''))
      setOcupado(false)
      setFallo(p)
      if (!p) listo?.()
    }}>
      <input name="clave" type={ver ? 'text' : 'password'} required minLength={8} maxLength={72} autoFocus autoComplete="new-password"
        aria-label="Contraseña nueva" placeholder="Contraseña nueva (mínimo 8)" className="campo" />
      <label className="mt-3 flex items-center gap-2 text-sm text-suave">
        <input type="checkbox" checked={ver} onChange={e => setVer(e.target.checked)} className="size-4 accent-acento" />Mostrar contraseña
      </label>
      {paso && <input name="codigo" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} title="Son 6 números"
        aria-label="Número de tu app de códigos" placeholder="Número de tu app de códigos" className="campo mt-3" />}
      {fallo && <p role="alert" className="mt-3">{fallo}</p>}
      <button disabled={ocupado} className="boton-fuerte mt-4 w-full">{ocupado ? 'Guardando…' : 'Guardar contraseña'}</button>
    </form>
  )
}
