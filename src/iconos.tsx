import type { Categoria } from './datos'

const dibujos = {
  agenda: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  reloj: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  bandeja: <path d="M4 13.5 6.500 5h11L20 13.500V19H4zM4 13.500h4.500l1.500 2.500h4l1.500-2.500H20" />,
  etiqueta: <><path d="M4 4h7.500L20 12.500 12.500 20 4 11.500z" /><path d="M8 8h.01" /></>,
  borrar: <path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 12.500h9l1-12.500M10 11v5M14 11v5" />,
  bandera: <path d="M5.500 21V4h12l-2.500 4.500 2.500 4.500h-12" />,
  filtro: <path d="M4 7h16M7 12h10M10 17h4" />,
  camara: <><rect x="3" y="7" width="12" height="10" rx="2.500" /><path d="m15 11 6-3.500v9L15 13" /></>,
  repetir: <path d="M4 11a7 7 0 0 1 12-4.500L19 9M19 4v5h-5M20 13a7 7 0 0 1-12 4.500L5 15M5 20v-5h5" />,
  tilde: <path d="m5 12.500 5 5L19 7.500" />,
  fuego: <path d="M12 21a6.500 6.500 0 0 1-6.500-6.500c0-3 2-4.500 3-6.500.7 1 1.200 1.800 1.500 3C11.500 9 12.500 6 11.500 3c4 2 7 6.500 7 11.500A6.500 6.500 0 0 1 12 21z" />,
  copa: <path d="M7.500 4h9v6a4.500 4.500 0 0 1-9 0zM7.500 5.500h-3c0 3 1 4.500 3.500 5M16.500 5.500h3c0 3-1 4.500-3.500 5M12 14.500V18M8.500 20.500h7M9.500 20.500 10 18h4l.5 2.500" />,
  campana: <path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4" />,
  ajustes: <><path d="M4 7h8M18 7h2M4 12h2M12 12h8M4 17h9M19 17h1" /><circle cx="15" cy="7" r="2.200" /><circle cx="9" cy="12" r="2.200" /><circle cx="16" cy="17" r="2.200" /></>,
  lupa: <><circle cx="10.500" cy="10.500" r="6.500" /><path d="m15.500 15.500 5 5" /></>,
  mas: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M12 8.500v7M8.500 12h7" /></>,
  compartir: <path d="M12 14.500V3.500M8 7l4-3.500L16 7M8 10.500H5.500v10h13v-10H16" />,
  rueda: <><circle cx="12" cy="12" r="3" /><path d="M10.300 3.500h3.400l.5 2.300 1.900 1.100 2.300-.7 1.700 2.900-1.700 1.600v2.600l1.700 1.600-1.700 2.900-2.300-.7-1.900 1.100-.5 2.300h-3.400l-.5-2.300-1.900-1.100-2.300.7-1.700-2.900 1.700-1.600v-2.600L3.900 9.100l1.700-2.900 2.300.7 1.900-1.100z" /></>,
  ayuda: <><circle cx="12" cy="12" r="9" /><path d="M9.500 9.500a2.500 2.500 0 1 1 3.700 2.200c-.8.4-1.200.9-1.200 1.800M12 16.800h.01" /></>,
  subir: <path d="M12 15V4M8 8l4-4 4 4M5 14v5h14v-5" />,
  cruz: <path d="m6 6 12 12M18 6 6 18" />,
  nota: <path d="M5 6h14M5 11h14M5 16h8" />,
  pasos: <path d="m4 6.500 1.500 1.500L8 5M4 13.500 5.500 15 8 12M12 6.500h8M12 13.500h8M12 19.500h5" />,
}

export const Icono = ({ de, className = 'size-4' }: { de: keyof typeof dibujos; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{dibujos[de]}</svg>
)

const emojis: Record<string, string> = { estudio: '📚', entreno: '🏋️', proyectos: '💻', ocio: '🎮', casa: '🏠', salud: '🌿', social: '🥂' }
export const emojiDe = (c?: Categoria) => c && emojis[c.id]
