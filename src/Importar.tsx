import { useState, type ReactNode } from 'react'
import { largoComida, momentosDe } from './comidas'
import { nombreDia, semanaDe, type Planner } from './datos'
import { semanaDesdeLunes } from './EditorRutina'
import { textoSeries, unidadDe } from './gimnasio'
import { Icono } from './iconos'
import { guardarPlatos, guardarRutinas } from './importar'
import { partirRenglones } from './listas'
import { proponerPlatos, queFallo, traerArchivo, traerPegado, type Que, type Traido } from './traer'
import { claseHoja, useHoja } from './useHoja'

type Props = {
  plan: Planner
  que: Que
  hoy: string
  /** Los días donde se ponen las comidas que dicen cuándo van. */
  semana?: string[]
  /** Abre pidiéndole ideas a Groq, en vez de esperar un enlace o un archivo. */
  ideas?: boolean
  cambiar: (f: (p: Planner) => Planner, aviso?: string) => void
  cerrar: () => void
}

const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
const acepta = '.xlsx,.xlsm,.csv,.tsv,.txt,.docx,image/*,video/*,audio/*'

/** Carga rutinas o comidas desde un enlace, un archivo, una foto, un video o un texto. Nada se guarda sin verlo antes. */
export default function Importar({ plan, que, hoy, semana = semanaDe(hoy), ideas, cambiar, cerrar }: Props) {
  const { hoja, salir } = useHoja(cerrar)
  const rutina = que === 'rutina', momentos = momentosDe(plan)
  const [pegado, setPegado] = useState('')
  const [paso, setPaso] = useState<string>()
  const [aviso, setAviso] = useState<ReactNode>()
  const [t, setT] = useState<Traido>()
  const [enSemana, setEnSemana] = useState(true)

  const leer = async (decir: string, traer: () => Promise<Traido>) => {
    setAviso(undefined)
    setPaso(decir)
    try {
      const x = await traer()
      if (x.rutinas.length + x.platos.length) setT(x)
      else setAviso(x.video ? <>Abrí el video, pero {rutina ? 'la rutina no está escrita' : 'la receta no está escrita'} en la descripción. Guardalo en tu teléfono desde <b>Compartir, Guardar video</b> y subilo acá: lo escucho. Si está escrita en la pantalla, subí una captura.</>
        : rutina ? 'No encontré ningún ejercicio ahí. Probá pegando el texto, o con una captura.' : 'No encontré ninguna comida ahí. Probá pegando el texto, o con una captura.')
    } catch (e) { setAviso(queFallo(e)) }
    setPaso(undefined)
  }
  const pedirIdeas = () => leer('Pensando platos para vos…', () => proponerPlatos(plan, hoy))
  const guardar = () => {
    if (!t) return
    const platos = t.platos.filter(x => x.nombre.trim()).map(({ dia, ...x }) => enSemana && dia !== undefined ? { ...x, dia } : x), rutinas = t.rutinas.map(r => ({ ...r, nombre: r.nombre.trim() || 'Rutina nueva' }))
    if (rutina) cambiar(p => guardarRutinas(p, rutinas, hoy, t.enlace), rutinas.length === 1 ? `“${rutinas[0].nombre}” ya está en tus rutinas` : `${rutinas.length} rutinas nuevas`)
    else cambiar(p => guardarPlatos(p, platos, semana, t.enlace), cuantos(platos.length, 'plato guardado', 'platos guardados'))
    void salir()
  }
  const ponerR = (i: number, x: Partial<Traido['rutinas'][number]>) => setT(v => v && { ...v, rutinas: v.rutinas.map((r, n) => n === i ? { ...r, ...x } : r) })
  const ponerP = (i: number, x: Partial<Traido['platos'][number]>) => setT(v => v && { ...v, platos: v.platos.map((r, n) => n === i ? { ...r, ...x } : r) })
  const quedan = t ? t.rutinas.length + t.platos.length : 0, supuestos = t?.rutinas.some(r => r.ejercicios.some(e => e.supuesto)), conDia = t?.platos.some(p => p.dia !== undefined)
  const sacar = 'grid size-10 shrink-0 place-items-center text-suave hover:text-texto', campito = 'campo mt-1 text-texto'

  return (
    <dialog {...hoja} aria-label={rutina ? 'Cargar una rutina' : 'Cargar comidas'} className={claseHoja.replace('max-w-md', 'max-w-lg')}>
      <h2 className="text-xl font-bold">{t ? 'Revisá y guardá' : ideas ? 'Ideas para vos' : rutina ? 'Cargar una rutina' : 'Cargar comidas'}</h2>
      {!t && !ideas && (
        <>
          <p className="mt-1 text-sm text-suave">{rutina ? 'Desde un Excel, un TikTok, un video de YouTube, una página, una foto o un texto.' : 'Un menú en Excel, una receta de internet, un TikTok, una foto o un texto.'}</p>
          <form onSubmit={e => { e.preventDefault(); if (pegado.trim()) void leer(/^\s*(?:https?:|www\.)/i.test(pegado) ? 'Abriendo el enlace…' : 'Leyendo el texto…', () => traerPegado(que, pegado)) }}>
            <label className="mt-4 block text-sm text-suave">Pegá un enlace o el texto
              <textarea rows={4} value={pegado} disabled={!!paso} maxLength={14000} onChange={e => setPegado(e.target.value)} placeholder={rutina ? 'https://www.tiktok.com/…\n\no por ejemplo:\nSentadillas 4x10 60 kg' : 'https://…\n\no por ejemplo:\nLunes\nAlmuerzo: tarta de zapallitos'} className={`${campito} max-h-72 field-sizing-content`} /></label>
            <button disabled={!pegado.trim() || !!paso} className="boton-fuerte mt-3 w-full disabled:opacity-50">Leer</button>
          </form>
          <div className="my-4 flex items-center gap-3 text-sm text-suave"><span className="h-px flex-1 bg-linea" />o<span className="h-px flex-1 bg-linea" /></div>
          <label className={`boton block w-full text-center focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-acento ${paso ? 'opacity-50' : 'cursor-pointer'}`}>📎 Subir Excel, Word, foto o video
            <input type="file" accept={acepta} disabled={!!paso} className="sr-only" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void leer('Leyendo el archivo…', () => traerArchivo(que, f, setPaso)) }} /></label>
          <p className="mt-3 text-sm text-suave">El Excel y el Word se leen en tu dispositivo. Los enlaces, las fotos y lo que se escucha en un video los ordena Groq.</p>
        </>
      )}
      {!t && ideas && !paso && <><p className="mt-1 text-sm text-suave">Platos según tu estilo, lo que no comés y tu objetivo. Los piensa Groq: elegís cuáles guardar.</p><button onClick={() => void pedirIdeas()} className="boton-fuerte mt-4 w-full">✨ {aviso ? 'Probar de nuevo' : 'Pedir ideas'}</button></>}
      <div role="status">{paso && <p className="mt-4 flex items-center gap-3"><span aria-hidden="true" className="size-5 shrink-0 animate-spin rounded-full border-2 border-linea border-t-acento motion-reduce:animate-none" />{paso}</p>}
        {aviso && <p className="mt-4 rounded-xl border border-linea bg-fondo p-3 text-sm">{aviso}</p>}</div>

      {t && (
        <>
          <p className="mt-1 text-sm text-suave">{t.titulo && <>De “{t.titulo.length > 90 ? `${t.titulo.slice(0, 90)}…` : t.titulo}”. </>}{rutina ? 'Los ejercicios los cambiás después, tocando la rutina.' : ideas ? 'Son ideas generales. Sacá las que no te gusten.' : 'Corregí lo que haga falta.'}{supuestos && ' Lo que tiene ≈ no estaba escrito: puse algo razonable.'}</p>
          <ul className="mt-4 space-y-3">
            {t.rutinas.map((r, i) => (
              <li key={i} className="rounded-2xl border border-linea bg-fondo p-3">
                <div className="flex items-center gap-1"><input value={r.nombre} maxLength={60} aria-label={`Nombre de la rutina ${i + 1}`} onChange={e => ponerR(i, { nombre: e.target.value })} className="campo font-bold" /><button type="button" aria-label={`Sacar ${r.nombre}`} onClick={() => setT({ ...t, rutinas: t.rutinas.filter(x => x !== r) })} className={sacar}><Icono de="cruz" /></button></div>
                <div role="group" aria-label={`Días de ${r.nombre}`} className="mt-2 grid grid-cols-7 gap-1">{semanaDesdeLunes.map(({ d, corto, largo }) => <button key={d} type="button" aria-label={largo} aria-pressed={r.dias.includes(d)} onClick={() => ponerR(i, { dias: r.dias.includes(d) ? r.dias.filter(x => x !== d) : [...r.dias, d].sort() })} className="elegible px-0 py-1.5 text-sm first-letter:uppercase">{corto}</button>)}</div>
                <ul className="mt-2 divide-y divide-linea">
                  {r.ejercicios.map((e, n) => <li key={n} className="flex items-center gap-2"><span className="min-w-0 flex-1 py-1.5 break-words">{e.nombre}<span className="block text-sm text-suave">{e.supuesto && '≈ '}{textoSeries(e)}{e.peso ? ` · ${String(e.peso).replace('.', ',')} ${unidadDe(plan)}` : ''}{e.nota && ` · ${e.nota}`}</span></span><button type="button" aria-label={`Sacar ${e.nombre}`} disabled={r.ejercicios.length === 1} onClick={() => ponerR(i, { ejercicios: r.ejercicios.filter(x => x !== e) })} className={`${sacar} disabled:invisible`}><Icono de="cruz" className="size-4" /></button></li>)}
                </ul>
              </li>
            ))}
            {t.platos.map((x, i) => (
              <li key={i} className="rounded-2xl border border-linea bg-fondo p-3">
                <div className="flex items-center gap-1"><input value={x.nombre} maxLength={largoComida} aria-label={`Nombre del plato ${i + 1}`} onChange={e => ponerP(i, { nombre: e.target.value })} className="campo font-bold" /><button type="button" aria-label={`Sacar ${x.nombre}`} onClick={() => setT({ ...t, platos: t.platos.filter(y => y !== x) })} className={sacar}><Icono de="cruz" /></button></div>
                {(x.dia !== undefined || x.momento) && <p className="mt-1.5 text-sm text-suave first-letter:uppercase">{[x.dia !== undefined && nombreDia(semanaDe(hoy).find(f => new Date(`${f}T12:00`).getDay() === x.dia)!, { weekday: 'long' }), momentos.find(m => m.id === x.momento)?.nombre.toLowerCase()].filter(Boolean).join(', ')}</p>}
                <label className="mt-2 block text-sm text-suave">Qué lleva<textarea key={i} rows={1} defaultValue={x.ingredientes.join(', ')} maxLength={1500} placeholder="Para sumarlo a las compras" onBlur={e => ponerP(i, { ingredientes: [...new Set(partirRenglones(e.target.value).map(s => s.slice(0, 60)))] })} className={`${campito} field-sizing-content`} /></label>
                {x.preparacion && <details className="mt-2 text-sm"><summary className="cursor-pointer text-suave">Ver la receta</summary><p className="mt-1 whitespace-pre-line break-words">{x.preparacion}</p></details>}
              </li>
            ))}
          </ul>
          {conDia && <label className="mt-3 flex items-center gap-3"><input type="checkbox" checked={enSemana} onChange={e => setEnSemana(e.target.checked)} className="size-5 shrink-0 accent-(--color-marca)" />Ponerlas también en la semana del {nombreDia(semana[0], { day: 'numeric', month: 'long' })}</label>}
        </>
      )}
      <div className="sticky -bottom-5 z-10 -mx-5 mt-5 -mb-5 flex gap-2 border-t border-linea bg-panel px-5 py-3">
        {t && <button type="button" onClick={() => { setT(undefined); setAviso(undefined) }} className="boton">Volver</button>}
        <button type="button" onClick={() => void salir()} className="boton ml-auto">{t ? 'Cancelar' : 'Cerrar'}</button>
        {t && <button type="button" disabled={!quedan} onClick={guardar} className="boton-fuerte disabled:opacity-50">Guardar {quedan > 1 ? quedan : ''}</button>}
      </div>
    </dialog>
  )
}
