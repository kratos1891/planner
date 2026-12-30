import { useEffect, useRef, useState, type ReactNode } from 'react'
import { fuentes, type Fuente } from './consejos'
import { borrar, clave, crear, delDia, nombreDia, proxima, seRepite, sumarDias, type Datos, type Planner } from './datos'
import DatosSalud, { HojaSalud } from './DatosSalud'
import { enPeso } from './gimnasio'
import { Icono } from './iconos'
import Linea from './Linea'
import { cuentasDe, delCuerpo, historiaDe, medibles, medidaDe, medir, metaDeMedible, objetivoDe, objetivos, ponerSalud, reparoDeMeta, saludDe, sigueDe, todoMedible, ultimaDe, type Medible, type Rango } from './salud'

type Cambiar = (f: (p: Planner) => Planner, aviso?: string) => void
type Props = { plan: Planner; ahora: Date; titulo: string; cambiar: Cambiar; consejos: ReactNode }

const caritas: Record<'animo' | 'energia', [string, string][]> = {
  animo: [['😞', 'Muy mal'], ['😕', 'Mal'], ['😐', 'Más o menos'], ['🙂', 'Bien'], ['😄', 'Muy bien']],
  energia: [['🪫', 'Sin energía'], ['🥱', 'Poca'], ['😐', 'Normal'], ['🙂', 'Bastante'], ['⚡', 'Mucha']],
}
const enNumero = (n: number) => n >= 1000 ? Math.round(n).toLocaleString('es-UY') : enPeso(n)
const deNumero = (t: string) => { const s = t.trim(); if (!s) return; const n = Number(/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s.replace(',', '.')); return Number.isFinite(n) ? n : undefined }

/** Una cosa de un día: con botones si se suma, con caras si es cómo te sentís, y si no con su número. */
export function UnaMedida({ plan, m, fecha, cambiar }: { plan: Planner; m: Medible; fecha: string; cambiar: Cambiar }) {
  const { nombre, icono, unidad } = medibles[m], valor = medidaDe(plan, fecha, m), meta = metaDeMedible(plan, m), suma = (medibles[m] as { suma?: number }).suma
  const [escribe, setEscribe] = useState(false)
  const poner = (n?: number) => cambiar(p => medir(p, fecha, m, n))
  const antes = delCuerpo.includes(m) && valor === undefined ? historiaDe(plan, m).filter(x => x.fecha < fecha).at(-1) : undefined
  const llego = !!meta && (valor ?? 0) >= meta
  if (m === 'animo' || m === 'energia') return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <p className="mr-auto min-w-20">{nombre}</p>
      <div role="group" aria-label={nombre} className="flex gap-1">{caritas[m].map(([e, t], i) => <button key={t} aria-label={t} title={t} aria-pressed={valor === i + 1} onClick={() => poner(valor === i + 1 ? undefined : i + 1)} className={`grid size-10 place-items-center rounded-xl border text-xl ${valor === i + 1 ? 'border-acento bg-acento/15' : `border-transparent hover:border-linea ${valor ? 'opacity-45' : ''}`}`}>{e}</button>)}</div>
    </div>
  )
  return (
    <>
      <div className="flex items-center gap-2">
        <div className="mr-auto min-w-0"><p><span aria-hidden="true">{icono} </span>{nombre}</p>
          <p className="text-sm text-suave">{valor !== undefined ? `${enNumero(valor)} ${unidad}` : antes ? `Último: ${enNumero(antes.valor)} ${unidad}` : 'Sin anotar'}{meta ? ` de ${enNumero(meta)}` : ''}{llego && <span className="text-[#3fc380]"> ✓</span>}</p></div>
        {escribe || !suma ? (
          <form className="flex shrink-0 items-center gap-1.5" onSubmit={e => { e.preventDefault(); const n = deNumero(String(new FormData(e.currentTarget).get('n'))); if (n !== undefined && n >= medibles[m].desde && n <= medibles[m].hasta) { poner(n); setEscribe(false) } }}>
            <input key={valor} name="n" defaultValue={valor === undefined ? '' : enPeso(valor)} autoFocus={escribe} inputMode="decimal" maxLength={8} autoComplete="off" aria-label={`${nombre}${unidad ? `, en ${unidad}` : ''}`} placeholder={unidad.length < 4 ? unidad : ''} className="campo w-20 px-2 py-1.5 text-center" />
            <button className="boton px-3 py-1.5 text-sm">Anotar</button>
          </form>
        ) : <>
          {!!valor && <button aria-label={`Restar ${enNumero(suma)} a ${nombre}`} onClick={() => poner(Math.max(0, valor - suma))} className="grid size-10 shrink-0 place-items-center rounded-xl text-xl text-suave hover:text-texto">−</button>}
          {suma > 1 && <button aria-label={`Escribir ${nombre}`} onClick={() => setEscribe(true)} className="grid size-10 shrink-0 place-items-center rounded-xl text-suave hover:text-texto"><Icono de="lapiz" /></button>}
          <button aria-label={`Sumar ${enNumero(suma)} a ${nombre}`} onClick={() => poner((valor ?? 0) + suma)} className="boton shrink-0 px-3 py-2 text-sm">+{enNumero(suma)}</button>
        </>}
      </div>
      {!!meta && <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-linea"><div className="degrade h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.min(100, ((valor ?? 0) / meta) * 100)}%` }} /></div>}
    </>
  )
}

/** El apartado Salud: cómo estás hoy, cómo venís, tus números y recordatorios. */
export default function Salud({ plan, ahora, titulo, cambiar, consejos }: Props) {
  const hoy = clave(ahora)
  const [fecha, setFecha] = useState(hoy)
  const [hoja, setHoja] = useState<'datos' | 'sigue'>()
  const sigue = sigueDe(plan), objetivo = objetivoDe(plan, hoy)
  const flecha = 'grid size-10 place-items-center text-xl text-suave hover:text-texto disabled:opacity-30'
  return (
    <>
      <div className="flex items-center gap-3">
        <div className="mr-auto min-w-0"><h1 className="truncate text-2xl font-bold tracking-tight">{titulo}</h1>
          <p className="mt-0.5 text-sm text-suave">{objetivo ? `Tu objetivo: ${objetivos[objetivo].nombre.toLowerCase()}` : 'Elegí un objetivo y todo se acomoda a vos'}</p></div>
        <button data-guia="mis-datos" onClick={() => setHoja('datos')} className="boton flex shrink-0 items-center gap-2 px-3 py-2 text-sm"><Icono de="lapiz" />Mis datos</button>
      </div>
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0 space-y-4">
          <section data-guia="salud-hoy" className="tarjeta">
            <div className="flex items-center">
              <h2 className="mr-auto font-bold first-letter:uppercase">{fecha === hoy ? 'Cómo estás hoy' : nombreDia(fecha, { weekday: 'long', day: 'numeric', month: 'short' })}</h2>
              <button aria-label="Día anterior" onClick={() => setFecha(sumarDias(fecha, -1))} className={flecha}>‹</button>
              <button aria-label="Día siguiente" disabled={fecha >= hoy} onClick={() => setFecha(sumarDias(fecha, 1))} className={flecha}>›</button>
              <button onClick={() => setHoja('sigue')} className="boton ml-1 px-3 py-1.5 text-sm">Elegir</button>
            </div>
            <ul className="mt-1 grid gap-x-8 md:grid-cols-2">{sigue.map(m => <li key={m} className="border-t border-linea py-3"><UnaMedida key={`${m}${fecha}`} plan={plan} m={m} fecha={fecha} cambiar={cambiar} /></li>)}</ul>
            {!sigue.length && <p className="mt-2 text-suave">Tocá “Elegir” y sumá lo que quieras seguir: agua, peso, ánimo, pasos y más.</p>}
          </section>
          <EnElTiempo plan={plan} hoy={hoy} />
          <Numeros plan={plan} hoy={hoy} completar={() => setHoja('datos')} />
        </div>
        <div className="min-w-0 space-y-4">
          <Recordatorios plan={plan} hoy={hoy} cambiar={cambiar} />
          <Respirar listo={min => cambiar(p => medir(p, hoy, 'respirar', (medidaDe(p, hoy, 'respirar') ?? 0) + min), `Listo: ${min} ${min === 1 ? 'minuto' : 'minutos'} para vos`)} />
          {consejos}
        </div>
      </div>
      {hoja === 'datos' && <HojaSalud titulo="Mis datos" cerrar={() => setHoja(undefined)}><DatosSalud plan={plan} hoy={hoy} cambiar={cambiar} /></HojaSalud>}
      {hoja === 'sigue' && <HojaSalud titulo="Qué querés seguir" cerrar={() => setHoja(undefined)}><Sigue plan={plan} cambiar={cambiar} /></HojaSalud>}
    </>
  )
}

function Sigue({ plan, cambiar }: { plan: Planner; cambiar: Cambiar }) {
  const sigue = sigueDe(plan)
  return (
    <ul className="divide-y divide-linea">
      {todoMedible.map(m => {
        const si = sigue.includes(m), { nombre, icono, unidad } = medibles[m], meta = metaDeMedible(plan, m)
        return (
          <li key={m} className="flex items-center gap-3 py-2">
            <label className="flex min-h-10 min-w-0 flex-1 items-center gap-3"><input type="checkbox" checked={si} onChange={() => cambiar(p => ponerSalud(p, { sigue: todoMedible.filter(x => x === m ? !si : sigueDe(p).includes(x)) }))} className="size-5 shrink-0 accent-(--color-marca)" /><span><span aria-hidden="true">{icono} </span>{nombre}</span></label>
            {si && (medibles[m] as { meta?: number }).meta && <label className="flex items-center gap-2 text-sm text-suave">Meta<input key={meta} defaultValue={meta} inputMode="numeric" maxLength={6} aria-label={`Meta de ${nombre}, en ${unidad}`} onBlur={e => { const n = deNumero(e.target.value); if (n && n > 0 && n !== meta) cambiar(p => ponerSalud(p, { metas: { ...saludDe(p).metas, [m]: Math.min(medibles[m].hasta, Math.round(n)) } })) }} className="campo w-20 px-2 py-1.5 text-center text-texto" /></label>}
          </li>
        )
      })}
    </ul>
  )
}

function EnElTiempo({ plan, hoy }: { plan: Planner; hoy: string }) {
  const [cual, setCual] = useState<Medible>()
  const hay = todoMedible.filter(m => historiaDe(plan, m).length > 1), m = cual && hay.includes(cual) ? cual : hay[0]
  if (!m) return (
    <section data-guia="salud-tiempo" className="tarjeta"><h2 className="font-bold">Cómo venís</h2><p className="mt-2 text-suave">Con dos días anotados aparece acá cómo va cambiando cada cosa.</p></section>
  )
  const puntos = historiaDe(plan, m).filter(x => x.fecha >= sumarDias(hoy, -180)).slice(-90), { nombre, unidad } = medibles[m], meta = m === 'peso' ? saludDe(plan).pesoMeta : undefined
  const texto = (n: number) => m === 'animo' || m === 'energia' ? caritas[m][n - 1]?.join(' ') ?? '' : `${enNumero(n)} ${unidad}`
  const cambio = puntos.length > 1 ? Math.round((puntos.at(-1)!.valor - puntos[0].valor) * 10) / 10 : 0
  return (
    <section data-guia="salud-tiempo" className="tarjeta">
      <h2 className="font-bold">Cómo venís</h2>
      {hay.length > 1 && <div role="group" aria-label="Qué mirar" className="mt-2 flex flex-wrap gap-1.5">{hay.map(x => <button key={x} aria-pressed={x === m} onClick={() => setCual(x)} className="elegible px-3 py-1.5 text-sm">{medibles[x].nombre}</button>)}</div>}
      {puntos.length > 1 ? <Linea key={m} nombre={nombre} que={unidad || 'de 1 a 5'} hoy={hoy} puntos={puntos.map(x => ({ ...x, texto: texto(x.valor) }))} meta={meta && !reparoDeMeta(plan, meta, hoy) ? { valor: meta, texto: `Meta ${enPeso(meta)} kg` } : undefined} /> : <p className="mt-2 text-suave">No hay nada anotado en los últimos seis meses.</p>}
      {delCuerpo.includes(m) && puntos.length > 1 && <p className="mt-2 text-sm text-suave">{cambio ? `${cambio > 0 ? '+' : '−'}${enPeso(Math.abs(cambio))} ${unidad} desde el ${nombreDia(puntos[0].fecha, { day: 'numeric', month: 'long' })}.` : 'Igual que al empezar.'}{m === 'peso' && ' De un día a otro es normal que varíe un kilo o dos por el agua.'}</p>}
    </section>
  )
}

const rango = ([a, b]: Rango, unidad: string) => `${enNumero(a)} a ${enNumero(b)} ${unidad}`
const nombreBanda = { bajo: 'Por debajo de lo saludable', saludable: 'En la franja saludable', alto: 'Por encima de lo saludable', 'muy-alto': 'Bastante por encima de lo saludable' }

/** Las cuentas que salen de los datos, siempre como un rango y con su fuente. */
function Numeros({ plan, hoy, completar }: { plan: Planner; hoy: string; completar: () => void }) {
  const c = cuentasDe(plan, hoy), objetivo = objetivoDe(plan, hoy), pasaron = ultimaDe(plan, 'peso')
  const filas: [string, string, string, Fuente][] = []
  if (c.imc) filas.push(['Índice de masa corporal', enPeso(c.imc), `${nombreBanda[c.banda!]}. Para tu altura, entre ${c.saludable![0]} y ${c.saludable![1]} kg. No distingue músculo de grasa.`, fuentes.imc])
  if (c.proteina) filas.push(['Proteína por día', rango(c.proteina, 'g'), 'Para quien entrena, repartida entre las comidas.', fuentes.proteina])
  if (c.energia) filas.push(['Energía por día', rango(c.energia, 'kcal'), objetivo === 'musculo' || objetivo === 'subir' ? 'Lo que gastás más un 10 %, para subir de a poco. Es una estimación.' : 'Lo que gastás más o menos. Es una estimación.', fuentes.energia])
  if (c.ritmo) filas.push(['Ritmo por semana', rango(c.ritmo, 'g'), objetivo === 'bajar' ? 'Bajar más rápido no es seguro para la mayoría.' : 'Subir más rápido suele ser más grasa que músculo.', objetivo === 'bajar' ? fuentes.bajar : fuentes.volumen])
  return (
    <section data-guia="salud-numeros" className="tarjeta">
      <h2 className="font-bold">Tus números</h2>
      {c.sin === 'menor' ? <p className="mt-2 text-suave">Mientras seguís creciendo, estas cuentas no sirven: el peso y la comida conviene verlos con tu médico. Acá podés seguir tu agua, tu ánimo, tus pasos y tu descanso.</p>
        : c.sin === 'cuidado' ? <p className="mt-2 text-suave">Como avisaste que tenés algo que cuidar, acá no hay cuentas. Lo de tu peso y tu comida lo ves con quien te atiende.</p>
          : c.sin ? <><p className="mt-2 text-suave">Con tu {c.faltan.length > 1 ? `${c.faltan.slice(0, -1).join(', ')} y ${c.faltan.at(-1)}` : c.faltan[0]} te digo tu IMC y, según tu objetivo, cuánta proteína y energía te conviene.</p><button onClick={completar} className="boton-fuerte mt-3 px-4 py-2 text-sm">Completar mis datos</button></>
            : <>
              <dl className="mt-1 grid gap-x-8 sm:grid-cols-2">{filas.map(([t, n, d, f]) => <div key={t} className="border-t border-linea py-3"><dt className="text-sm text-suave">{t}</dt><dd><b className="block text-lg tabular-nums">{n}</b><span className="text-sm text-suave">{d} <a href={f.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-texto">{f.nombre}</a></span></dd></div>)}</dl>
              {pasaron && pasaron.fecha < sumarDias(hoy, -30) && <p className="text-sm">Tu último peso es del {nombreDia(pasaron.fecha, { day: 'numeric', month: 'long' })}. Anotá el de ahora para que las cuentas valgan.</p>}
              <p className="border-t border-linea pt-3 text-sm text-suave">Son orientativos y para adultos sanos. No reemplazan a un médico ni a un nutricionista.</p>
            </>}
    </section>
  )
}

const recordatorios: { titulo: string; detalle: string; icono: string; datos: Omit<Datos, 'titulo' | 'fecha'>; en?: number }[] = [
  { titulo: 'Tomar agua', detalle: 'Todos los días, 11:00', icono: '💧', datos: { hora: '11:00', dias: [0, 1, 2, 3, 4, 5, 6], avisos: [0] } },
  { titulo: 'Levantarme y estirar', detalle: 'De lunes a viernes, 16:00', icono: '🧘', datos: { hora: '16:00', minutos: 5, dias: [1, 2, 3, 4, 5], avisos: [0] } },
  { titulo: 'Caminata de 30 minutos', detalle: 'De lunes a viernes', icono: '🚶', datos: { minutos: 30, dias: [1, 2, 3, 4, 5] } },
  { titulo: 'Pesarme', detalle: 'Los lunes, 8:00', icono: '⚖️', datos: { hora: '08:00', dias: [1], avisos: [0] } },
  { titulo: 'Pedir hora para el control médico', detalle: 'Una vez por año', icono: '🩺', datos: { cadaMeses: 12 }, en: 7 },
  { titulo: 'Pedir hora con el dentista', detalle: 'Cada seis meses', icono: '🦷', datos: { cadaMeses: 6 }, en: 7 },
]
/** Recordatorios que se ponen con un toque: son actividades comunes, que avisan y se cambian como cualquiera. */
function Recordatorios({ plan, hoy, cambiar }: { plan: Planner; hoy: string; cambiar: Cambiar }) {
  const puesto = (t: string) => plan.actividades.find(a => a.titulo === t && seRepite(a) && proxima(a, hoy, 400))
  const alternar = (r: (typeof recordatorios)[number]) => {
    const a = puesto(r.titulo)
    if (!a) return cambiar(p => crear(p, { ...r.datos, titulo: r.titulo, fecha: sumarDias(hoy, r.en ?? 0), ...(p.categorias.some(c => c.id === 'salud') && { categoria: 'salud' }) }), `“${r.titulo}” está en tu planner`)
    const f = proxima(a, hoy, 400)!
    cambiar(p => { const o = delDia(p, f).find(x => x.actividad.id === a.id); return o ? borrar(p, o, 'siguientes') : p }, `“${r.titulo}” ya no se repite`)
  }
  return (
    <section data-guia="recordatorios" className="tarjeta">
      <h2 className="font-bold">Recordatorios</h2>
      <p className="mt-0.5 text-sm text-suave">Un toque y quedan en tu semana. Después les cambiás la hora.</p>
      <ul className="mt-2">{recordatorios.map(r => { const si = !!puesto(r.titulo); return <li key={r.titulo}><button aria-pressed={si} onClick={() => alternar(r)} className="flex w-full items-center gap-3 border-t border-linea py-2.5 text-left"><span aria-hidden="true" className="text-xl">{r.icono}</span><span className="min-w-0 flex-1">{r.titulo}<span className="block text-sm text-suave">{r.detalle}</span></span><span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-full border ${si ? 'border-marca bg-marca text-white' : 'border-linea text-suave'}`}>{si ? '✓' : '+'}</span></button></li> })}</ul>
    </section>
  )
}

const inhala = 4, exhala = 6
/** Una pausa guiada: un círculo que crece y se achica, para seguirlo con la respiración. */
function Respirar({ listo }: { listo: (min: number) => void }) {
  const [min, setMin] = useState(2)
  const [seg, setSeg] = useState<number>()
  const avisar = useRef(listo)
  avisar.current = listo
  const anda = seg !== undefined
  useEffect(() => {
    if (!anda) return
    const empezo = Date.now(), id = setInterval(() => {
      const van = Math.floor((Date.now() - empezo) / 1000)
      if (van < min * 60) return setSeg(van)
      setSeg(undefined)
      avisar.current(min)
    }, 200)
    return () => clearInterval(id)
  }, [anda, min])
  const vuelta = (seg ?? 0) % (inhala + exhala), toma = vuelta < inhala, falta = min * 60 - (seg ?? 0)
  return (
    <section data-guia="respirar" className="tarjeta">
      <h2 className="font-bold">Una pausa para respirar</h2>
      {anda ? (
        <div className="mt-3 text-center">
          <div className="mx-auto grid size-44 place-items-center">
            <div className="degrade grid size-36 place-items-center rounded-full font-bold text-white ease-in-out" style={{ scale: toma ? '1.15' : '.62', transition: `scale ${toma ? inhala : exhala}s ease-in-out` }} />
          </div>
          <p aria-live="polite" className="text-lg font-bold">{toma ? 'Tomá aire' : 'Largalo despacio'}</p>
          <p className="text-sm text-suave tabular-nums">Faltan {Math.floor(falta / 60)}:{String(falta % 60).padStart(2, '0')}</p>
          <button onClick={() => setSeg(undefined)} className="boton mt-3 px-4 py-2 text-sm">Terminar</button>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Cuánto tiempo" className="mr-auto flex gap-1.5">{[1, 2, 5].map(n => <button key={n} aria-pressed={min === n} onClick={() => setMin(n)} className="elegible px-3 py-2 text-sm">{n} min</button>)}</div>
          <button onClick={() => setSeg(0)} className="boton-fuerte px-4 py-2 text-sm">Empezar</button>
        </div>
      )}
    </section>
  )
}
