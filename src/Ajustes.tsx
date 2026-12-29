import { useState, type FormEvent, type ReactNode } from 'react'
import { borrarCategoria, nuevoId, paleta, type Categoria, type Planner } from './datos'

type Props = {
  plan: Planner
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  tema: 'oscuro' | 'claro'
  setTema: (t: 'oscuro' | 'claro') => void
  children: ReactNode
}

function Colores({ valor, elegir }: { valor: string; elegir: (c: string) => void }) {
  return (
    <div className="entra mt-3 flex flex-wrap gap-2">
      {paleta.map((c, i) => (
        <button key={c} type="button" aria-label={`Color ${i + 1}`} aria-pressed={c === valor} onClick={() => elegir(c)}
          className={`size-9 rounded-full border-3 ${c === valor ? 'border-texto' : 'border-transparent'}`} style={{ background: c }} />
      ))}
    </div>
  )
}

export default function Ajustes({ plan, cambiar, tema, setTema, children }: Props) {
  const [abierta, setAbierta] = useState<string | null>(null)
  const editar = (id: string, c: Partial<Categoria>) =>
    cambiar(p => ({ ...p, categorias: p.categorias.map(x => x.id === id ? { ...x, ...c } : x) }))

  const agregar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const nombre = String(new FormData(e.currentTarget).get('nombre')).trim()
    if (!nombre) return
    cambiar(p => ({
      ...p,
      categorias: [...p.categorias, {
        id: nuevoId(), nombre, orden: Date.now(),
        color: paleta.find(c => !p.categorias.some(x => x.color === c)) ?? paleta[p.categorias.length % paleta.length],
      }],
    }))
    e.currentTarget.reset()
  }

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Ajustes</h1>
      <h2 className="mt-8 mb-3 text-lg font-bold">Categorías</h2>
      <ul className="space-y-2">
        {plan.categorias.map(c => (
          <li key={c.id} className="rounded-2xl border border-linea bg-panel p-2">
            <div className="flex items-center gap-2">
              <button aria-label={`Cambiar color de ${c.nombre}`} aria-expanded={abierta === c.id}
                onClick={() => setAbierta(abierta === c.id ? null : c.id)} className="grid size-11 shrink-0 place-items-center">
                <span className="size-6 rounded-full" style={{ background: c.color }} />
              </button>
              <input key={c.nombre} defaultValue={c.nombre} maxLength={40} aria-label={`Nombre de ${c.nombre}`}
                onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
                onBlur={e => {
                  const nombre = e.target.value.trim()
                  if (!nombre) e.target.value = c.nombre
                  else if (nombre !== c.nombre) editar(c.id, { nombre })
                }}
                className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-2" />
              <button aria-label={`Borrar ${c.nombre}`} className="size-11 shrink-0 text-suave hover:text-texto"
                onClick={() => cambiar(p => borrarCategoria(p, c.id), `Categoría ${c.nombre} borrada`)}>✕</button>
            </div>
            {abierta === c.id && <div className="px-2 pb-2"><Colores valor={c.color} elegir={color => editar(c.id, { color })} /></div>}
          </li>
        ))}
      </ul>
      <form onSubmit={agregar} className="mt-3 flex gap-2">
        <input name="nombre" required maxLength={40} placeholder="Nueva categoría" aria-label="Nueva categoría" className="campo" />
        <button className="boton-fuerte">Agregar</button>
      </form>
      <p className="mt-2 text-sm text-suave">Si borrás una categoría, sus actividades se conservan sin categoría.</p>

      <h2 className="mt-8 mb-3 text-lg font-bold">Aspecto</h2>
      <div className="flex gap-2">
        {(['oscuro', 'claro'] as const).map(t => (
          <button key={t} aria-pressed={tema === t} onClick={() => setTema(t)}
            className={`boton capitalize ${tema === t ? 'border-acento bg-acento/15 font-bold' : ''}`}>{t}</button>
        ))}
      </div>
      {children}
    </>
  )
}
