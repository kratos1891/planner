import { useEffect, useRef, useState } from 'react'
import { textoMinutos, type Planner } from './datos'
import { conocidos, enDe, filasDe, hechosDe, mejorSerie, superadas, terminar, textoDescanso, textoSerie, textoSeries, ultimaVez, unidadDe, type EnCurso } from './gimnasio'
import { guardarEnCurso } from './enCurso'
import { Icono } from './iconos'
import { festejar } from './movimiento'
import { buscarVideo } from './recursos'
import { useHoja } from './useHoja'

type Props = { plan: Planner; c: EnCurso; cambiar: (f: (p: Planner) => Planner, aviso?: string) => void; cerrar: () => void }

let audio: AudioContext | undefined
/** Hay que prepararlo con un toque: el navegador no deja sonar solo. */
const prepararSonido = () => { try { audio ??= new AudioContext(); void audio.resume() } catch { /* sin sonido */ } }
function sonar() {
  navigator.vibrate?.([200, 100, 200])
  if (!audio) return
  for (const n of [0, 0.25, 0.5]) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + n
    o.frequency.value = 880
    g.gain.setValueAtTime(0.25, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
    o.connect(g).connect(audio.destination)
    o.start(t)
    o.stop(t + 0.2)
  }
}

/** El entrenamiento, serie por serie. Se puede cerrar y seguir después. */
export default function Entrenar({ plan, c, cambiar, cerrar }: Props) {
  const { hoja, salir } = useHoja(cerrar)
  const [ahora, setAhora] = useState(Date.now())
  const [saliendo, setSaliendo] = useState(false)
  const [nuevo, setNuevo] = useState('')
  const sono = useRef(0)
  const unidad = unidadDe(plan), poner = (x: Partial<EnCurso>) => guardarEnCurso({ ...c, ...x })
  const resto = c.descansa ? Math.max(0, Math.ceil((c.descansa.hasta - ahora) / 1000)) : 0
  const listas = c.ejercicios.reduce((n, e) => n + e.hechas.filter(h => h.lista).length, 0), series = c.ejercicios.reduce((n, e) => n + e.hechas.length, 0)

  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 500)
    // Que la pantalla no se apague entre serie y serie
    let luz: { release: () => Promise<void> } | undefined, vale = true
    const pedir = () => { if (!document.hidden) void navigator.wakeLock?.request('screen').then(l => { if (vale) luz = l; else void l.release() }).catch(() => {}) }
    pedir()
    document.addEventListener('visibilitychange', pedir)
    return () => { vale = false; clearInterval(id); document.removeEventListener('visibilitychange', pedir); void luz?.release().catch(() => {}) }
  }, [])
  useEffect(() => {
    if (c.descansa && !resto && sono.current !== c.descansa.hasta) { sono.current = c.descansa.hasta; if (Date.now() - c.descansa.hasta < 3000) sonar() }
  }, [resto, c.descansa])

  const enEjercicio = (i: number, f: (e: EnCurso['ejercicios'][number]) => EnCurso['ejercicios'][number]) => c.ejercicios.map((e, j) => j === i ? f(e) : e)
  const enSerie = (i: number, k: number, x: Partial<EnCurso['ejercicios'][number]['hechas'][number]>) => enEjercicio(i, e => ({ ...e, hechas: e.hechas.map((h, j) => j === k ? { ...h, ...x } : h) }))
  const tildar = (i: number, k: number) => {
    prepararSonido()
    const e = c.ejercicios[i], lista = !e.hechas[k].lista, descanso = e.descanso ?? plan.ajustes.gimnasio?.descanso ?? 90
    const ultima = listas + 1 === series
    poner({ ejercicios: enSerie(i, k, { lista }), descansa: lista && descanso && !ultima ? { hasta: Date.now() + descanso * 1000, total: descanso } : undefined })
  }
  const sumar = (nombre: string) => {
    const n = nombre.trim().slice(0, 60)
    if (!n) return
    const en = enDe(n)
    poner({ ejercicios: [...c.ejercicios, filasDe(plan, { nombre: n, series: 3, reps: en === 'min' ? '20' : en ? '30' : '10', ...(en && { en }) })] })
    setNuevo('')
  }
  const fin = () => {
    const hechos = hechosDe(c), records = superadas(plan, hechos)
    cambiar(p => terminar(p, c, new Date()), records.length ? `¡Récord en ${records.map(r => r.nombre).join(' y ')}!` : 'Entrenamiento guardado')
    if (records.length) festejar(['#7fd1a8', '#e8b84a', '#8aa2ff'])
    guardarEnCurso(undefined)
    void salir()
  }
  const minutos = Math.max(0, Math.floor((ahora - c.empezo) / 60_000))
  const celda = 'w-full min-w-0 rounded-lg border border-linea bg-fondo py-2 text-center text-base font-medium tabular-nums'

  return (
    <dialog {...hoja} aria-label="Entrenamiento" className="hoja m-0 mx-auto h-dvh max-h-none w-full max-w-xl overflow-y-auto border-linea bg-fondo px-4 pb-44 text-texto backdrop:bg-black/60 md:my-auto md:h-[94dvh] md:rounded-3xl md:border">
      <header className="sticky top-0 z-10 -mx-4 flex items-center gap-2 border-b border-linea bg-panel px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <button onClick={() => void salir()} aria-label="Seguir después" className="-ml-2 grid size-11 place-items-center text-2xl text-suave">‹</button>
        <div className="mr-auto min-w-0"><h2 className="truncate text-lg font-bold">{c.nombre}</h2><p className="text-sm text-suave tabular-nums">{textoMinutos(minutos) || 'Recién empieza'} · {listas} de {series} series</p></div>
        <button onClick={() => listas ? fin() : setSaliendo(true)} className="boton-fuerte py-2">Terminar</button>
      </header>
      {saliendo && (
        <div role="alert" className="entra mt-3 rounded-2xl border border-acento bg-panel p-4">
          <p>{listas ? `Se pierden las ${listas} series que tildaste.` : 'Todavía no tildaste ninguna serie.'}</p>
          <div className="mt-3 flex gap-2"><button onClick={() => { guardarEnCurso(undefined); void salir() }} className="boton text-alerta">Descartar</button><button onClick={() => setSaliendo(false)} className="boton">Seguir entrenando</button></div>
        </div>
      )}
      {c.ejercicios.map((e, i) => {
        const antes = ultimaVez(plan, e.nombre)
        return (
          <section key={`${i}${e.nombre}`} className="tarjeta mt-4">
            <div className="flex items-start gap-2"><h3 className="mr-auto min-w-0 font-bold break-words">{e.nombre}</h3><span className="shrink-0 text-sm text-suave">{textoSeries(e)}</span></div>
            <a href={buscarVideo(`técnica ${e.nombre}`)} target="_blank" rel="noreferrer" className="inline-block py-1 text-sm font-bold text-acento">▶ Ver cómo se hace</a>
            <p className="text-sm text-suave">{antes ? <>La última vez: {textoSerie(mejorSerie(antes.series), antes.en, unidad)}</> : 'Primera vez que lo anotás'}{e.nota && ` · ${e.nota}`}</p>
            <div className="mt-2 grid grid-cols-[1.6rem_1fr_1fr_2.75rem] items-center gap-2 text-center text-xs text-suave">
              <span>Serie</span><span>{e.en ? 'Peso extra' : `Peso (${unidad})`}</span><span>{e.en === 'min' ? 'Minutos' : e.en ? 'Segundos' : 'Repeticiones'}</span><span />
            </div>
            {e.hechas.map((h, k) => (
              <div key={k} className={`mt-1.5 grid grid-cols-[1.6rem_1fr_1fr_2.75rem] items-center gap-2 rounded-lg ${h.lista ? 'opacity-70' : ''}`}>
                <span className="text-center text-suave tabular-nums">{k + 1}</span>
                <input inputMode="decimal" value={h.peso} placeholder="–" aria-label={`Peso, serie ${k + 1} de ${e.nombre}`} onFocus={x => x.target.select()} onChange={x => poner({ ejercicios: enSerie(i, k, { peso: x.target.value.slice(0, 7) }) })} className={celda} />
                <input inputMode="numeric" value={h.n} placeholder="–" aria-label={`${e.en ? 'Tiempo' : 'Repeticiones'}, serie ${k + 1} de ${e.nombre}`} onFocus={x => x.target.select()} onChange={x => poner({ ejercicios: enSerie(i, k, { n: x.target.value.slice(0, 5) }) })} className={celda} />
                <button role="checkbox" aria-checked={h.lista} aria-label={`Serie ${k + 1} de ${e.nombre} hecha`} onClick={() => tildar(i, k)} className={`grid size-11 place-items-center rounded-xl border-2 ${h.lista ? 'border-marca bg-marca text-white' : 'border-linea text-suave'}`}><Icono de="tilde" className="size-5" /></button>
              </div>
            ))}
            <div className="mt-2 flex gap-4 text-sm">
              <button disabled={e.hechas.length >= 20} onClick={() => poner({ ejercicios: enEjercicio(i, x => ({ ...x, hechas: [...x.hechas, { ...(x.hechas.at(-1) ?? { n: '', peso: '' }), lista: false }] })) })} className="py-1.5 font-bold text-acento">+ Serie</button>
              {e.hechas.length > 1 && <button onClick={() => poner({ ejercicios: enEjercicio(i, x => ({ ...x, hechas: x.hechas.slice(0, -1) })) })} className="py-1.5 text-suave">Sacar la última</button>}
              <button onClick={() => poner({ ejercicios: c.ejercicios.filter((_, j) => j !== i) })} className="ml-auto py-1.5 text-suave">Saltear</button>
            </div>
          </section>
        )
      })}
      <form className="mt-4 flex gap-2" onSubmit={e => { e.preventDefault(); sumar(nuevo) }}>
        <input value={nuevo} onChange={e => setNuevo(e.target.value)} list="ejercicios-en-curso" maxLength={60} placeholder="Sumar un ejercicio" aria-label="Sumar un ejercicio" className="campo" />
        <datalist id="ejercicios-en-curso">{conocidos.map(x => <option key={x.nombre} value={x.nombre} />)}</datalist>
        <button disabled={!nuevo.trim() || c.ejercicios.length >= 30} className="boton">Sumar</button>
      </form>
      {listas > 0 && !saliendo && <button onClick={() => setSaliendo(true)} className="mt-4 py-1.5 text-sm text-suave underline underline-offset-4">Descartar este entrenamiento</button>}
      {c.descansa && (
        <div role="timer" className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 mx-auto max-w-lg rounded-2xl border border-acento bg-panel p-3.5 shadow-2xl">
          <div className="flex items-center gap-3"><b className="text-2xl tabular-nums">{resto ? `${Math.floor(resto / 60)}:${String(resto % 60).padStart(2, '0')}` : '¡Dale!'}</b><span className="mr-auto text-sm text-suave">{resto ? `Descanso de ${textoDescanso(c.descansa.total)}` : 'Próxima serie'}</span>
            {resto > 0 && <button onClick={() => poner({ descansa: { hasta: c.descansa!.hasta + 15_000, total: c.descansa!.total + 15 } })} className="boton px-3 py-2 text-sm whitespace-nowrap">+15 s</button>}
            <button onClick={() => poner({ descansa: undefined })} className="boton px-3 py-2 text-sm">{resto ? 'Saltear' : 'Listo'}</button></div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-linea"><div className="degrade h-full transition-[width] duration-500" style={{ width: `${100 - (100 * resto) / c.descansa.total}%` }} /></div>
        </div>
      )}
    </dialog>
  )
}
