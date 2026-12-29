import { useEffect, useState } from 'react'
import Ajustes from './Ajustes'
import Cuenta, { textoEstado } from './Cuenta'
import Entrada from './Entrada'
import Calendario from './Calendario'
import Editor from './Editor'
import Hoy from './Hoy'
import Progreso from './Progreso'
import Temporizador from './Temporizador'
import { cambiar as guardar, useAlmacen } from './almacen'
import { useGuardado } from './useGuardado'
import { useNube } from './useNube'
import { borrar, clave, crear, editar, type Ocurrencia, type Planner } from './datos'

const vistas = ['hoy', 'calendario', 'progreso', 'ajustes'] as const

export default function App() {
  const { guardado, fallo } = useAlmacen()
  const { plan } = guardado
  const nube = useNube(plan)
  const [sinCuenta, setSinCuenta] = useGuardado('planner-sin-cuenta', false)
  const [tema, setTema] = useGuardado<'oscuro' | 'claro'>('planner-tema', 'oscuro')
  const [vista, setVista] = useState<(typeof vistas)[number]>('hoy')
  const [dia, setDia] = useState(new Date())
  const [editando, setEditando] = useState<{ o?: Ocurrencia; fecha: string } | null>(null)
  const [enFoco, setEnFoco] = useState<Ocurrencia | null>(null)
  const [aviso, setAviso] = useState<{ texto: string; previo: Planner } | null>(null)
  const [ahora, setAhora] = useState(new Date())
  const hoy = clave(ahora)

  useEffect(() => { if (nube.sesion) setSinCuenta(false) }, [nube.sesion, setSinCuenta])

  useEffect(() => {
    const tic = () => setAhora(new Date())
    const id = setInterval(tic, 30_000)
    document.addEventListener('visibilitychange', tic) // al volver a la app, puede ser otro día
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tic) }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.tema = tema
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', tema === 'claro' ? '#f5f6fa' : '#14171f')
  }, [tema])

  useEffect(() => {
    if (!aviso) return
    const id = setTimeout(() => setAviso(null), 7000)
    return () => clearTimeout(id)
  }, [aviso])

  const cambiar = (f: (p: Planner) => Planner, texto?: string) => {
    setAviso(texto ? { texto, previo: plan } : null)
    guardar(g => ({ ...g, plan: f(g.plan) }))
  }
  const fechaNueva = vista === 'calendario' ? clave(dia) : hoy
  const nueva = (fecha = fechaNueva) => setEditando({ fecha })
  const abrir = (o: Ocurrencia) => setEditando({ o, fecha: o.fecha })

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const escribiendo = e.target instanceof HTMLElement && e.target.closest('input, textarea, select, dialog')
      if (e.key.toLowerCase() !== 'q' || e.ctrlKey || e.metaKey || e.altKey || escribiendo) return
      e.preventDefault()
      setEditando(x => x ?? { fecha: fechaNueva })
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [fechaNueva])

  // Quien ya entró en este dispositivo sigue viendo sus datos aunque no haya internet
  const vencida = nube.disponible && !!guardado.nube && nube.sesion === null
  if (nube.disponible && !nube.sesion && !guardado.nube && !sinCuenta) {
    return nube.sesion === undefined ? null : <Entrada entrar={nube.entrar} sinCuenta={() => setSinCuenta(true)} />
  }

  return (
    <div className="min-h-dvh md:flex">
      {/* Barra lateral en PC, barra inferior en celular */}
      <nav className="fixed inset-x-0 bottom-0 z-10 flex justify-around border-t border-linea bg-fondo p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:sticky md:top-0 md:h-dvh md:w-56 md:shrink-0 md:flex-col md:justify-start md:gap-1 md:border-t-0 md:border-r md:p-4">
        <button onClick={() => nueva()} className="boton-fuerte mb-4 hidden justify-between md:flex">
          Nueva actividad <kbd className="font-sans opacity-70">Q</kbd>
        </button>
        {vistas.map(v => (
          <button key={v} onClick={() => setVista(v)} aria-current={vista === v ? 'page' : undefined}
            className={`min-h-11 rounded-xl px-3 py-2 text-left text-sm capitalize transition-colors md:px-4 md:text-base ${vista === v ? 'bg-panel font-bold text-acento' : 'text-suave hover:text-texto'}`}>
            {v}
          </button>
        ))}
        {nube.sesion && <p className="mt-auto hidden px-4 text-sm text-suave md:block">{textoEstado[nube.estado]}</p>}
      </nav>

      <main className="mx-auto w-full max-w-2xl min-w-0 px-4 pt-8 pb-48 md:px-8 md:pb-24">
        {fallo && <p role="alert" className="mb-6 rounded-2xl border border-acento p-4">No se puede guardar en este navegador. Lo que cargues se pierde al cerrar.</p>}
        {vencida && (
          <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-linea bg-panel p-4">
            <p className="mr-auto">Tus cambios se guardan acá, pero no se sincronizan.</p>
            <button onClick={() => void nube.entrar()} className="boton">Volver a entrar</button>
          </div>
        )}
        {vista === 'hoy' && <Hoy plan={plan} ahora={ahora} cambiar={cambiar} nueva={() => nueva()} abrir={abrir} enfocar={setEnFoco} />}
        {vista === 'calendario' && <Calendario plan={plan} hoy={hoy} cambiar={cambiar} nueva={nueva} abrir={abrir} dia={dia} setDia={setDia} />}
        {vista === 'progreso' && <Progreso plan={plan} hoy={hoy} cambiar={cambiar} />}
        {vista === 'ajustes' && <Ajustes plan={plan} cambiar={cambiar} tema={tema} setTema={setTema}>
          <Cuenta plan={plan} nube={nube} reemplazar={p => cambiar(() => p, 'Copia restaurada')} />
        </Ajustes>}
      </main>

      {(vista === 'hoy' || vista === 'calendario') && (
        <button onClick={() => nueva()} aria-label="Nueva actividad"
          className="fixed right-4 bottom-20 z-10 mb-[env(safe-area-inset-bottom)] grid size-14 place-items-center rounded-full bg-acento text-3xl text-fondo shadow-xl md:hidden">+</button>
      )}

      {aviso && (
        <div role="status" className="entra fixed bottom-20 left-4 z-30 flex max-w-[calc(100%-6.5rem)] items-center gap-4 rounded-2xl border border-linea bg-panel px-4 py-3 shadow-xl md:bottom-6 md:left-62">
          <span className="min-w-0">{aviso.texto}</span>
          <button className="font-bold text-acento" onClick={() => cambiar(() => aviso.previo)}>Deshacer</button>
        </div>
      )}

      {enFoco && <Temporizador key={enFoco.actividad.id} o={enFoco} cerrar={() => setEnFoco(null)} />}
      {editando && (
        <Editor o={editando.o} fecha={editando.fecha} categorias={plan.categorias} cerrar={() => setEditando(null)}
          guardar={(d, alcance) => {
            const { o } = editando
            cambiar(p => o ? editar(p, o, d, alcance) : crear(p, d), o && 'Cambios guardados')
            setEditando(null)
          }}
          borrar={alcance => {
            const { o } = editando
            if (o) cambiar(p => borrar(p, o, alcance), 'Actividad borrada')
            setEditando(null)
          }} />
      )}
    </div>
  )
}
