import { useEffect, useState, type ReactNode } from 'react'
import Aspecto from './Aspecto'
import Avatar from './Avatar'
import { numeros, type Planner } from './datos'
import EncuadrarFoto from './EncuadrarFoto'
import { exportar } from './Cuenta'
import { Icono } from './iconos'
import { useMovil } from './useMovil'
import { emojis, temas, type Perfil } from './perfil'
import { textoAvisos, useAvisos } from './avisos'
import { conectar, useAjustesDeVoz } from './voz'

const secciones = ['vos', 'salud', 'apartados', 'aspecto', 'avisos', 'voz', 'categorías', 'cuenta'] as const
export type Seccion = (typeof secciones)[number]
const titulos = { vos: 'Vos', salud: 'Salud', apartados: 'Apartados', aspecto: 'Aspecto', avisos: 'Avisos', voz: 'Voz & IA', categorías: 'Categorías', cuenta: 'Cuenta' }

type Props = {
  plan: Planner
  hoy: string
  correo?: string
  estado?: { texto: string; bien: boolean }
  nombre: string // el elegido o, si no hay, el de Google
  foto?: string
  conGoogle: boolean
  editar: (p: Partial<Perfil>) => void
  apartados: ReactNode
  categorias: ReactNode
  salud: ReactNode
  cuenta: ReactNode
  voz: ReactNode
  avisos: ReactNode
  seccion: Seccion
  ayuda: () => void
  novedades: boolean
  setSeccion: (s: Seccion) => void
}

export default function PantallaPerfil({ plan, hoy, correo, estado, nombre, foto, conGoogle, editar, apartados, categorias, salud, cuenta, voz, avisos, ayuda, novedades, seccion, setSeccion }: Props) {
  const estadoAvisos = useAvisos()
  const [fallo, setFallo] = useState(false)
  const [renombrando, setRenombrando] = useState(false)
  const [archivo, setArchivo] = useState<File>()
  const { perfil } = plan
  const { racha, mejor, total } = numeros(plan, hoy)
  const a = perfil.avatar

  const movil = useMovil()
  const { studio } = useAjustesDeVoz()
  const [conVoz, setConVoz] = useState<boolean>()
  useEffect(() => {
    if (!studio) return setConVoz(undefined)
    let vale = true
    void conectar(studio).then(c => { if (vale) setConVoz(c.ok) })
    return () => { vale = false }
  }, [studio])
  const renglon = 'flex w-full items-center justify-between gap-3 border-b border-linea py-2.5 text-left text-sm'

  const elegirFoto = (
    <input type="file" accept="image/*" className="sr-only"
      onChange={e => { setFallo(false); setArchivo(e.target.files?.[0]); e.target.value = '' }} />
  )

  return (
    <>
      <div className="-mx-4 mb-5 flex items-center border-b border-linea px-4 pb-2 md:hidden">
        <p className="mr-auto text-xl font-bold">Perfil & Ajustes</p>
        <button onClick={ayuda} aria-label={novedades ? 'Ayuda y tutorial, hay novedades' : 'Ayuda y tutorial'} className="relative grid size-11 place-items-center text-suave"><Icono de="ayuda" className="size-6" />{novedades && <span className="absolute top-2 right-2 size-2.5 rounded-full bg-acento" />}</button>
        <button onClick={() => setSeccion('aspecto')} aria-label="Ajustes de aspecto" className="-mr-2 grid size-11 place-items-center text-suave"><Icono de="rueda" className="size-6" /></button>
      </div>
      <header className="flex items-center gap-5">
        <label className="group relative shrink-0 cursor-pointer rounded-full focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-acento">
          <Avatar perfil={perfil} nombre={nombre} foto={foto} className="aro size-26 text-5xl transition-opacity group-hover:opacity-80" />
          <span className="absolute -right-1 -bottom-1 grid size-9 place-items-center rounded-full border-2 border-linea bg-ficha">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l1.8-2.5h6.4L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.3" /></svg>
          </span>
          <span className="sr-only">Cambiar foto de perfil</span>
          {elegirFoto}
        </label>
        <div className="min-w-0 flex-1">
          {renombrando ? (
            <form className="flex gap-2" onSubmit={e => {
              e.preventDefault()
              editar({ nombre: String(new FormData(e.currentTarget).get('nombre')).trim() })
              setRenombrando(false)
            }}>
              <input name="nombre" autoFocus defaultValue={nombre} maxLength={40} aria-label="Tu nombre" placeholder="Tu nombre" autoComplete="given-name"
                onFocus={e => e.target.select()} onKeyDown={e => e.key === 'Escape' && setRenombrando(false)} className="campo text-lg" />
              <button className="boton-fuerte">Guardar</button>
            </form>
          ) : (
            <h1 className="text-2xl font-bold tracking-tight">
              <button onClick={() => setRenombrando(true)} className="group flex items-center gap-2 text-left">
                <span className="min-w-0 break-words">{nombre || 'Tu nombre'}</span>
                <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-acento" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" /></svg>
                <span className="sr-only">, cambiar nombre</span>
              </button>
            </h1>
          )}
          {correo && <p className="truncate text-sm text-suave">{correo}</p>}
          <p className="mt-2 inline-block rounded-full border border-[#e8b84a]/40 bg-[#e8b84a]/15 px-3 py-0.5 text-xs dorado">Planner Plus ✨</p>
        </div>
      </header>
      {fallo && <p role="alert" className="mt-3">No se pudo usar esa imagen. Probá con un JPG o PNG.</p>}
      {archivo && (
        <EncuadrarFoto archivo={archivo} cerrar={() => setArchivo(undefined)}
          fallar={() => { setFallo(true); setArchivo(undefined) }}
          guardar={valor => { editar({ avatar: { tipo: 'foto', valor } }); setArchivo(undefined) }} />
      )}

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0">
      <div role="tablist" aria-label="Secciones del perfil" className="grid grid-cols-3 gap-1 rounded-2xl border md:grid-cols-8 border-linea bg-panel p-1">
        {secciones.filter(s => !movil || s !== 'categorías').map(s => (
          <button key={s} role="tab" aria-selected={seccion === s} onClick={() => setSeccion(s)}
            className={`min-h-10 rounded-xl border text-xs sm:text-sm ${seccion === s ? 'border-marca bg-marca/25 font-bold' : 'border-transparent text-suave hover:text-texto'}`}>{titulos[s]}</button>
        ))}
      </div>

      <div key={seccion} role="tabpanel" className="entra">
        {seccion === 'vos' && (
          <>
            <dl className="mt-6 grid grid-cols-3 gap-2 md:gap-4">
              {([[racha, 'días seguidos', 'fuego', '#e8743b'], [mejor, 'mejor racha', 'copa', '#e8b84a'], [total, 'completadas', 'tilde', '#43c9a5']] as const).map(([n, t, icono, color]) => (
                <div key={t} className="relative flex flex-col-reverse overflow-hidden rounded-2xl border border-linea p-3 md:p-4"
                  style={{ background: `radial-gradient(9rem 7rem at 88% 40%, color-mix(in oklab, ${color} 20%, transparent), transparent), var(--color-panel)` }}>
                  <dt className="text-xs text-suave sm:text-sm">{t}</dt>
                  <dd className="text-xl font-bold whitespace-nowrap tabular-nums md:text-2xl"><span aria-hidden="true" className="mr-1.5 text-lg md:hidden" style={{ color }}>{icono === 'fuego' ? '🔥' : icono === 'copa' ? '🏆' : '✓'}</span>{n}{icono === 'copa' && <span> {n === 1 ? 'día' : 'días'}</span>}</dd>
                  <span className="absolute top-5 right-5 max-md:hidden" style={{ color }}><Icono de={icono} className="size-4 md:size-6" /></span>
                </div>
              ))}
            </dl>
            <label className="mt-8 block font-bold">Tu frase de motivación<span className="block text-sm font-normal text-suave">Aparece al abrir la app</span>
              <input key={`f${perfil.frase}`} defaultValue={perfil.frase} maxLength={120} placeholder="Un paso a la vez. Conquistá tu semana." className="campo mt-2 font-normal"
                onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
                onBlur={e => { const v = e.target.value.trim(); if (v !== perfil.frase) editar({ frase: v }) }} />
            </label>
            <fieldset className="mt-6">
              <legend className="mb-3 font-bold">Tu avatar / imagen</legend>
              <div className="flex flex-wrap gap-2">
                {conGoogle && <button aria-pressed={a.tipo === 'google'} onClick={() => editar({ avatar: { tipo: 'google' } })} className="elegible">Foto de Google</button>}
                <button aria-pressed={a.tipo === 'inicial' || (!conGoogle && a.tipo === 'google')} onClick={() => editar({ avatar: { tipo: 'inicial' } })} className="elegible">Inicial</button>
                <label className={`elegible cursor-pointer focus-within:border-acento ${a.tipo === 'foto' ? 'border-acento bg-acento/15 font-bold text-texto' : ''}`}><span className="inline-flex items-center gap-2">Subir{!movil && ' foto'}<Icono de="subir" /></span>
                  {elegirFoto}
                </label>
              </div>
              <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8 md:gap-3">
                {emojis.map(e => (
                  <button key={e} aria-label={`Usar ${e}`} aria-pressed={a.tipo === 'emoji' && a.valor === e} onClick={() => editar({ avatar: { tipo: 'emoji', valor: e } })}
                    className="elegible aspect-[4/3] p-0 sm:aspect-square text-3xl md:text-4xl">{e}</button>
                ))}
              </div>
            </fieldset>
          </>
        )}
        {seccion === 'aspecto' && <><Aspecto perfil={perfil} editar={editar} />{movil && <div data-guia="categorias" className="mt-8"><h2 className="text-lg font-bold">Categorías</h2>{categorias}</div>}</>}
        {seccion === 'apartados' && apartados}
        {seccion === 'salud' && <div className="mt-6"><h2 className="mb-3 text-lg font-bold">Tu salud y tus objetivos</h2>{salud}</div>}
        {seccion === 'avisos' && avisos}
        {seccion === 'voz' && voz}
        {seccion === 'categorías' && !movil && categorias}
        {seccion === 'cuenta' && cuenta}
      </div>
      </div>

      <p className="rounded-xl border border-linea bg-panel px-4 py-3 text-sm text-suave md:hidden">Sincronización: <span className={estado?.bien ? 'text-[#3fc380]' : 'text-texto'}>{estado ? estado.bien ? 'Conectado' : estado.texto : 'Sin cuenta'}</span> · Voz local: <span className={conVoz ? 'text-[#3fc380]' : 'text-texto'}>{conVoz ? 'Sí' : 'No'}</span></p>
      <aside className="tarjeta max-md:hidden" aria-label="Sincronización y ajustes">
        <h2 className="mb-1 font-bold">Sincronización & Ajustes</h2>
        <button className={renglon} onClick={() => setSeccion('cuenta')}><span className="text-suave">Sincronización</span>
          <span className="flex items-center gap-2 text-right">{estado?.texto ?? 'Solo en este dispositivo'}<span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${estado?.bien ? 'bg-[#3fc380]' : 'bg-[#e8b84a]'}`} /></span></button>
        <button className={renglon} onClick={() => setSeccion('voz')}><span className="text-suave">Voz local</span>
          <span className="flex items-center gap-2">{!studio ? 'Sin conectar' : conVoz === undefined ? 'Buscando…' : conVoz ? 'Conectado' : 'No responde'}<span aria-hidden="true" className={`size-2.5 rounded-full ${conVoz ? 'bg-[#3fc380]' : 'bg-suave/50'}`} /></span></button>
        <button className={renglon} onClick={() => setSeccion('avisos')}><span className="text-suave">Avisos</span>
          <span className="flex items-center gap-2 text-right">{estadoAvisos === 'activos' ? textoAvisos(perfil.avisos) : 'Apagados'}<span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${estadoAvisos === 'activos' ? 'bg-[#3fc380]' : 'bg-suave/50'}`} /></span></button>
        <button className={renglon} onClick={() => setSeccion('aspecto')}><span className="text-suave">Tema</span>{temas[perfil.tema].nombre}{perfil.tema === 'noche' && ' (Predeterminado)'}</button>
        <p className={`${renglon} border-b-0`}><span className="text-suave">Idioma</span>Español</p>
        <button className="boton mt-3 w-full py-2" onClick={() => exportar(plan)}>Exportar datos</button>
      </aside>
      </div>
    </>
  )
}
