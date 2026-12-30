import { useState, type ReactNode } from 'react'
import { clave, type Planner } from './datos'
import { enPeso } from './gimnasio'
import { partirRenglones } from './listas'
import { actividades, bajarDeMas, edadDe, estilos, evitables, medibles, medir, objetivoDe, objetivos, objetivosPara, ponerSalud, reparoDeMeta, saludDe, ultimaDe, type AjusteSalud, type Estilo, type Evitable, type Movimiento, type Objetivo } from './salud'
import { claseHoja, useHoja } from './useHoja'

type Cambiar = (f: (p: Planner) => Planner, aviso?: string) => void
type Props = { plan: Planner; hoy: string; cambiar: Cambiar }

/** Un número que se guarda al salir del campo, si tiene sentido. */
function Numero({ nombre, unidad, valor, desde, hasta, decimal, guardar }: { nombre: string; unidad: string; valor?: number; desde: number; hasta: number; decimal?: boolean; guardar: (n?: number) => void }) {
  const [mal, setMal] = useState(false)
  return (
    <label className="block text-sm text-suave">{nombre}
      <span className="relative mt-1 block">
        <input key={valor} defaultValue={valor === undefined ? '' : enPeso(valor)} inputMode={decimal ? 'decimal' : 'numeric'} maxLength={6} autoComplete="off" aria-invalid={mal || undefined}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }}
          onBlur={e => {
            const t = e.target.value.trim().replace(',', '.'), n = Number(t), bien = !t || (Number.isFinite(n) && n >= desde && n <= hasta)
            setMal(!bien)
            const v = t ? decimal ? Math.round(n * 10) / 10 : Math.round(n) : undefined
            if (bien && v !== valor) guardar(v)
          }} className="campo pr-12 text-texto" />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center">{unidad}</span>
      </span>
      {mal && <span role="alert" className="mt-1 block text-alerta">Entre {desde} y {hasta}</span>}
    </label>
  )
}

function Elegir<K extends string>({ titulo, ayuda, opciones, elegida, elegir }: { titulo: string; ayuda?: string; opciones: [K, { nombre: string; icono?: string; detalle?: string }][]; elegida: (k: K) => boolean; elegir: (k: K) => void }) {
  return (
    <fieldset className="mt-5"><legend className="font-bold">{titulo}</legend>
      {ayuda && <p className="text-sm text-suave">{ayuda}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {opciones.map(([k, o]) => <button key={k} type="button" aria-pressed={elegida(k)} title={o.detalle} onClick={() => elegir(k)} className="elegible px-3 py-2 text-left text-sm">{o.icono && <span aria-hidden="true">{o.icono} </span>}{o.nombre}</button>)}
      </div>
    </fieldset>
  )
}
const pares = <K extends string, V>(o: Record<K, V>) => Object.entries(o) as [K, V][]

/** Edad, altura, peso, objetivo y cómo come. Cada cosa se guarda al elegirla. */
export default function DatosSalud({ plan, hoy, cambiar }: Props) {
  const s = saludDe(plan), edad = edadDe(plan, hoy), peso = ultimaDe(plan, 'peso')?.valor
  const poner = (x: Partial<AjusteSalud>) => cambiar(p => ponerSalud(p, x))
  const reparo = s.pesoMeta ? reparoDeMeta(plan, s.pesoMeta, hoy) : undefined
  const conMeta = !(edad !== undefined && edad < 18) && !s.cuidado && s.objetivo !== undefined && ['musculo', 'subir', 'bajar'].includes(s.objetivo)
  return (
    <div data-guia="datos-salud">
      <div className="grid grid-cols-3 gap-3">
        <Numero nombre="Edad" unidad="años" valor={edad} desde={5} hasta={120} guardar={n => poner({ edad: n, edadEl: n ? clave(new Date()) : undefined })} />
        <Numero nombre="Altura" unidad="cm" valor={s.altura} desde={80} hasta={250} guardar={altura => poner({ altura })} />
        <Numero nombre="Peso" unidad="kg" valor={peso} desde={medibles.peso.desde} hasta={medibles.peso.hasta} decimal guardar={n => cambiar(p => medir(p, hoy, 'peso', n), n ? 'Peso de hoy anotado' : undefined)} />
      </div>
      <MiObjetivo plan={plan} hoy={hoy} cambiar={cambiar} />
      {conMeta && <div className="mt-3 max-w-44"><Numero nombre="Peso al que querés llegar" unidad="kg" valor={s.pesoMeta} desde={30} hasta={300} decimal guardar={pesoMeta => poner({ pesoMeta })} /></div>}
      {conMeta && reparo && <p role="status" className="mt-2 text-sm">{reparo}</p>}
      <Elegir titulo="Cuánto te movés" opciones={pares(actividades)} elegida={(k: Movimiento) => s.mueve === k} elegir={k => poner({ mueve: s.mueve === k ? undefined : k })} />
      {s.mueve && <p className="mt-1.5 text-sm text-suave">{actividades[s.mueve].detalle}</p>}
      <ComoComo plan={plan} cambiar={cambiar} />
      <Elegir titulo="Sexo (opcional)" ayuda="Solo cambia la cuenta de cuánta energía gastás." opciones={[['f', { nombre: 'Mujer' }], ['m', { nombre: 'Hombre' }]]} elegida={(k: 'm' | 'f') => s.sexo === k} elegir={k => poner({ sexo: s.sexo === k ? undefined : k })} />
      <label className="mt-5 flex items-start gap-3"><input type="checkbox" checked={!!s.cuidado} onChange={e => poner({ cuidado: e.target.checked || undefined })} className="mt-1 size-5 shrink-0 accent-(--color-marca)" />
        <span>Estoy en un embarazo, dando el pecho o tengo una condición de salud<span className="block text-sm text-suave">El planner deja de hacer cuentas con tu peso: eso lo ves con quien te atiende.</span></span></label>
      <p className="mt-5 text-sm text-suave">Todo es opcional. Queda en tu cuenta y solo vos lo ves. Al asistente le llegan tu objetivo y cómo comés, nunca tu edad, tu peso ni lo que anotás de tu cuerpo.</p>
    </div>
  )
}

/** Para qué quiere cuidarse: cambia las rutinas, las comidas y los consejos. */
export function MiObjetivo({ plan, hoy, cambiar }: Props) {
  const elegido = objetivoDe(plan, hoy)
  return (
    <>
      <Elegir titulo="Tu objetivo" opciones={pares(objetivos).filter(([k]) => objetivosPara(edadDe(plan, hoy)).includes(k))} elegida={(k: Objetivo) => elegido === k} elegir={k => cambiar(p => ponerSalud(p, { objetivo: elegido === k ? undefined : k }))} />
      {bajarDeMas(plan) && <p role="status" className="mt-2 text-sm">Tu peso ya está por debajo de lo saludable para tu altura, así que con este objetivo no te acompaño. Hablalo con un médico: puede ayudarte de verdad.</p>}
    </>
  )
}

/** Qué estilo de comida sigue y qué no come: con esto se eligen las ideas y las propuestas. */
export function ComoComo({ plan, cambiar }: Pick<Props, 'plan' | 'cambiar'>) {
  const s = saludDe(plan), evita = s.evita ?? []
  const poner = (x: Partial<AjusteSalud>) => cambiar(p => ponerSalud(p, x))
  return (
    <div data-guia="como-como">
      <Elegir titulo="Cómo te gusta comer" opciones={pares(estilos)} elegida={(k: Estilo) => s.estilo === k} elegir={k => poner({ estilo: s.estilo === k ? undefined : k })} />
      {s.estilo && <p className="mt-1.5 text-sm text-suave">{estilos[s.estilo].detalle}</p>}
      <Elegir titulo="No como" ayuda="No aparece en las ideas. Si es por una alergia, revisá siempre la etiqueta." opciones={pares(evitables).map(([k, nombre]) => [k, { nombre }])} elegida={(k: Evitable) => evita.includes(k)} elegir={k => poner({ evita: evita.includes(k) ? evita.filter(x => x !== k) : [...evita, k] })} />
      <label className="mt-3 block text-sm text-suave">No me gusta, separado por comas
        <input key={s.noGusta?.join()} defaultValue={s.noGusta?.join(', ')} maxLength={400} placeholder="Berenjena, atún" autoComplete="off" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }}
          onBlur={e => { const l = partirRenglones(e.target.value).map(t => t.slice(0, 40)).slice(0, 40); if (l.join() !== (s.noGusta ?? []).join()) poner({ noGusta: l }) }} className="campo mt-1 text-texto" /></label>
    </div>
  )
}

export function HojaSalud({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: ReactNode }) {
  const { hoja, salir } = useHoja(cerrar)
  return (
    <dialog {...hoja} aria-label={titulo} className={claseHoja.replace('max-w-md', 'max-w-lg')}>
      <h2 className="mb-4 text-xl font-bold">{titulo}</h2>
      {children}
      <div className="sticky -bottom-5 -mx-5 mt-5 -mb-5 flex border-t border-linea bg-panel px-5 py-3"><button onClick={() => void salir()} className="boton-fuerte ml-auto">Listo</button></div>
    </dialog>
  )
}
