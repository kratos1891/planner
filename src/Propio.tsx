import { useState } from 'react'
import { borrarApartado, cambiarFichas, crearApartado, largoNombre, type EnMenu, type Ficha } from './apartados'
import { nombreDia, nuevoId, semanaDe, sumarDias, type Pantalla, type Planner } from './datos'
import { Icono } from './iconos'
import Interruptor from './Interruptor'
import Lista from './Lista'
import { alternarDia, anotarValor, comoViene, dibujitos, enNumero, escribirTexto, fichasDe, largoFicha, largoNota, maximoFichas, modelos, textoAvance, textoDe, tiposDeFicha, total, valorDe } from './propios'
import { claseHoja, useHoja } from './useHoja'
import { useOrden } from './useOrden'

type Cambiar = (f: (p: Planner) => Planner, aviso?: string) => void

/** Un apartado hecho por la persona, con las fichas que eligió. */
export default function Propio({ plan, a, hoy, cambiar, ir }: { plan: Planner; a: EnMenu; hoy: string; cambiar: Cambiar; ir: (v: Pantalla) => void }) {
  const [editando, setEditando] = useState(false)
  const fichas = a.fichas ?? []
  return (
    <>
      <div className="flex items-center gap-3"><h1 className="mr-auto min-w-0 truncate text-2xl font-bold tracking-tight">{a.icono} {a.nombre}</h1><button onClick={() => setEditando(true)} className="boton flex items-center gap-2 px-3 py-2 text-sm"><Icono de="lapiz" />Cambiar</button></div>
      {!fichas.length && <p className="tarjeta mt-4 text-suave">Está vacío. Tocá “Cambiar” y sumá lo que quieras llevar acá.</p>}
      <div data-guia="fichas" className="mt-4 grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {fichas.map(f => (
          <section key={f.id} className="tarjeta">
            <h2 className="font-bold break-words">{f.nombre}</h2>
            {f.tipo === 'lista' ? <Lista plan={plan} lista={f.id} nombre={f.nombre} cambiar={cambiar} />
              : f.tipo === 'nota' ? <textarea key={textoDe(plan, f)} defaultValue={textoDe(plan, f)} maxLength={largoNota} rows={5} aria-label={f.nombre} placeholder="Escribí acá. Se guarda solo." onBlur={e => { const t = e.target.value; if (t !== textoDe(plan, f)) cambiar(p => escribirTexto(p, f, t)) }} className="campo mt-2 max-h-[60dvh] field-sizing-content" />
                : <><Avance plan={plan} f={f} hoy={hoy} cambiar={cambiar} /><Dias plan={plan} f={f} hoy={hoy} cambiar={cambiar} /></>}
          </section>
        ))}
      </div>
      {editando && <EditarApartado plan={plan} a={a} cambiar={cambiar} cerrar={() => setEditando(false)} borrado={() => ir('hoy')} />}
    </>
  )
}

/** Lo de hoy de una ficha, con su botón. También va en la pantalla Hoy. */
export function Avance({ plan, f, hoy, cambiar, chico }: { plan: Planner; f: Ficha; hoy: string; cambiar: Cambiar; chico?: boolean }) {
  const viene = comoViene(plan, f, hoy), hecho = valorDe(plan, f, hoy) > 0, n = total(plan, f, hoy), suma = f.suma ?? 1
  const estado = viene === 'llego' ? ' ✓' : viene === 'paso' ? ', te pasaste' : ''
  return (
    <>
      <div className="flex items-center gap-2">
        <div className="mr-auto min-w-0">{chico && <p className="break-words">{f.nombre}</p>}<p className={`text-sm ${viene === 'paso' ? 'text-alerta' : 'text-suave'}`}>{textoAvance(plan, f, hoy)}{estado}</p></div>
        {f.tipo === 'dia' ? (
          <button role="checkbox" aria-checked={hecho} aria-label={`${f.nombre}, hoy`} onClick={() => cambiar(p => alternarDia(p, f, hoy))} className={`grid size-10 shrink-0 place-items-center rounded-xl border-2 ${hecho ? 'border-marca bg-marca text-white' : 'border-linea text-suave'}`}><Icono de="tilde" className="size-5" /></button>
        ) : <>
          {hecho && <button aria-label={`Restar ${enNumero(suma)} a ${f.nombre}`} onClick={() => cambiar(p => anotarValor(p, f, hoy, valorDe(p, f, hoy) - suma))} className="grid size-10 shrink-0 place-items-center rounded-xl text-xl text-suave hover:text-texto">−</button>}
          <button aria-label={`Sumar ${enNumero(suma)} a ${f.nombre}`} onClick={() => cambiar(p => anotarValor(p, f, hoy, valorDe(p, f, hoy) + suma))} className="boton shrink-0 px-3 py-2 text-sm">+{enNumero(suma)}</button>
        </>}
      </div>
      {f.tipo === 'cantidad' && !!f.meta && <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-linea"><div className={`h-full rounded-full transition-[width] duration-500 ${viene === 'paso' ? 'bg-alerta' : 'degrade'}`} style={{ width: `${Math.min(100, (n / f.meta) * 100)}%` }} /></div>}
    </>
  )
}

/** Los siete días, para ver cómo venís o corregir uno. */
function Dias({ plan, f, hoy, cambiar }: { plan: Planner; f: Ficha; hoy: string; cambiar: Cambiar }) {
  const [ancla, setAncla] = useState(hoy)
  const [abierto, setAbierto] = useState<string>()
  const semana = semanaDe(ancla), valores = semana.map(d => valorDe(plan, f, d)), tope = Math.max(...valores, f.cada ? 0 : f.meta ?? 0) || 1
  const flecha = 'grid size-9 place-items-center text-xl text-suave hover:text-texto disabled:opacity-30'
  return (
    <div className="mt-3 border-t border-linea pt-2">
      <div className="flex items-center text-sm text-suave"><span className="mr-auto">{semana.includes(hoy) ? 'Esta semana' : `${nombreDia(semana[0], { day: 'numeric', month: 'short' })} - ${nombreDia(semana[6], { day: 'numeric', month: 'short' })}`}</span>
        <button aria-label={`Semana anterior de ${f.nombre}`} onClick={() => setAncla(sumarDias(ancla, -7))} className={flecha}>‹</button><button aria-label={`Semana siguiente de ${f.nombre}`} disabled={semana.includes(hoy)} onClick={() => setAncla(sumarDias(ancla, 7))} className={flecha}>›</button></div>
      <div className="grid grid-cols-7 gap-1">
        {semana.map((d, i) => (
          <button key={d} disabled={d > hoy} aria-label={`${f.nombre}, ${nombreDia(d)}: ${f.tipo === 'dia' ? valores[i] ? 'sí' : 'no' : enNumero(valores[i])}`} aria-pressed={f.tipo === 'dia' ? !!valores[i] : abierto === d} onClick={() => f.tipo === 'dia' ? cambiar(p => alternarDia(p, f, d)) : setAbierto(abierto === d ? undefined : d)} className="rounded-lg py-1 text-center text-xs enabled:hover:bg-ficha disabled:cursor-default">
            {f.tipo === 'dia' ? <span className={`mx-auto grid size-8 place-items-center rounded-full ${valores[i] ? 'bg-marca font-bold text-white' : 'bg-ficha text-suave'} ${d > hoy ? 'opacity-50' : ''}`}>{valores[i] ? '✓' : Number(d.slice(8))}</span>
              : <><span className="flex h-16 items-end justify-center"><span className="w-4 rounded-t bg-marca transition-[height]" style={{ height: `${(valores[i] / tope) * 100}%` }} /></span><span className="block h-4 border-t border-linea tabular-nums">{valores[i] ? enNumero(valores[i]) : ''}</span></>}
            <span className={`mt-0.5 block first-letter:uppercase ${d === hoy ? 'font-bold text-acento' : 'text-suave'}`}>{nombreDia(d, { weekday: 'short' }).replace('.', '')}</span>
          </button>
        ))}
      </div>
      {abierto && semana.includes(abierto) && (
        <form key={abierto} className="entra mt-2 flex items-end gap-2" onSubmit={e => { e.preventDefault(); const n = aNumeroGrande(String(new FormData(e.currentTarget).get('n'))); if (n !== undefined) cambiar(p => anotarValor(p, f, abierto, n)); setAbierto(undefined) }}>
          <label className="min-w-0 flex-1 text-sm text-suave"><span className="inline-block first-letter:uppercase">{nombreDia(abierto)}</span>{f.unidad && ` (${f.unidad})`}<input name="n" inputMode="decimal" autoFocus defaultValue={valorDe(plan, f, abierto) || ''} maxLength={12} className="campo mt-1 text-texto" /></label><button className="boton">Listo</button>
        </form>
      )}
    </div>
  )
}
/** "12.500,50" y "12500.5" son lo mismo. */
const aNumeroGrande = (t: string) => { const n = Number(t.trim().replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : undefined }

/** Crear un apartado, o cambiar qué lleva. */
export function EditarApartado({ plan, a, cambiar, cerrar, creado, borrado }: { plan: Planner; a?: EnMenu; cambiar: Cambiar; cerrar: () => void; creado?: (id: Pantalla) => void; borrado?: () => void }) {
  const { hoja, salir } = useHoja(cerrar)
  const [nombre, setNombre] = useState(a?.nombre ?? '')
  const [icono, setIcono] = useState(a?.icono ?? '⭐')
  const [fichas, setFichas] = useState<Ficha[]>(a?.fichas ?? [])
  const [abierta, setAbierta] = useState<string>()
  const [dibujos, setDibujos] = useState(false)
  const { lista, fila, asa, mueve } = useOrden(fichas.map(f => f.id), ids => setFichas(ids.map(id => fichas.find(f => f.id === id)!)))
  const poner = (id: string, x: Partial<Ficha>) => setFichas(fichas.map(f => f.id === id ? { ...f, ...x } : f))
  const sumar = (tipo: Ficha['tipo']) => { const id = nuevoId(); setFichas([...fichas, { id, tipo, nombre: '', ...(tipo === 'cantidad' && { suma: 1 }) }]); setAbierta(id) }
  const guardar = () => {
    const limpias = fichas.map(f => ({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== '' && v !== false && v !== 0)) as Ficha, nombre: f.nombre.trim() || tiposDeFicha[f.tipo].ejemplo }))
    if (a) cambiar(p => { const q = cambiarFichas(p, a.id, limpias); return { ...q, apartados: q.apartados.map(x => x.id === a.id ? { ...x, nombre: nombre.trim(), icono } : x) } }, 'Apartado cambiado')
    else { const id = `mio-${nuevoId()}` as const; cambiar(p => crearApartado(p, { nombre: nombre.trim(), icono, fichas: limpias }, id), `“${nombre.trim()}” ya está en tu menú`); creado?.(id) }
    void salir()
  }
  const chico = 'text-sm text-suave', campito = 'campo mt-1 text-texto'
  const enCampo = (f: Ficha, cual: 'meta' | 'suma', texto: string, ejemplo: string) => <label className={chico}>{texto}<input key={`${f.id}${cual}`} inputMode="decimal" defaultValue={f[cual] ?? ''} maxLength={12} placeholder={ejemplo} onChange={e => poner(f.id, { [cual]: aNumeroGrande(e.target.value) || undefined })} className={campito} /></label>

  return (
    <dialog {...hoja} aria-label={a ? `Cambiar ${a.nombre}` : 'Crear un apartado'} className={claseHoja.replace('max-w-md', 'max-w-lg')}>
      <h2 className="text-xl font-bold">{a ? 'Cambiar apartado' : 'Crear un apartado'}</h2>
      {!a && !fichas.length && !nombre && (
        <div className="mt-3"><p className={chico}>Empezá con uno armado, o escribí un nombre y sumá lo que quieras.</p>
          <ul className="mt-2 grid grid-cols-2 gap-2">{modelos.map(m => <li key={m.nombre}><button type="button" onClick={() => { setNombre(m.nombre); setIcono(m.icono!); setFichas(fichasDe(m)) }} className="size-full rounded-2xl border border-linea bg-fondo p-3 text-left hover:border-acento"><b>{m.icono} {m.nombre}</b><span className="block text-sm text-suave">{m.detalle}</span></button></li>)}</ul></div>
      )}
      <div className="mt-4 flex items-end gap-2">
        <button type="button" aria-expanded={dibujos} aria-label="Elegir el dibujo" onClick={() => setDibujos(!dibujos)} className="grid size-12 shrink-0 place-items-center rounded-xl border border-linea bg-ficha text-2xl">{icono}</button>
        <label className={`min-w-0 flex-1 ${chico}`}>Nombre<input value={nombre} maxLength={largoNombre} onChange={e => setNombre(e.target.value)} placeholder="Mascotas, Gastos, Viaje…" className={campito} /></label>
      </div>
      {dibujos && <div className="entra mt-2 grid grid-cols-8 gap-1 sm:grid-cols-10">{dibujitos.map(e => <button key={e} type="button" aria-label={`Usar ${e}`} aria-pressed={icono === e} onClick={() => { setIcono(e); setDibujos(false) }} className="grid aspect-square place-items-center rounded-lg border border-transparent text-xl hover:bg-ficha aria-pressed:border-acento">{e}</button>)}</div>}

      <h3 className="mt-5 font-bold">Qué lleva</h3>
      <ul ref={lista} className="mt-2 space-y-2">
        {fichas.map((f, i) => (
          <li key={f.id} style={fila(f.id, i)} className={`rounded-xl border bg-fondo ${mueve === f.id ? 'border-acento shadow-xl' : 'border-linea'}`}>
            <div className="flex items-center"><button {...asa(f.id, i, f.nombre || 'sin nombre')} />
              <button type="button" aria-expanded={abierta === f.id} onClick={() => setAbierta(abierta === f.id ? undefined : f.id)} className="min-w-0 flex-1 py-2 text-left"><span className="block break-words">{f.nombre || 'Sin nombre'}</span><span className={chico}>{tiposDeFicha[f.tipo].nombre}</span></button>
              <button type="button" aria-label={`Sacar ${f.nombre || 'sin nombre'}`} onClick={() => setFichas(fichas.filter(x => x !== f))} className="grid size-11 shrink-0 place-items-center text-suave hover:text-texto"><Icono de="cruz" /></button></div>
            {abierta === f.id && (
              <div className="entra grid grid-cols-2 gap-3 border-t border-linea p-3">
                <label className={`${chico} col-span-2`}>Nombre<input autoFocus={!f.nombre} value={f.nombre} maxLength={largoFicha} placeholder={tiposDeFicha[f.tipo].ejemplo} onChange={e => poner(f.id, { nombre: e.target.value })} className={campito} /></label>
                {f.tipo === 'cantidad' && <>
                  <label className={chico}>Se mide en<input value={f.unidad ?? ''} maxLength={12} placeholder="vasos, $, h" onChange={e => poner(f.id, { unidad: e.target.value })} className={campito} /></label>
                  {enCampo(f, 'suma', 'De a cuánto suma', '1')}{enCampo(f, 'meta', 'Meta (opcional)', '8')}
                  <label className={chico}>La meta es<select value={f.cada ?? ''} onChange={e => poner(f.id, { cada: (e.target.value || undefined) as Ficha['cada'] })} className={campito}><option value="">Por día</option><option value="semana">Por semana</option><option value="mes">Por mes</option></select></label>
                  <Interruptor className="col-span-2" si={!!f.tope} cambiar={() => poner(f.id, { tope: !f.tope })} nombre="Es un máximo" detalle="La meta es no pasarse, como en los gastos." />
                </>}
                {f.tipo === 'dia' && <label className={`${chico} col-span-2`}>Meta<select value={f.meta ?? ''} onChange={e => poner(f.id, { meta: Number(e.target.value) || undefined })} className={campito}><option value="">Sin meta</option>{[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n === 7 ? 'Todos los días' : `${n} ${n === 1 ? 'vez' : 'veces'} por semana`}</option>)}</select></label>}
                {(f.tipo === 'dia' || f.tipo === 'cantidad') && <Interruptor className="col-span-2" si={!f.sinHoy} cambiar={() => poner(f.id, { sinHoy: !f.sinHoy })} nombre="Mostrarlo en Hoy" />}
              </div>
            )}
          </li>
        ))}
      </ul>
      {fichas.length < maximoFichas && <div className="mt-2 grid grid-cols-2 gap-2">{(Object.keys(tiposDeFicha) as Ficha['tipo'][]).map(t => <button key={t} type="button" onClick={() => sumar(t)} className="rounded-xl border border-dashed border-linea p-3 text-left text-sm hover:border-acento"><b>+ {tiposDeFicha[t].nombre}</b><span className="block text-suave">{tiposDeFicha[t].detalle}</span></button>)}</div>}
      <div className="sticky -bottom-5 z-10 -mx-5 mt-5 -mb-5 flex gap-2 border-t border-linea bg-panel px-5 py-3">
        {a && <button type="button" onClick={() => { cambiar(p => borrarApartado(p, a.id), `Apartado “${a.nombre}” borrado, con lo que tenía`); borrado?.(); void salir() }} className="boton text-alerta">Borrar</button>}
        <button type="button" onClick={() => void salir()} className="boton ml-auto">Cancelar</button><button type="button" disabled={!nombre.trim()} onClick={guardar} className="boton-fuerte">{a ? 'Guardar' : 'Crear'}</button>
      </div>
    </dialog>
  )
}
