import Fila from './Fila'
import { bandeja, hacerHoy, nombreDia, pasar, sumarDias, type Ocurrencia, type Planner } from './datos'

type Props = {
  plan: Planner
  hoy: string
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  nueva: () => void
  abrir: (o: Ocurrencia) => void
}

export default function Bandeja({ plan, hoy, cambiar, nueva, abrir }: Props) {
  const lista = bandeja(plan)
  const mañana = sumarDias(hoy, 1)
  const chico = 'boton px-3 py-2 text-sm'
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Bandeja</h1>
      <p className="mt-1 text-suave">Lo que querés hacer pero todavía no tiene día.</p>
      {lista.length === 0 && (
        <div className="mt-8 rounded-3xl border border-dashed border-linea p-8 text-center">
          <p className="text-lg font-bold">No hay nada esperando</p>
          <p className="mt-1 text-suave">Anotá algo apenas se te ocurra y dale un día después.</p>
          <button onClick={nueva} className="boton-fuerte mt-5">Anotar algo</button>
        </div>
      )}
      <ul className="mt-6 space-y-5">
        {lista.map(o => (
          <li key={o.actividad.id} className="entra">
            <div className="flex">
              <Fila o={o} categorias={plan.categorias} abrir={() => abrir(o)}
                alternar={() => cambiar(p => hacerHoy(p, o, hoy), 'Hecha. Quedó en el día de hoy')} />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button className={chico} onClick={() => cambiar(p => pasar(p, o, hoy), 'Pasada a hoy')}>Hoy</button>
              <button className={chico} onClick={() => cambiar(p => pasar(p, o, mañana), 'Pasada a mañana')}>Mañana</button>
              <label className={`${chico} relative cursor-pointer focus-within:border-acento`}>Elegir día
                <input type="date" aria-label={`Elegir día para ${o.titulo}`} className="absolute inset-0 cursor-pointer opacity-0"
                  onClick={e => { try { e.currentTarget.showPicker() } catch { /* ya se abre solo */ } }}
                  onChange={e => {
                    const f = e.target.value
                    if (f >= '2000') cambiar(p => pasar(p, o, f), `Pasada al ${nombreDia(f)}`)
                  }} />
              </label>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
