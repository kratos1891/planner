import { useState } from 'react'
import { ajustar, alternarTarjeta, apartadosDe, borrarApartado, cambiarApartado, enHoy, esPropio, inicioDe, largoNombre, menuDe, ordenarApartados, seOculta, tarjetas, tarjetasDeHoy, type EnMenu } from './apartados'
import { vistas, type Pantalla, type Planner, type Vista } from './datos'
import Interruptor, { Perilla } from './Interruptor'
import { Icono, IconoApartado } from './iconos'
import { EditarApartado } from './Propio'
import { dibujitos } from './propios'
import { useMovil } from './useMovil'
import { useOrden } from './useOrden'

type Props = {
  plan: Planner
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  ir: (v: Pantalla) => void
}

/** Perfil, Apartados: qué se ve en el menú y en Hoy, en qué orden y con qué nombre. */
export default function Apartados({ plan, cambiar, ir }: Props) {
  const lista = apartadosDe(plan)
  const [abierto, setAbierto] = useState<Pantalla>()
  const [creando, setCreando] = useState(false)
  const { lista: filas, fila, asa, mueve } = useOrden(lista.map(a => a.id), ids => cambiar(p => ordenarApartados(p, ids)))
  const comoSeVe = (p: Planner) => JSON.stringify([apartadosDe(p).map(({ orden: _, ...a }) => a), tarjetas(p)])
  const tocado = comoSeVe(plan) !== comoSeVe(deFabrica(plan))

  return (
    <>
      <section data-guia="apartados" className="mt-6">
        <h2 className="text-lg font-bold">Tu menú</h2>
        <p className="mt-1 text-sm text-suave">Mostrá solo lo que usás, en el orden que quieras y con el nombre que te guste. Lo que escondés no se borra.</p>
        <ul ref={filas} className="mt-4 space-y-2">
          {lista.map((a, i) => (
            <li key={a.id} style={fila(a.id, i)} className={`rounded-2xl border bg-panel p-1.5 ${mueve === a.id ? 'border-acento shadow-xl' : 'border-linea'}`}>
              <div className={`flex items-center gap-1 ${a.oculto ? 'opacity-60' : ''}`}>
                <button {...asa(a.id, i, a.nombre)} />
                <button onClick={() => setAbierto(abierto === a.id ? undefined : a.id)} aria-expanded={abierto === a.id} aria-label={`Cambiar el dibujo de ${a.nombre}`}
                  className="grid size-11 shrink-0 place-items-center rounded-xl bg-ficha hover:text-acento"><IconoApartado a={a} /></button>
                <Nombre a={a} guardar={nombre => cambiar(p => cambiarApartado(p, a.id, { nombre }))} />
                {seOculta(a.id) ? (
                  <button onClick={() => cambiar(p => cambiarApartado(p, a.id, { oculto: !a.oculto }))} role="switch" aria-checked={!a.oculto} aria-label={`Mostrar ${a.nombre} en el menú`} className="shrink-0 px-1.5 py-2"><Perilla si={!a.oculto} /></button>
                ) : <span className="shrink-0 px-2 text-xs text-suave">Siempre</span>}
              </div>
              {abierto === a.id && (
                <div className="entra border-t border-linea px-2 pt-3 pb-1.5 mt-1.5">
                  <div role="group" aria-label={`Dibujo de ${a.nombre}`} className="grid grid-cols-8 gap-1 sm:grid-cols-10">
                    {!esPropio(a.id) && <button aria-pressed={!a.icono} aria-label="El de siempre" title="El de siempre" onClick={() => cambiar(p => cambiarApartado(p, a.id, { icono: undefined }))} className="grid aspect-square place-items-center rounded-lg border border-transparent hover:bg-ficha aria-pressed:border-acento"><IconoApartado a={{ id: a.id }} className="size-5" /></button>}
                    {dibujitos.map(e => <button key={e} aria-label={`Usar ${e}`} aria-pressed={a.icono === e} onClick={() => cambiar(p => cambiarApartado(p, a.id, { icono: e }))} className="grid aspect-square place-items-center rounded-lg border border-transparent text-xl hover:bg-ficha aria-pressed:border-acento">{e}</button>)}
                  </div>
                  {(enHoy.includes(a.id as Vista) || esPropio(a.id)) && <Interruptor className="mt-3 border-t border-linea pt-3" si={!a.sinHoy} cambiar={() => cambiar(p => cambiarApartado(p, a.id, { sinHoy: !a.sinHoy }))} nombre="Resumirlo en Hoy" detalle="Con lo de ese día, en la tarjeta “También hoy”." />}
                  {esPropio(a.id) && (
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-linea pt-3">
                      <button onClick={() => ir(a.id)} className="boton py-2 text-sm">Cambiar lo que tiene</button>
                      <button onClick={() => cambiar(p => borrarApartado(p, a.id), `Apartado “${a.nombre}” borrado, con lo que tenía`)} className="boton py-2 text-sm text-alerta">Borrar apartado</button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
        <button data-guia="crear-apartado" onClick={() => setCreando(true)} className="mt-2 w-full rounded-2xl border border-dashed border-suave/60 p-3.5 text-left hover:border-acento"><b>+ Crear un apartado</b><span className="block text-sm text-suave">Agua, gastos, estudio, mascotas: lo que quieras llevar.</span></button>
        <label className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-linea bg-panel p-4">
          <span className="mr-auto font-medium">Al abrir el planner, mostrar</span>
          <select value={inicioDe(plan)} onChange={e => cambiar(p => ajustar(p, 'inicio', e.target.value === 'hoy' ? undefined : e.target.value as Pantalla))} className="campo w-auto max-w-full">
            {menuDe(plan).map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select>
        </label>
      </section>

      {creando && <EditarApartado plan={plan} cambiar={cambiar} cerrar={() => setCreando(false)} creado={ir} />}
      <EnHoy plan={plan} cambiar={cambiar} />

      {tocado && (
        <button onClick={() => cambiar(deFabrica, 'El menú y Hoy quedaron como al principio')} className="mt-6 text-sm text-suave underline underline-offset-4 hover:text-texto">Volver el menú y Hoy a como venían</button>
      )}
    </>
  )
}

/** Los propios se quedan, antes de Perfil. */
const deFabrica = (p: Planner): Planner => {
  const propios = p.apartados.filter(a => esPropio(a.id))
  const limpio = ajustar({ ...p, apartados: propios }, 'hoy', undefined)
  return propios.length ? ordenarApartados(limpio, [...vistas.slice(0, -1), ...propios.map(a => a.id), 'perfil']) : limpio
}

function Nombre({ a, guardar }: { a: EnMenu; guardar: (nombre: string) => void }) {
  return (
    <input key={a.nombre} defaultValue={a.nombre} maxLength={largoNombre} aria-label={`Nombre de ${a.nombre}`} enterKeyHint="done"
      onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
      onBlur={e => { const n = e.target.value.trim(); if (n === a.nombre) return; if (!n) e.target.value = a.nombre; guardar(n) }}
      className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-2" />
  )
}

/** Las tarjetas de Hoy. En el celular son menos: lo demás tiene su propia pantalla. */
function EnHoy({ plan, cambiar }: Pick<Props, 'plan' | 'cambiar'>) {
  const movil = useMovil()
  const todas = tarjetas(plan), van = todas.filter(t => t.id !== 'horarios' && (!movil || t.id === 'apartados' || t.id === 'habitos'))
  const { lista, fila, asa, mueve } = useOrden(van.map(t => t.id), ids => {
    // Las que no se ven acá conservan su lugar
    const cola = [...ids], orden = todas.map(t => van.some(v => v.id === t.id) ? cola.shift()! : t.id)
    cambiar(p => ajustar(p, 'hoy', { ...p.ajustes.hoy, orden }))
  })
  const ver = (id: (typeof todas)[number]['id'], oculta: boolean) => (
    <button role="switch" aria-checked={!oculta} aria-label={`Mostrar ${tarjetasDeHoy[id]} en Hoy`} onClick={() => cambiar(p => alternarTarjeta(p, id))} className="shrink-0 px-1.5 py-2"><Perilla si={!oculta} /></button>
  )
  const clase = 'flex items-center gap-1 rounded-2xl border bg-panel p-1.5'
  return (
    <section data-guia="tarjetas-hoy" className="mt-8">
      <h2 className="text-lg font-bold">Las tarjetas de Hoy</h2>
      <p className="mt-1 text-sm text-suave">Tu lista del día va siempre primero. Lo demás, como quieras.</p>
      <ul ref={lista} className="mt-4 space-y-2">
        {van.map((t, i) => (
          <li key={t.id} style={fila(t.id, i)} className={`${clase} ${mueve === t.id ? 'border-acento shadow-xl' : 'border-linea'}`}>
            <button {...asa(t.id, i, tarjetasDeHoy[t.id])} /><span className={`mr-auto min-w-0 ${t.oculta ? 'text-suave' : ''}`}>{tarjetasDeHoy[t.id]}</span>{ver(t.id, t.oculta)}
          </li>
        ))}
      </ul>
      {!movil && (
        <div className={`${clase} mt-2 border-linea`}><span aria-hidden="true" className="grid size-11 shrink-0 place-items-center text-suave"><Icono de="reloj" className="size-5" /></span>
          <span className="mr-auto min-w-0">{tarjetasDeHoy.horarios}<span className="block text-xs text-suave">Va siempre en el medio</span></span>{ver('horarios', !!todas.find(t => t.id === 'horarios')?.oculta)}</div>
      )}
    </section>
  )
}
