import { useState, type ReactNode } from 'react'
import { menuDe } from './apartados'
import { comidaQueViene, comidasDel } from './comidas'
import { consejoDeHoy } from './consejos'
import { UnConsejo } from './Consejos'
import { clave, sumarDias, type Pantalla, type Planner } from './datos'
import { useEnCurso } from './enCurso'
import { diasEntrenados, proximoEntreno, type Rutina } from './gimnasio'
import { Toca } from './Gimnasio'
import { IconoApartado } from './iconos'
import { Ahora, AnotarNoche } from './Noche'
import { Avance } from './Propio'
import { enElDia } from './propios'
import { sigueDe, delCuerpo } from './salud'
import { UnaMedida } from './Salud'

type Props = { plan: Planner; ahora: Date; cambiar: (f: (p: Planner) => Planner, aviso?: string) => void; ir: (v: Pantalla) => void; entrenar: (r?: Rutina) => void }

/** En Hoy, lo del día de cada apartado que se use: sueño, gimnasio, comidas y los propios. */
export default function TambienHoy({ plan, ahora, cambiar, ir, entrenar }: Props) {
  const [anotando, setAnotando] = useState<string>()
  const hoy = clave(ahora), enCurso = useEnCurso(), consejo = consejoDeHoy(plan, ahora)
  const ven = menuDe(plan).filter(a => !a.sinHoy), propios = new Map(enElDia(plan).map(x => [x.a.id, x.fichas]))
  const comidas = comidasDel(plan, hoy), viene = comidaQueViene(plan, hoy, ahora.toTimeString().slice(0, 5))
  const filas = ven.flatMap((a): { a: typeof a; que: ReactNode }[] => {
    if (a.id === 'sueño') return [{ a, que: <Ahora plan={plan} ahora={ahora} cambiar={cambiar} anotar={setAnotando} /> }]
    // Los que todavía no se usan no ocupan lugar
    if (a.id === 'gimnasio' && (enCurso || proximoEntreno(plan, hoy) || diasEntrenados(plan, [hoy]).length)) return [{ a, que: <Toca plan={plan} hoy={hoy} entrenar={entrenar} enCurso={enCurso} /> }]
    if (a.id === 'comidas' && comidas.some(m => m.comida)) return [{ a, que: <ul className="space-y-0.5 text-sm">{comidas.filter(m => m.comida).map(m => <li key={m.id} className={m.id === viene?.id ? 'font-medium' : 'text-suave'}><span className="text-suave">{m.nombre}: </span>{m.comida!.texto}</li>)}</ul> }]
    // Salud aparece cuando se empezó a usar: lo de todos los días, sin lo del cuerpo
    if (a.id === 'salud' && Object.keys(plan.medidas).some(f => f >= sumarDias(hoy, -14))) {
      const van = sigueDe(plan).filter(m => !delCuerpo.includes(m)).slice(0, 3)
      if (van.length) return [{ a, que: <div className="space-y-2.5">{van.map(m => <UnaMedida key={m} plan={plan} m={m} fecha={hoy} cambiar={cambiar} />)}</div> }]
    }
    const fichas = propios.get(a.id)
    return fichas ? [{ a, que: <div className="space-y-2.5">{fichas.map(f => <Avance key={f.id} chico plan={plan} f={f} hoy={hoy} cambiar={cambiar} />)}</div> }] : []
  })
  if (!filas.length && !consejo) return null
  return (
    <section data-guia="tambien-hoy" className="tarjeta xl:py-3">
      <h2 className="font-bold">También hoy</h2>
      <ul className="mt-1 divide-y divide-linea">
        {filas.map(({ a, que }) => <li key={a.id} className="flex gap-3 py-2.5"><button onClick={() => ir(a.id)} aria-label={`Abrir ${a.nombre}`} title={a.nombre} className="grid size-9 shrink-0 place-items-center rounded-lg bg-ficha text-suave hover:text-acento"><IconoApartado a={a} className="size-5" /></button><div className="min-w-0 flex-1">{que}</div></li>)}
        {consejo && <li className="py-2.5"><UnConsejo c={consejo} hoy={hoy} cambiar={cambiar} /></li>}
      </ul>
      {anotando && <AnotarNoche key={anotando} plan={plan} fecha={anotando} hoy={hoy} cambiar={cambiar} cerrar={() => setAnotando(undefined)} />}
    </section>
  )
}
