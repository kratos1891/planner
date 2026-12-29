import { puestoDe, repeticionDe, textoCual, textoPlan, type Repeticion } from './datos'

type Modo = 'no' | 'semana' | 'mes' | 'año' | 'dias'
type Cual = 'numero' | 'puesto' | 'ultimo' | 'cierre'
export type Repite = { modo: Modo; cada: number; dias: number[]; cual: Cual; hasta: string }

const modos: [Modo, string][] = [['no', 'No'], ['semana', 'Por semana'], ['mes', 'Por mes'], ['año', 'Por año'], ['dias', 'Cada tantos días']]
const unidades = { semana: ['semana', 'semanas', 52], mes: ['mes', 'meses', 120], año: ['año', 'años', 20], dias: ['día', 'días', 366] } as const
const semana = [[1, 'L', 'lunes'], [2, 'M', 'martes'], [3, 'X', 'miércoles'], [4, 'J', 'jueves'], [5, 'V', 'viernes'], [6, 'S', 'sábado'], [0, 'D', 'domingo']] as const

/** Lo guardado, separado en lo que se elige en la pantalla. */
export function separar(de: Repeticion & { hasta?: string } = {}, fecha = ''): Repite {
  const r = repeticionDe(de, fecha), meses = r.cadaMeses ?? 0, años = meses && meses % 12 === 0
  return {
    modo: r.dias ? 'semana' : r.cadaDias ? 'dias' : años ? 'año' : meses ? 'mes' : 'no',
    cada: r.cadaSemanas ?? r.cadaDias ?? (años ? meses / 12 : meses || 1),
    dias: r.dias ?? [],
    cual: r.puesto ? r.puesto < 0 ? 'ultimo' : 'puesto' : r.delMes === 31 ? 'cierre' : 'numero',
    hasta: de.hasta ?? '',
  }
}

/** Las maneras de nombrar esa fecha dentro del mes. `numero`: el día 31 elegido antes, si este mes es más corto. */
function maneras({ modo }: Repite, fecha: string, numero: number): [Cual, Repeticion][] {
  const n = Number(fecha.slice(8)), { puesto, ultimo, cierra } = puestoDe(fecha)
  return [
    ['numero', numero > n ? { delMes: numero } : {}],
    ...(puesto > 0 ? [['puesto', { puesto }] as [Cual, Repeticion]] : []),
    ...(ultimo ? [['ultimo', { puesto: -1 }] as [Cual, Repeticion]] : []),
    ...(cierra && modo === 'mes' && Math.max(n, numero) < 31 ? [['cierre', { delMes: 31 }] as [Cual, Repeticion]] : []),
  ]
}
function elegida(v: Repite, fecha: string, numero: number) {
  const m = maneras(v, fecha, numero), de = (c: Cual) => m.find(x => x[0] === c)
  // Al cambiar el día puede dejar de ser el último martes, pero sigue siendo algún martes
  return de(v.cual) ?? (v.cual === 'ultimo' ? de('puesto') : v.cual === 'puesto' ? de('ultimo') : undefined) ?? m[0]
}

export function juntar(v: Repite, fecha: string, numero = 0): Repeticion & { hasta?: string } {
  if (v.modo === 'no') return {}
  const cada = Math.min(unidades[v.modo][2], Math.max(1, Math.floor(v.cada) || 1)), hasta = v.hasta || undefined
  if (v.modo === 'semana') return { ...repeticionDe({ dias: v.dias, cadaSemanas: cada }), hasta }
  if (v.modo === 'dias') return { cadaDias: cada, hasta }
  return { cadaMeses: v.modo === 'año' ? cada * 12 : cada, ...elegida(v, fecha, numero)[1], hasta }
}

type Props = { valor: Repite; elegir: (v: Repite) => void; fecha: string; hoy: string; numero: number }

export default function Repetir({ valor, elegir, fecha, hoy, numero }: Props) {
  const { modo, cada, dias, hasta } = valor
  const poner = (x: Partial<Repite>) => elegir({ ...valor, ...x })
  const chip = (activo: boolean) => `rounded-full border px-3 py-1.5 text-sm transition-colors ${activo ? 'border-acento bg-acento/15 font-bold' : 'border-linea text-suave hover:border-suave'}`
  const cual = elegida(valor, fecha, numero)[0]
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-suave">Se repite</legend>
      <div className="flex flex-wrap gap-2">
        {modos.map(([m, nombre]) => (
          <button key={m} type="button" aria-pressed={modo === m} className={chip(modo === m)}
            onClick={() => m !== modo && poner({ modo: m, cada: m === 'dias' ? 2 : 1, dias: dias.length ? dias : [new Date(`${fecha}T12:00`).getDay()] })}>{nombre}</button>
        ))}
      </div>
      {modo !== 'no' && (
        <div className="entra mt-3 space-y-3 rounded-2xl border border-linea p-3">
          <p className="text-sm font-medium first-letter:uppercase" aria-live="polite">{textoPlan({ ...juntar(valor, fecha, numero), fecha }, hoy)}</p>
          {modo === 'semana' && (
            <div className="flex justify-between gap-1">
              {semana.map(([n, letra, nombre]) => (
                // Queda siempre al menos uno: para que no se repita está "No"
                <button key={n} type="button" aria-label={nombre} aria-pressed={dias.includes(n)}
                  onClick={() => poner({ dias: !dias.includes(n) ? [...dias, n] : dias.length > 1 ? dias.filter(x => x !== n) : dias })}
                  className={`size-10 rounded-full border font-bold transition-colors ${dias.includes(n) ? 'border-acento bg-acento text-fondo' : 'border-linea text-suave'}`}>
                  {letra}
                </button>
              ))}
            </div>
          )}
          <label className="flex items-center gap-2.5 text-sm">Cada
            <input type="number" inputMode="numeric" min="1" max={unidades[modo][2]} required value={cada || ''} onChange={e => poner({ cada: Number(e.target.value) })} aria-label={`Cada cuántos ${unidades[modo][1]}`} className="campo w-20 py-2 text-center" />
            {unidades[modo][cada === 1 ? 0 : 1]}
          </label>
          {(modo === 'mes' || modo === 'año') && (
            <div className="flex flex-wrap gap-2">
              {maneras(valor, fecha, numero).map(([c, r]) => (
                <button key={c} type="button" aria-pressed={cual === c} onClick={() => poner({ cual: c })} className={chip(cual === c)}>
                  {textoCual({ ...r, cadaMeses: modo === 'año' ? 12 : 1 }, fecha).replace(/^./, l => l.toUpperCase())}
                </button>
              ))}
            </div>
          )}
          <label className="block text-sm text-suave">Hasta (vacío: no termina)
            <input type="date" min={fecha} value={hasta} onChange={e => poner({ hasta: e.target.value })} className="campo mt-1 text-texto" />
          </label>
        </div>
      )}
    </fieldset>
  )
}
