import { useState } from 'react'

const falloAlVolver = /[?&#]error(_code|_description)?=/.test(location.href)

export default function Entrada({ entrar, sinCuenta }: { entrar: () => Promise<boolean>; sinCuenta: () => void }) {
  const [fallo, setFallo] = useState(falloAlVolver)
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="entra w-full max-w-sm">
        <img src={`${import.meta.env.BASE_URL}icono-192.png`} alt="" className="size-24 rounded-[22%]" />
        <h1 className="mt-6 text-4xl font-bold tracking-tight">Planner</h1>
        <p className="mt-2 text-lg text-suave">Tu día y tus rutinas, iguales en la PC y en el celular.</p>
        <button onClick={async () => setFallo(!await entrar())} className="boton-fuerte mt-8 w-full py-3.5">Entrar con Google</button>
        <button onClick={sinCuenta} className="boton mt-3 w-full py-3.5">Usar sin cuenta</button>
        {fallo && <p role="alert" className="mt-4">No se pudo entrar. Probá de nuevo.</p>}
        <p className="mt-4 text-sm text-suave">Sin cuenta, tus datos quedan solo en este dispositivo. Si entrás después, se suben.</p>
      </div>
    </main>
  )
}
