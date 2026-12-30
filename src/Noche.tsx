import { useState } from 'react'
import { clave, nombreDia, textoMinutos, type Planner } from './datos'
import { acostarse, anotarNoche, despiertaEl, dormido, habitual, levantarse, metaDe, nocheActual, paraAcostarse, type Noche } from './dormir'
import { claseHoja, useHoja } from './useHoja'

export const caras = [['😫', 'Muy mal'], ['😕', 'Mal'], ['😐', 'Más o menos'], ['🙂', 'Bien'], ['😴', 'Muy bien']] as const
const siestas = [20, 40, 60, 90]

type Cambiar = (f: (p: Planner) => Planner, aviso?: string) => void

/** Lo que viene al caso ahora: anotar cómo dormiste, decir que te vas a dormir o que ya te levantaste. */
export function Ahora({ plan, ahora, cambiar, anotar }: { plan: Planner; ahora: Date; cambiar: Cambiar; anotar: (fecha: string) => void }) {
  const fecha = nocheActual(ahora), n = plan.noches[fecha], deNoche = fecha !== clave(ahora)
  const chico = 'boton px-3 py-1.5 text-sm', fuerte = 'boton-fuerte px-3 py-1.5 text-sm'
  const linea = (texto: React.ReactNode, detalle: React.ReactNode, botones: React.ReactNode) => (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <div className="mr-auto min-w-0"><p>{texto}</p>{detalle && <p className="text-sm text-suave">{detalle}</p>}</div>
      <div className="flex flex-wrap gap-2">{botones}</div>
    </div>
  )
  if (deNoche) {
    const hora = despiertaEl(plan, fecha)
    if (n?.acosto) return linea(<>Te acostaste a las <b>{n.acosto}</b>. Que descanses.</>, hora && `Te levantás a las ${hora}.`, <button className={chico} onClick={() => anotar(fecha)}>Cambiar</button>)
    return linea(hora ? <>Acostate cerca de las <b>{paraAcostarse(plan, hora)}</b></> : 'Mañana no tenés hora para levantarte',
      hora ? `Para dormir ${textoMinutos(metaDe(plan))} y levantarte a las ${hora}.` : `Tu meta es dormir ${textoMinutos(metaDe(plan))}.`,
      <button className={fuerte} onClick={() => cambiar(p => acostarse(p, new Date()), 'Anotado. Que descanses')}>Me voy a dormir</button>)
  }
  const total = dormido(n)
  if (total) return linea(<>Dormiste <b>{textoMinutos(total)}</b> {n!.calidad && <span role="img" aria-label={caras[n!.calidad - 1][1]}>{caras[n!.calidad - 1][0]}</span>}</>, `De ${n!.acosto} a ${n!.desperto}.`, <button className={chico} onClick={() => anotar(fecha)}>Cambiar</button>)
  if (n?.acosto) return linea(<>Te acostaste a las <b>{n.acosto}</b></>, '¿Ya te levantaste?', <>
    <button className={fuerte} onClick={() => cambiar(p => levantarse(p, new Date()), 'Anotado. Buen día')}>Me levanté</button><button className={chico} onClick={() => anotar(fecha)}>A otra hora</button></>)
  const h = habitual(plan, fecha)
  return linea('¿Cómo dormiste?', `¿De ${h.acosto} a ${n?.desperto ?? h.desperto}?`, <>
    <button className={fuerte} onClick={() => cambiar(p => anotarNoche(p, fecha, { ...n, ...h, ...(n?.desperto && { desperto: n.desperto }) }), 'Noche anotada')}>Sí, así</button>
    <button className={chico} onClick={() => anotar(fecha)}>Otra hora</button></>)
}

/** Anotar o corregir una noche entera. */
export function AnotarNoche({ plan, fecha, hoy, cambiar, cerrar }: { plan: Planner; fecha: string; hoy: string; cambiar: Cambiar; cerrar: () => void }) {
  const { hoja, salir } = useHoja(cerrar)
  const era = plan.noches[fecha]
  const [n, setN] = useState<Noche>(() => era ?? (fecha > hoy ? {} : habitual(plan, fecha)))
  const poner = (x: Partial<Noche>) => setN({ ...n, ...x })
  const total = dormido(n)
  const hora = (cual: 'acosto' | 'desperto', texto: string) => (
    <label className="text-sm text-suave">{texto}
      <input type="time" value={n[cual] ?? ''} onChange={e => poner({ [cual]: e.target.value || undefined })} className="campo mt-1 px-2 text-center text-lg font-bold text-texto" />
    </label>
  )
  return (
    <dialog {...hoja} aria-label="Anotar una noche" className={claseHoja}>
      <h2 className="text-xl font-bold">La noche al {nombreDia(fecha, { weekday: 'long', day: 'numeric' })}</h2>
      <form onSubmit={e => { e.preventDefault(); cambiar(p => anotarNoche(p, fecha, n), 'Noche anotada'); void salir() }}>
        <div className="mt-4 grid grid-cols-2 gap-3">{hora('acosto', 'Me dormí')}{hora('desperto', 'Me desperté')}</div>
        <p role="status" className="mt-2 text-center text-suave">{total ? <>Son <b className="text-texto">{textoMinutos(total)}</b>{total > 960 && ', ¿está bien?'}</> : 'Con las dos horas se calcula cuánto dormiste'}</p>
        <fieldset className="mt-4"><legend className="text-sm text-suave">¿Cómo descansaste?</legend>
          <div className="mt-1 grid grid-cols-5 gap-2">
            {caras.map(([e, t], i) => <button key={t} type="button" aria-label={t} title={t} aria-pressed={n.calidad === i + 1} onClick={() => poner({ calidad: n.calidad === i + 1 ? undefined : i + 1 })} className="elegible p-0 py-1.5 text-2xl">{e}</button>)}
          </div>
        </fieldset>
        <fieldset className="mt-4"><legend className="text-sm text-suave">¿Hiciste siesta?</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {siestas.map(m => <button key={m} type="button" aria-pressed={n.siesta === m} onClick={() => poner({ siesta: n.siesta === m ? undefined : m })} className="elegible px-3 py-2 text-sm">{textoMinutos(m)}</button>)}
            <label className="flex items-center gap-2 text-sm text-suave"><input type="number" min="0" max="720" inputMode="numeric" value={n.siesta ?? ''} onChange={e => poner({ siesta: Math.min(720, Math.max(0, Math.round(Number(e.target.value)))) || undefined })} aria-label="Minutos de siesta" className="campo w-18 py-2" />min</label>
          </div>
        </fieldset>
        <label className="mt-4 block text-sm text-suave">Nota
          <input value={n.nota ?? ''} onChange={e => poner({ nota: e.target.value })} maxLength={300} placeholder="Café tarde, ruido, mucho estudio…" className="campo mt-1 text-texto" />
        </label>
        <div className="mt-5 flex gap-2">
          {era && <button type="button" onClick={() => { cambiar(p => anotarNoche(p, fecha, {}), 'Noche borrada'); void salir() }} className="boton text-alerta">Borrar</button>}
          <button type="button" onClick={() => void salir()} className="boton ml-auto">Cancelar</button>
          <button className="boton-fuerte">Guardar</button>
        </div>
      </form>
    </dialog>
  )
}

