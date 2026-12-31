import { useEffect, useRef, useState } from 'react'
import Ayuda from './Ayuda'
import { edicion } from './guia'
import Recorrido from './Recorrido'
import Avatar from './Avatar'
import Categorias from './Categorias'
import Cuenta, { textoEstado } from './Cuenta'
import Entrada from './Entrada'
import Asistente, { type Mando } from './Asistente'
import { enApp, useBotonesApp, usePasarAlTelefono } from './android'
import AjustesAlarma from './AjustesAlarma'
import { AlarmaAndroid } from './AjustesAndroid'
import AjustesVoz from './AjustesVoz'
import Apartados from './Apartados'
import Bandeja from './Bandeja'
import Buscar from './Buscar'
import CargaRapida from './CargaRapida'
import Calendario from './Calendario'
import Comidas from './Comidas'
import Consejos from './Consejos'
import DatosSalud from './DatosSalud'
import Despertador from './Despertador'
import Dormir from './Dormir'
import Editor from './Editor'
import Entrenar from './Entrenar'
import VerEvento from './Evento'
import Gimnasio from './Gimnasio'
import Hoy from './Hoy'
import Navegacion from './Navegacion'
import PantallaPerfil, { type Seccion } from './PantallaPerfil'
import Progreso from './Progreso'
import Salud from './Salud'
import Propio from './Propio'
import { apartadosDe, inicioDe, menuDe, nombreDe } from './apartados'
import { empezar, type Rutina } from './gimnasio'
import { guardarEnCurso, useEnCurso } from './enCurso'
import Semana, { textoDestino } from './Semana'
import { sinFiltro, type Modo } from './Vistas'
import { Icono } from './iconos'
import Temporizador from './Temporizador'
import { cambiar as guardar, leer, useAlmacen } from './almacen'
import { conTransicion } from './movimiento'
import { useAspecto } from './useAspecto'
import AjustesAvisos from './AjustesAvisos'
import { apagarAvisos, revisarAvisos } from './avisos'
import { useGoogle } from './google'
import { ajenos } from './widget/lista'
import { esAndroid, esIphone } from './telefono'
import { useNube } from './useNube'
import { aFecha, alternar, bandeja, borrar, clave, crear, delDia, editar, hacerHoy, nombreDia, semanaDe, seRepite, textoPlan, type Datos, type Ocurrencia, type Pantalla, type Planner } from './datos'

// Desde los atajos del ícono (vite.config.ts). Se saca de la dirección para que recargar no lo repita
let pedido = new URLSearchParams(location.search).get('abrir')
if (pedido) history.replaceState(null, '', location.pathname)

export default function App() {
  const { guardado, fallo } = useAlmacen()
  const { plan } = guardado
  const nube = useNube(plan, apagarAvisos)
  const asistente = useRef<Mando>(null)
  const [modo, setModo] = useState<'dia' | 'semana'>('semana')
  const [filtro, setFiltro] = useState(sinFiltro)
  const [entrando, setEntrando] = useState(false)
  const [vista, setVista] = useState<Pantalla>(() => inicioDe(leer().plan))
  const [seccion, setSeccion] = useState<Seccion>('vos')
  const [ayuda, setAyuda] = useState<'menu' | 'bienvenida' | { tema?: string; inicio?: string }>()
  const [lado, setLado] = useState(1)
  const [dia, setDia] = useState(new Date())
  const [editando, setEditando] = useState<{ o?: Ocurrencia; inicial?: Datos; fecha: string } | null>(null)
  const [cargando, setCargando] = useState<{ fecha: string; hora?: string; texto?: string } | null>(null)
  const [buscando, setBuscando] = useState(false)
  const [evento, setEvento] = useState<Ocurrencia | null>(null)
  const [entrenando, setEntrenando] = useState(false)
  const enCurso = useEnCurso()
  const [enFoco, setEnFoco] = useState<Ocurrencia | null>(null)
  const [aviso, setAviso] = useState<{ texto: string; previo: Planner } | null>(null)
  const [ahora, setAhora] = useState(new Date())
  const hoy = clave(ahora)
  const { perfil } = plan
  const nombre = perfil.nombre || nube.nombre
  useAspecto(perfil)

  useEffect(() => { if (nube.sesion) setEntrando(false) }, [nube.sesion])
  const usuario = nube.sesion === undefined ? undefined : nube.sesion?.user.id ?? ''
  const google = useGoogle(usuario || undefined, hoy, vista === 'semana' || vista === 'calendario' ? clave(dia) : hoy)
  useEffect(() => { if (usuario !== undefined) void revisarAvisos(!!usuario) }, [usuario])

  useEffect(() => {
    const tic = () => setAhora(new Date())
    const id = setInterval(tic, 30_000)
    document.addEventListener('visibilitychange', tic) // al volver a la app, puede ser otro día
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tic) }
  }, [])

  useEffect(() => {
    if (!aviso) return
    const id = setTimeout(() => setAviso(null), 7000)
    return () => clearTimeout(id)
  }, [aviso])

  // Lo que mueve filas de lugar se anima; el resto, como marcar o escribir, es inmediato
  const cambiar = (f: (p: Planner) => Planner, texto?: string) => texto ? conTransicion(() => aplicar(f, texto)) : aplicar(f)
  const aplicar = (f: (p: Planner) => Planner, texto?: string) => {
    setAviso(texto ? { texto, previo: plan } : null)
    guardar(g => ({ ...g, plan: f(g.plan) }))
  }
  const menu = menuDe(plan), titulo = (v: Pantalla) => nombreDe(plan, v)
  const ir = (v: Pantalla) => {
    if (v === vista) return
    const orden = apartadosDe(plan).map(a => a.id)
    setLado(orden.indexOf(v) > orden.indexOf(vista) ? 1 : -1)
    setVista(v)
    scrollTo(0, 0)
  }
  const elegir = (m: Modo) => {
    if (m !== 'mes') setModo(m)
    ir(m === 'mes' ? 'calendario' : 'semana')
  }
  const personalizar = () => { setSeccion('apartados'); ir('perfil') }
  // Uno a medio hacer se sigue: no se pisa con otro
  const entrenar = (r?: Rutina) => { if (!enCurso) guardarEnCurso(empezar(plan, r, new Date())); setEntrenando(true) }
  const propio = apartadosDe(plan).find(a => a.id === vista && a.id.startsWith('mio-'))
  // Si se borró desde otro dispositivo, no queda una pantalla en blanco. Uno recién creado tarda un instante en estar
  const falta = vista.startsWith('mio-') && !propio
  useEffect(() => {
    if (!falta) return
    const id = setTimeout(() => setVista('hoy'), 800)
    return () => clearTimeout(id)
  }, [falta])
  const consejos = (tema: Pantalla, ejemplo: string) => <Consejos plan={plan} ahora={ahora} tema={tema} cambiar={cambiar} preguntar={t => asistente.current?.preguntar(t)} ejemplo={ejemplo} />
  const novedades = perfil.guiaVista && perfil.guiaEdicion < edicion
  const verAyuda = () => setAyuda('menu')
  const cerrarAyuda = () => {
    setAyuda(undefined)
    // Lo nuevo deja de anunciarse al recorrerlo; a quien recién llega no hay nada nuevo que anunciarle
    const vio = !perfil.guiaVista || (typeof ayuda === 'object' && (!ayuda.tema || ayuda.tema === 'nuevo'))
    if (vio && !(perfil.guiaVista && perfil.guiaEdicion >= edicion)) guardar(g => ({ ...g, plan: { ...g.plan, perfil: { ...g.plan.perfil, guiaVista: true, guiaEdicion: edicion } } }))
  }
  // La primera vez se ofrece solo; hay que esperar los datos para saber si ya se le ofreció en otro dispositivo
  const alDia = nube.sesion ? nube.estado === 'al-dia' : !nube.disponible
  useEffect(() => { if (alDia && !perfil.guiaVista) setAyuda(a => a ?? 'bienvenida') }, [alDia, perfil.guiaVista])
  const fechaNueva = vista === 'calendario' ? clave(dia) : vista === 'hoy' ? hoy : ''
  const nueva = (fecha = fechaNueva, hora?: string) => setCargando({ fecha, hora })
  // Lo que tiene hora o se repite necesita un día; si no se dijo cuál, es hoy
  const conDia = (d: Datos): Datos => ({ ...d, fecha: d.fecha || (d.hora || seRepite(d) ? hoy : '') })
  const sumar = (dicha: Datos) => {
    const d = conDia(dicha)
    aplicar(p => crear(p, d), `“${d.titulo}” ${!d.fecha ? 'guardada en la bandeja' : seRepite(d) ? `se repite ${textoPlan(d, hoy)}` : d.fecha === hoy ? 'agregada a hoy' : `agregada al ${nombreDia(d.fecha)}`}`)
  }
  const agregar = (d: Datos) => conTransicion(() => {
    sumar(d)
    setCargando(null)
    setEditando(null)
  })
  const abrir = (o: Ocurrencia) => o.evento ? setEvento(o) : setEditando({ o, fecha: o.fecha })

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const escribiendo = e.target instanceof HTMLElement && e.target.closest('input, textarea, select, dialog')
      if ((e.key === '/' && !escribiendo) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey)) {
        e.preventDefault()
        if (!document.querySelector('dialog[open]')) setBuscando(true)
        return
      }
      if (e.key === '?' && !escribiendo) return setAyuda('menu')
      if (!['n', 'q'].includes(e.key.toLowerCase()) || e.ctrlKey || e.metaKey || e.altKey || escribiendo) return
      e.preventDefault()
      setCargando({ fecha: fechaNueva })
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [fechaNueva])

  // Quien ya entró en este dispositivo sigue viendo sus datos aunque no haya internet. Si la sesión
  // se cerró desde otro lado, no: hay que volver a entrar
  const vencida = nube.disponible && !!guardado.nube && nube.sesion === null
  const afuera = nube.disponible && !nube.sesion && (entrando || !guardado.nube || nube.cerrada || nube.pasoDos), adentro = !afuera && !nube.recuperando
  useEffect(() => {
    if (!adentro || !pedido) return
    if (pedido === 'hablar') asistente.current?.hablar()
    else if (pedido === 'anotar') setCargando({ fecha: hoy })
    pedido = null
  }, [adentro])
  useBotonesApp(que => {
    pedido = null
    if (!adentro) { pedido = que; return }
    if (que === 'hablar') asistente.current?.hablar()
    else if (que === 'anotar') setCargando({ fecha: hoy })
    else if (que === 'sueño') ir('sueño')
  }, () => {
    const inicio = inicioDe(plan)
    if (!adentro || vista === inicio) return false
    ir(inicio)
    return true
  })
  usePasarAlTelefono(plan, ahora, () => ajenos(plan, google.eventos), adentro && (!nube.sesion || nube.estado !== 'sincronizando'))
  if (nube.recuperando) return <Entrada nube={nube} />
  if (afuera) {
    return nube.sesion === undefined ? null : <Entrada nube={nube} volver={guardado.nube && !nube.cerrada ? () => setEntrando(false) : undefined} />
  }

  const faltan = (fechas: string[]) => fechas.reduce((n, f) => n + delDia(plan, f).filter(o => !o.estado).length, 0)

  return (
    <div className="min-h-dvh md:flex">
      <Navegacion menu={menu} vista={vista} ir={ir} personalizar={personalizar} nueva={() => nueva()} buscar={() => setBuscando(true)} hablar={() => asistente.current?.hablar()} ayuda={verAyuda} novedades={novedades}
        cuentas={{ hoy: faltan([hoy]), semana: faltan(semanaDe(hoy)), bandeja: bandeja(plan).length }}
        pie={nube.sesion ? { texto: textoEstado[nube.estado], bien: nube.estado === 'al-dia' } : undefined} />

      <main className={`mx-auto max-md:mt-[env(safe-area-inset-top)] w-full min-w-0 px-4 ${vista === 'semana' ? 'pt-3 md:px-6 md:pt-5' : vista === 'hoy' ? 'pt-4 pb-40 md:px-6 md:pt-6 md:pb-4' : 'pt-4 pb-40 md:px-6 md:pt-6 md:pb-20'}`}>
        {fallo && <p role="alert" className="mb-6 rounded-2xl border border-acento p-4">No se puede guardar en este navegador. Lo que cargues se pierde al cerrar.</p>}
        {vencida && (
          <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-linea bg-panel p-4">
            <p className="mr-auto">Tus cambios se guardan acá, pero no se sincronizan.</p>
            <button onClick={() => setEntrando(true)} className="boton">Volver a entrar</button>
          </div>
        )}
        {nube.volvio && (
          <div role="status" className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-linea bg-panel p-4">
            <p className="min-w-0 flex-1 basis-64">Volviste a tiempo: tu cuenta ya no se va a borrar. Los avisos, el widget, Siri, la alarma y el enlace del calendario quedaron desconectados; se activan de nuevo en Perfil.</p>
            <button onClick={nube.cerrarVolvio} className="boton">Entendido</button>
          </div>
        )}
        <div key={vista} className="pantalla" style={{ '--lado': lado } as React.CSSProperties}>
        {vista === 'hoy' && <Hoy entrenar={entrenar} eventos={google.eventos(hoy)} buscar={() => setBuscando(true)} ayuda={verAyuda} novedades={novedades} verAvisos={() => { setSeccion('avisos'); ir('perfil') }} avatarChico={<Avatar perfil={perfil} nombre={nombre} foto={nube.foto} className="size-9 text-lg" />} verDia={f => { setDia(aFecha(f)); elegir('dia') }} plan={plan} ahora={ahora} nombre={nombre} ir={ir} preguntar={t => asistente.current?.preguntar(t)} hablar={() => asistente.current?.hablar()}
          avatar={<Avatar perfil={perfil} nombre={nombre} foto={nube.foto} className="size-16 text-3xl shadow-[0_0_26px_-4px_var(--color-marca)]" />} cambiar={cambiar} nueva={nueva} abrir={abrir} enfocar={setEnFoco} />}
        {vista === 'semana' && <Semana titulo={titulo('semana')} modo={modo} elegir={elegir} filtro={filtro} filtrar={setFiltro} plan={plan} eventos={google.eventos} google={google.hay} ahora={ahora} dia={dia} setDia={setDia} nueva={nueva} abrir={abrir}
          mover={(o, d) => cambiar(p => editar(p, o, { ...o, fecha: d.fecha, hora: d.hora, minutos: d.minutos }, 'dia'),
            `${seRepite(o.actividad) ? 'Solo esta vez: ' : ''}${textoDestino(d)}`)} />}
        {vista === 'bandeja' && <Bandeja titulo={titulo('bandeja')} plan={plan} ahora={ahora} cambiar={cambiar} agregar={agregar} abrir={abrir} verSemana={() => elegir('semana')}
          preguntar={t => asistente.current?.preguntar(t)} hablar={() => asistente.current?.hablar()} />}
        {vista === 'calendario' && <Calendario elegir={elegir} filtro={filtro} filtrar={setFiltro} plan={plan} eventos={google.eventos} google={google.hay} hoy={hoy} cambiar={cambiar} nueva={nueva} abrir={abrir} dia={dia} setDia={setDia} />}
        {vista === 'progreso' && <Progreso titulo={titulo('progreso')} plan={plan} hoy={hoy} cambiar={cambiar} consejos={consejos('progreso', '¿Cómo hago para sostener un hábito?')} />}
        {vista === 'sueño' && <Dormir plan={plan} ahora={ahora} titulo={titulo('sueño')} cambiar={cambiar} consejos={consejos('sueño', '¿Cómo puedo dormir mejor?')}
          despertador={<Despertador plan={plan} ahora={ahora} cambiar={cambiar}>{nube.sesion && !esAndroid && <AjustesAlarma plan={plan} ahora={ahora} />}{!esIphone && <AlarmaAndroid plan={plan} ahora={ahora} />}</Despertador>} />}
        {vista === 'gimnasio' && <Gimnasio plan={plan} hoy={hoy} titulo={titulo('gimnasio')} cambiar={cambiar} entrenar={entrenar} enCurso={enCurso} consejos={consejos('gimnasio', '¿Qué ejercicios hago para la espalda?')} />}
        {vista === 'comidas' && <Comidas plan={plan} ahora={ahora} titulo={titulo('comidas')} cambiar={cambiar} consejos={consejos('comidas', '¿Qué cocino con huevos y zapallitos?')} />}
        {vista === 'salud' && <Salud plan={plan} ahora={ahora} titulo={titulo('salud')} cambiar={cambiar} consejos={consejos('salud', '¿Cómo hago para tener más energía?')} />}
        {propio && <Propio key={propio.id} plan={plan} a={propio} hoy={hoy} cambiar={cambiar} ir={ir} />}
        {vista === 'perfil' && <PantallaPerfil ayuda={verAyuda} novedades={novedades} seccion={seccion} setSeccion={setSeccion} correo={nube.sesion?.user.email} estado={nube.sesion ? { texto: textoEstado[nube.estado], bien: nube.estado === 'al-dia' } : undefined} plan={plan} hoy={hoy} nombre={nombre} foto={nube.foto} conGoogle={!!nube.foto}
          editar={x => cambiar(p => ({ ...p, perfil: { ...p.perfil, ...x } }))}
          apartados={<Apartados plan={plan} cambiar={cambiar} ir={ir} />}
          voz={<AjustesVoz />}
          avisos={<AjustesAvisos perfil={perfil} editar={x => cambiar(p => ({ ...p, perfil: { ...p.perfil, ...x } }))} />}
          categorias={<Categorias plan={plan} cambiar={cambiar} />}
          salud={<DatosSalud plan={plan} hoy={hoy} cambiar={cambiar} />}
          cuenta={<Cuenta plan={plan} cambiar={cambiar} nube={nube} google={google} entrar={() => setEntrando(true)} reemplazar={p => cambiar(() => p, 'Copia restaurada')} />} />}
        </div>
      </main>

      {(vista === 'hoy' || vista === 'bandeja' || vista === 'semana') && (
        <button onClick={() => nueva(vista === 'semana' ? clave(dia) : undefined)} aria-label="Nueva actividad"
          className="fixed right-4 bottom-18 z-10 mb-[env(safe-area-inset-bottom)] grid size-14 place-items-center rounded-full boton-marca text-3xl text-white shadow-xl md:hidden">+</button>
      )}

      <Asistente ref={asistente} eventos={google.eventos} tutorial={verAyuda} usuario={nube.sesion?.user.id} plan={plan} hoy={hoy} nombre={nombre} ir={ir} cambiar={cambiar} listo={nube.sesion === null || nube.estado !== 'sincronizando'}
        boton={vista === 'hoy' ? 'pildora' : vista === 'bandeja' ? 'micro' : undefined} deshacer={aviso ? () => conTransicion(() => aplicar(() => aviso.previo)) : undefined} />

      {aviso && (
        <div role="status" className={`entra fixed ${['hoy', 'semana', 'bandeja'].includes(vista) ? 'bottom-34' : 'bottom-18'} left-4 z-30 flex max-w-[calc(100%-2rem)] md:max-w-md items-center gap-4 rounded-2xl border border-linea bg-panel px-4 py-3 shadow-xl md:bottom-6 md:left-62`}>
          <span className="text-[#3fc380] max-md:hidden"><Icono de="tilde" className="size-4.5" /></span>
          <span className="min-w-0">{aviso.texto}</span>
          <button className="font-bold text-acento" onClick={() => conTransicion(() => aplicar(() => aviso.previo))}>Deshacer</button>
        </div>
      )}

      {(ayuda === 'menu' || ayuda === 'bienvenida') && (
        <Ayuda plan={plan} bienvenida={ayuda === 'bienvenida'} visto={perfil.guiaEdicion} vista={vista} cerrar={cerrarAyuda} empezar={tema => { asistente.current?.cerrar(); setAyuda({ tema }) }} />
      )}
      {typeof ayuda === 'object' && <Recorrido plan={plan} tema={ayuda.tema} inicio={ayuda.inicio} visto={perfil.guiaEdicion} ir={ir} setSeccion={setSeccion} cerrar={cerrarAyuda} temas={verAyuda} />}
      {entrenando && enCurso && <Entrenar plan={plan} c={enCurso} cambiar={cambiar} cerrar={() => setEntrenando(false)} />}
      {enFoco && <Temporizador key={enFoco.actividad.id} o={enFoco} cerrar={() => setEnFoco(null)} />}
      {/* Va antes que el editor: al cerrarlo sin guardar, se vuelve a lo encontrado */}
      {buscando && (
        <Buscar plan={plan} ir={v => { setBuscando(false); ir(v) }} eventos={google.todos} hoy={hoy} cerrar={() => setBuscando(false)} abrir={abrir}
          alternar={o => cambiar(p => o.fecha ? alternar(p, o) : hacerHoy(p, o, hoy))}
          verDia={f => { setBuscando(false); setDia(aFecha(f)); elegir('dia') }}
          anotar={texto => { setBuscando(false); setCargando({ fecha: '', texto }) }}
          ayuda={(tema, inicio) => { setBuscando(false); setAyuda({ tema, inicio }) }}
          verCopias={nube.sesion ? () => { setBuscando(false); setSeccion('cuenta'); ir('perfil') } : undefined} />
      )}
      {evento && (
        <VerEvento o={evento} cerrar={() => setEvento(null)} copiar={() => {
          const { titulo, fecha, hora, minutos, notas, enlace } = evento
          setEvento(null)
          setBuscando(false)
          setEditando({ inicial: { titulo, fecha, hora, minutos, notas, enlace }, fecha })
        }} />
      )}
      {cargando && (
        <CargaRapida fecha={cargando.fecha} hora={cargando.hora} texto={cargando.texto} hoy={hoy} categorias={plan.categorias} cerrar={() => setCargando(null)}
          guardar={agregar} sumar={sumar} masOpciones={inicial => { setCargando(null); setEditando({ inicial, fecha: inicial.fecha }) }} />
      )}
      {editando && (
        <Editor o={editando.o} inicial={editando.inicial} fecha={editando.fecha} hoy={hoy} categorias={plan.categorias} avisosDeSiempre={perfil.avisos} cerrar={() => setEditando(null)}
          guardar={(d, alcance) => {
            const { o } = editando
            if (!o) return agregar(d)
            conTransicion(() => {
              aplicar(p => editar(p, o, conDia(d), alcance), 'Cambios guardados')
              setEditando(null)
              setBuscando(false)
            })
          }}
          borrar={alcance => {
            const { o } = editando
            conTransicion(() => {
              if (o) aplicar(p => borrar(p, o, alcance), 'Actividad borrada')
              setEditando(null)
              setBuscando(false)
            })
          }} />
      )}
    </div>
  )
}
