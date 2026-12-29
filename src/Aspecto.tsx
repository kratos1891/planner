import type { ReactNode } from 'react'
import { acentos, esquinas, fondos, letras, tamaños, temas, type Perfil } from './perfil'

type Props = { perfil: Perfil; editar: (p: Partial<Perfil>) => void }

const Grupo = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <fieldset className="mt-8">
    <legend className="mb-3 text-lg font-bold">{titulo}</legend>
    <div className="flex flex-wrap gap-2">{children}</div>
  </fieldset>
)

export default function Aspecto({ perfil: p, editar }: Props) {
  const opciones = <K extends 'fondo' | 'letra' | 'tamaño' | 'esquinas'>(campo: K, lista: Record<string, string>) =>
    Object.entries(lista).map(([k, nombre]) => (
      <button key={k} aria-pressed={p[campo] === k} onClick={() => editar({ [campo]: k })} className="elegible">{nombre}</button>
    ))
  const interruptor = (campo: 'animaciones' | 'festejo', nombre: string, detalle: string) => (
    <button role="switch" aria-checked={p[campo]} onClick={() => editar({ [campo]: !p[campo] })}
      className="flex w-full items-center gap-4 rounded-2xl border border-linea bg-panel p-4 text-left">
      <span className="mr-auto"><span className="block font-medium">{nombre}</span><span className="text-sm text-suave">{detalle}</span></span>
      <span className={`h-7 w-12 shrink-0 rounded-full p-1 transition-colors ${p[campo] ? 'bg-acento' : 'bg-linea'}`}>
        <span className={`block size-5 rounded-full transition-transform ${p[campo] ? 'translate-x-5 bg-fondo' : 'bg-suave'}`} />
      </span>
    </button>
  )
  const propio = !acentos.includes(p.acento)
  return (
    <>
      <Grupo titulo="Tema">
        {Object.entries(temas).map(([k, t]) => (
          <button key={k} aria-pressed={p.tema === k} onClick={() => editar({ tema: k as Perfil['tema'] })} className="elegible flex items-center gap-2.5">
            <span className="size-6 rounded-full border border-suave" style={{ background: `linear-gradient(135deg, ${t.colores[0]} 50%, ${t.colores[1]} 50%)` }} />
            {t.nombre}
          </button>
        ))}
      </Grupo>
      <Grupo titulo="Color principal">
        {acentos.map((c, i) => (
          <button key={c} aria-label={`Color ${i + 1}`} aria-pressed={p.acento === c} onClick={() => editar({ acento: c })}
            className={`size-11 rounded-full border-4 ${p.acento === c ? 'border-texto' : 'border-transparent'}`} style={{ background: c }} />
        ))}
        <label className={`relative grid size-11 cursor-pointer place-items-center rounded-full border-4 focus-within:border-texto ${propio ? 'border-texto' : 'border-transparent'}`}
          style={{ background: propio ? p.acento : 'conic-gradient(#ff9482, #f2bd5c, #5fd6a8, #6cc4f5, #b99bff, #ff9482)' }}>
          <input type="color" aria-label="Elegir otro color" value={p.acento} onChange={e => editar({ acento: e.target.value })}
            className="absolute inset-0 size-full cursor-pointer opacity-0" />
        </label>
      </Grupo>
      <Grupo titulo="Fondo">{opciones('fondo', fondos)}</Grupo>
      <Grupo titulo="Letra">{opciones('letra', letras)}</Grupo>
      <Grupo titulo="Tamaño del texto">{opciones('tamaño', tamaños)}</Grupo>
      <Grupo titulo="Esquinas">{opciones('esquinas', esquinas)}</Grupo>
      <div className="mt-8 space-y-2">
        {interruptor('animaciones', 'Animaciones', 'Si tu dispositivo pide menos movimiento, se respeta.')}
        {interruptor('festejo', 'Festejar el día completo', 'Papelitos al terminar lo último de hoy.')}
      </div>
    </>
  )
}
