import { useState, type ReactNode } from 'react'
import Aspecto from './Aspecto'
import Avatar from './Avatar'
import { numeros, type Planner } from './datos'
import EncuadrarFoto from './EncuadrarFoto'
import { emojis, type Perfil } from './perfil'

const secciones = ['vos', 'aspecto', 'voz', 'categorías', 'cuenta'] as const

type Props = {
  plan: Planner
  hoy: string
  nombre: string // el elegido o, si no hay, el de Google
  foto?: string
  conGoogle: boolean
  editar: (p: Partial<Perfil>) => void
  categorias: ReactNode
  cuenta: ReactNode
  voz: ReactNode
}

export default function PantallaPerfil({ plan, hoy, nombre, foto, conGoogle, editar, categorias, cuenta, voz }: Props) {
  const [seccion, setSeccion] = useState<(typeof secciones)[number]>('vos')
  const [fallo, setFallo] = useState(false)
  const [renombrando, setRenombrando] = useState(false)
  const [archivo, setArchivo] = useState<File>()
  const { perfil } = plan
  const { racha, mejor, total } = numeros(plan, hoy)
  const a = perfil.avatar

  const elegirFoto = (
    <input type="file" accept="image/*" className="sr-only"
      onChange={e => { setFallo(false); setArchivo(e.target.files?.[0]); e.target.value = '' }} />
  )

  return (
    <>
      <header className="flex items-center gap-4">
        <label className="group relative shrink-0 cursor-pointer rounded-full focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-acento">
          <Avatar perfil={perfil} nombre={nombre} foto={foto} className="size-24 text-5xl transition-opacity group-hover:opacity-80" />
          <span className="absolute -right-1 -bottom-1 grid size-9 place-items-center rounded-full border-3 border-fondo bg-acento text-fondo">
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
            <h1 className="text-3xl font-bold tracking-tight">
              <button onClick={() => setRenombrando(true)} className="group flex items-center gap-2 text-left">
                <span className="min-w-0 break-words">{nombre || 'Tu nombre'}</span>
                <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-acento" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" /></svg>
                <span className="sr-only">, cambiar nombre</span>
              </button>
            </h1>
          )}
          {perfil.frase && <p className="break-words text-suave">{perfil.frase}</p>}
        </div>
      </header>
      {fallo && <p role="alert" className="mt-3">No se pudo usar esa imagen. Probá con un JPG o PNG.</p>}
      {archivo && (
        <EncuadrarFoto archivo={archivo} cerrar={() => setArchivo(undefined)}
          fallar={() => { setFallo(true); setArchivo(undefined) }}
          guardar={valor => { editar({ avatar: { tipo: 'foto', valor } }); setArchivo(undefined) }} />
      )}

      <div role="tablist" aria-label="Secciones del perfil" className="mt-6 grid grid-cols-5 gap-1 rounded-2xl border border-linea bg-panel p-1">
        {secciones.map(s => (
          <button key={s} role="tab" aria-selected={seccion === s} onClick={() => setSeccion(s)}
            className={`min-h-10 rounded-xl text-xs capitalize sm:text-sm ${seccion === s ? 'bg-acento/20 font-bold text-acento' : 'text-suave hover:text-texto'}`}>{s}</button>
        ))}
      </div>

      <div key={seccion} role="tabpanel" className="entra">
        {seccion === 'vos' && (
          <>
            <dl className="mt-6 grid grid-cols-3 gap-2 text-center">
              {[[racha, 'días seguidos'], [mejor, 'mejor racha'], [total, 'completadas']].map(([n, t]) => (
                <div key={t} className="flex flex-col-reverse rounded-2xl border border-linea bg-panel p-3">
                  <dt className="text-xs text-suave sm:text-sm">{t}</dt><dd className="text-3xl font-bold tabular-nums">{n}</dd>
                </div>
              ))}
            </dl>
            <label className="mt-8 block font-bold">Tu frase
              <input key={`f${perfil.frase}`} defaultValue={perfil.frase} maxLength={120} placeholder="Aparece al abrir la app" className="campo mt-2 font-normal"
                onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
                onBlur={e => { const v = e.target.value.trim(); if (v !== perfil.frase) editar({ frase: v }) }} />
            </label>
            <fieldset className="mt-6">
              <legend className="mb-3 font-bold">Tu imagen</legend>
              <div className="flex flex-wrap gap-2">
                {conGoogle && <button aria-pressed={a.tipo === 'google'} onClick={() => editar({ avatar: { tipo: 'google' } })} className="elegible">Foto de Google</button>}
                <button aria-pressed={a.tipo === 'inicial' || (!conGoogle && a.tipo === 'google')} onClick={() => editar({ avatar: { tipo: 'inicial' } })} className="elegible">Inicial</button>
                <label className={`elegible cursor-pointer focus-within:border-acento ${a.tipo === 'foto' ? 'border-acento bg-acento/15 font-bold text-texto' : ''}`}>Subir foto
                  {elegirFoto}
                </label>
              </div>
              <div className="mt-3 grid grid-cols-8 gap-1.5">
                {emojis.map(e => (
                  <button key={e} aria-label={`Usar ${e}`} aria-pressed={a.tipo === 'emoji' && a.valor === e} onClick={() => editar({ avatar: { tipo: 'emoji', valor: e } })}
                    className="elegible aspect-square p-0 text-2xl">{e}</button>
                ))}
              </div>
            </fieldset>
          </>
        )}
        {seccion === 'aspecto' && <Aspecto perfil={perfil} editar={editar} />}
        {seccion === 'voz' && voz}
        {seccion === 'categorías' && categorias}
        {seccion === 'cuenta' && cuenta}
      </div>
    </>
  )
}
