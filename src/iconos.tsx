import type { ReactNode } from 'react'
import type { Apartado } from './apartados'
import type { Categoria, Vista } from './datos'

const dibujos = {
  agenda: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  reloj: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  bandeja: <path d="M4 13.5 6.5 5h11L20 13.5V19H4zM4 13.5h4.5l1.5 2.5h4l1.5-2.5H20" />,
  etiqueta: <><path d="M4 4h7.5L20 12.5 12.5 20 4 11.5z" /><path d="M8 8h.01" /></>,
  borrar: <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5" />,
  bandera: <path d="M5.5 21V4h12l-2.5 4.5 2.5 4.5h-12" />,
  filtro: <path d="M4 7h16M7 12h10M10 17h4" />,
  camara: <><rect x="3" y="7" width="12" height="10" rx="2.5" /><path d="m15 11 6-3.5v9L15 13" /></>,
  repetir: <path d="M4 11a7 7 0 0 1 12-4.5L19 9M19 4v5h-5M20 13a7 7 0 0 1-12 4.5L5 15M5 20v-5h5" />,
  tilde: <path d="m5 12.5 5 5L19 7.5" />,
  fuego: <path d="M12 21a6.5 6.5 0 0 1-6.5-6.5c0-3 2-4.5 3-6.5.7 1 1.2 1.8 1.5 3C11.5 9 12.5 6 11.5 3c4 2 7 6.5 7 11.5A6.5 6.5 0 0 1 12 21z" />,
  copa: <path d="M7.5 4h9v6a4.5 4.5 0 0 1-9 0zM7.5 5.5h-3c0 3 1 4.5 3.5 5M16.5 5.5h3c0 3-1 4.5-3.5 5M12 14.5V18M8.5 20.5h7M9.5 20.5 10 18h4l.5 2.5" />,
  campana: <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4" />,
  ajustes: <><path d="M4 7h8M18 7h2M4 12h2M12 12h8M4 17h9M19 17h1" /><circle cx="15" cy="7" r="2.2" /><circle cx="9" cy="12" r="2.2" /><circle cx="16" cy="17" r="2.2" /></>,
  lupa: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></>,
  mas: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M12 8.5v7M8.5 12h7" /></>,
  compartir: <path d="M12 14.5V3.5M8 7l4-3.5L16 7M8 10.5H5.5v10h13v-10H16" />,
  rueda: <><circle cx="12" cy="12" r="3" /><path d="M10.3 3.5h3.4l.5 2.3 1.9 1.1 2.3-.7 1.7 2.9-1.7 1.6v2.6l1.7 1.6-1.7 2.9-2.3-.7-1.9 1.1-.5 2.3h-3.4l-.5-2.3-1.9-1.1-2.3.7-1.7-2.9 1.7-1.6v-2.6L3.9 9.1l1.7-2.9 2.3.7 1.9-1.1z" /></>,
  ayuda: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.7 2.2c-.8.4-1.2.9-1.2 1.8M12 16.8h.01" /></>,
  subir: <path d="M12 15V4M8 8l4-4 4 4M5 14v5h14v-5" />,
  cruz: <path d="m6 6 12 12M18 6 6 18" />,
  nota: <path d="M5 6h14M5 11h14M5 16h8" />,
  luna: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />,
  pesas: <path d="M7 8v8M4 10v4M17 8v8M20 10v4M7 12h10" />,
  cubiertos: <path d="M7 3.5v7M4.5 3.5V8a2.5 2.5 0 0 0 5 0V3.5M7 10.5v10M17 20.5v-7M17 13.5c-2 0-3-1.5-3-4.5s1-5.5 3-5.5z" />,
  despertador: <><circle cx="12" cy="13" r="7" /><path d="M12 9.5V13l2.5 1.5M5 3.5 2.5 6M19 3.5 21.5 6M7 19l-1.5 2M17 19l1.5 2" /></>,
  ojo: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  tapado: <path d="M4 4l16 16M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.5 7.3A17 17 0 0 0 2.5 12S6 18.5 12 18.5a9.6 9.6 0 0 0 4-.9M10 10a3 3 0 0 0 4 4" />,
  lapiz: <path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />,
  carrito: <><path d="M3 4.5h2.5L8 15.5h10l2.5-8H6.5" /><circle cx="9" cy="19.5" r="1.3" /><circle cx="17" cy="19.5" r="1.3" /></>,
  idea: <path d="M9 17.5h6M10 20.5h4M8.5 14.5A6 6 0 1 1 15.5 14.5c-.6.5-1 1.2-1 2v1h-5v-1c0-.8-.4-1.5-1-2z" />,
  celular: <><rect x="7" y="3" width="10" height="18" rx="2.5" /><path d="M11 18h2" /></>,
  puntos: <path d="M5.5 12h.01M12 12h.01M18.5 12h.01" strokeWidth="3" />,
  pasos: <path d="m4 6.5 1.5 1.5L8 5M4 13.5 5.5 15 8 12M12 6.5h8M12 13.5h8M12 19.5h5" />,
}

export const Icono = ({ de, className = 'size-4' }: { de: keyof typeof dibujos; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{dibujos[de]}</svg>
)

/** El dibujo de cada apartado de fábrica en el menú. */
const deApartado: Record<Vista, ReactNode> = {
  hoy: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /><path d="m9 15 2 2 4-4" /></>,
  semana: <><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><path d="M9.2 4.5v15M14.8 4.5v15" /></>,
  bandeja: <><path d="M4 13.5 6.5 5h11L20 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><path d="M4 13.5h4.5l1.5 2.5h4l1.5-2.5H20" /></>,
  calendario: dibujos.agenda,
  progreso: <path d="M5 20v-7M12 20V4M19 20v-11" />,
  sueño: dibujos.luna, gimnasio: dibujos.pesas, comidas: dibujos.cubiertos,
  salud: <><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10C19.5 15.4 12 20 12 20z" /><path d="M7.5 12h2.5l1.5-2.5 1.5 4 1-1.5h2.5" /></>,
  perfil: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c.8-4 3.7-6 7.5-6s6.7 2 7.5 6" /></>,
}
const propio = <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" /></>

/** El emoji que se le eligió o, si no, su dibujo. */
export const IconoApartado = ({ a, className = 'size-5.5' }: { a: Pick<Apartado, 'id' | 'icono'>; className?: string }) => a.icono
  ? <span aria-hidden="true" className={`grid shrink-0 place-items-center text-[1.15rem] leading-none ${className}`}>{a.icono}</span>
  : <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{deApartado[a.id as Vista] ?? propio}</svg>

const emojis: Record<string, string> = { estudio: '📚', entreno: '🏋️', proyectos: '💻', ocio: '🎮', casa: '🏠', salud: '🌿', social: '🥂' }
export const emojiDe = (c?: Categoria) => c && emojis[c.id]
