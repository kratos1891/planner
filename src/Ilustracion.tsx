const bloques = [
  [0, 134, 35, '#3b8fdc', 'Reunión de', 'equipo'], [0, 206, 23, '#f0ab35', 'Estudio'], [0, 266, 23, '#35b594', 'Estudio'], [0, 325, 23, '#f0ab35', 'Estudio'],
  [1, 170, 35, '#8f56d6', 'Gimnasio'], [1, 289, 35, '#ee5267', 'Proyecto UX'], [2, 194, 47, '#f0783f', 'Proyecto', 'web'],
] as const
const dias = [['Lun', 24], ['Mar', 25], ['Mié', 26], ['Jue', 27], ['Vie', 28], ['Sáb', 29]] as const

const Tilde = ({ x, y, color = '#1f6bff' }: { x: number; y: number; color?: string }) => (
  <g transform={`translate(${x} ${y})`}><rect width="15" height="15" rx="3.5" fill={color} /><path d="m3.8 7.8 2.7 2.7 5-5.6" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></g>
)

/** Dibujo de la entrada: la semana, tareas, avance y racha. */
export default function Ilustracion() {
  return (
    <svg viewBox="0 0 520 400" aria-hidden="true" className="ilustracion w-full" fontFamily="inherit">
      <defs>
        {[['cian', '#1c8aa0', .42], ['rosa', '#a83a78', .42], ['azul', '#4634b8', .45], ['naranja', '#b0572a', .45]].map(([id, c, o]) => (
          <radialGradient key={id} id={`luz-${id}`}><stop stopColor={String(c)} stopOpacity={o} /><stop offset="1" stopColor={String(c)} stopOpacity="0" /></radialGradient>
        ))}
        {[['a', '#35a9e0', '#b04fd0'], ['b', '#ee4b84', '#f7a13c'], ['c', '#9a50d8', '#38b6dc'], ['d', '#2f9fe0', '#4cc96a'], ['anillo', '#38c0d0', '#7f55e8']].map(([id, x, y]) => (
          <linearGradient key={id} id={`tono-${id}`} x2="1" y2={id === 'anillo' ? '1' : '0'}><stop stopColor={x} /><stop offset="1" stopColor={y} /></linearGradient>
        ))}
        <linearGradient id="tarjeta" x2="0" y2="1"><stop stopColor="#262d3d" /><stop offset="1" stopColor="#1a202d" /></linearGradient>
        <filter id="sombra" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dy="6" stdDeviation="8" floodColor="#000" floodOpacity=".45" /></filter>
      </defs>
      <ellipse cx="125" cy="85" rx="130" ry="105" fill="url(#luz-cian)" />
      <ellipse cx="385" cy="100" rx="130" ry="130" fill="url(#luz-rosa)" />
      <ellipse cx="135" cy="325" rx="140" ry="90" fill="url(#luz-azul)" />
      <ellipse cx="385" cy="300" rx="130" ry="105" fill="url(#luz-naranja)" />

      <g className="flota" filter="url(#sombra)">
        <g transform="translate(13 98) rotate(-8)">
          <rect width="190" height="205" rx="12" fill="url(#tarjeta)" stroke="#3a4358" />
          <text x="12" y="24" fontSize="14" fontWeight="700" fill="#fff">Tareas</text>
          {[0, 1, 2].map(i => (
            <g key={i} transform={`translate(11 ${36 + i * 38})`}>
              <rect width="176" height="32" rx="7" fill="#323a4d" />
              <Tilde x={9} y={8.5} color={i === 2 ? '#21b24b' : undefined} />
              <text x="32" y="21" fontSize="12.5" fill="#f1f3f8">{i === 1 && '✍️ '}¡Hecho!</text>
            </g>
          ))}
        </g>
        {[[98, 58, 6, '🗓️'], [12, 238, -8, '⏰']].map(([x, y, g, e]) => (
          <g key={e} transform={`translate(${x} ${y}) rotate(${g} 18 18)`}><rect width="37" height="37" rx="8" fill="url(#tarjeta)" stroke="#3a4358" /><text x="18.5" y="26" fontSize="21" textAnchor="middle">{e}</text></g>
        ))}
        <g transform="translate(59 252) rotate(-7)">
          <rect width="90" height="90" rx="11" fill="url(#tarjeta)" stroke="#3a4358" />
          <circle cx="45" cy="45" r="29" fill="none" stroke="#3a4258" strokeWidth="6" />
          <circle cx="45" cy="45" r="29" fill="none" stroke="url(#tono-anillo)" strokeWidth="6" strokeLinecap="round" pathLength="100" strokeDasharray="84 100" transform="rotate(-90 45 45)" />
          <text x="45" y="46" fontSize="15" fontWeight="700" fill="#fff" textAnchor="middle">84%</text>
          <text x="45" y="57" fontSize="8.5" fill="#a8b0c2" textAnchor="middle">completado</text>
        </g>
      </g>

      <g className="flota flota-b">
        {[['a', 372, 69, 56, -4], ['b', 390, 95, 64, 5], ['c', 340, 116, 70, 6], ['d', 419, 122, 63, -3]].map(([t, x, y, w, g]) => (
          <g key={t} transform={`translate(${x} ${y}) rotate(${g})`}><rect width={w} height="18" rx="9" fill={`url(#tono-${t})`} /><rect x="8" y="7" width={Number(w) - 16} height="4" rx="2" fill="#fff" opacity=".55" /></g>
        ))}
      </g>

      <g filter="url(#sombra)">
        <rect x="154" y="20" width="202" height="359" rx="18" fill="#1b202d" stroke="#3c4456" strokeWidth="2" />
        <text x="166" y="60" fontSize="15" fontWeight="700" fill="#fff">Planner</text>
        <g fill="none" stroke="#e6e9f1" strokeWidth="1.3" strokeLinecap="round"><circle cx="312" cy="54" r="4" /><path d="m315 57 3.5 3.5" /></g>
        <circle cx="335.5" cy="55" r="8" fill="#3d4456" /><path d="M335.5 51.5v7M332 55h7" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
        {dias.map(([d, n], i) => (
          <g key={d} textAnchor="middle" transform={`translate(${202 + i * 26} 0)`}>
            <text y="82" fontSize="8" fill="#9aa2b5">{d}</text>
            {i === 2 && <circle cy="96" r="9" fill="#1f6bff" />}
            <text y="99.3" fontSize="9.5" fill="#fff" fontWeight={i === 2 ? 700 : 400}>{n}</text>
          </g>
        ))}
        <path d="M155 110h200M188 110v268M242 110v268M295 110v268" stroke="#333b4d" />
        {Array.from({ length: 10 }, (_, i) => (
          <g key={i}><path d={`M188 ${134 + i * 23.9}h167`} stroke="#2b3243" /><text x="183" y={136.8 + i * 23.9} fontSize="7.5" fill="#b3bac9" textAnchor="end">{10 + i}:00</text></g>
        ))}
        {bloques.map(([c, y, h, color, a, b]) => (
          <g key={`${c}${y}`} transform={`translate(${191 + c * 53.3} ${y})`}>
            <rect width="48.5" height={h} rx="4" fill={color} />
            <text x="4" y="10" fontSize="7.4" fontWeight="600" fill="#fff">{a}{b && <tspan x="4" dy="9">{b}</tspan>}</text>
          </g>
        ))}
        <path d="M189 259.500h53" stroke="#ef6a5a" /><circle cx="189" cy="259.500" r="3.2" fill="#ef6a5a" />
      </g>

      <g className="flota flota-b" filter="url(#sombra)">
        <g transform="translate(334 149) rotate(8)">
          <rect width="147" height="34" rx="8" fill="#262d3c" stroke="#3e475b" /><Tilde x={9} y={9.5} />
          <text x="31" y="21.500" fontSize="12.5" fill="#f1f3f8">84% completado</text><path d="m130 13 4 4-4 4" fill="none" stroke="#a8b0c2" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g transform="translate(372 223) rotate(7)">
          <rect width="128" height="30" rx="8" fill="#262d3c" stroke="#3e475b" /><text x="10" y="19.500" fontSize="12.5" fontWeight="700" fill="#fff">Racha de 12 días 🔥</text>
        </g>
        <g transform="translate(327 263) rotate(8)">
          <rect width="132" height="79" rx="10" fill="#2a2f3f" stroke="#434b60" />
          {['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map((d, i) => (
            <g key={d} transform={`translate(${10 + i * 16.6} 0)`}>
              <text x="6.5" y="16" fontSize="7.5" fill="#a8b0c2" textAnchor="middle">{d}</text>
              {i > 0 && i < 4 && <g transform="translate(.5 23) scale(.84)"><Tilde x={0} y={0} /></g>}
              <rect y={68 - [13, 21, 9, 11, 21, 20, 13][i]} width="13" height={[13, 21, 9, 11, 21, 20, 13][i]} rx="2.500" fill="#4a5266" />
            </g>
          ))}
        </g>
      </g>
    </svg>
  )
}
