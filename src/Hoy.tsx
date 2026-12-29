import { Fragment, useState } from 'react'
import Fila from './Fila'
import Pregunta from './Pregunta'
import { alternar, clave, delDia, marcar, nombreDia, pasar, sinResolver, sumarDias, type Ocurrencia, type Planner } from './datos'

type Props = {
  plan: Planner
  ahora: Date
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  nueva: () => void
  abrir: (o: Ocurrencia) => void
  enfocar: (o: Ocurrencia) => void
}

export default function Hoy({ plan, ahora, cambiar, nueva, abrir, enfocar }: Props) {
  const [cerrando, setCerrando] = useState(false)
  const hoy = clave(ahora)
  const reloj = ahora.toTimeString().slice(0, 5)
  const lista = delDia(plan, hoy)
  const conHora = lista.filter(o => o.hora)
  const flexibles = lista.filter(o => !o.hora)
  const pendientes = lista.filter(o => !o.estado)
  const hechas = lista.filter(o => o.estado === 'hecha').length
  const atrasadas = sinResolver(plan, hoy)
  const posicion = conHora.filter(o => o.hora! <= reloj).length

  const preguntas = (os: Ocurrencia[], destino: string) => (
    <>
      <ul className="mt-3 space-y-2">
        {os.map(o => (
          <Pregunta key={`${o.actividad.id}|${o.fecha}`} o={o} plan={plan} hoy={hoy} destino={destino}
            pasar={hora => cambiar(p => pasar(p, o, destino, hora), `Pasada a ${destino === hoy ? 'hoy' : 'mañana'}`)}
            dejar={() => cambiar(p => marcar(p, o, 'sin-hacer'), 'Quedó sin hacer')} />
        ))}
      </ul>
      {os.length > 1 && (
        <button className="mt-3 text-sm text-suave underline underline-offset-4"
          onClick={() => cambiar(p => os.reduce((q, o) => marcar(q, o, 'sin-hacer'), p), `${os.length} quedaron sin hacer`)}>
          Dejar todo sin hacer
        </button>
      )}
    </>
  )

  const fila = (o: Ocurrencia) => (
    <Fila o={o} categorias={plan.categorias} alternar={() => cambiar(p => alternar(p, o))}
      abrir={() => abrir(o)} enfocar={() => enfocar(o)} />
  )
  const lineaAhora = (
    <li aria-label={`Ahora, ${reloj}`} className="flex items-center gap-3 text-sm font-bold text-acento">
      <span className="w-11 tabular-nums">{reloj}</span><span className="h-0.5 flex-1 rounded bg-acento" />
    </li>
  )

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight first-letter:uppercase">{nombreDia(hoy)}</h1>
      {lista.length > 0 && (
        <>
          <p className="mt-1 text-suave">{hechas} de {lista.length} {lista.length === 1 ? 'completada' : 'completadas'}</p>
          <progress aria-label="Completadas hoy" value={hechas} max={lista.length} className="mt-3 h-1.5 w-full" />
        </>
      )}

      {atrasadas.length > 0 && (
        <section className="entra mt-6 rounded-3xl bg-acento/10 p-4">
          <h2 className="font-bold">¿Qué hacemos con lo que quedó?</h2>
          {preguntas(atrasadas, hoy)}
        </section>
      )}

      {lista.length === 0 && (
        <div className="mt-8 rounded-3xl border border-dashed border-linea p-8 text-center">
          <p className="text-lg font-bold">No tenés nada para hoy</p>
          <p className="mt-1 text-suave">Agregá lo que quieras hacer, con o sin hora.</p>
          <button onClick={nueva} className="boton-fuerte mt-5">Agregar actividad</button>
        </div>
      )}

      {conHora.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-bold">Con horario</h2>
          <ul className="space-y-2.5">
            {conHora.map((o, i) => (
              <Fragment key={o.actividad.id}>
                {i === posicion && lineaAhora}
                <li className="flex items-start gap-3">
                  <span className="w-11 pt-4.5 text-sm tabular-nums text-suave">{o.hora}</span>
                  {fila(o)}
                </li>
              </Fragment>
            ))}
            {posicion === conHora.length && lineaAhora}
          </ul>
        </section>
      )}

      {flexibles.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-bold">Cuando puedas</h2>
          <ul className="space-y-2.5">{flexibles.map(o => <li key={o.actividad.id} className="flex">{fila(o)}</li>)}</ul>
        </section>
      )}

      {lista.length > 0 && (
        <section className="mt-8">
          <button onClick={() => setCerrando(!cerrando)} aria-expanded={cerrando} className="boton w-full">Cerrar el día</button>
          {cerrando && (
            <div className="entra mt-3 rounded-3xl bg-acento/10 p-4">
              <p className="font-bold">
                Completaste {hechas} de {lista.length}. {pendientes.length ? '¿Qué hacemos con el resto?' : 'No queda nada por decidir.'}
              </p>
              {preguntas(pendientes, sumarDias(hoy, 1))}
            </div>
          )}
        </section>
      )}
    </>
  )
}
