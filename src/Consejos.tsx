import { consejosDe, descartar, type Consejo } from './consejos'
import { clave, type Pantalla, type Planner } from './datos'

type Cambiar = (f: (p: Planner) => Planner, aviso?: string) => void

export function UnConsejo({ c, hoy, cambiar, className = '' }: { c: Consejo; hoy: string; cambiar: Cambiar; className?: string }) {
  return (
    <div className={`flex gap-3 ${className}`}>
      <span aria-hidden="true" className="text-xl leading-6">💡</span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{c.texto}</p>
        <p className="mt-0.5 text-sm text-suave">{c.detalle}{c.fuente && <> <a href={c.fuente.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-texto">{c.fuente.nombre}</a></>}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          {c.accion && <button onClick={() => cambiar(c.accion!.hacer, c.accion!.dicho)} className="py-1.5 font-bold text-acento">{c.accion.texto}</button>}
          <button onClick={() => cambiar(p => descartar(p, c.id, hoy, 7), 'Guardada por una semana')} className="py-1.5 text-suave hover:text-texto">Ahora no</button>
          <button onClick={() => cambiar(p => descartar(p, c.id, hoy), 'Esa no aparece más')} className="py-1.5 text-suave hover:text-texto">No mostrar más</button>
        </div>
      </div>
    </div>
  )
}

/** Las recomendaciones de un apartado. */
export default function Consejos({ plan, ahora, tema, cambiar, preguntar, ejemplo }: { plan: Planner; ahora: Date; tema: Pantalla; cambiar: Cambiar; preguntar: (t: string) => void; ejemplo: string }) {
  const lista = consejosDe(plan, ahora, tema)
  return (
    <section data-guia="consejos" className="tarjeta">
      <h2 className="font-bold">Recomendaciones</h2>
      <ul className="mt-2 divide-y divide-linea">
        {lista.map(c => <li key={c.id} className="py-3 first:pt-1"><UnConsejo c={c} hoy={clave(ahora)} cambiar={cambiar} /></li>)}
      </ul>
      {!lista.length && <p className="text-sm text-suave">Venís bien. Cuando haya algo para mejorar, aparece acá.</p>}
      <button onClick={() => preguntar(ejemplo)} className="mt-1 border-t border-linea pt-2.5 pb-1 text-left text-sm text-suave hover:text-texto">✨ Preguntarle al asistente: “{ejemplo}”</button>
    </section>
  )
}
