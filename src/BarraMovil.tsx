import { useState, type ReactNode } from 'react'
import { Icono } from './iconos'

type Props = { avatar: ReactNode; verPerfil: () => void; verAvisos: () => void; buscar: () => void; ayuda: () => void; novedades: boolean; proxima?: string; atrasadas: number }

/** Encabezado de Hoy en el celular. La campana resume lo que pide atención. */
export default function BarraMovil({ avatar, verPerfil, verAvisos, buscar, ayuda, novedades, proxima, atrasadas }: Props) {
  const [abierta, setAbierta] = useState(false)
  return (
    <div className="relative -mx-4 -mt-4 mb-4 flex items-center gap-2 border-b border-linea bg-panel/60 px-4 pt-3 pb-3 md:hidden">
      <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" className="w-9" />
      <span className="text-xl font-bold">Planner</span><span className="mr-auto pt-0.5 text-sm text-suave">v1.4</span>
      <button data-guia="buscar" onClick={buscar} aria-label="Buscar" className="-mr-2 grid size-11 place-items-center text-suave"><Icono de="lupa" className="size-5.5" /></button>
      <button data-guia="ayuda" onClick={ayuda} aria-label={novedades ? 'Ayuda y tutorial, hay novedades' : 'Ayuda y tutorial'} className="relative -mr-2 grid size-11 place-items-center text-suave"><Icono de="ayuda" className="size-5.5" />{novedades && <span className="absolute top-2 right-2 size-2.5 rounded-full bg-acento" />}</button>
      <button onClick={() => setAbierta(!abierta)} aria-expanded={abierta} aria-label={atrasadas ? `Avisos, ${atrasadas} sin resolver` : 'Avisos'} className="relative grid size-11 place-items-center text-suave">
        <Icono de="campana" className="size-5.5" />{atrasadas > 0 && <span className="absolute top-2 right-2.5 size-2 rounded-full bg-[#ff6b6b]" />}
      </button>
      <button onClick={verPerfil} aria-label="Ver tu perfil" className="rounded-full">{avatar}</button>
      {abierta && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setAbierta(false)} />
          <div role="status" className="entra absolute top-full right-4 z-50 mt-1 w-68 space-y-2 rounded-2xl border border-linea bg-panel p-4 text-sm shadow-2xl">
            <p>{proxima ?? 'No queda nada con hora para hoy.'}</p>
            {atrasadas > 0 && <p>{atrasadas === 1 ? 'Quedó 1 actividad' : `Quedaron ${atrasadas} actividades`} de días anteriores sin resolver. Está más abajo, antes de tu día.</p>}
            <button onClick={verAvisos} className="font-bold text-acento">Configurar avisos</button>
          </div>
        </>
      )}
    </div>
  )
}
