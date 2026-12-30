import { useState, type ReactNode } from 'react'
import BloquesDeHoy from './BloquesDeHoy'
import Costado, { textoRacha } from './Costado'
import Pregunta from './Pregunta'
import BarraMovil from './BarraMovil'
import { useMovil } from './useMovil'
import Preguntar from './Preguntar'
import TambienHoy from './TambienHoy'
import Tarjeta from './Tarjeta'
import { verTarjeta } from './apartados'
import type { Rutina } from './gimnasio'
import { TarjetaEvento } from './Evento'
import { juntar } from './eventos'
import { Icono } from './iconos'
import { useClima } from './clima'
import { festejar } from './movimiento'
import { alternar, clave, delDia, marcar, nombreDia, numeroDeSemana, enHora, numeros, pasar, sinResolver, sumarDias, tildar, type Ocurrencia, type Pantalla, type Planner } from './datos'

type Props = {
  plan: Planner
  eventos: Ocurrencia[] // los de Google, de hoy
  ahora: Date
  nombre: string
  avatar: ReactNode
  avatarChico: ReactNode
  verAvisos: () => void
  buscar: () => void
  ayuda: () => void
  novedades: boolean
  verDia: (fecha: string) => void
  ir: (v: Pantalla) => void
  entrenar: (r?: Rutina) => void
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  nueva: (fecha?: string, hora?: string) => void
  abrir: (o: Ocurrencia) => void
  enfocar: (o: Ocurrencia) => void
  preguntar: (texto: string) => void
  hablar: () => void
}

export default function Hoy({ plan, eventos, ahora, nombre, avatar, avatarChico, verAvisos, buscar, ayuda, novedades, verDia, ir, entrenar, cambiar, nueva, abrir, enfocar, preguntar, hablar }: Props) {
  const [cerrando, setCerrando] = useState(false)
  const { clima, activar } = useClima()
  const movil = useMovil()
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

  const dato = 'flex shrink-0 items-center gap-2 rounded-lg border border-linea bg-panel px-3 py-1.5 text-sm'

  const reloj = enHora(h * 60 + ahora.getMinutes())
  const todo = juntar(lista, eventos)
  const proxima = todo.find(o => !o.estado && o.hora && o.hora >= reloj)
  const tuDia = (
    <>
      {atrasadas.length > 0 && (
        <section className="entra mb-2.5 rounded-xl bg-acento/10 p-3">
          <h3 className="font-bold">¿Qué hacemos con lo que quedó?</h3>
          {preguntas(atrasadas, hoy)}
        </section>
      )}
      {todo.length === 0 && (
        <div data-guia="dia-vacio" className="rounded-xl border border-linea bg-ficha p-6 text-center">
          <p className="font-bold">No tenés nada para hoy</p>
          <p className="mt-1 text-sm text-suave">Agregá lo que quieras hacer, con o sin hora.</p>
        </div>
      )}
      <ul data-guia={todo.length ? 'dia' : undefined} className="space-y-2 max-md:space-y-2.5">
        {todo.map((o, i) => (
          <li key={o.actividad.id} className="entra" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
            {o.evento ? <TarjetaEvento o={o} abrir={() => abrir(o)} /> : <Tarjeta compacta={movil} o={o} categorias={plan.categorias} alternar={() => completar(o)} abrir={() => abrir(o)} enfocar={() => enfocar(o)} tildar={i => cambiar(p => tildar(p, o, i))} />}
          </li>
        ))}
      </ul>
      {lista.length > 0 && (
        <>
          <button data-guia="cerrar" onClick={() => setCerrando(!cerrando)} aria-expanded={cerrando} className="mt-3 w-full py-1.5 text-sm text-suave hover:text-texto">Cerrar el día</button>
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
    </>
  )
  const rapida = (
    <button onClick={() => nueva()} className="mt-3 flex w-full items-center gap-3 rounded-xl border border-dashed border-suave/50 bg-ficha px-3 py-2.5 text-left text-sm text-suave hover:border-acento hover:text-texto">
      <span aria-hidden="true" className="text-lg leading-none">+</span><span>Agregar actividad rápido…<span className="max-md:hidden"> (Presioná N)</span></span>
    </button>
  )
  const mensaje = (completo || plan.perfil.frase) && (
    <p key={String(completo)} className={`entra mt-3 break-words ${completo ? 'font-bold text-acento' : 'text-suave'}`}>
      {completo ? 'Día completo. ¡Bien ahí!' : plan.perfil.frase}
    </p>
  )

  const tambien = <TambienHoy plan={plan} ahora={ahora} cambiar={cambiar} ir={ir} entrenar={entrenar} />
  const conHorarios = verTarjeta(plan, 'horarios')

  if (movil) return (
    <>
      <BarraMovil buscar={buscar} ayuda={ayuda} novedades={novedades} verAvisos={verAvisos} avatar={avatarChico} verPerfil={() => ir('perfil')} atrasadas={atrasadas.length} proxima={proxima && `Lo próximo: ${proxima.titulo}, a las ${proxima.hora}.`} />
      <h1 className="text-2xl font-bold tracking-tight first-letter:uppercase">{nombreDia(hoy)}</h1>
      <p data-guia="clima" className="mt-0.5 text-sm break-words text-suave">{saludo}{nombre && `, ${nombre}`}
        {clima ? ` · ${clima.grados}°C ${clima.icono}` : activar && <> · <button onClick={activar} className="underline underline-offset-4">Ver el clima</button></>}</p>
      {mensaje}
      <ul aria-label="Resumen de hoy" className="mt-4 flex items-center justify-between rounded-xl border border-linea bg-panel px-3 py-2.5 text-[0.82rem] text-suave [&>li]:flex [&>li]:items-center [&>li]:gap-1.5 [&>li+li]:border-l [&>li+li]:border-linea [&>li+li]:pl-2.5 [&_b]:font-medium [&_b]:text-texto">
        <li><Icono de="agenda" className="size-4 text-acento" /><span><b>{lista.length}</b> {lista.length === 1 ? 'Tarea' : 'Tareas'}</span></li>
        <li><span aria-hidden="true">⚡</span><span><b>{importantes}</b> Enfoque</span></li>
        <li><Icono de="tilde" className="size-4 text-[#3fc380]" /><span><b>{porciento}%</b> hecho</span></li>
        <li aria-label={textoRacha(racha)}><span aria-hidden="true">🔥</span><b>{racha}</b></li>
      </ul>
      <div data-guia="dias" className="-mx-4 mt-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i)).map(f => (
          <button key={f} onClick={() => { if (f !== hoy) verDia(f) }} aria-current={f === hoy ? 'date' : undefined} aria-label={nombreDia(f)}
            className={`w-15.5 shrink-0 rounded-xl py-2 text-center ${f === hoy ? 'boton-marca text-white shadow-[0_4px_18px_-6px_var(--color-marca)]' : 'border border-linea bg-panel'}`}>
            <span className={`block text-xs first-letter:uppercase ${f === hoy ? '' : 'text-suave'}`}>{nombreDia(f, { weekday: 'short' }).replace('.', '')}</span>
            <span className="block text-lg leading-6 font-bold">{Number(f.slice(8))}</span>
          </button>
        ))}
      </div>
      <div className="mt-5 mb-3 flex items-end justify-between gap-4">
        <h2 className="text-lg font-bold">Tu Día (Hoy)</h2>
        <div className="w-40 text-right text-xs text-suave">{hechas} de {lista.length} completadas
          <span aria-hidden="true" className="mt-1 block h-1.5 overflow-hidden rounded-full bg-linea"><span className="degrade block h-full rounded-full transition-[width] duration-500" style={{ width: `${porciento}%` }} /></span>
        </div>
      </div>
      {tuDia}
      {rapida}
      <div className="mt-5 space-y-4"><Costado soloHabitos tambien={tambien} plan={plan} hoy={hoy} racha={racha} cambiar={cambiar} abrir={abrir} verBandeja={() => ir('bandeja')} anotar={() => nueva('')} /></div>
    </>
  )

  return (
    <div className="mx-auto max-w-[100rem]">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-1 items-center gap-4 md:min-w-96">
          <button onClick={() => ir('perfil')} aria-label="Ver tu perfil" className="shrink-0 rounded-full">{avatar}</button>
          <div className="min-w-0">
            <p className="text-sm break-words text-suave">{saludo}{nombre && `, ${nombre}`}</p>
            <h1 className="text-2xl leading-tight font-bold tracking-tight first-letter:uppercase">{nombreDia(hoy)}</h1>
            <p data-guia="clima" className="text-sm text-suave">
              {clima ? `${clima.icono} ${clima.texto} · ${clima.grados}°C · ` : activar && <><button onClick={activar} className="underline underline-offset-4 hover:text-texto">Ver el clima</button> · </>}
              Semana {numeroDeSemana(hoy)}
            </p>
          </div>
        </div>
        <ul aria-label="Resumen de hoy" className="-mx-4 flex max-w-[100vw] gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          <li className={dato}><Icono de="agenda" className="size-5 text-suave" />{lista.length} {lista.length === 1 ? 'tarea' : 'tareas'} hoy</li>
          <li className={dato} title="Pendientes de alta prioridad"><span aria-hidden="true">⚡</span>{importantes} de enfoque</li>
          <li className={dato}><span aria-hidden="true" className="text-[#3fb57b]">✓</span>{porciento}% completado</li>
          <li className={dato}><span aria-hidden="true">🔥</span>{textoRacha(racha)}</li>
        </ul>
      </header>
      {mensaje}

      <div className={`mt-5 grid gap-4 xl:h-[max(35rem,calc(100dvh-8.2rem))] ${conHorarios ? 'lg:grid-cols-2 xl:grid-cols-[1.55fr_1.57fr_1fr]' : 'xl:grid-cols-[1.9fr_1fr]'}`}>
        <section className="tarjeta flex min-h-0 flex-col">
          <h2 className="font-bold">Tu Día (Hoy)</h2>
          <p className="text-xs text-suave">Primero lo que tiene hora, después lo que puedas</p>
          <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-linea bg-ficha px-3 py-1.5 text-sm font-medium">
            <Icono de="agenda" className="size-5 text-suave" />Hoy ({lista.length})
            <span role="img" aria-label={`${hechas} de ${lista.length} completadas`} className="ml-auto h-1.5 w-30 overflow-hidden rounded-full bg-linea">
              <span className="degrade block h-full rounded-full transition-[width] duration-500" style={{ width: `${porciento}%` }} />
            </span>
          </div>
          <div className="-mr-2 mt-2 min-h-0 flex-1 pr-2 xl:overflow-y-auto">
            {tuDia}
          </div>
          {rapida}
        </section>

        {conHorarios && <section data-guia="bloques" className="tarjeta flex min-h-0 flex-col">
          <h2 className="font-bold">Bloques de Tiempo & Horario</h2>
          <p className="text-xs text-suave">Tocá un hueco para ocuparlo</p>
          <BloquesDeHoy plan={plan} eventos={eventos} hoy={hoy} ahora={ahora} nueva={nueva} abrir={abrir} />
        </section>}

        <div className={`flex min-h-0 flex-col gap-4 lg:grid lg:grid-cols-2 xl:flex ${conHorarios ? 'lg:col-span-2 xl:col-span-1' : ''}`}>
          <div className="contents xl:-mr-2 xl:flex xl:min-h-0 xl:flex-1 xl:flex-col xl:gap-3 xl:overflow-y-auto xl:pr-2">
            <Costado tambien={tambien} plan={plan} hoy={hoy} racha={racha} cambiar={cambiar} abrir={abrir} verBandeja={() => ir('bandeja')} anotar={() => nueva('')} />
          </div>
          <Preguntar preguntar={preguntar} hablar={hablar} className="self-end md:w-full xl:self-auto" />
        </div>
      </div>
    </div>
  )
}
