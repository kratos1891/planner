import { useState } from 'react'
import AjustesWidget from './AjustesWidget'
import FormClave from './FormClave'
import { claseHoja, useHoja } from './useHoja'
import { esteDispositivo } from './avisos'
import { leerCopia } from './copia'
import type { Planner } from './datos'
import type { EstadoNube, useNube } from './useNube'

export const textoEstado: Record<EstadoNube, string> = {
  'al-dia': 'Todo sincronizado',
  sincronizando: 'Sincronizando…',
  'sin-conexion': 'Sin internet; se sube al volver',
  error: 'No se pudo sincronizar; se reintenta solo',
}

export const exportar = (plan: Planner) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `planner-${new Date().toLocaleDateString('sv')}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

type Props = {
  plan: Planner
  nube: ReturnType<typeof useNube>
  entrar: () => void
  reemplazar: (p: Planner) => void
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
}

export default function Cuenta({ plan, nube, entrar, reemplazar, cambiar }: Props) {
  const [clave, setClave] = useState(false)
  const [otras, setOtras] = useState(false)
  const [cierres, setCierres] = useState(0)
  const [mensaje, setMensaje] = useState('')
  const [falloCopia, setFalloCopia] = useState('')

  const cerrarOtras = async () => {
    const bien = await esteDispositivo().then(nube.cerrarOtras).catch(() => false)
    setCierres(cierres + 1) // el widget también se desconectó
    setMensaje(bien ? 'Listo, tu cuenta quedó abierta solo acá. Si creés que alguien entró, cambiá también la contraseña.' : 'No se pudieron cerrar. Revisá tu conexión y probá de nuevo.')
  }

  const importar = async (archivo?: File) => {
    if (!archivo) return
    const p = leerCopia(await archivo.text().catch(() => ''))
    if (p) reemplazar(p)
    setFalloCopia(p ? '' : 'Ese archivo no es una copia del planner.')
  }

  return (
    <>
      {nube.disponible && (
        <>
          <h2 className="mt-8 mb-3 text-lg font-bold">Cuenta</h2>
          <div data-guia="cuenta" className="flex flex-wrap items-center gap-3 rounded-2xl border border-linea bg-panel p-4">
            {nube.sesion ? (
              <>
                <div className="mr-auto min-w-0">
                  <p className="break-words font-medium">{nube.sesion.user.email}</p>
                  <p role="status" className="text-sm text-suave">{textoEstado[nube.estado]}</p>
                </div>
                <button className="boton" onClick={() => { setMensaje(''); setClave(true) }}>Cambiar contraseña</button>
                <button className="boton" onClick={() => { setMensaje(''); setOtras(true) }}>Cerrar las demás sesiones</button>
                <button className="boton" onClick={async () =>
                  setMensaje(await nube.salir() ? '' : 'Hay cambios sin subir. Conectate a internet antes de salir para no perderlos.')}>Salir</button>
              </>
            ) : (
              <>
                <p className="mr-auto text-suave">Entrá para ver lo mismo en todos tus dispositivos.</p>
                <button className="boton-fuerte" onClick={entrar}>Entrar</button>
              </>
            )}
          </div>
          {mensaje && <p role="alert" className="mt-3">{mensaje}</p>}
        </>
      )}

      {nube.sesion && <AjustesWidget key={cierres} plan={plan} cambiar={cambiar} />}

      <h2 className="mt-8 mb-3 text-lg font-bold">Copia de tus datos</h2>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => exportar(plan)} className="boton">Descargar copia</button>
        <label className="boton cursor-pointer focus-within:border-acento">Restaurar copia
          <input type="file" accept="application/json,.json" className="sr-only"
            onChange={e => { void importar(e.target.files?.[0]); e.target.value = '' }} />
        </label>
      </div>
      <p className="mt-2 text-sm text-suave">Restaurar reemplaza todo lo que hay ahora{nube.sesion ? ', también en tus otros dispositivos' : ''}.</p>
      {falloCopia && <p role="alert" className="mt-3">{falloCopia}</p>}
      {otras && <CerrarOtras cerrar={() => setOtras(false)} listo={() => { setOtras(false); void cerrarOtras() }} />}
      {clave && <CambiarClave cambiar={nube.cambiarClave} cerrar={() => setClave(false)} listo={() => { setClave(false); setMensaje('Contraseña guardada. Ya podés entrar con tu correo y esa contraseña.') }} />}
    </>
  )
}

function CambiarClave({ cambiar, cerrar, listo }: { cambiar: (c: string) => Promise<string>; cerrar: () => void; listo: () => void }) {
  const { hoja, salir } = useHoja(cerrar)
  return (
    <dialog {...hoja} aria-label="Cambiar contraseña" className={claseHoja}>
      <h2 className="text-xl font-bold">Cambiar contraseña</h2>
      <p className="mt-1 text-suave">Si entrás con Google, sirve para poder entrar también con tu correo. Al guardarla, tus otros dispositivos te van a pedir que vuelvas a entrar.</p>
      <FormClave cambiar={cambiar} listo={listo} />
      <button onClick={() => void salir()} className="boton mt-3 w-full">Cancelar</button>
    </dialog>
  )
}

function CerrarOtras({ cerrar, listo }: { cerrar: () => void; listo: () => void }) {
  const { hoja, salir } = useHoja(cerrar)
  return (
    <dialog {...hoja} aria-label="Cerrar las demás sesiones" className={claseHoja}>
      <h2 className="text-xl font-bold">Cerrar las demás sesiones</h2>
      <p className="mt-2 text-suave">Sirve si perdiste un dispositivo o creés que alguien entró. Tu cuenta queda abierta solo acá: en los demás hay que volver a entrar, dejan de llegar los avisos y el widget del iPhone se desconecta.</p>
      <button onClick={listo} className="boton-fuerte mt-4 w-full">Cerrar las demás</button>
      <button onClick={() => void salir()} className="boton mt-3 w-full">Cancelar</button>
    </dialog>
  )
}
