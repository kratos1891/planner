import { useState, type ReactNode } from 'react'
import { anotarCompras, comidaDe, comidaQueViene, comidasDel, copiarSemana, cuantasComidas, faltaComprar, momentosDe, proponer, vaciarSemana, type Momento, type Plato } from './comidas'
import { clave, nombreDia, semanaDe, sumarDias, type Planner } from './datos'
import { ComoComo, HojaSalud, MiObjetivo } from './DatosSalud'
import ElegirComida, { EditarMomentos, EditarPlato } from './ElegirComida'
import Importar from './Importar'
import Lista from './Lista'
import { compras } from './listas'
import { estilos, objetivoDe, objetivos, saludDe } from './salud'
import { useGroq, useAjustesDeVoz } from './voz'
import { useMovil } from './useMovil'

type Props = { plan: Planner; ahora: Date; titulo: string; cambiar: (f: (p: Planner) => Planner, aviso?: string) => void; consejos: ReactNode }

/** El apartado Comidas: la semana, las compras y tus platos. */
export default function Comidas({ plan, ahora, titulo, cambiar, consejos }: Props) {
  const hoy = clave(ahora), movil = useMovil()
  const [ancla, setAncla] = useState(hoy)
  const [dia, setDia] = useState(hoy)
  const [elige, setElige] = useState<{ fecha: string; momento: Momento }>()
  const [plato, setPlato] = useState<Plato | 'nuevo'>()
  const [horarios, setHorarios] = useState(false)
  const [comoComo, setComoComo] = useState(false)
  const [cargando, setCargando] = useState<'archivo' | 'ideas'>()
  const salud = saludDe(plan), objetivo = objetivoDe(plan, hoy), { groq } = useAjustesDeVoz(), conIdeas = useGroq() === 'listo' && groq
  const semana = semanaDe(ancla), momentos = momentosDe(plan), estaSemana = semana.includes(hoy)
  const quedan = semana.filter(f => f >= hoy), faltan = faltaComprar(plan, quedan), antes = semanaDe(sumarDias(ancla, -7))
  const libres = quedan.length * momentos.length - cuantasComidas(plan, quedan), puestas = cuantasComidas(plan, semana)
  const viene = estaSemana ? comidaQueViene(plan, hoy, ahora.toTimeString().slice(0, 5)) : undefined
  const corta = (f: string) => nombreDia(f, { day: 'numeric', month: 'short' })
  const mover = (n: number) => { const a = sumarDias(ancla, n); setAncla(a); setDia(semanaDe(a).includes(hoy) ? hoy : semanaDe(a)[0]) }
  const flecha = 'grid size-11 place-items-center text-2xl text-suave hover:text-texto', chico = 'boton px-3 py-1.5 text-sm'
  const nombreCorto = (f: string) => nombreDia(f, { weekday: 'short' }).replace('.', '')

  return (
    <>
      <div className="flex items-center">
        <div className="mr-auto min-w-0"><h1 className="truncate text-2xl font-bold tracking-tight">{titulo}</h1><p className="mt-0.5 text-sm text-suave">{estaSemana ? 'Esta semana · ' : ''}{corta(semana[0])} - {corta(semana[6])}</p></div>
        <button aria-label="Semana anterior" onClick={() => mover(-7)} className={flecha}>‹</button>
        {!estaSemana && <button onClick={() => { setAncla(hoy); setDia(hoy) }} className={chico}>Hoy</button>}
        <button aria-label="Semana siguiente" onClick={() => mover(7)} className={flecha}>›</button>
      </div>

      <button data-guia="estilo-comidas" onClick={() => setComoComo(true)} className="tarjeta mt-4 flex w-full items-center gap-3 py-3 text-left hover:border-acento">
        <span aria-hidden="true" className="text-xl">🍽️</span>
        <span className="min-w-0 flex-1">{salud.estilo || salud.evita?.length || objetivo ? <><b>{salud.estilo ? estilos[salud.estilo].nombre : 'De todo'}</b>{objetivo && <span className="text-suave"> · {objetivos[objetivo].nombre}</span>}<span className="block text-sm text-suave">Las ideas y las propuestas salen de acá</span></> : <><b>¿Cómo te gusta comer?</b><span className="block text-sm text-suave">Elegí un estilo y lo que no comés, y las ideas se adaptan</span></>}</span>
        <span className="shrink-0 text-sm font-bold text-acento">Cambiar</span>
      </button>

      <div className="mt-4 space-y-4">
        <section data-guia="comidas-semana" className="tarjeta">
          {movil ? (
            <>
              <div role="group" aria-label="Día" className="grid grid-cols-7 gap-1">
                {semana.map(f => {
                  const n = comidasDel(plan, f).filter(m => m.comida).length
                  return <button key={f} aria-pressed={dia === f} aria-label={`${nombreDia(f)}, ${n} de ${momentos.length} comidas`} onClick={() => setDia(f)} className="elegible px-0 py-1.5 text-center text-xs"><span className={`block first-letter:uppercase ${f === hoy ? 'text-acento' : ''}`}>{nombreCorto(f)}</span><b className="block text-base">{Number(f.slice(8))}</b><span aria-hidden="true" className={`mx-auto mt-0.5 block size-1.5 rounded-full ${n === momentos.length ? 'bg-marca' : n ? 'bg-suave' : ''}`} /></button>
                })}
              </div>
              <ul className="mt-2 divide-y divide-linea">
                {comidasDel(plan, dia).map(m => (
                  <li key={m.id}><button onClick={() => setElige({ fecha: dia, momento: m })} className="flex w-full items-center gap-3 py-3 text-left">
                    <span className="w-22 shrink-0 text-sm text-suave">{m.nombre}{m.hora && <span className="block text-xs tabular-nums">{m.hora}</span>}</span>
                    {m.comida ? <span className="min-w-0 flex-1 break-words">{m.comida.texto}</span> : <span className="flex-1 text-suave">+ Agregar</span>}
                  </button></li>
                ))}
              </ul>
            </>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-3xl table-fixed border-separate border-spacing-1.5">
                <colgroup><col className="w-22" />{semana.map(f => <col key={f} />)}</colgroup>
                <thead><tr><td />{semana.map(f => <th key={f} scope="col" aria-label={nombreDia(f)} className={`pb-1 text-sm font-medium first-letter:uppercase ${f === hoy ? 'text-acento' : 'text-suave'}`}>{nombreCorto(f)} {Number(f.slice(8))}</th>)}</tr></thead>
                <tbody>
                  {momentos.map(m => (
                    <tr key={m.id}>
                      <th scope="row" className="pr-1 text-left align-top text-sm font-medium"><span className="block pt-2 break-words">{m.nombre}</span>{m.hora && <span className="text-xs font-normal text-suave tabular-nums">{m.hora}</span>}</th>
                      {semana.map(f => {
                        const c = comidaDe(plan, f, m.id), ya = f === hoy && viene?.id === m.id
                        return <td key={f} className="h-18 p-0 align-top"><button onClick={() => setElige({ fecha: f, momento: m })} aria-label={`${m.nombre} del ${nombreDia(f)}: ${c?.texto ?? 'sin nada'}`}
                          className={`group flex size-full min-h-18 rounded-xl border p-2 text-left text-sm leading-5 hover:border-acento ${ya ? 'border-acento' : c ? 'border-linea' : 'border-dashed border-linea'} ${c ? 'bg-ficha' : 'items-center justify-center text-suave'} ${f < hoy ? 'opacity-60' : ''}`}>{c ? <span className="line-clamp-3 break-words">{c.texto}</span> : <span aria-hidden="true" className="text-lg opacity-50 group-hover:opacity-100">+</span>}</button></td>
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2 border-t border-linea pt-3">
            {libres > 0 && <button onClick={() => cambiar(p => proponer(p, quedan), 'Lista la propuesta. Cambiá lo que no te guste')} className="boton-fuerte px-3 py-1.5 text-sm">✨ Proponeme lo que falta</button>}
            {libres > 0 && cuantasComidas(plan, antes) > 0 && <button onClick={() => cambiar(p => copiarSemana(p, antes, semana), 'Copiado de la semana pasada')} className={chico}>Repetir la semana pasada</button>}
            <button onClick={() => setHorarios(true)} className={chico}>Comidas y horarios</button>
            {puestas > 0 && <button onClick={() => cambiar(p => vaciarSemana(p, semana), 'Semana vacía')} className="ml-auto px-2 py-1.5 text-sm text-suave hover:text-texto">Vaciar la semana</button>}
          </div>
        </section>

        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          <section data-guia="compras" className="tarjeta">
            <h2 className="font-bold">Compras</h2>
            {faltan.length > 0 && <button onClick={() => cambiar(p => anotarCompras(p, faltan), 'Sumado a las compras')} className="boton mt-2 w-full px-3 py-2 text-left text-sm">🛒 Sumar lo que llevan las comidas de esta semana ({faltan.length})</button>}
            <Lista plan={plan} lista={compras} nombre="las compras" ejemplo="Leche, pan, huevos" cambiar={cambiar} />
          </section>
          <section data-guia="platos" className="tarjeta">
            <div className="flex flex-wrap items-center gap-2"><h2 className="mr-auto font-bold">Tus platos</h2><button data-guia="importar-comidas" onClick={() => setCargando('archivo')} className={chico}>📎 Cargar</button><button onClick={() => setPlato('nuevo')} className={chico}>+ Plato</button></div>
            <p className="mt-1 text-sm text-suave">{plan.platos.length ? 'Son los primeros que te propone.' : 'Guardá lo que hacés siempre, con lo que lleva: aparece primero al elegir y se suma solo a las compras.'}</p>
            {conIdeas && <button onClick={() => setCargando('ideas')} className="boton mt-2 w-full px-3 py-2 text-left text-sm">✨ Pedir ideas a mi medida</button>}
            <ul className="mt-1 divide-y divide-linea">
              {[...plan.platos].sort((a, b) => a.nombre.localeCompare(b.nombre)).map(x => <li key={x.id}><button onClick={() => setPlato(x)} className="w-full py-2 text-left"><span className="block break-words">{x.nombre}</span>{x.ingredientes && <span className="block truncate text-sm text-suave">{x.ingredientes.join(', ')}</span>}</button></li>)}
            </ul>
          </section>
          <div className="md:max-xl:col-span-2">{consejos}</div>
        </div>
      </div>
      {elige && <ElegirComida key={`${elige.fecha}${elige.momento.id}`} plan={plan} {...elige} cambiar={cambiar} cerrar={() => setElige(undefined)} />}
      {plato && <EditarPlato plan={plan} plato={plato === 'nuevo' ? undefined : plato} cambiar={cambiar} cerrar={() => setPlato(undefined)} />}
      {cargando && <Importar plan={plan} que="platos" hoy={hoy} semana={semana} ideas={cargando === 'ideas'} cambiar={cambiar} cerrar={() => setCargando(undefined)} />}
      {comoComo && <HojaSalud titulo="Cómo como" cerrar={() => setComoComo(false)}><MiObjetivo plan={plan} hoy={hoy} cambiar={cambiar} /><ComoComo plan={plan} cambiar={cambiar} /></HojaSalud>}
      {horarios && <EditarMomentos plan={plan} cambiar={cambiar} cerrar={() => setHorarios(false)} />}
    </>
  )
}
