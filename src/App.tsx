import { useEffect, useState } from 'react'
import Calendario from './Calendario'
import Progreso from './Progreso'
import { NuevaTarea, Temporizador } from './Herramientas'
import { useGuardado } from './useGuardado'
import { categorias, clave, delDia, estaHecha, tareasIniciales, type Tarea } from './datos'

function Fila({ t, hecha, alternar, enfocar }: { t: Tarea; hecha: boolean; alternar: () => void; enfocar: () => void }) {
  const c = categorias[t.categoria]
  return (
    <label className="flex min-h-14 flex-1 cursor-pointer items-center gap-3 rounded-xl bg-panel px-4 py-3 border-l-4"
      style={{ borderColor: c.color }}>
      <input type="checkbox" checked={hecha} onChange={alternar} className="size-5 accent-acento" />
      <span className={hecha ? 'text-suave line-through' : 'font-medium'}>{t.titulo}</span>
      <span className="ml-auto text-right text-sm text-suave">
        {c.nombre}{t.minutos ? <><br />{t.minutos} min</> : null}
      </span>
      <button type="button" onClick={enfocar} aria-label={`Iniciar temporizador: ${t.titulo}`}
        className="rounded-lg bg-fondo px-3 py-2 text-acento">▶</button>
    </label>
  )
}

export default function App() {
  const [tareas, setTareas] = useGuardado<Tarea[]>('planner-tareas', tareasIniciales)
  const [vista, setVista] = useState<'hoy' | 'calendario' | 'progreso'>('hoy')
  const [enFoco, setEnFoco] = useState<Tarea | null>(null)
  const [cerrando, setCerrando] = useState(false)
  const [ahora, setAhora] = useState(new Date())

  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])

  const alternar = (id: number, f: Date) =>
    setTareas(ts => ts.map(t => {
      if (t.id !== id) return t
      const hechas = t.hechas ?? []
      return { ...t, hechas: estaHecha(t, f) ? hechas.filter(d => d !== clave(f)) : [...hechas, clave(f)] }
    }))

  const deHoy = delDia(tareas, ahora)
  const pendientes = deHoy.filter(t => !estaHecha(t, ahora))
  const pasarAManana = () => {
    const manana = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1)
    setTareas(ts => ts.flatMap(t => {
      if (!pendientes.some(p => p.id === t.id)) return [t]
      if (t.fecha) return [{ ...t, fecha: clave(manana) }]
      const rutina = { ...t, saltadas: [...(t.saltadas ?? []), clave(ahora)] }
      // si la rutina ya toca mañana, no se duplica
      if (!t.dias || t.dias.includes(manana.getDay())) return [rutina]
      return [rutina, { ...t, id: Date.now() + t.id, fecha: clave(manana), dias: undefined, hechas: [], saltadas: [] }]
    }))
  }
  const conHora = deHoy.filter(t => t.hora).sort((a, b) => a.hora!.localeCompare(b.hora!))
  const flexibles = deHoy.filter(t => !t.hora)
  const hechas = deHoy.filter(t => estaHecha(t, ahora)).length
  const reloj = ahora.toTimeString().slice(0, 5)
  const posicion = conHora.filter(t => t.hora! <= reloj).length
  const fecha = ahora.toLocaleDateString('es-UY', { weekday: 'long', day: 'numeric', month: 'long' })

  const lineaAhora = (
    <li className="flex items-center gap-3 text-sm font-bold text-acento">
      <span className="w-12">{reloj}</span><span className="h-0.5 flex-1 bg-acento" />
    </li>
  )

  return (
    <div className="min-h-dvh md:flex">
      {/* Barra lateral en PC, barra inferior en celular */}
      <nav className="fixed inset-x-0 bottom-0 z-10 flex justify-around border-t border-linea bg-fondo p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:static md:w-52 md:flex-col md:justify-start md:gap-1 md:border-t-0 md:border-r md:p-4">
        {(['hoy', 'calendario', 'progreso'] as const).map(v => (
          <button key={v} onClick={() => setVista(v)}
            className={`rounded-lg px-4 py-2 text-left capitalize ${vista === v ? 'bg-panel font-bold text-acento' : 'text-suave'}`}>
            {v}
          </button>
        ))}
      </nav>

      <main className="mx-auto w-full max-w-2xl px-4 pt-8 pb-40">
        {vista === 'progreso' ? <Progreso tareas={tareas} /> : vista === 'calendario' ? <Calendario tareas={tareas} alternar={alternar} /> : <>
        <h1 className="text-3xl font-bold first-letter:uppercase">{fecha}</h1>
        <p className="mt-1 text-suave">{hechas} de {deHoy.length} completadas</p>
        <progress value={hechas} max={deHoy.length} className="mt-3 h-1.5 w-full accent-acento" />

        <NuevaTarea crear={t => setTareas(ts => [...ts, { ...t, id: Date.now(), fecha: clave(ahora) }])} />
        <h2 className="mt-8 mb-3 text-lg font-bold">Con horario</h2>
        <ul className="space-y-3">
          {conHora.map((t, i) => (
            <div key={t.id} className="contents">
              {i === posicion && lineaAhora}
              <li className="flex items-stretch gap-3">
                <span className="w-12 pt-3 text-sm tabular-nums text-suave">{t.hora}</span>
                <Fila t={t} hecha={estaHecha(t, ahora)} alternar={() => alternar(t.id, ahora)} enfocar={() => setEnFoco(t)} />
              </li>
            </div>
          ))}
          {posicion === conHora.length && lineaAhora}
        </ul>

        <h2 className="mt-8 mb-3 text-lg font-bold">Cuando puedas</h2>
        <ul className="space-y-3">
          {flexibles.map(t => (
            <li key={t.id} className="flex"><Fila t={t} hecha={estaHecha(t, ahora)} alternar={() => alternar(t.id, ahora)} enfocar={() => setEnFoco(t)} /></li>
          ))}
        </ul>

        <button onClick={() => setCerrando(!cerrando)} aria-expanded={cerrando}
          className="mt-8 w-full rounded-xl border border-linea py-3 font-bold">Cerrar el día</button>
        {cerrando && (
          <div className="mt-3 rounded-xl bg-panel p-4">
            <p>Completaste {hechas} de {deHoy.length}. {pendientes.length ? 'Queda pendiente:' : 'No queda nada pendiente.'}</p>
            <ul className="mt-2 list-disc pl-5 text-suave">
              {pendientes.map(t => <li key={t.id}>{t.titulo}</li>)}
            </ul>
            {pendientes.length > 0 && (
              <button onClick={pasarAManana} className="mt-3 rounded-lg bg-acento px-4 py-2 font-bold text-fondo">
                Pasar a mañana
              </button>
            )}
          </div>
        )}
        </>}
      </main>

      {enFoco && <Temporizador key={enFoco.id} tarea={enFoco} cerrar={() => setEnFoco(null)} />}
    </div>
  )
}
