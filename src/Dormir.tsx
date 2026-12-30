import { useState, type ReactNode } from 'react'
import { ajustar } from './apartados'
import { clave, enHora, nombreDia, semanaDe, sumarDias, textoMinutos, type Planner } from './datos'
import { desdeLaTarde, despiertaEl, dormido, metaDe, nocheActual, paraAcostarse, resumenDeSueño, type Noche } from './dormir'
import { AnotarNoche, Ahora, caras } from './Noche'

type Props = {
  plan: Planner
  ahora: Date
  titulo: string
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  despertador: ReactNode
  consejos: ReactNode
}

const parejo = (vaiven: number) => vaiven <= 60 ? 'Muy pareja' : vaiven <= 100 ? 'Bastante pareja' : 'Despareja'

/** El apartado Sueño: la semana de un vistazo, la noche de hoy y a qué hora despertarse. */
export default function Dormir({ plan, ahora, titulo, cambiar, despertador, consejos }: Props) {
  const hoy = clave(ahora)
  const [ancla, setAncla] = useState(hoy)
  const [anotando, setAnotando] = useState<string>()
  const semana = semanaDe(ancla), r = resumenDeSueño(plan, semana), meta = metaDe(plan), estaSemana = semana.includes(hoy)
  const corta = (f: string) => nombreDia(f, { day: 'numeric', month: 'short' })
  const datos: [string, string, string][] = [
    ['Por noche', r.promedio ? textoMinutos(r.promedio) : '–', r.promedio ? `Tu meta es ${textoMinutos(meta)}` : 'Anotá una noche para verlo'],
    ['Te dormís', r.acosto ?? '–', 'En promedio'],
    ['Te despertás', r.desperto ?? '–', 'En promedio'],
    ['Regularidad', r.vaiven === undefined ? '–' : parejo(r.vaiven), r.vaiven === undefined ? 'Con tres noches se calcula' : `Hasta ${textoMinutos(r.vaiven) || '0 min'} de diferencia al acostarte`],
  ]
  const flecha = 'grid size-11 place-items-center text-2xl text-suave hover:text-texto disabled:opacity-30'

  return (
    <>
      <div className="flex items-center">
        <div className="mr-auto min-w-0"><h1 className="truncate text-2xl font-bold tracking-tight">{titulo}</h1>
          <p className="mt-0.5 text-sm text-suave">{estaSemana ? 'Esta semana · ' : ''}{corta(semana[0])} - {corta(semana[6])}</p></div>
        <button aria-label="Semana anterior" onClick={() => setAncla(sumarDias(ancla, -7))} className={flecha}>‹</button>
        <button aria-label="Semana siguiente" disabled={estaSemana} onClick={() => setAncla(sumarDias(ancla, 7))} className={flecha}>›</button>
      </div>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0 space-y-4">
          <section data-guia="noche" className="destacada rounded-2xl p-4"><Ahora plan={plan} ahora={ahora} cambiar={cambiar} anotar={setAnotando} /></section>
          <section data-guia="sueño-semana" className="tarjeta">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-auto font-bold">Tus noches</h2>
              <div role="group" aria-label="Meta por noche" className="flex items-center text-sm">
                <span className="mr-1 text-suave">Meta</span>
                <button aria-label="Quince minutos menos" disabled={meta <= 180} onClick={() => cambiar(p => ajustar(p, 'sueño', { ...p.ajustes.sueño, meta: meta - 15 }))} className="grid size-9 place-items-center text-xl text-suave hover:text-texto">−</button>
                <b className="min-w-19 text-center tabular-nums">{textoMinutos(meta)}</b>
                <button aria-label="Quince minutos más" disabled={meta >= 900} onClick={() => cambiar(p => ajustar(p, 'sueño', { ...p.ajustes.sueño, meta: meta + 15 }))} className="grid size-9 place-items-center text-xl text-suave hover:text-texto">+</button>
              </div>
            </div>
            <Noches plan={plan} semana={semana} hoy={hoy} actual={nocheActual(ahora)} meta={meta} anotar={setAnotando} />
          </section>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {datos.map(([t, n, d]) => <div key={t} className="tarjeta p-3.5"><dt className="text-sm text-suave">{t}</dt><dd><b className="block text-lg">{n}</b><span className="text-xs text-suave">{d}</span></dd></div>)}
          </dl>
        </div>
        <div className="min-w-0 space-y-4">{despertador}{consejos}</div>
      </div>
      {anotando && <AnotarNoche key={anotando} plan={plan} fecha={anotando} hoy={hoy} cambiar={cambiar} cerrar={() => setAnotando(undefined)} />}
    </>
  )
}

/** Una barra por noche, de cuando te dormiste a cuando te despertaste. Más abajo es más tarde. */
function Noches({ plan, semana, hoy, actual, meta, anotar }: { plan: Planner; semana: string[]; hoy: string; actual: string; meta: number; anotar: (fecha: string) => void }) {
  const [mira, setMira] = useState<string>()
  const tramo = (n?: Noche) => { const d = dormido(n); if (!d) return; const desde = desdeLaTarde(n!.acosto!); return { desde, hasta: desde + d } }
  // Para la noche que viene, lo planeado
  const plana = (f: string) => { const h = despiertaEl(plan, f); return f === actual && h ? tramo({ acosto: paraAcostarse(plan, h), desperto: h }) : undefined }
  const todos = semana.flatMap(f => tramo(plan.noches[f]) ?? plana(f) ?? [])
  const arriba = Math.floor(Math.min(270, ...todos.map(t => t.desde - 20)) / 60) * 60, abajo = Math.ceil(Math.max(840, ...todos.map(t => t.hasta + 20)) / 60) * 60
  const y = (m: number) => `${((m - arriba) / (abajo - arriba)) * 100}%`
  const cada = abajo - arriba > 900 ? 180 : 120, horas = Array.from({ length: Math.floor((abajo - arriba) / cada) + 1 }, (_, i) => Math.ceil(arriba / cada) * cada + i * cada).filter(m => m <= abajo)
  const vista = mira && semana.includes(mira) ? mira : undefined, n = vista ? plan.noches[vista] : undefined

  return (
    <>
      <p aria-hidden="true" className="mt-1 min-h-5 text-sm text-suave">
        {vista && dormido(n) ? <><b className="font-medium text-texto first-letter:uppercase">{nombreDia(vista, { weekday: 'long' })}</b>: de {n!.acosto} a {n!.desperto}{n!.siesta ? ` y ${textoMinutos(n!.siesta)} de siesta` : ''}{n!.calidad ? ` ${caras[n!.calidad - 1][0]}` : ''}{n!.nota ? ` · ${n!.nota}` : ''}</> : 'Tocá un día para anotarlo o corregirlo.'}
      </p>
      <div className="relative mt-3 grid grid-cols-[2.6rem_repeat(7,minmax(0,1fr))]">
        <div aria-hidden="true" className="relative h-60 text-xs text-suave tabular-nums">{horas.map(m => <span key={m} className="absolute right-2 -translate-y-1/2" style={{ top: y(m) }}>{enHora((m + 1080) % 1440)}</span>)}</div>
        <div aria-hidden="true" className="pointer-events-none absolute top-0 right-0 left-[2.6rem] h-60">{horas.map(m => <span key={m} className="absolute inset-x-0 border-t border-linea" style={{ top: y(m) }} />)}</div>
        {semana.map(f => {
          const x = plan.noches[f], t = tramo(x), futura = f > hoy && f !== actual, plan1 = t ? undefined : plana(f), d = dormido(x), llega = d !== undefined && d + (x!.siesta ?? 0) >= meta
          return (
            <button key={f} disabled={futura} onClick={() => anotar(f)} onPointerEnter={() => setMira(f)} onPointerLeave={() => setMira(undefined)} onFocus={() => setMira(f)} onBlur={() => setMira(undefined)}
              aria-label={`${nombreDia(f)}: ${d ? `${textoMinutos(d)}, de ${x!.acosto} a ${x!.desperto}${llega ? ', meta cumplida' : ''}` : x?.acosto ? `te dormiste a las ${x.acosto}` : 'sin anotar'}`}
              className="group relative rounded-xl active:scale-100 disabled:cursor-default">
              <span className="relative block h-60 rounded-lg group-enabled:group-hover:bg-ficha/70">
                {t ? <span className="absolute left-1/2 w-5.5 -translate-x-1/2 rounded bg-marca group-hover:brightness-115" style={{ top: y(t.desde), height: `calc(${y(t.hasta)} - ${y(t.desde)})` }} />
                  : plan1 ? <span className="absolute left-1/2 w-5.5 -translate-x-1/2 rounded border-[1.5px] border-dashed border-suave" style={{ top: y(plan1.desde), height: `calc(${y(plan1.hasta)} - ${y(plan1.desde)})` }} />
                    : !futura && <span className="absolute top-1/2 left-1/2 grid size-8 -translate-1/2 place-items-center rounded-full border border-dashed border-suave/60 bg-panel text-suave">+</span>}
              </span>
              <span className={`mt-1.5 block text-[0.7rem] leading-4 whitespace-nowrap sm:text-xs first-letter:uppercase ${f === hoy ? 'font-bold text-acento' : 'text-suave'}`}>{nombreDia(f, { weekday: 'short' }).replace('.', '')} {Number(f.slice(8))}</span>
              <span className={`block min-h-8 text-xs leading-4 tabular-nums ${llega ? 'font-bold' : ''}`}>{d ? <>{Math.floor(d / 60)}:{String(d % 60).padStart(2, '0')}{llega && <span className="text-[#3fc380]"> ✓</span>}</> : plan1 ? <span className="text-suave">plan</span> : ''}</span>
            </button>
          )
        })}
      </div>
    </>
  )
}
