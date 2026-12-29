import { useState } from 'react'
import { completar, type Planner } from './datos'
import type { EstadoNube, useNube } from './useNube'

export const textoEstado: Record<EstadoNube, string> = {
  'al-dia': 'Todo sincronizado',
  sincronizando: 'Sincronizando…',
  'sin-conexion': 'Sin internet; se sube al volver',
  error: 'No se pudo sincronizar; se reintenta solo',
}

type Props = {
  plan: Planner
  nube: ReturnType<typeof useNube>
  reemplazar: (p: Planner) => void
}

export default function Cuenta({ plan, nube, reemplazar }: Props) {
  const [mensaje, setMensaje] = useState('')

  const exportar = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `planner-${new Date().toLocaleDateString('sv')}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
  const importar = async (archivo?: File) => {
    if (!archivo) return
    try {
      const p = JSON.parse(await archivo.text())
      if (!Array.isArray(p.actividades) || !Array.isArray(p.categorias) || typeof p.registros !== 'object') throw new Error()
      reemplazar(completar(p))
      setMensaje('')
    } catch { setMensaje('Ese archivo no es una copia del planner.') }
  }

  return (
    <>
      {nube.disponible && (
        <>
          <h2 className="mt-8 mb-3 text-lg font-bold">Cuenta</h2>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-linea bg-panel p-4">
            {nube.sesion ? (
              <>
                <div className="mr-auto min-w-0">
                  <p className="break-words font-medium">{nube.sesion.user.email}</p>
                  <p role="status" className="text-sm text-suave">{textoEstado[nube.estado]}</p>
                </div>
                <button className="boton" onClick={async () =>
                  setMensaje(await nube.salir() ? '' : 'Hay cambios sin subir. Conectate a internet antes de salir para no perderlos.')}>Salir</button>
              </>
            ) : (
              <>
                <p className="mr-auto text-suave">Entrá para ver lo mismo en todos tus dispositivos.</p>
                <button className="boton-fuerte" onClick={async () =>
                  setMensaje(await nube.entrar() ? '' : 'No se pudo entrar. Probá de nuevo.')}>Entrar con Google</button>
              </>
            )}
          </div>
        </>
      )}

      <h2 className="mt-8 mb-3 text-lg font-bold">Copia de tus datos</h2>
      <div className="flex flex-wrap gap-2">
        <button onClick={exportar} className="boton">Descargar copia</button>
        <label className="boton cursor-pointer focus-within:border-acento">Restaurar copia
          <input type="file" accept="application/json,.json" className="sr-only"
            onChange={e => { void importar(e.target.files?.[0]); e.target.value = '' }} />
        </label>
      </div>
      <p className="mt-2 text-sm text-suave">Restaurar reemplaza todo lo que hay ahora{nube.sesion ? ', también en tus otros dispositivos' : ''}.</p>
      {mensaje && <p role="alert" className="mt-3">{mensaje}</p>}
    </>
  )
}
