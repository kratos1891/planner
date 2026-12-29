import { useState, type FormEvent, type ReactNode } from 'react'
import { useMovil } from './useMovil'
import { clave, nombreDia, numeros, semanaDe, sumarDias, textoMinutos, type Planner } from './datos'
import { estadisticas, semanasSeguidas } from './estadisticas'
import { emojiDe, Icono } from './iconos'
import { textoRacha } from './Costado'

const enHoras = (min: number) => (min / 60).toFixed(1)

export default function Progreso({ plan, hoy, cambiar }: { plan: Planner; hoy: string; cambiar: (f: (p: Planner) => Planner, aviso?: string) => void }) {
  const semana = semanaDe(hoy)
  const e = estadisticas(plan, hoy)
  const { racha } = numeros(plan, hoy)
  const corta = (f: string) => nombreDia(f, { day: 'numeric', month: 'short' })
  const cuando = (f: string) => f === hoy ? 'hoy' : f === sumarDias(hoy, 1) ? 'mañana' : `el ${nombreDia(f, { weekday: 'long' })}`

  const partes = [...plan.categorias.map(c => ({ id: c.id, nombre: c.nombre, color: c.color })), { id: undefined, nombre: 'Sin categoría', color: 'var(--color-suave)' }]
    .map(c => ({ ...c, minutos: e.fila(c.id).minutos })).filter(c => c.minutos)
  let recorrido = 0
  const arcos = partes.map(c => { const largo = (c.minutos / e.minutos) * 100, desde = recorrido; recorrido += largo; return { ...c, largo, desde } })

  const cambio = e.antes ? Math.round(((e.hechas - e.antes) / e.antes) * 100) : undefined
  const [lema, detalle] = cambio === undefined
    ? [e.hechas ? '¡Buen comienzo!' : 'Todo listo para empezar', e.hechas ? 'La semana que viene vas a poder compararte con esta.' : 'Completá algo y acá vas a ver cómo venís.']
    : cambio > 0 ? ['¡Vas muy bien!', `Completaste un ${cambio}% más que la semana pasada a esta altura.`]
      : cambio === 0 ? ['Venís parejo', 'Completaste lo mismo que la semana pasada a esta altura.']
        : ['Todavía hay tiempo', `Completaste un ${-cambio}% menos que la semana pasada a esta altura.`]

  const anotar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const texto = String(new FormData(ev.currentTarget).get('texto')).trim()
    if (!texto) return
    cambiar(p => ({ ...p, entrenos: [{ id: Date.now(), fecha: clave(new Date()), texto }, ...p.entrenos] }))
    ev.currentTarget.reset()
  }
  const movil = useMovil()
  const [aviso, setAviso] = useState('')
  const compartir = async () => {
    const texto = `Mi semana (${corta(semana[0])} - ${corta(semana[6])}): ${e.hechas} de ${e.total} tareas, ${enHoras(e.minutos)} h${racha ? ` y ${textoRacha(racha).toLowerCase()}` : ''}.`
    try {
      if (navigator.share) return await navigator.share({ text: texto })
      await navigator.clipboard.writeText(texto)
      setAviso('Resumen copiado')
    } catch (x) { if ((x as Error).name !== 'AbortError') setAviso('No se pudo compartir') }
  }
  const metaDe = (c: { id: string; nombre: string }): ReactNode => (
    <input type="number" min="0" max="99" inputMode="numeric" value={plan.metas[c.id] ?? 0} aria-label={`Meta semanal de ${c.nombre}`} title="Tu meta de veces por semana"
      onChange={ev => cambiar(p => ({ ...p, metas: { ...p.metas, [c.id]: Math.max(0, Number(ev.target.value)) } }))}
      className={`rounded text-center text-texto [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none ${movil ? 'w-7 border-b border-dashed border-suave/60 bg-transparent text-base' : 'w-9 border border-linea bg-fondo'}`} />
  )
  const enCelular: [string, ReactNode][] = [
    ['Tiempo total', <>{enHoras(e.minutos)} h<span className={`ml-auto text-sm font-medium ${e.diferencia < 0 ? 'text-suave' : 'text-[#3fc380]'}`}>{e.diferencia < 0 ? '−' : '+'}{enHoras(Math.abs(e.diferencia))} h</span></>],
    ['Tareas', `${e.hechas} / ${e.total} (${e.total ? Math.round((e.hechas / e.total) * 100) : 0}%)`],
    ['Hábitos', e.habitos === undefined ? 'Sin rutinas' : `${e.habitos}% cumplido`],
    ['Racha', `🔥 ${racha} ${racha === 1 ? 'día' : 'días'}`],
  ]
  const resumen: [string, string, string][] = [
    ['Tiempo total', `${enHoras(e.minutos)} h`, `${e.diferencia < 0 ? '−' : '+'}${enHoras(Math.abs(e.diferencia))} h que la semana pasada`],
    ['Tareas completadas', `${e.hechas} de ${e.total}`, `(${e.total ? Math.round((e.hechas / e.total) * 100) : 0}%)`],
    ['Hábitos cumplidos', e.habitos === undefined ? '–' : `${e.habitos}%`, e.habitos === undefined ? 'Sin rutinas hasta hoy' : 'Hasta hoy'],
    ['Mejor día', e.mejor ? nombreDia(e.mejor.fecha, { weekday: 'long' }) : '–', e.mejor ? e.mejor.minutos ? `(${textoMinutos(e.mejor.minutos)})` : `(${e.mejor.cantidad} hechas)` : 'Todavía sin datos'],
  ]

  const registro = (
    <>
      <h2 className="mt-8 mb-3 text-lg font-bold">Registro de entreno</h2>
      <form data-guia="entreno" onSubmit={anotar} className="flex gap-2">
        <input name="texto" required placeholder="Ej.: piernas, 4 series de sentadillas" aria-label="Qué entrenaste" className="campo" />
        <button className="boton-fuerte">Anotar</button>
      </form>
      <ul className="mt-3 space-y-2">
        {plan.entrenos.map(s => (
          <li key={s.id} className="flex gap-3 rounded-2xl border border-linea bg-panel px-4 py-3">
            <span className="text-sm tabular-nums text-suave">{s.fecha.slice(5).split('-').reverse().join('/')}</span>
            <span className="mr-auto min-w-0 break-words">{s.texto}</span>
            <button aria-label="Borrar registro" className="text-suave"
              onClick={() => cambiar(p => ({ ...p, entrenos: p.entrenos.filter(x => x.id !== s.id) }), 'Registro borrado')}>✕</button>
          </li>
        ))}
      </ul>
    </>
  )

  return (
    <>
      <div className="flex items-start">
        <div className="mr-auto"><h1 className="text-[1.35rem] font-bold tracking-tight md:text-2xl">Progreso & Estadísticas</h1>
          <p className="mt-0.5 text-sm text-suave">Esta semana · {corta(semana[0])} - {corta(semana[6])}</p></div>
        <button onClick={() => void compartir()} aria-label="Compartir resumen" className="grid size-11 place-items-center text-suave md:hidden"><Icono de="compartir" className="size-6" /></button>
      </div>
      {aviso && <p role="status" className="text-sm text-acento">{aviso}</p>}

      <dl data-guia="resumen" className="mt-4 grid grid-cols-2 gap-3 md:mt-5 xl:grid-cols-4">
        {movil ? enCelular.map(([t, n]) => <div key={t} className="tarjeta p-3.5"><dt className="text-sm text-suave">{t}</dt><dd className="mt-0.5 flex items-baseline text-lg font-bold whitespace-nowrap">{n}</dd></div>) : resumen.map(([t, n, d]) => (
          <div key={t} className="tarjeta p-3.5">
            <dt className="text-sm text-suave">{t}</dt>
            <dd><b className="block text-xl first-letter:uppercase">{n}</b><span className="text-sm text-suave">{d}</span></dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0">
          <ul data-guia="metas" className="space-y-3">
            {plan.categorias.map(c => {
              const f = e.fila(c.id), meta = plan.metas[c.id] ?? 0
              const porciento = meta ? Math.min(100, Math.round((f.hechas / meta) * 100)) : 0
              const seguidas = semanasSeguidas(plan, c, hoy)
              const degrade = `linear-gradient(90deg, oklch(from ${c.color} calc(l - .16) calc(c + .05) h), ${c.color})`
              const tinta = { color: `color-mix(in oklab, ${c.color} var(--tinta), var(--color-texto))` }
              if (movil) return (
                <li key={c.id} className="tarjeta flex items-center gap-3 p-3.5">
                  <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full text-2xl font-bold text-white" style={{ background: c.color }}>{emojiDe(c) ?? c.nombre[0]}</span>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="flex gap-2"><b className="min-w-0 flex-1 truncate text-base leading-5">{c.nombre}</b>{meta > 0 && <span className="text-base leading-5 tabular-nums" style={tinta}>{porciento}%</span>}</p>
                    <p className="flex items-center justify-between text-suave"><span className="tabular-nums">{enHoras(f.minutos)} / {enHoras(f.previstos)} h</span><label>{f.hechas} de {metaDe(c)} veces</label></p>
                    <div role="progressbar" aria-label={`Avance de ${c.nombre}`} aria-valuenow={porciento} aria-valuemin={0} aria-valuemax={100} className="mt-1.5 h-2 overflow-hidden rounded-full bg-linea"><div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${porciento}%`, background: degrade }} /></div>
                  </div>
                </li>
              )
              return (
                <li key={c.id} className="tarjeta flex flex-wrap items-center gap-x-4 gap-y-3 px-3.5 py-3">
                  <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full text-xl font-bold text-white" style={{ background: `linear-gradient(140deg, ${c.color}, oklch(from ${c.color} calc(l - .16) calc(c + .05) h))` }}>{emojiDe(c) ?? c.nombre[0]}</span>
                  <div className="min-w-0 flex-1 md:max-w-[42%]">
                    <h2 className="truncate font-bold">{c.nombre}</h2>
                    <p className="text-sm tabular-nums text-suave">{enHoras(f.minutos)} / {enHoras(f.previstos)} h</p>
                  </div>
                  <div className="w-full min-w-0 text-sm md:ml-auto md:w-[48%]">
                    <div className="flex items-center gap-2">
                      <label className="shrink-0 text-suave">{f.hechas} de{' '}
                        {metaDe(c)}{' '}veces cumplidas
                      </label>
                      <span className="ml-auto min-w-0 truncate text-suave">{seguidas > 1 ? `Racha de ${seguidas} semanas 🔥` : f.siguiente ? `Siguiente: ${f.siguiente.titulo}, ${cuando(f.siguiente.fecha)}` : ''}</span>
                      {meta > 0 && <b className="shrink-0 tabular-nums" style={tinta}>{porciento}%</b>}
                    </div>
                    <div role="progressbar" aria-label={`Avance de ${c.nombre}`} aria-valuenow={porciento} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-1.5 overflow-hidden rounded-full bg-linea">
                      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${porciento}%`, background: degrade }} />
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>

          {!movil && registro}
        </div>

        <div className="space-y-3 md:max-xl:-order-1 max-xl:grid max-xl:gap-3 max-xl:space-y-0 md:max-xl:grid-cols-3">
          <section className="tarjeta p-3.5">
            <h2 className="text-sm text-suave">Distribución del tiempo</h2>
            {arcos.length ? (
              <div className="mt-2 flex items-center gap-4">
                <svg viewBox="0 0 42 42" aria-hidden="true" className="size-21 shrink-0 -rotate-90" fill="none" strokeWidth="6.500">
                  {arcos.map(a => <circle key={a.nombre} cx="21" cy="21" r="17" pathLength="100" stroke={a.color} strokeDasharray={`${Math.max(0.5, a.largo - (arcos.length > 1 ? 1.2 : 0))} 100`} strokeDashoffset={-a.desde} />)}
                </svg>
                <ul className="min-w-0 flex-1 space-y-0.5 text-xs">
                  {arcos.map(a => <li key={a.nombre} className="flex items-center gap-2"><span className="size-2 shrink-0 rounded-full" style={{ background: a.color }} /><span className="truncate text-suave">{a.nombre}</span><span className="ml-auto tabular-nums">{enHoras(a.minutos)}</span></li>)}
                </ul>
              </div>
            ) : <p className="mt-2 text-sm">Completá algo que tenga duración y acá vas a ver en qué se fue tu tiempo.</p>}
          </section>
          <section className="tarjeta p-3.5 max-md:hidden">
            <h2 className="text-sm text-suave">Racha actual</h2>
            <p className="mt-1 flex items-center gap-2 text-[1.05rem] font-bold"><span aria-hidden="true">🔥</span>{racha ? `${racha} ${racha === 1 ? 'día seguido' : 'días seguidos'}` : textoRacha(0)}</p>
          </section>
          <section className="tarjeta flex gap-3 p-3.5 max-md:-order-1">
            <span aria-hidden="true" className="text-xl">{movil ? '🏆' : '✨'}</span>
            <div><h2 className="font-bold">{lema}</h2><p className="mt-1 text-sm text-suave">{detalle}</p></div>
          </section>
        </div>
      </div>
      {movil && registro}
    </>
  )
}
