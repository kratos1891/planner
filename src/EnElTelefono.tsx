import { useState } from 'react'
import AjustesAndroid from './AjustesAndroid'
import AjustesSiri from './AjustesSiri'
import AjustesWidget from './AjustesWidget'
import type { Planner } from './datos'
import { telefono, type Telefono } from './telefono'

/** Lo que se arma en el teléfono. En un teléfono, solo lo suyo; en la computadora se elige cuál. */
export default function EnElTelefono({ plan, cambiar }: { plan: Planner; cambiar: (f: (p: Planner) => Planner, aviso?: string) => void }) {
  const [cual, setCual] = useState<Telefono>(telefono ?? 'iphone')
  return (
    <>
      <h2 className="mt-8 text-lg font-bold">En la pantalla de inicio del teléfono</h2>
      {!telefono && (
        <div data-guia="telefono" role="group" aria-label="Qué teléfono tenés" className="mt-3 grid max-w-sm grid-cols-2 gap-1 rounded-xl border border-linea bg-panel p-1 text-sm">
          {([['iphone', 'iPhone'], ['android', 'Android']] as const).map(([t, nombre]) => (
            <button key={t} aria-pressed={cual === t} onClick={() => setCual(t)} className={`rounded-lg py-2 ${cual === t ? 'bg-marca font-bold text-white' : 'text-suave hover:text-texto'}`}>{nombre}</button>
          ))}
        </div>
      )}
      {cual === 'android' ? <AjustesAndroid plan={plan} cambiar={cambiar} /> : <><AjustesWidget plan={plan} cambiar={cambiar} /><AjustesSiri /></>}
    </>
  )
}
