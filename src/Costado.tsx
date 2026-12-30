import { tarjetas, type TarjetaDeHoy } from './apartados'
import { Fragment, type ReactNode } from 'react'
import { alternar, bandeja, delDia, habitos, hacerHoy, nombreDia, semanaDe, textoMinutos, type Ocurrencia, type Planner } from './datos'

type Props = {
  soloHabitos?: boolean // en el celular lo demás tiene su propia pantalla
  tambien: ReactNode // lo de los apartados
  plan: Planner
  hoy: string
  racha: number
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  abrir: (o: Ocurrencia) => void
  verBandeja: () => void
  anotar: () => void
}
const titulo = 'font-bold', bajada = 'text-xs text-suave'
const suma = (os: Ocurrencia[]) => os.reduce((n, o) => n + (o.minutos ?? 0), 0)
export const textoRacha = (n: number) => !n ? 'Sin racha todavía' : `Racha de ${n} ${n === 1 ? 'día' : 'días'}`

/** Progreso, bandeja y hábitos, al costado del día. */
export default function Costado({ soloHabitos, tambien, plan, hoy, racha, cambiar, abrir, verBandeja, anotar }: Props) {
  const dia = delDia(plan, hoy), hechas = dia.filter(o => o.estado === 'hecha')
  const porciento = dia.length ? Math.round((hechas.length / dia.length) * 100) : 0
  const semana = semanaDe(hoy).flatMap(f => delDia(plan, f)), hechasSemana = semana.filter(o => o.estado === 'hecha').length
  const tiempo = suma(dia), tiempoHecho = suma(hechas)
  const enEspera = bandeja(plan)
  const rutinas = habitos(plan, hoy)

  const van: Record<TarjetaDeHoy, ReactNode> = {
    horarios: null,
    apartados: tambien,
    progreso: !soloHabitos && (
      <section className="tarjeta xl:py-3">
        <h2 className={titulo}>Progreso diario</h2>
        <p className={bajada}>{dia.length ? 'Lo que completaste hoy' : 'Todavía no hay nada para hoy'}</p>
        <div className="mt-2 flex items-center gap-4">
          <svg viewBox="0 0 64 64" aria-hidden="true" className="size-17 shrink-0 -rotate-90" fill="none" strokeWidth="6" strokeLinecap="round">
            <defs><linearGradient id="tono-progreso"><stop stopColor="#45b5e0" /><stop offset="1" stopColor="#8a5cf0" /></linearGradient></defs>
            <circle cx="32" cy="32" r="28" stroke="var(--color-linea)" />
            {porciento > 0 && <circle cx="32" cy="32" r="28" pathLength="100" stroke="url(#tono-progreso)" className="anillo" strokeDasharray="100" strokeDashoffset={100 - porciento} />}
          </svg>
          <div className="text-sm">
            <p className="text-base font-bold">{porciento}% completado</p>
            <p className="text-suave">{hechas.length} de {dia.length} tareas</p>
            <p className="text-suave">🔥 {textoRacha(racha)}</p>
          </div>
        </div>
        <div className="mt-2.5 space-y-2 border-t border-linea pt-2 text-xs">
          <div>
            <p className="mb-1 flex justify-between"><span>Tiempo de hoy</span><span className="text-suave">{tiempo ? `${textoMinutos(tiempoHecho) || '0 min'} de ${textoMinutos(tiempo)}` : 'Sin duración cargada'}</span></p>
            <Barra partes={[[tiempo ? tiempoHecho / tiempo : 0, 'degrade']]} />
          </div>
          <div>
            <p className="mb-1 flex justify-between"><span>Esta semana</span><span className="text-suave">{hechasSemana} de {semana.length} tareas</span></p>
            <Barra partes={semana.length ? [[(hechasSemana - hechas.length) / semana.length, 'degrade'], [hechas.length / semana.length, 'bg-[#3fae72]']] : []} />
          </div>
        </div>
      </section>
    ),
    bandeja: !soloHabitos && (
      <section className="tarjeta xl:py-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className={titulo}>Bandeja de entrada</h2>
          {enEspera.length > 0 && <button onClick={verBandeja} className="text-xs text-acento hover:underline">Ver todo</button>}
        </div>
        <p className={bajada}>Notas e ideas para después</p>
        <ul className="mt-2 space-y-1.5">
          {enEspera.slice(0, 3).map(o => (
            <li key={o.actividad.id} className="flex items-center rounded-lg border border-linea bg-ficha hover:border-suave">
              <button role="checkbox" aria-checked={false} aria-label={`Completar ${o.titulo}`} className="grid size-9 shrink-0 xl:size-7 place-items-center"
                onClick={() => cambiar(p => hacerHoy(p, o, hoy), 'Hecha. Quedó en el día de hoy')}><span className="size-3.5 rounded-full border-2 border-suave/70" /></button>
              <button onClick={() => abrir(o)} aria-label={`Editar ${o.titulo}`} className="min-w-0 flex-1 truncate py-2 pr-2 text-left text-sm xl:py-1">{o.titulo}</button>
            </li>
          ))}
        </ul>
        {!enEspera.length && <button onClick={anotar} className="w-full rounded-lg border border-dashed border-linea py-2 text-sm text-suave hover:border-suave">+ Anotar una idea</button>}
      </section>
    ),
    habitos: (
      <section data-guia="habitos" className="tarjeta xl:py-3">
        <h2 className={titulo}>Hábitos diarios</h2>
        <p className={bajada}>{rutinas.length ? 'Tus rutinas de esta semana' : 'Lo que cargues con “se repite” aparece acá'}</p>
        {rutinas.length > 0 && (
          <table className="mt-1 w-full table-fixed text-sm">
            <thead><tr className="text-[0.65rem] text-suave"><th className="w-auto"><span className="sr-only">Hábito</span></th>
              {semanaDe(hoy).map((f, i) => <th key={f} className={`w-6 pb-1 ${f === hoy ? 'text-acento' : 'font-normal'}`}><span aria-hidden="true">{'LMXJVSD'[i]}</span><span className="sr-only">{nombreDia(f, { weekday: 'long' })}</span></th>)}</tr></thead>
            <tbody>
              {rutinas.slice(0, 5).map(({ actividad: a, dias }) => (
                <tr key={a.id}>
                  <th scope="row" className="truncate py-0.5 pr-2 text-left align-middle font-normal">{a.titulo}</th>
                  {dias.map(({ fecha, o, enRacha }) => (
                    <td key={fecha} className="py-0.5 text-center align-middle">
                      {o ? (
                        <button role="checkbox" aria-checked={o.estado === 'hecha'} disabled={fecha > hoy} aria-label={`${a.titulo}, ${nombreDia(fecha, { weekday: 'long' })}`} onClick={() => cambiar(p => alternar(p, o))}
                          className={`grid mx-auto size-5 place-items-center rounded text-[0.7rem] font-bold ${o.estado === 'hecha' ? 'bg-[#3fae72]/25 text-[#3fb57b]' : 'bg-linea/80 enabled:hover:bg-suave/40'}`}>{enRacha ? '🔥' : o.estado === 'hecha' ? '✓' : ''}</button>
                      ) : <span className="inline-block size-1 rounded-full bg-linea align-middle" />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    ),
  }
  return <>{tarjetas(plan).filter(t => !t.oculta).map(t => <Fragment key={t.id}>{van[t.id]}</Fragment>)}</>
}

const Barra = ({ partes }: { partes: [number, string][] }) => (
  <div aria-hidden="true" className="flex h-1.5 overflow-hidden rounded-full bg-linea">
    {partes.map(([n, clase]) => <span key={clase} className={`${clase} transition-[width] duration-500`} style={{ width: `${n * 100}%` }} />)}
  </div>
)
