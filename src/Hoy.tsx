import { useState, type FormEvent, type ReactNode } from 'react'
import BloquesDeHoy from './BloquesDeHoy'
import Costado, { textoRacha } from './Costado'
import Pregunta from './Pregunta'
import Tarjeta, { Agenda } from './Tarjeta'
import { Microfono, type Vista } from './Navegacion'
import { useClima } from './clima'
import { festejar } from './movimiento'
import { alternar, clave, delDia, marcar, nombreDia, numeroDeSemana, numeros, pasar, sinResolver, sumarDias, type Ocurrencia, type Planner } from './datos'

type Props = {
  plan: Planner
  ahora: Date
  nombre: string
  avatar: ReactNode
  ir: (v: Vista) => void
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  nueva: (fecha?: string, hora?: string) => void
  abrir: (o: Ocurrencia) => void
  enfocar: (o: Ocurrencia) => void
  preguntar: (texto: string) => void
  hablar: () => void
}

export default function Hoy({ plan, ahora, nombre, avatar, ir, cambiar, nueva, abrir, enfocar, preguntar, hablar }: Props) {
  const [cerrando, setCerrando] = useState(false)
  const { clima, activar } = useClima()
  const hoy = clave(ahora)
  const lista = delDia(plan, hoy)
  const pendientes = lista.filter(o => !o.estado)
  const hechas = lista.filter(o => o.estado === 'hecha').length
  const importantes = pendientes.filter(o => o.prioridad === 'alta').length
  const porciento = lista.length ? Math.round((hechas / lista.length) * 100) : 0
  const atrasadas = sinResolver(plan, hoy)
  const { racha } = numeros(plan, hoy)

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


  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const campo = e.currentTarget.elements.namedItem('pregunta') as HTMLInputElement
    if (!campo.value.trim()) return
    preguntar(campo.value.trim())
    campo.value = ''
  }
  const dato = 'flex shrink-0 items-center gap-2 rounded-lg border border-linea bg-panel px-3 py-1.5 text-sm'

  return (
    <div className="mx-auto max-w-[100rem]">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-1 items-center gap-4 md:min-w-96">
          <button onClick={() => ir('perfil')} aria-label="Ver tu perfil" className="shrink-0 rounded-full">{avatar}</button>
          <div className="min-w-0">
            <p className="text-sm break-words text-suave">{saludo}{nombre && `, ${nombre}`}</p>
            <h1 className="text-2xl leading-tight font-bold tracking-tight first-letter:uppercase">{nombreDia(hoy)}</h1>
            <p className="text-sm text-suave">
              {clima ? `${clima.icono} ${clima.texto} · ${clima.grados}°C · ` : activar && <><button onClick={activar} className="underline underline-offset-4 hover:text-texto">Ver el clima</button> · </>}
              Semana {numeroDeSemana(hoy)}
            </p>
          </div>
        </div>
        <ul aria-label="Resumen de hoy" className="-mx-4 flex max-w-[100vw] gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          <li className={dato}><Agenda />{lista.length} {lista.length === 1 ? 'tarea' : 'tareas'} hoy</li>
          <li className={dato} title="Pendientes de alta prioridad"><span aria-hidden="true">⚡</span>{importantes} de enfoque</li>
          <li className={dato}><span aria-hidden="true" className="text-[#3fb57b]">✓</span>{porciento}% completado</li>
          <li className={dato}><span aria-hidden="true">🔥</span>{textoRacha(racha)}</li>
        </ul>
      </header>
      {(completo || plan.perfil.frase) && (
        <p key={String(completo)} className={`entra mt-3 break-words ${completo ? 'font-bold text-acento' : 'text-suave'}`}>
          {completo ? 'Día completo. ¡Bien ahí!' : plan.perfil.frase}
        </p>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-2 xl:h-[max(35rem,calc(100dvh-8.2rem))] xl:grid-cols-[1.55fr_1.57fr_1fr]">
        <section className="tarjeta flex min-h-0 flex-col">
          <h2 className="font-bold">Tu Día (Hoy)</h2>
          <p className="text-xs text-suave">Primero lo que tiene hora, después lo que puedas</p>
          <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-linea bg-ficha px-3 py-1.5 text-sm font-medium">
            <Agenda />Hoy ({lista.length})
            <span role="img" aria-label={`${hechas} de ${lista.length} completadas`} className="ml-auto h-1.5 w-30 overflow-hidden rounded-full bg-linea">
              <span className="degrade block h-full rounded-full transition-[width] duration-500" style={{ width: `${porciento}%` }} />
            </span>
          </div>
          <div className="-mr-2 mt-2 min-h-0 flex-1 pr-2 xl:overflow-y-auto">
            {atrasadas.length > 0 && (
              <section className="entra mb-2.5 rounded-xl bg-acento/10 p-3">
                <h3 className="font-bold">¿Qué hacemos con lo que quedó?</h3>
                {preguntas(atrasadas, hoy)}
              </section>
            )}
            {lista.length === 0 && (
              <div className="rounded-xl border border-linea bg-ficha p-6 text-center">
                <p className="font-bold">No tenés nada para hoy</p>
                <p className="mt-1 text-sm text-suave">Agregá lo que quieras hacer, con o sin hora.</p>
              </div>
            )}
            <ul className="space-y-2">
              {lista.map((o, i) => (
                <li key={o.actividad.id} className="entra" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                  <Tarjeta o={o} categorias={plan.categorias} alternar={() => completar(o)} abrir={() => abrir(o)} enfocar={() => enfocar(o)} />
                </li>
              ))}
            </ul>
            {lista.length > 0 && (
              <>
                <button onClick={() => setCerrando(!cerrando)} aria-expanded={cerrando} className="mt-3 w-full py-1.5 text-sm text-suave hover:text-texto">Cerrar el día</button>
                {cerrando && (
                  <div className="entra mt-1 rounded-xl bg-acento/10 p-3">
                    <p className="font-bold">
                      Completaste {hechas} de {lista.length}. {pendientes.length ? '¿Qué hacemos con el resto?' : 'No queda nada por decidir.'}
                    </p>
                    {preguntas(pendientes, sumarDias(hoy, 1))}
                  </div>
                )}
              </>
            )}
          </div>
          <button onClick={() => nueva()} className="mt-3 flex items-center gap-3 rounded-xl border border-dashed border-suave/50 bg-ficha px-3 py-2.5 text-left text-sm text-suave hover:border-acento hover:text-texto">
            <span aria-hidden="true" className="text-lg leading-none">+</span><span>Agregar actividad rápido…<span className="max-md:hidden"> (Presioná N)</span></span>
          </button>
        </section>

        <section className="tarjeta flex min-h-0 flex-col">
          <h2 className="font-bold">Bloques de Tiempo & Horario</h2>
          <p className="text-xs text-suave">Tocá un hueco para ocuparlo</p>
          <BloquesDeHoy plan={plan} hoy={hoy} ahora={ahora} nueva={nueva} abrir={abrir} />
        </section>

        <div className="flex min-h-0 flex-col gap-4 lg:col-span-2 lg:grid lg:grid-cols-2 xl:col-span-1 xl:flex">
          <div className="contents xl:-mr-2 xl:flex xl:min-h-0 xl:flex-1 xl:flex-col xl:gap-3 xl:overflow-y-auto xl:pr-2">
            <Costado plan={plan} hoy={hoy} racha={racha} cambiar={cambiar} abrir={abrir} verBandeja={() => ir('bandeja')} anotar={() => nueva('')} />
          </div>
          <form onSubmit={enviar} className="pregunta flex shrink-0 items-center gap-2 self-end rounded-full pl-4 max-md:hidden md:w-full xl:self-auto">
            <svg viewBox="0 0 24 24" className="size-4.5 shrink-0 text-suave" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11.5a7.500 7.500 0 0 1-11 6.700L4 19.500l1.400-4.500A7.500 7.500 0 1 1 20 11.500z" /><path d="M9 11.500h.01M12.500 11.500h.01M16 11.500h.01" /></svg>
            <input name="pregunta" aria-label="Preguntar a Planner AI" placeholder="Preguntar a Planner AI…" autoComplete="off" maxLength={300} className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none" />
            <button type="button" onClick={hablar} aria-label="Preguntar con la voz" className="grid size-10 place-items-center rounded-full text-suave hover:text-acento"><Microfono /></button>
          </form>
        </div>
      </div>
    </div>
  )
}
