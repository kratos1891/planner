import { useState, type FormEvent, type ReactNode } from 'react'
import { ajustar } from './apartados'
import { clave, nombreDia, semanaDe, sumarDias, textoMinutos, type Planner, type Sesion } from './datos'
import EditorRutina from './EditorRutina'
import { cuantas, diasEntrenados, enPeso, gruposDe, marcas, metaSemanal, plantillas, programada, proximoEntreno, textoDescanso, textoProgramada, textoSerie, tocan, unidadDe, usarPlantilla, volumen, type EnCurso, type Marca, type Plantilla, type Rutina } from './gimnasio'
import { claseHoja, useHoja } from './useHoja'

type Props = {
  plan: Planner
  hoy: string
  titulo: string
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  /** Empieza esa rutina, uno libre, o sigue el que quedó a medio hacer. */
  entrenar: (r?: Rutina) => void
  enCurso?: EnCurso
  consejos: ReactNode
}

export const cuando = (f: string, hoy: string) => f === hoy ? 'hoy' : f === sumarDias(hoy, 1) ? 'mañana' : f === sumarDias(hoy, -1) ? 'ayer' : f > hoy && f <= sumarDias(hoy, 6) ? `el ${nombreDia(f, { weekday: 'long' })}` : `el ${nombreDia(f, { day: 'numeric', month: 'short' })}`

/** Lo que toca hoy, en una línea y con su botón. También va en la pantalla Hoy. */
export function Toca({ plan, hoy, entrenar, enCurso, libre }: Pick<Props, 'plan' | 'hoy' | 'entrenar' | 'enCurso'> & { libre?: boolean }) {
  const o = tocan(plan, hoy).find(x => !x.estado), r = o && plan.rutinas.find(x => x.id === o.rutina), hizo = diasEntrenados(plan, [hoy]).length > 0
  const sigue = !o && proximoEntreno(plan, sumarDias(hoy, 1))
  const [texto, detalle] = enCurso ? [<>Estás haciendo <b>{enCurso.nombre}</b></>, `${enCurso.ejercicios.reduce((n, e) => n + e.hechas.filter(h => h.lista).length, 0)} series hechas`]
    : r ? [<>Hoy toca <b>{r.nombre}</b></>, [o.hora, `${r.ejercicios.length} ${r.ejercicios.length === 1 ? 'ejercicio' : 'ejercicios'}`, gruposDe(r.ejercicios).slice(0, 3).join(', ')].filter(Boolean).join(' · ')]
      : [hizo ? 'Hoy ya entrenaste 💪' : 'Hoy no hay nada programado', sigue ? `Sigue ${sigue.titulo}, ${cuando(sigue.fecha, hoy)}.` : '']
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <div className="mr-auto min-w-0"><p>{texto}</p>{detalle && <p className="text-sm text-suave">{detalle}</p>}</div>
      {enCurso ? <button onClick={() => entrenar()} className="boton-fuerte px-3 py-1.5 text-sm">Seguir</button>
        : r ? <button onClick={() => entrenar(r)} className="boton-fuerte px-3 py-1.5 text-sm">Empezar</button>
          : libre && <button onClick={() => entrenar()} className="boton px-3 py-1.5 text-sm">Entrenar libre</button>}
    </div>
  )
}

/** El apartado Gimnasio: tus rutinas, lo que toca, tus marcas y lo que entrenaste. */
export default function Gimnasio({ plan, hoy, titulo, cambiar, entrenar, enCurso, consejos }: Props) {
  const [editando, setEditando] = useState<Rutina | 'nueva'>()
  const [modelos, setModelos] = useState(false)
  const [todos, setTodos] = useState(false)
  const semana = semanaDe(hoy), hizo = new Set(diasEntrenados(plan, semana)), meta = metaSemanal(plan, semana), unidad = unidadDe(plan)
  const rutinas = [...plan.rutinas].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)), historial = [...plan.entrenos].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id)
  const poner = (x: Partial<NonNullable<Planner['ajustes']['gimnasio']>>) => cambiar(p => ajustar(p, 'gimnasio', { ...p.ajustes.gimnasio, ...x }))
  const anotar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const texto = String(new FormData(ev.currentTarget).get('texto')).trim()
    if (!texto) return
    cambiar(p => ({ ...p, entrenos: [{ id: Date.now(), fecha: clave(new Date()), texto }, ...p.entrenos] }))
    ev.currentTarget.reset()
  }

  return (
    <>
      <h1 className="truncate text-2xl font-bold tracking-tight">{titulo}</h1>
      <p className="mt-0.5 text-sm text-suave">{hizo.size ? `Esta semana entrenaste ${hizo.size} de ${meta} ${meta === 1 ? 'vez' : 'veces'}` : `Tu meta es entrenar ${meta} ${meta === 1 ? 'vez' : 'veces'} por semana`}</p>
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-4">
          <section data-guia="entrenar" className="destacada rounded-2xl p-4"><Toca plan={plan} hoy={hoy} entrenar={entrenar} enCurso={enCurso} libre /></section>

          <section data-guia="rutinas" className="tarjeta">
            <div className="flex flex-wrap items-center gap-2"><h2 className="mr-auto font-bold">Tus rutinas</h2>
              <button onClick={() => setModelos(true)} className="boton px-3 py-1.5 text-sm">Modelos</button>
              <button onClick={() => setEditando('nueva')} className="boton px-3 py-1.5 text-sm">+ Rutina</button></div>
            {!rutinas.length && <p className="mt-3 text-suave">Todavía no hay ninguna. Elegí un modelo y cambialo como quieras, o armá la tuya desde cero.</p>}
            <ul className="mt-1 divide-y divide-linea">
              {rutinas.map(r => {
                const a = programada(plan, r.id, hoy)
                return (
                  <li key={r.id} className="flex items-center gap-2 py-2.5">
                    <button onClick={() => setEditando(r)} aria-label={`Editar ${r.nombre}`} className="min-w-0 flex-1 text-left">
                      <span className="block font-medium break-words">{r.nombre}</span>
                      <span className="block text-sm text-suave"><span className="first-letter:uppercase inline-block">{a ? textoProgramada(a) : 'Sin días fijos'}</span> · {r.ejercicios.length} {r.ejercicios.length === 1 ? 'ejercicio' : 'ejercicios'}</span>
                      <span className="block truncate text-sm text-suave">{r.ejercicios.map(e => e.nombre).join(', ')}</span>
                    </button>
                    {!enCurso && <button onClick={() => entrenar(r)} aria-label={`Empezar ${r.nombre}`} className="boton shrink-0 px-3 py-1.5 text-sm">Empezar</button>}
                  </li>
                )
              })}
            </ul>
          </section>

          <Marcas lista={marcas(plan)} unidad={unidad} hoy={hoy} />

          <section data-guia="entreno" className="tarjeta">
            <h2 className="font-bold">Lo que entrenaste</h2>
            <form onSubmit={anotar} className="mt-3 flex gap-2">
              <input name="texto" required maxLength={500} placeholder="Ej.: fútbol 5, una hora" aria-label="Qué entrenaste" className="campo" />
              <button className="boton">Anotar</button>
            </form>
            <ul className="mt-2 divide-y divide-linea">
              {historial.slice(0, todos ? undefined : 8).map(s => <Hecho key={s.id} s={s} unidad={unidad} hoy={hoy} borrar={() => cambiar(p => ({ ...p, entrenos: p.entrenos.filter(x => x.id !== s.id) }), 'Registro borrado')} />)}
            </ul>
            {!todos && historial.length > 8 && <button onClick={() => setTodos(true)} className="mt-1 py-1.5 text-sm font-bold text-acento">Ver los {historial.length}</button>}
          </section>
        </div>

        <div className="min-w-0 space-y-4">
          <section data-guia="semana-gimnasio" className="tarjeta">
            <h2 className="font-bold">Esta semana</h2>
            <ul className="mt-3 grid grid-cols-7 gap-1 text-center text-xs">
              {semana.map(f => {
                const si = hizo.has(f), toca = !si && tocan(plan, f).some(o => !o.estado)
                return (
                  <li key={f} aria-label={`${nombreDia(f)}: ${si ? 'entrenaste' : toca ? f < hoy ? 'no se hizo' : 'toca entrenar' : 'libre'}`}>
                    <span aria-hidden="true" className={`mx-auto grid size-8 place-items-center rounded-full ${si ? 'bg-marca font-bold text-white' : toca ? 'border-2 border-dashed border-suave' : 'bg-ficha text-suave'}`}>{si ? '✓' : Number(f.slice(8))}</span>
                    <span aria-hidden="true" className={`mt-1 block first-letter:uppercase ${f === hoy ? 'font-bold text-acento' : 'text-suave'}`}>{nombreDia(f, { weekday: 'short' }).replace('.', '')}</span>
                  </li>
                )
              })}
            </ul>
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-linea pt-3 text-sm text-suave">
              <label>Meta<select value={plan.ajustes.gimnasio?.meta ?? ''} onChange={e => poner({ meta: Number(e.target.value) || undefined })} className="campo mt-1 px-2 py-1.5 text-texto"><option value="">Auto</option>{[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n} {n === 1 ? 'vez' : 'veces'}</option>)}</select></label>
              <label>Descanso<select value={plan.ajustes.gimnasio?.descanso ?? 90} onChange={e => poner({ descanso: Number(e.target.value) })} className="campo mt-1 px-2 py-1.5 text-texto">{[30, 45, 60, 90, 120, 150, 180].map(s => <option key={s} value={s}>{textoDescanso(s).replace(' min', '')}</option>)}</select></label>
              <label>Peso en<select value={unidad} onChange={e => poner({ unidad: e.target.value === 'lb' ? 'lb' : undefined })} className="campo mt-1 px-2 py-1.5 text-texto"><option value="kg">kg</option><option value="lb">lb</option></select></label>
            </div>
          </section>
          {consejos}
        </div>
      </div>
      {editando && <EditorRutina plan={plan} r={editando === 'nueva' ? undefined : editando} hoy={hoy} cambiar={cambiar} cerrar={() => setEditando(undefined)} />}
      {modelos && <Modelos usar={t => cambiar(p => usarPlantilla(p, t, hoy), `“${t.nombre}” ya está en tus rutinas y en tu semana`)} cerrar={() => setModelos(false)} />}
    </>
  )
}

function Hecho({ s, unidad, hoy, borrar }: { s: Sesion; unidad: string; hoy: string; borrar: () => void }) {
  const [abierto, setAbierto] = useState(false), total = volumen(s)
  const texto = <><span className="block break-words">{s.texto}</span><span className="block text-sm text-suave"><span className="inline-block first-letter:uppercase">{cuando(s.fecha, hoy)}</span>{s.minutos ? ` · ${textoMinutos(s.minutos)}` : ''}{total ? ` · ${Math.round(total).toLocaleString('es-UY')} ${unidad} en total` : ''}</span></>
  return (
    <li className="py-2">
      <div className="flex items-start gap-2">
        {s.ejercicios?.length ? <button aria-expanded={abierto} onClick={() => setAbierto(!abierto)} className="min-w-0 flex-1 text-left">{texto}</button> : <div className="min-w-0 flex-1">{texto}</div>}
        <button aria-label={`Borrar registro: ${s.texto}`} onClick={borrar} className="grid size-10 shrink-0 place-items-center text-suave hover:text-texto">✕</button>
      </div>
      {abierto && <dl className="entra mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">{s.ejercicios!.map((e, i) => <div key={i} className="contents"><dt className="text-suave">{e.nombre}</dt><dd className="tabular-nums">{e.series.map(x => textoSerie(x, e.en, unidad)).join(' · ')}</dd></div>)}</dl>}
    </li>
  )
}

function Marcas({ lista, unidad, hoy }: { lista: Marca[]; unidad: string; hoy: string }) {
  const [cual, setCual] = useState<string>()
  const [todas, setTodas] = useState(false)
  const m = lista.find(x => x.nombre === cual) ?? lista.find(x => x.historia.length > 1)
  return (
    <section data-guia="marcas" className="tarjeta">
      <h2 className="font-bold">Tus mejores marcas</h2>
      {!lista.length && <p className="mt-2 text-suave">Cuando termines tu primer entrenamiento, acá vas a ver cuánto levantás en cada ejercicio y cómo va subiendo.</p>}
      {m && m.historia.length > 1 && <Avance key={m.nombre} m={m} unidad={unidad} hoy={hoy} />}
      <ul className="mt-2 grid gap-x-6 sm:grid-cols-2">
        {lista.slice(0, todas ? undefined : 8).map(x => (
          <li key={x.nombre} className="border-t border-linea">
            <button disabled={x.historia.length < 2} aria-pressed={x === m} onClick={() => setCual(x.nombre)} className="flex w-full items-baseline gap-3 py-2 text-left disabled:cursor-default">
              <span className={`min-w-0 flex-1 break-words ${x === m && x.historia.length > 1 ? 'font-bold' : ''}`}>{x.nombre}</span><b className="shrink-0 tabular-nums">{textoSerie(x.mejor, x.en, unidad)}</b>
            </button>
          </li>
        ))}
      </ul>
      {!todas && lista.length > 8 && <button onClick={() => setTodas(true)} className="mt-1 py-1.5 text-sm font-bold text-acento">Ver las {lista.length}</button>}
    </section>
  )
}

/** La mejor serie de cada día, en una línea. Con peso se mira el peso; sin peso, las repeticiones o el tiempo. */
function Avance({ m, unidad, hoy }: { m: Marca; unidad: string; hoy: string }) {
  const [mira, setMira] = useState<number>()
  const puntos = m.historia.slice(-20), conPeso = puntos.every(h => h.mejor.peso)
  const valores = puntos.map(h => conPeso ? h.mejor.peso! : h.mejor.n), min = Math.min(...valores), max = Math.max(...valores)
  const margen = (max - min || max || 1) * 0.15, abajo = Math.max(0, min - margen), arriba = max + margen
  const t0 = Date.parse(puntos[0].fecha), largo = Date.parse(puntos.at(-1)!.fecha) - t0 || 1
  const x = (i: number) => ((Date.parse(puntos[i].fecha) - t0) / largo) * 100, y = (v: number) => 100 - ((v - abajo) / (arriba - abajo)) * 100
  const que = conPeso ? unidad : m.en === 'min' ? 'min' : m.en ? 's' : 'repeticiones', i = mira ?? puntos.length - 1
  const cerca = (px: number) => puntos.reduce((mejor, _, j) => Math.abs(x(j) - px) < Math.abs(x(mejor) - px) ? j : mejor, 0)
  const marcasY = min === max ? [max] : [min, max]
  return (
    <figure className="mt-3">
      <figcaption className="text-sm"><b>{m.nombre}</b><span className="text-suave"> · <span aria-live="polite">{cuando(puntos[i].fecha, hoy)}, {textoSerie(puntos[i].mejor, m.en, unidad)}</span></span></figcaption>
      <div className="mt-2 grid grid-cols-[3rem_minmax(0,1fr)] pr-2">
        <div aria-hidden="true" className="relative h-36 text-xs text-suave tabular-nums">{marcasY.map(v => <span key={v} className="absolute right-2.5 -translate-y-1/2" style={{ top: `${y(v)}%` }}>{enPeso(v)}</span>)}</div>
        <div tabIndex={0} role="slider" aria-label={`Avance en ${m.nombre}, en ${que}`} aria-valuemin={1} aria-valuemax={puntos.length} aria-valuenow={i + 1} aria-valuetext={`${nombreDia(puntos[i].fecha)}: ${cuantas(enPeso(valores[i]))} ${que}`}
          onKeyDown={e => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { e.preventDefault(); setMira(Math.max(0, Math.min(puntos.length - 1, i + d))) } }}
          onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); setMira(cerca(((e.clientX - r.left) / r.width) * 100)) }} onPointerDown={e => { const r = e.currentTarget.getBoundingClientRect(); setMira(cerca(((e.clientX - r.left) / r.width) * 100)) }} onPointerLeave={() => setMira(undefined)}
          className="relative h-36 touch-pan-y rounded-lg">
          {marcasY.map(v => <span key={v} aria-hidden="true" className="absolute inset-x-0 border-t border-linea" style={{ top: `${y(v)}%` }} />)}
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible"><polyline points={puntos.map((_, j) => `${x(j)},${y(valores[j])}`).join(' ')} fill="none" stroke="var(--color-marca)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>
          {mira !== undefined && <span aria-hidden="true" className="absolute inset-y-0 border-l border-suave/60" style={{ left: `${x(i)}%` }} />}
          <span aria-hidden="true" className="absolute size-3 -translate-1/2 rounded-full bg-marca ring-2 ring-panel" style={{ left: `${x(i)}%`, top: `${y(valores[i])}%` }} />
        </div>
        <span /><div aria-hidden="true" className="mt-1.5 flex justify-between text-xs text-suave"><span>{nombreDia(puntos[0].fecha, { day: 'numeric', month: 'short' })}</span><span>{nombreDia(puntos.at(-1)!.fecha, { day: 'numeric', month: 'short' })}</span></div>
      </div>
    </figure>
  )
}

function Modelos({ usar, cerrar }: { usar: (t: Plantilla) => void; cerrar: () => void }) {
  const { hoja, salir } = useHoja(cerrar)
  return (
    <dialog {...hoja} aria-label="Modelos de rutinas" className={claseHoja}>
      <h2 className="text-xl font-bold">Modelos para empezar</h2>
      <p className="mt-1 text-sm text-suave">Después cambiás los ejercicios, los días y los pesos. Si tenés una lesión o hace mucho que no entrenás, consultá antes con un profesional.</p>
      <ul className="mt-3 space-y-2">
        {plantillas.map(t => (
          <li key={t.nombre}><button onClick={() => { usar(t); void salir() }} className="w-full rounded-2xl border border-linea bg-fondo p-3.5 text-left hover:border-acento">
            <b>{t.nombre}</b><span className="block text-sm text-suave">{t.detalle}</span>
            {t.rutinas.map(r => <span key={r.nombre} className="mt-1 block text-sm">{t.rutinas.length > 1 && <>{r.nombre}: </>}<span className="text-suave">{r.ejercicios.map(e => e.nombre).join(', ')}</span></span>)}
          </button></li>
        ))}
      </ul>
      <button onClick={() => void salir()} className="boton mt-4 w-full">Cerrar</button>
    </dialog>
  )
}
