import { useState } from 'react'
import { nombreDia, nuevoId, sumarDias, type Planner } from './datos'
import { aNumero, borrarRutina, conocidos, enDe, enPeso, guardarRutina, maximoEjercicios, maximoSeries, programada, programar, textoDescanso, textoSeries, unidadDe, type Ejercicio, type EnQue, type Rutina } from './gimnasio'
import { Icono } from './iconos'
import { buscarVideo } from './recursos'
import { claseHoja, useHoja } from './useHoja'
import { useOrden } from './useOrden'

type Props = { plan: Planner; r?: Rutina; hoy: string; cambiar: (f: (p: Planner) => Planner, aviso?: string) => void; cerrar: () => void }

const lunes = '2026-01-05'
export const semanaDesdeLunes = [1, 2, 3, 4, 5, 6, 0].map((d, i) => ({ d, corto: nombreDia(sumarDias(lunes, i), { weekday: 'short' }).replace('.', ''), largo: nombreDia(sumarDias(lunes, i), { weekday: 'long' }) }))
const descansos = [0, 30, 45, 60, 90, 120, 150, 180, 240, 300]

/** Una rutina: cómo se llama, qué días toca y qué ejercicios tiene. */
export default function EditorRutina({ plan, r, hoy, cambiar, cerrar }: Props) {
  const { hoja, salir } = useHoja(cerrar)
  const a = r && programada(plan, r.id, hoy), unidad = unidadDe(plan)
  const [nombre, setNombre] = useState(r?.nombre ?? '')
  const [dias, setDias] = useState<number[]>(a?.dias ?? [])
  const [hora, setHora] = useState(a?.hora ?? '')
  const [minutos, setMinutos] = useState(String(a?.minutos ?? 60))
  const [es, setEs] = useState(() => (r?.ejercicios ?? []).map(e => ({ ...e, id: nuevoId(), textoPeso: e.peso ? enPeso(e.peso) : '' })))
  const [abierto, setAbierto] = useState<string>()
  const [nuevo, setNuevo] = useState('')
  const { lista, fila, asa, mueve } = useOrden(es.map(e => e.id), ids => setEs(ids.map(id => es.find(e => e.id === id)!)))
  const poner = (id: string, x: Partial<(typeof es)[number]>) => setEs(es.map(e => e.id === id ? { ...e, ...x } : e))
  const sumar = () => {
    const n = nuevo.trim().slice(0, 60)
    if (!n || es.length >= maximoEjercicios) return
    const en = enDe(n)
    setEs([...es, { id: nuevoId(), textoPeso: '', nombre: n, series: en === 'min' ? 1 : 3, reps: en === 'min' ? '20' : en ? '30' : '8-10', ...(en && { en }) }])
    setNuevo('')
  }
  const guardar = () => {
    const ejercicios = es.map(({ id: _, textoPeso, peso: _p, nota, reps, ...e }): Ejercicio => {
      const peso = aNumero(textoPeso)
      return { ...e, reps: reps.trim() || '10', ...(peso && { peso }), ...(nota?.trim() && { nota: nota.trim() }) }
    })
    const x: Rutina = { ...r, id: r?.id ?? nuevoId(), nombre: nombre.trim(), ejercicios }
    cambiar(p => programar(guardarRutina(p, x), x, { dias: [...dias].sort(), hora: hora || undefined, minutos: Math.min(600, Math.max(0, Math.round(Number(minutos)))) || undefined }, hoy), 'Rutina guardada')
    void salir()
  }
  const chico = 'text-sm text-suave', campito = 'campo mt-1 text-texto'

  return (
    <dialog {...hoja} aria-label={r ? `Rutina ${r.nombre}` : 'Rutina nueva'} className={claseHoja.replace('max-w-md', 'max-w-lg')}>
      <h2 className="text-xl font-bold">{r ? 'Editar rutina' : 'Rutina nueva'}</h2>
      {r?.enlace && <a href={r.enlace} target="_blank" rel="noreferrer" className="mt-1 inline-block py-1 text-sm font-bold text-acento">Ver el original ↗</a>}
      {/* Con Intro se suma el ejercicio, no se guarda todo: por eso no es un formulario */}
      <label className={`mt-4 block ${chico}`}>Nombre
        <input value={nombre} onChange={e => setNombre(e.target.value)} maxLength={60} placeholder="Piernas, Torso, Lunes…" autoFocus={!r} className={campito} />
      </label>
      <fieldset className="mt-4"><legend className={chico}>¿Qué días?</legend>
        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {semanaDesdeLunes.map(({ d, corto, largo }) => <button key={d} type="button" aria-label={largo} aria-pressed={dias.includes(d)} onClick={() => setDias(dias.includes(d) ? dias.filter(x => x !== d) : [...dias, d])} className="elegible px-0 py-2 text-sm first-letter:uppercase">{corto}</button>)}
        </div>
      </fieldset>
      {dias.length ? (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className={chico}>Hora (opcional)<input type="time" value={hora} onChange={e => setHora(e.target.value)} className={campito} /></label>
          <label className={chico}>Minutos<input type="number" min="1" max="600" inputMode="numeric" value={minutos} onChange={e => setMinutos(e.target.value)} className={campito} /></label>
        </div>
      ) : <p className={`mt-2 ${chico}`}>Sin días también sirve: la empezás cuando quieras. Con días, aparece en Hoy y en tu semana.</p>}

      <h3 className="mt-5 font-bold">Ejercicios</h3>
      <ul ref={lista} className="mt-2 space-y-2">
        {es.map((e, i) => (
          <li key={e.id} style={fila(e.id, i)} className={`rounded-xl border bg-fondo ${mueve === e.id ? 'border-acento shadow-xl' : 'border-linea'}`}>
            <div className="flex items-center">
              <button {...asa(e.id, i, e.nombre)} />
              <button type="button" aria-expanded={abierto === e.id} onClick={() => setAbierto(abierto === e.id ? undefined : e.id)} className="min-w-0 flex-1 py-2 text-left">
                <span className="block break-words">{e.nombre || 'Sin nombre'}</span><span className={chico}>{textoSeries(e)}{e.textoPeso && ` · ${e.textoPeso} ${unidad}`}</span>
              </button>
              <button type="button" aria-label={`Sacar ${e.nombre}`} onClick={() => setEs(es.filter(x => x !== e))} className="grid size-11 shrink-0 place-items-center text-suave hover:text-texto"><Icono de="cruz" /></button>
            </div>
            {abierto === e.id && (
              <div className="entra grid grid-cols-2 gap-3 border-t border-linea p-3 sm:grid-cols-4">
                <label className={`${chico} col-span-2 sm:col-span-4`}>Ejercicio<input value={e.nombre} maxLength={60} list="ejercicios" onChange={x => poner(e.id, { nombre: x.target.value })} className={campito} /></label>
                <label className={chico}>Series<input type="number" min="1" max={maximoSeries} inputMode="numeric" value={e.series || ''} onChange={x => poner(e.id, { series: Math.min(maximoSeries, Math.max(0, Math.round(Number(x.target.value)))) })} onBlur={() => { if (!e.series) poner(e.id, { series: 1 }) }} className={campito} /></label>
                <label className={chico}>{e.en ? 'Cuánto' : 'Repeticiones'}<input value={e.reps} maxLength={12} inputMode={e.en ? 'numeric' : 'text'} placeholder="8-10" onChange={x => poner(e.id, { reps: x.target.value })} className={campito} /></label>
                <label className={chico}>Se cuenta en<select value={e.en ?? ''} onChange={x => poner(e.id, { en: (x.target.value || undefined) as EnQue | undefined })} className={campito}><option value="">Veces</option><option value="seg">Segundos</option><option value="min">Minutos</option></select></label>
                <label className={chico}>Peso ({unidad})<input value={e.textoPeso} maxLength={7} inputMode="decimal" placeholder="Sin peso" onChange={x => poner(e.id, { textoPeso: x.target.value })} className={campito} /></label>
                <label className={`${chico} sm:col-span-2`}>Descanso<select value={e.descanso ?? ''} onChange={x => poner(e.id, { descanso: x.target.value === '' ? undefined : Number(x.target.value) })} className={campito}>
                  <option value="">El de siempre</option>{[...new Set([...descansos, ...(e.descanso === undefined ? [] : [e.descanso])])].sort((x, y) => x - y).map(s => <option key={s} value={s}>{s ? textoDescanso(s) : 'Sin descanso'}</option>)}</select></label>
                <label className={`${chico} sm:col-span-2`}>Nota<input value={e.nota ?? ''} maxLength={200} placeholder="Banco en 3" onChange={x => poner(e.id, { nota: x.target.value })} className={campito} /></label>
                {e.nombre.trim() && <a href={buscarVideo(`técnica ${e.nombre}`)} target="_blank" rel="noreferrer" className="col-span-2 py-1 text-sm font-bold text-acento sm:col-span-4">▶ Ver cómo se hace</a>}
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-2">
        <input value={nuevo} onChange={e => setNuevo(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); sumar() } }} list="ejercicios" maxLength={60} placeholder="Agregar un ejercicio" aria-label="Agregar un ejercicio" enterKeyHint="done" className="campo" />
        <button type="button" disabled={!nuevo.trim() || es.length >= maximoEjercicios} onClick={sumar} className="boton disabled:opacity-50">Sumar</button>
      </div>
      <datalist id="ejercicios">{conocidos.map(c => <option key={c.nombre} value={c.nombre} />)}</datalist>

      <div className="sticky -bottom-5 z-10 -mx-5 mt-5 -mb-5 flex gap-2 border-t border-linea bg-panel px-5 py-3">
        {r && <button type="button" onClick={() => { cambiar(p => borrarRutina(p, r, hoy), `Rutina “${r.nombre}” borrada. Lo que entrenaste queda`); void salir() }} className="boton text-alerta">Borrar</button>}
        <button type="button" onClick={() => void salir()} className="boton ml-auto">Cancelar</button>
        <button type="button" disabled={!nombre.trim() || es.some(e => !e.nombre.trim())} onClick={guardar} className="boton-fuerte">Guardar</button>
      </div>
    </dialog>
  )
}
