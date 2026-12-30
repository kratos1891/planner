import { useState, type ReactNode } from 'react'
import { clave, nombreDia, sumarDias, textoMinutos, type Planner } from './datos'
import { choque, despertarSolo, despiertaEl, metaDe, paraAcostarse, ponerDespertar, proximaAlarma, semanaDeFabrica } from './dormir'
import Interruptor, { Perilla } from './Interruptor'

type Props = { plan: Planner; ahora: Date; cambiar: (f: (p: Planner) => Planner, aviso?: string) => void; children?: ReactNode }

const habiles = [1, 2, 3, 4, 5], finde = [6, 0], dias = [...habiles, ...finde]
const nombres = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

/** A qué hora levantarse cada día. `children`: cómo se conecta con el iPhone, que es el que suena. */
export default function Despertador({ plan, ahora, cambiar, children }: Props) {
  const hoy = clave(ahora), s = plan.ajustes.sueño, prende = !!s?.alarma, horas = s?.despertar ?? semanaDeFabrica
  const iguales = (ds: number[]) => ds.every(d => horas[d] === horas[ds[0]])
  const [cadaUno, setCadaUno] = useState(false)
  const [solo, setSolo] = useState(false)
  const porDia = cadaUno || !iguales(habiles) || !iguales(finde)
  const proxima = proximaAlarma(plan, ahora)
  // El día del que se habla: hoy si todavía no sonó, si no mañana
  const dia = proxima?.fecha === hoy ? hoy : sumarDias(hoy, 1), cual = dia === hoy ? 'hoy' : 'mañana', suena = despiertaEl(plan, dia)
  const antes = suena ? choque(plan, dia, suena) : undefined
  const distinto = !!s?.solo && dia in s.solo
  const cambiarDia = (hora: string | undefined, aviso?: string) => cambiar(p => despertarSolo(p, dia, hora, hoy), aviso)
  const poner = (ds: number[], hora: string | null) => cambiar(p => ponerDespertar(p, { despertar: horas.map((h, d) => ds.includes(d) ? hora : h) }, hoy))
  const fila = (nombre: string, ds: number[]) => {
    const h = horas[ds[0]]
    return (
      <li key={nombre} className="flex min-h-12 items-center gap-2 border-t border-linea py-1">
        <span className={`mr-auto ${h ? '' : 'text-suave'}`}>{nombre}</span>
        {h ? <input type="time" value={h} aria-label={`Despertarme: ${nombre}`} onChange={e => { if (e.target.value) poner(ds, e.target.value) }} className="campo w-auto shrink-0 py-1.5 font-bold tabular-nums" /> : <span className="text-sm text-suave">No suena</span>}
        <button role="switch" aria-checked={!!h} aria-label={`Alarma: ${nombre}`} onClick={() => poner(ds, h ? null : horas.find(Boolean) ?? '07:00')} className="py-1.5 pl-1"><Perilla si={!!h} /></button>
      </li>
    )
  }

  return (
    <section data-guia="despertador" className="tarjeta">
      <Interruptor className="" si={prende} cambiar={() => cambiar(p => ponerDespertar(p, { alarma: !prende }, hoy))} nombre={<h2 className="font-bold">Despertarme</h2>} detalle={prende ? undefined : 'Elegí a qué hora te levantás cada día.'} />
      {prende && (
        <>
          <div className="mt-3 rounded-xl border border-linea bg-ficha p-3">
            {proxima ? <>
              <p className="flex items-baseline gap-2"><b className="text-3xl tabular-nums">{proxima.hora}</b><span className="text-suave">{proxima.fecha === hoy ? 'hoy' : proxima.fecha === sumarDias(hoy, 1) ? 'mañana' : `el ${nombreDia(proxima.fecha, { weekday: 'long', day: 'numeric' })}`}</span></p>
              <p className="mt-0.5 text-sm text-suave">Acostate cerca de las {paraAcostarse(plan, proxima.hora)} para dormir {textoMinutos(metaDe(plan))}.</p>
            </> : <p>No hay ninguna para esta semana.</p>}
            {antes && (
              <div role="alert" className="mt-2.5 border-t border-linea pt-2.5 text-sm">
                <p>⚠️ {cual === 'hoy' ? 'Hoy' : 'Mañana'} a las {antes.hora} tenés “{antes.titulo}”.</p>
                <button onClick={() => cambiarDia(antes.conviene, `${cual === 'hoy' ? 'Hoy' : 'Mañana'} te levantás a las ${antes.conviene}`)} className="mt-1 py-1 font-bold text-acento">Levantarme {antes.conviene} solo {cual}</button>
              </div>
            )}
            {solo || distinto ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-linea pt-2.5 text-sm">
                <label className="flex items-center gap-2">Solo {cual}<input type="time" value={suena ?? ''} onChange={e => cambiarDia(e.target.value)} className="campo w-auto py-1.5" /></label>
                {suena && <button onClick={() => cambiarDia('', `${cual === 'hoy' ? 'Hoy' : 'Mañana'} no suena`)} className="boton px-3 py-1.5">Que no suene</button>}
                <button onClick={() => { setSolo(false); cambiarDia(undefined) }} className="py-1.5 text-suave underline underline-offset-4">Como siempre</button>
              </div>
            ) : <button onClick={() => setSolo(true)} className="mt-1.5 py-1 text-sm font-bold text-acento">Cambiar solo {cual}</button>}
          </div>
          <ul className="mt-3">{porDia ? dias.map(d => fila(nombres[d], [d])) : [fila('Lunes a viernes', habiles), fila('Sábado y domingo', finde)]}</ul>
          {(!porDia || (cadaUno && iguales(habiles) && iguales(finde))) && <button onClick={() => setCadaUno(!cadaUno)} className="py-1.5 text-sm text-suave underline underline-offset-4 hover:text-texto">{porDia ? 'Usar una sola hora entre semana' : 'Elegir cada día por separado'}</button>}
          {children}
        </>
      )}
    </section>
  )
}
