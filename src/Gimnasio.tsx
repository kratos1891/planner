import { useState, type FormEvent, type ReactNode } from 'react'
import { ajustar } from './apartados'
import { clave, nombreDia, semanaDe, sumarDias, textoMinutos, type Planner, type Sesion } from './datos'
import EditorRutina from './EditorRutina'
import Linea, { cuando } from './Linea'
import { diasEntrenados, gruposDe, marcas, metaSemanal, plantillas, programada, proximoEntreno, textoDescanso, textoProgramada, textoSerie, tocan, unidadDe, usarPlantilla, volumen, type EnCurso, type Marca, type Plantilla, type Rutina } from './gimnasio'
import Importar from './Importar'
import { objetivoDe, objetivos } from './salud'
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
  const [cargando, setCargando] = useState(false)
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
              <button data-guia="importar-rutina" onClick={() => setCargando(true)} className="boton px-3 py-1.5 text-sm">📎 Cargar</button>
              <button onClick={() => setModelos(true)} className="boton px-3 py-1.5 text-sm">Modelos</button>
              <button onClick={() => setEditando('nueva')} className="boton px-3 py-1.5 text-sm">+ Rutina</button></div>
            {!rutinas.length && <p className="mt-3 text-suave">Todavía no hay ninguna. Cargala desde un Excel, un TikTok o una foto, elegí un modelo, o armá la tuya desde cero.</p>}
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
      {cargando && <Importar plan={plan} que="rutina" hoy={hoy} cambiar={cambiar} cerrar={() => setCargando(false)} />}
      {modelos && <Modelos plan={plan} hoy={hoy} usar={t => cambiar(p => usarPlantilla(p, t, hoy), `“${t.nombre}” ya está en tus rutinas y en tu semana`)} cerrar={() => setModelos(false)} />}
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
  const puntos = m.historia.slice(-20), conPeso = puntos.every(h => h.mejor.peso), que = conPeso ? unidad : m.en === 'min' ? 'min' : m.en ? 's' : 'repeticiones'
  return <Linea nombre={m.nombre} que={que} hoy={hoy} puntos={puntos.map(h => ({ fecha: h.fecha, valor: conPeso ? h.mejor.peso! : h.mejor.n, texto: textoSerie(h.mejor, m.en, unidad) }))} />
}

function Modelos({ plan, hoy, usar, cerrar }: { plan: Planner; hoy: string; usar: (t: Plantilla) => void; cerrar: () => void }) {
  const { hoja, salir } = useHoja(cerrar)
  const objetivo = objetivoDe(plan, hoy), va = (t: Plantilla) => !!objetivo && !!t.para?.includes(objetivo)
  return (
    <dialog {...hoja} aria-label="Modelos de rutinas" className={claseHoja}>
      <h2 className="text-xl font-bold">Modelos para empezar</h2>
      <p className="mt-1 text-sm text-suave">Después cambiás los ejercicios, los días y los pesos. Si tenés una lesión o hace mucho que no entrenás, consultá antes con un profesional.</p>
      <ul className="mt-3 space-y-2">
        {[...plantillas].sort((a, b) => Number(va(b)) - Number(va(a))).map(t => (
          <li key={t.nombre}><button onClick={() => { usar(t); void salir() }} className="w-full rounded-2xl border border-linea bg-fondo p-3.5 text-left hover:border-acento">
            <b>{t.nombre}</b>{va(t) && <span className="ml-2 inline-block rounded-full bg-ficha px-2 py-0.5 text-xs text-acento">Va con “{objetivos[objetivo!].nombre}”</span>}<span className="block text-sm text-suave">{t.detalle}</span>
            {t.rutinas.map(r => <span key={r.nombre} className="mt-1 block text-sm">{t.rutinas.length > 1 && <>{r.nombre}: </>}<span className="text-suave">{r.ejercicios.map(e => e.nombre).join(', ')}</span></span>)}
          </button></li>
        ))}
      </ul>
      <button onClick={() => void salir()} className="boton mt-4 w-full">Cerrar</button>
    </dialog>
  )
}
