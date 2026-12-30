import { useCallback, useEffect, useState } from 'react'
import { faltantes, leerCopia, perdidas, recuperar, recuperarCosa, type Faltante, type Perdida } from './copia'
import { clave, nombreDia, seRepite, sumarDias, textoRepeticion, type Planner } from './datos'
import { armar } from './sincronizar'
import { claseHoja, useHoja } from './useHoja'
import { nube } from './useNube'

type Props = {
  plan: Planner
  cambiar: (f: (p: Planner) => Planner) => void
  reemplazar: (p: Planner) => void
  cerrar: () => void
}
type Una = { creada: string; actividades: number }

const cantidad = (n: number) => `${n} ${n === 1 ? 'actividad' : 'actividades'}`
function deCuando(creada: string) {
  const f = new Date(creada), dia = clave(f), hoy = clave(new Date())
  return `${dia === hoy ? 'hoy' : dia === sumarDias(hoy, -1) ? 'ayer' : nombreDia(dia)} a las ${f.toLocaleTimeString('es-UY', { hour: 'numeric', minute: '2-digit', hour12: false })}`
}
const cual = ({ actividad: a, dia }: Faltante) =>
  dia ? `Solo el ${nombreDia(dia)}` : [seRepite(a) ? textoRepeticion(a, a.desde) : a.desde ? nombreDia(a.desde) : 'sin día', a.hora].filter(Boolean).join(', ')

const deQue: Record<Perdida['tipo'], string> = { apartado: 'Apartado, con lo que tenía anotado', rutina: 'Rutina del gimnasio', plato: 'Comida guardada' }

/** Las copias que guarda la nube cada noche: qué falta desde entonces, y cómo traerlo de vuelta. */
export default function Copias({ plan, cambiar, reemplazar, cerrar }: Props) {
  const { hoja, salir } = useHoja(cerrar)
  const [lista, setLista] = useState<Una[]>()
  const [elegida, setElegida] = useState<Una>()
  const [copia, setCopia] = useState<Planner>()
  const [seguro, setSeguro] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [fallo, setFallo] = useState(false)

  const buscar = useCallback(async () => {
    setFallo(false)
    const { data, error } = await nube!.from('copias').select('creada,actividades').order('creada', { ascending: false })
    if (error) setFallo(true)
    else setLista(data)
  }, [])
  useEffect(() => { void buscar() }, [buscar])

  const abrir = async (c: Una) => {
    setElegida(c)
    setFallo(false)
    setMensaje('')
    const { data } = await nube!.from('copias').select('datos').eq('creada', c.creada).maybeSingle()
    const p = data && leerCopia(JSON.stringify(armar(data.datos)))
    if (p) setCopia(p)
    else setFallo(true)
  }
  const volver = () => {
    setElegida(undefined)
    setCopia(undefined)
    setSeguro(false)
    setFallo(false)
  }
  const falta = copia ? [
    ...faltantes(plan, copia).map(f => ({ clave: `${f.actividad.id}|${f.dia ?? ''}`, nombre: f.actividad.titulo, detalle: cual(f), volver: (p: Planner) => recuperar(p, copia, f) })),
    ...perdidas(plan, copia).map(x => ({ clave: `${x.tipo}|${x.id}`, nombre: x.nombre, detalle: deQue[x.tipo], volver: (p: Planner) => recuperarCosa(p, copia, x) })),
  ] : []
  const traer = (fs: typeof falta) => {
    cambiar(p => fs.reduce((q, f) => f.volver(q), p))
    setMensaje(fs.length === 1 ? `“${fs[0].nombre}” volvió a estar.` : `Volvieron ${fs.length} cosas.`)
  }

  return (
    <dialog {...hoja} aria-label="Copias guardadas" className={claseHoja}>
      <h2 className="text-xl font-bold">{elegida ? `Copia de ${deCuando(elegida.creada)}` : 'Copias guardadas'}</h2>
      {fallo ? (
        <p role="alert" className="mt-3">No se pudo abrir. Revisá tu conexión. <button onClick={() => void (elegida ? abrir(elegida) : buscar())} className="font-bold text-acento">Probar de nuevo</button></p>
      ) : !elegida ? (
        <>
          <p className="mt-1 text-suave">Se guarda una cada noche, si hubo cambios. Tocá la del día que tenía lo que buscás.</p>
          {!lista && <p role="status" className="mt-4 text-suave">Buscando…</p>}
          {lista && !lista.length && <p className="mt-4">Todavía no hay ninguna. La primera se guarda esta noche.</p>}
          <ul className="mt-4 space-y-2">
            {lista?.map(c => (
              <li key={c.creada}>
                <button onClick={() => void abrir(c)} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-linea bg-ficha px-4 py-2 text-left hover:border-suave">
                  <span className="first-letter:uppercase">{deCuando(c.creada)}</span>
                  <span className="shrink-0 text-sm text-suave">{cantidad(c.actividades)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : !copia ? <p role="status" className="mt-4 text-suave">Abriendo…</p>
        : seguro ? (
          <>
            <p className="mt-2">El planner queda como estaba {deCuando(elegida.creada)}. Se pierde todo lo que cargaste o cambiaste desde entonces, en todos tus dispositivos.</p>
            <button onClick={() => { reemplazar(copia); void salir() }} className="boton-fuerte mt-4 w-full">Sí, volver a esa copia</button>
            <button onClick={() => setSeguro(false)} className="boton mt-3 w-full">No, dejar todo como está</button>
          </>
        ) : (
          <>
            {mensaje && <p role="status" className="mt-3"><span className="text-[#3fc380]">✓</span> {mensaje}</p>}
            <p className="mt-2 text-suave">{falta.length ? 'Esto estaba en la copia y se borró después:' : 'No falta nada: todo lo que había en esta copia sigue en tu planner.'}</p>
            <ul className="mt-3 space-y-2 empty:hidden">
              {falta.map(f => (
                <li key={f.clave} className="flex items-center gap-3 rounded-xl border border-linea bg-ficha py-2 pr-2 pl-4">
                  <span className="min-w-0 flex-1"><span className="block break-words">{f.nombre}</span><span className="block text-sm text-suave first-letter:uppercase">{f.detalle}</span></span>
                  <button onClick={() => traer([f])} aria-label={`Recuperar ${f.nombre}`} className="boton shrink-0">Recuperar</button>
                </li>
              ))}
            </ul>
            {falta.length > 1 && <button onClick={() => traer(falta)} className="boton-fuerte mt-3 w-full">Recuperar todo ({falta.length})</button>}
            <button onClick={() => setSeguro(true)} className="mt-5 text-sm text-suave underline underline-offset-4 hover:text-texto">Volver todo a como estaba ese día</button>
          </>
        )}
      {!seguro && (
        <div className="mt-5 flex gap-2">
          {elegida && <button onClick={volver} className="boton">Ver las otras</button>}
          <button onClick={() => void salir()} className="boton ml-auto">Cerrar</button>
        </div>
      )}
    </dialog>
  )
}
