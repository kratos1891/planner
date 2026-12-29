import { Fragment, useState, type ReactNode } from 'react'
import Fila from './Fila'
import Pregunta from './Pregunta'
import { festejar } from './movimiento'
import { alternar, clave, delDia, marcar, nombreDia, pasar, sinResolver, sumarDias, type Ocurrencia, type Planner } from './datos'

type Props = {
  plan: Planner
  ahora: Date
  nombre: string
  avatar: ReactNode
  verPerfil: () => void
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  nueva: () => void
  abrir: (o: Ocurrencia) => void
  enfocar: (o: Ocurrencia) => void
}

export default function Hoy({ plan, ahora, nombre, avatar, verPerfil, cambiar, nueva, abrir, enfocar }: Props) {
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

  const completar = (o: Ocurrencia) => {
    const faltaba = lista.filter(x => x.estado !== 'hecha')
    if (plan.perfil.festejo && faltaba.length === 1 && faltaba[0].actividad.id === o.actividad.id)
      festejar([getComputedStyle(document.documentElement).getPropertyValue('--elegido'), ...plan.categorias.map(c => c.color)])
    cambiar(p => alternar(p, o))
  }
  const completo = lista.length > 0 && hechas === lista.length
  const h = ahora.getHours()
  const saludo = h < 6 || h >= 20 ? 'Buenas noches' : h < 13 ? 'Buenos días' : 'Buenas tardes'

  const fila = (o: Ocurrencia) => (
    <Fila o={o} categorias={plan.categorias} alternar={() => completar(o)}
      abrir={() => abrir(o)} enfocar={() => enfocar(o)} />
  )
  const lineaAhora = (
    <li aria-label={`Ahora, ${reloj}`} className="flex items-center gap-3 text-sm font-bold text-acento">
      <span className="w-11 tabular-nums">{reloj}</span><span className="latir h-0.5 flex-1 rounded bg-acento" />
    </li>
  )

  return (
    <>
      <header className="flex items-center gap-4">
        <button onClick={verPerfil} aria-label="Ver tu perfil" className="rounded-full">{avatar}</button>
        <div className="min-w-0 flex-1">
          <p className="break-words text-suave">{saludo}{nombre && `, ${nombre}`}</p>
          <h1 className="text-2xl font-bold tracking-tight first-letter:uppercase sm:text-3xl">{nombreDia(hoy)}</h1>
        </div>
        {lista.length > 0 && (
          <div role="img" aria-label={`${hechas} de ${lista.length} completadas`} className="relative grid size-16 shrink-0 place-items-center">
            <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" fill="none" strokeWidth="6" strokeLinecap="round">
              <circle cx="32" cy="32" r="28" stroke="var(--color-linea)" />
              {hechas > 0 && <circle cx="32" cy="32" r="28" pathLength="100" stroke="var(--color-acento)" className="anillo"
                strokeDasharray="100" strokeDashoffset={100 - (100 * hechas) / lista.length} />}
            </svg>
            <span className="text-sm font-bold tabular-nums">{hechas}/{lista.length}</span>
          </div>
        )}
      </header>
      {(completo || plan.perfil.frase) && (
        <p key={String(completo)} className={`entra mt-4 break-words ${completo ? 'font-bold text-acento' : 'text-suave'}`}>
          {completo ? 'Día completo. ¡Bien ahí!' : plan.perfil.frase}
        </p>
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
                <li className="entra flex items-start gap-3" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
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
          <ul className="space-y-2.5">{flexibles.map((o, i) => <li key={o.actividad.id} className="entra flex" style={{ animationDelay: `${Math.min(conHora.length + i, 8) * 40}ms` }}>{fila(o)}</li>)}</ul>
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
