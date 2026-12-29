import { useState } from 'react'
import { activarAvisos, apagarAvisos, probarAviso, textoAvisos, useAvisos, type EstadoAvisos } from './avisos'
import ElegirAvisos from './ElegirAvisos'
import type { Perfil } from './perfil'

const explicacion: Partial<Record<EstadoAvisos, string>> = {
  buscando: 'Revisando…',
  activos: 'Activados. Llegan aunque la app esté cerrada.',
  apagados: 'Apagados en este dispositivo.',
  'sin-soporte': 'Este navegador no puede recibir avisos. En la PC funcionan en Chrome y Edge.',
  bloqueados: 'Los avisos del planner están bloqueados. Habilitalos en los permisos de esta página, o en los ajustes del teléfono, y volvé a abrir la app.',
  'sin-sesion': 'Entrá con tu cuenta para recibirlos.',
}

export default function AjustesAvisos({ perfil, editar }: { perfil: Perfil; editar: (p: Partial<Perfil>) => void }) {
  const estado = useAvisos()
  const [ocupado, setOcupado] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const hacer = async (f: () => Promise<string | void>) => {
    setOcupado(true)
    setMensaje('')
    setMensaje(await f() || '')
    setOcupado(false)
  }
  const { silencio, resumen } = perfil

  return (
    <div className="mt-6 space-y-7">
      <section data-guia="avisos" className="rounded-2xl border border-linea bg-panel p-4">
        <h2 className="font-bold">Avisos en este dispositivo</h2>
        {estado === 'instalar' ? (
          <>
            <p className="mt-1 text-suave">En el iPhone llegan solo si abrís el planner desde la pantalla de inicio:</p>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Tocá el botón de compartir, el cuadrado con la flecha hacia arriba.</li>
              <li>Elegí <b>Agregar a pantalla de inicio</b> y confirmá. Si no aparece, está más abajo en la lista.</li>
              <li>Abrí el planner desde ese ícono, entrá con tu cuenta y volvé a esta pantalla para activarlos.</li>
            </ol>
          </>
        ) : (
          <>
            <p role="status" className="mt-1 text-suave">{explicacion[estado]}</p>
            <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
              {estado === 'apagados' && <button disabled={ocupado} onClick={() => void hacer(activarAvisos)} className="boton-fuerte">{ocupado ? 'Activando…' : 'Activar avisos'}</button>}
              {estado === 'activos' && <>
                <button disabled={ocupado} onClick={() => void hacer(probarAviso)} className="boton">Mandar uno de prueba</button>
                <button disabled={ocupado} onClick={() => void hacer(apagarAvisos)} className="boton">Apagar</button>
              </>}
            </div>
            {mensaje && <p role="status" className="mt-3">{mensaje}</p>}
          </>
        )}
      </section>

      <fieldset data-guia="cuanto-antes">
        <legend className="font-bold">Cuánto antes avisarte</legend>
        <p className="mt-1 mb-3 text-sm text-suave">{textoAvisos(perfil.avisos)}. Vale para todo lo que tenga hora, y podés cambiarlo en cada actividad.</p>
        <ElegirAvisos valor={perfil.avisos} elegir={avisos => editar({ avisos })} />
      </fieldset>

      <section data-guia="resumen-dia">
        <label className="flex items-center justify-between gap-4 font-bold">Resumen del día
          <input type="checkbox" checked={!!resumen} onChange={e => editar({ resumen: e.target.checked ? '08:00' : null })} className="size-5 accent-acento" />
        </label>
        {resumen && (
          <label className="mt-3 block max-w-40 text-sm text-suave">A qué hora
            <input type="time" required value={resumen} onChange={e => e.target.value && editar({ resumen: e.target.value })} className="campo mt-1 text-texto" />
          </label>
        )}
        <p className="mt-2 text-sm text-suave">Un solo aviso con todo lo que tenés para hoy. Si no hay nada cargado, no llega.</p>
      </section>

      <section data-guia="silencio">
        <label className="flex items-center justify-between gap-4 font-bold">No molestar de noche
          <input type="checkbox" checked={!!silencio} onChange={e => editar({ silencio: e.target.checked ? { desde: '23:00', hasta: '08:00' } : null })} className="size-5 accent-acento" />
        </label>
        {silencio && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            {(['desde', 'hasta'] as const).map(k => (
              <label key={k} className="text-sm text-suave first-letter:uppercase">{k === 'desde' ? 'Desde' : 'Hasta'}
                <input type="time" required value={silencio[k]} onChange={e => e.target.value && editar({ silencio: { ...silencio, [k]: e.target.value } })} className="campo mt-1 text-texto" />
              </label>
            ))}
          </div>
        )}
        <p className="mt-2 text-sm text-suave">Los avisos de ese rato esperan al final. Si la actividad empieza antes, suenan igual.</p>
      </section>
    </div>
  )
}
