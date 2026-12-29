import { useState, type ReactNode } from 'react'
import Aspecto from './Aspecto'
import Avatar from './Avatar'
import { numeros, type Planner } from './datos'
import { achicarFoto, emojis, type Perfil as Datos } from './perfil'

const secciones = ['vos', 'aspecto', 'categorías', 'cuenta'] as const

type Props = {
  plan: Planner
  hoy: string
  nombre: string // el elegido o, si no hay, el de Google
  foto?: string
  conGoogle: boolean
  editar: (p: Partial<Datos>) => void
  categorias: ReactNode
  cuenta: ReactNode
}

export default function Perfil({ plan, hoy, nombre, foto, conGoogle, editar, categorias, cuenta }: Props) {
  const [seccion, setSeccion] = useState<(typeof secciones)[number]>('vos')
  const [fallo, setFallo] = useState(false)
  const { perfil } = plan
  const { racha, mejor, total } = numeros(plan, hoy)
  const a = perfil.avatar

  const subir = async (archivo?: File) => {
    if (!archivo) return
    try {
      editar({ avatar: { tipo: 'foto', valor: await achicarFoto(archivo) } })
      setFallo(false)
    } catch { setFallo(true) }
  }

  return (
    <>
      <header className="flex items-center gap-4">
        <Avatar perfil={perfil} nombre={nombre} foto={foto} className="size-20 text-4xl" />
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight break-words">{nombre || 'Tu perfil'}</h1>
          {perfil.frase && <p className="break-words text-suave">{perfil.frase}</p>}
        </div>
      </header>

      <div role="tablist" aria-label="Secciones del perfil" className="mt-6 grid grid-cols-4 gap-1 rounded-2xl border border-linea bg-panel p-1">
        {secciones.map(s => (
          <button key={s} role="tab" aria-selected={seccion === s} onClick={() => setSeccion(s)}
            className={`min-h-10 rounded-xl text-sm capitalize ${seccion === s ? 'bg-acento/20 font-bold text-acento' : 'text-suave hover:text-texto'}`}>{s}</button>
        ))}
      </div>

      <div key={seccion} role="tabpanel" className="entra">
        {seccion === 'vos' && (
          <>
            <dl className="mt-6 grid grid-cols-3 gap-2 text-center">
              {[[racha, 'días seguidos'], [mejor, 'mejor racha'], [total, 'completadas']].map(([n, t]) => (
                <div key={t} className="flex flex-col-reverse rounded-2xl border border-linea bg-panel p-3">
                  <dt className="text-sm text-suave">{t}</dt><dd className="text-3xl font-bold tabular-nums">{n}</dd>
                </div>
              ))}
            </dl>
            <label className="mt-8 block font-bold">¿Cómo te llamo?
              <input key={`n${perfil.nombre}`} defaultValue={perfil.nombre} maxLength={40} placeholder={nombre || 'Tu nombre'} className="campo mt-2 font-normal"
                onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
                onBlur={e => { const v = e.target.value.trim(); if (v !== perfil.nombre) editar({ nombre: v }) }} />
            </label>
            <label className="mt-5 block font-bold">Tu frase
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
                  <input type="file" accept="image/*" className="sr-only" onChange={e => { void subir(e.target.files?.[0]); e.target.value = '' }} />
                </label>
              </div>
              {fallo && <p role="alert" className="mt-2">No se pudo usar esa imagen. Probá con un JPG o PNG.</p>}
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
        {seccion === 'categorías' && categorias}
        {seccion === 'cuenta' && cuenta}
      </div>
    </>
  )
}
