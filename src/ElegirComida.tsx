import { useState } from 'react'
import { nombreDia, nuevoId, type Planner } from './datos'
import { cambiarMomentos, comidaDe, borrarPlato, guardarPlato, largoComida, maximoIngredientes, maximoMomentos, momentosDe, momentosDeFabrica, opciones, platoNuevo, ponerComida, queLleva, type Momento, type Plato } from './comidas'
import { simple } from './frase'
import { Icono } from './iconos'
import { partirRenglones } from './listas'
import { claseHoja, useHoja } from './useHoja'

type Cambiar = (f: (p: Planner) => Planner, aviso?: string) => void

/** Qué se come en ese momento: escribirlo, o elegir de tus platos y de las ideas. */
export default function ElegirComida({ plan, fecha, momento, cambiar, cerrar }: { plan: Planner; fecha: string; momento: Momento; cambiar: Cambiar; cerrar: () => void }) {
  const { hoja, salir } = useHoja(cerrar)
  const era = comidaDe(plan, fecha, momento.id)
  const [texto, setTexto] = useState(era?.texto ?? '')
  const [tocado, setTocado] = useState(false)
  const todas = opciones(plan, momento), busca = tocado ? simple(texto).trim() : ''
  const van = busca ? todas.filter(o => simple(o.nombre).includes(busca)) : todas
  const elegir = (t: string, plato?: string) => { cambiar(p => ponerComida(p, fecha, momento.id, t, plato)); void salir() }
  const lleva = era && queLleva(plan, era), suyo = era?.plato ? plan.platos.find(x => x.id === era.plato) : undefined
  const grupo = (titulo: string, lista: typeof van) => lista.length > 0 && (
    <><h3 className="mt-4 text-sm text-suave">{titulo}</h3>
      <ul className="mt-1.5 flex flex-wrap gap-2">{lista.map(o => <li key={o.plato ?? o.nombre}><button aria-pressed={o.nombre === era?.texto} onClick={() => elegir(o.nombre, o.plato)} className="elegible px-3 py-2 text-left text-sm">{o.nombre}</button></li>)}</ul></>
  )
  return (
    <dialog {...hoja} aria-label={`${momento.nombre} del ${nombreDia(fecha)}`} className={claseHoja}>
      <h2 className="text-xl font-bold">{momento.nombre}</h2><p className="text-sm text-suave first-letter:uppercase">{nombreDia(fecha)}</p>
      <form onSubmit={e => { e.preventDefault(); elegir(texto) }} className="mt-3 flex gap-2">
        <input value={texto} onChange={e => { setTexto(e.target.value); setTocado(true) }} onFocus={e => e.target.select()} maxLength={largoComida} placeholder="Escribí o elegí abajo" aria-label="Qué vas a comer" enterKeyHint="done" autoComplete="off" className="campo" />
        <button className="boton-fuerte">Listo</button>
      </form>
      {lleva && lleva.length > 0 && !tocado && <p className="mt-2 text-sm text-suave">Lleva {lleva.join(', ').toLowerCase()}.</p>}
      {era && !tocado && (suyo?.nota || suyo?.enlace) && <div className="mt-2 text-sm">
        {suyo.nota && <details><summary className="cursor-pointer font-bold text-acento">Ver la receta</summary><p className="mt-1 whitespace-pre-line break-words">{suyo.nota}</p></details>}
        {suyo.enlace && <a href={suyo.enlace} target="_blank" rel="noreferrer" className="inline-block py-1 font-bold text-acento">Ver el original ↗</a>}
      </div>}
      {grupo('Tus platos', van.filter(o => o.suyo))}
      {grupo('Ideas', van.filter(o => !o.suyo))}
      <div className="sticky -bottom-5 -mx-5 mt-5 -mb-5 flex gap-2 border-t border-linea bg-panel px-5 py-3">
        {era && <button onClick={() => { cambiar(p => ponerComida(p, fecha, momento.id, ''), 'Comida borrada'); void salir() }} className="boton text-alerta">Borrar</button>}
        <button onClick={() => void salir()} className="boton ml-auto">Cerrar</button>
      </div>
    </dialog>
  )
}

/** Un plato tuyo, con lo que hay que comprar para hacerlo. */
export function EditarPlato({ plan, plato, cambiar, cerrar }: { plan: Planner; plato?: Plato; cambiar: Cambiar; cerrar: () => void }) {
  const { hoja, salir } = useHoja(cerrar)
  const [x, setX] = useState<Plato>(() => plato ?? platoNuevo(''))
  const [lleva, setLleva] = useState(plato?.ingredientes?.join(', ') ?? '')
  const momentos = momentosDe(plan), van = x.momentos ?? []
  const guardar = () => {
    const { ingredientes: _i, nota, momentos: _m, ...resto } = x, ingredientes = [...new Set(partirRenglones(lleva).map(t => t.slice(0, 60)))].slice(0, maximoIngredientes)
    cambiar(p => guardarPlato(p, { ...resto, nombre: x.nombre.trim(), ...(ingredientes.length && { ingredientes }), ...(nota?.trim() && { nota: nota.trim() }), ...(van.length && { momentos: van }) }), 'Plato guardado')
    void salir()
  }
  return (
    <dialog {...hoja} aria-label={plato ? plato.nombre : 'Plato nuevo'} className={claseHoja}>
      <form onSubmit={e => { e.preventDefault(); guardar() }}>
        <h2 className="text-xl font-bold">{plato ? 'Editar plato' : 'Plato nuevo'}</h2>
        {plato?.enlace && <a href={plato.enlace} target="_blank" rel="noreferrer" className="mt-1 inline-block py-1 text-sm font-bold text-acento">Ver el original ↗</a>}
        <label className="mt-4 block text-sm text-suave">Nombre<input required pattern=".*\S.*" autoFocus={!plato} value={x.nombre} maxLength={largoComida} onChange={e => setX({ ...x, nombre: e.target.value })} placeholder="Ñoquis de la abuela" className="campo mt-1 text-texto" /></label>
        <label className="mt-3 block text-sm text-suave">Qué lleva, separado por comas<textarea rows={3} value={lleva} maxLength={1500} onChange={e => setLleva(e.target.value)} placeholder="Papas, harina, huevos, salsa de tomate" className="campo mt-1 max-h-60 field-sizing-content text-texto" /></label>
        <p className="mt-1 text-sm text-suave">Con esto se arma tu lista de compras.</p>
        <fieldset className="mt-3"><legend className="text-sm text-suave">¿Para cuándo va?</legend>
          <div className="mt-1 flex flex-wrap gap-2">{momentos.map(m => <button key={m.id} type="button" aria-pressed={van.includes(m.id)} onClick={() => setX({ ...x, momentos: van.includes(m.id) ? van.filter(i => i !== m.id) : [...van, m.id] })} className="elegible px-3 py-2 text-sm">{m.nombre}</button>)}</div>
        </fieldset>
        <label className="mt-3 block text-sm text-suave">Receta o nota (opcional)<textarea rows={3} value={x.nota ?? ''} maxLength={2000} onChange={e => setX({ ...x, nota: e.target.value })} className="campo mt-1 max-h-60 field-sizing-content text-texto" /></label>
        <div className="sticky -bottom-5 -mx-5 mt-5 -mb-5 flex gap-2 border-t border-linea bg-panel px-5 py-3">
          {plato && <button type="button" onClick={() => { cambiar(p => borrarPlato(p, plato.id), `“${plato.nombre}” borrado de tus platos`); void salir() }} className="boton text-alerta">Borrar</button>}
          <button type="button" onClick={() => void salir()} className="boton ml-auto">Cancelar</button><button className="boton-fuerte">Guardar</button>
        </div>
      </form>
    </dialog>
  )
}

/** Cuántas comidas hay por día, cómo se llaman y a qué hora son. */
export function EditarMomentos({ plan, cambiar, cerrar }: { plan: Planner; cambiar: Cambiar; cerrar: () => void }) {
  const { hoja, salir } = useHoja(cerrar)
  const [ms, setMs] = useState(momentosDe(plan))
  const poner = (id: string, x: Partial<Momento>) => setMs(ms.map(m => m.id === id ? { ...m, ...x } : m))
  const falta = momentosDeFabrica.filter(f => !ms.some(m => m.id === f.id))
  const guardar = () => {
    const limpios = ms.filter(m => m.nombre.trim()).map(m => ({ id: m.id, nombre: m.nombre.trim(), ...(m.hora && { hora: m.hora }) })).sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99'))
    if (limpios.length) cambiar(p => cambiarMomentos(p, limpios), 'Comidas del día cambiadas')
    void salir()
  }
  return (
    <dialog {...hoja} aria-label="Las comidas del día" className={claseHoja}>
      <form onSubmit={e => { e.preventDefault(); guardar() }}>
        <h2 className="text-xl font-bold">Las comidas del día</h2>
        <p className="mt-1 text-sm text-suave">Las que hacés vos, con el nombre y la hora que quieras. Lo planeado en una que saques no se borra: vuelve si la volvés a poner.</p>
        <ul className="mt-3 space-y-2">
          {ms.map(m => (
            <li key={m.id} className="flex items-center gap-2">
              <input value={m.nombre} maxLength={24} aria-label="Nombre" onChange={e => poner(m.id, { nombre: e.target.value })} className="campo" />
              <input type="time" value={m.hora ?? ''} aria-label={`Hora de ${m.nombre}`} onChange={e => poner(m.id, { hora: e.target.value || undefined })} className="campo w-auto shrink-0" />
              <button type="button" disabled={ms.length < 2} aria-label={`Sacar ${m.nombre}`} onClick={() => setMs(ms.filter(x => x !== m))} className="grid size-10 shrink-0 place-items-center text-suave hover:text-texto disabled:opacity-30"><Icono de="cruz" /></button>
            </li>
          ))}
        </ul>
        {ms.length < maximoMomentos && (
          <div className="mt-3 flex flex-wrap gap-2">
            {falta.map(f => <button key={f.id} type="button" onClick={() => setMs([...ms, f])} className="boton px-3 py-1.5 text-sm">+ {f.nombre}</button>)}
            <button type="button" onClick={() => setMs([...ms, { id: nuevoId(), nombre: '' }])} className="boton px-3 py-1.5 text-sm">+ Otra</button>
          </div>
        )}
        <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => void salir()} className="boton">Cancelar</button><button className="boton-fuerte">Guardar</button></div>
      </form>
    </dialog>
  )
}
