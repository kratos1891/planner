export const temas = {
  auto: { nombre: 'Automático', colores: ['#0c1220', '#f5f6fa'] },
  noche: { nombre: 'Noche', colores: ['#0c1220', '#2d384b'] },
  negro: { nombre: 'Negro', colores: ['#000000', '#26282e'] },
  bosque: { nombre: 'Bosque', colores: ['#0f1714', '#27362f'] },
  ciruela: { nombre: 'Ciruela', colores: ['#1a1320', '#3a2c46'] },
  claro: { nombre: 'Claro', colores: ['#f5f6fa', '#d9dde8'] },
  arena: { nombre: 'Arena', colores: ['#f4efe6', '#e0d7c6'] },
} as const

export const acentos = ['#8aa2ff', '#6cc4f5', '#5fd6a8', '#b4d65c', '#f2bd5c', '#ff9482', '#f58fc3', '#b99bff']

export const fondos = { liso: 'Liso', aurora: 'Aurora', puntos: 'Puntos', cuadros: 'Cuadrícula' } as const
export const letras = { figtree: 'Figtree', nunito: 'Nunito', grotesk: 'Space Grotesk' } as const
export const tamaños = { chico: 'Chico', normal: 'Normal', grande: 'Grande' } as const
export const esquinas = { rectas: 'Rectas', suaves: 'Suaves', redondas: 'Redondas' } as const

export const emojis = ['😎', '🚀', '🦊', '🐺', '🦉', '🐉', '🌙', '⚡', '🔥', '🌱', '🎮', '🎧', '📚', '🧘', '☕', '👾']

export type Avatar = { tipo: 'google' | 'inicial' } | { tipo: 'emoji' | 'foto'; valor: string }

export type Perfil = {
  nombre: string // vacío = el de la cuenta de Google
  frase: string
  avatar: Avatar
  tema: keyof typeof temas
  acento: string
  fondo: keyof typeof fondos
  letra: keyof typeof letras
  tamaño: keyof typeof tamaños
  esquinas: keyof typeof esquinas
  animaciones: boolean
  festejo: boolean
  // Si cambian los valores de fábrica, cambiarlos también en privado.avisos_de y privado.resumen_de (supabase/migrations)
  avisos: number[] // minutos antes
  silencio: { desde: string; hasta: string } | null
  resumen: string | null // a qué hora contar lo del día; nulo = nunca
  guiaVista: boolean // ya se le ofreció el recorrido
  guiaEdicion: number // hasta qué edición del tutorial conoce (guia.ts)
}

export const perfilInicial: Perfil = {
  nombre: '',
  frase: '',
  avatar: { tipo: 'google' },
  tema: 'noche',
  acento: acentos[0],
  fondo: 'liso',
  letra: 'figtree',
  tamaño: 'normal',
  esquinas: 'suaves',
  animaciones: true,
  festejo: true,
  avisos: [1440, 720, 60],
  silencio: { desde: '23:00', hasta: '08:00' },
  resumen: '08:00',
  guiaVista: false,
  guiaEdicion: 1,
}

export type Recorte = { x: number; y: number; lado: number } // en píxeles de la foto original

/** Achica el cuadrado elegido, para que viaje rápido entre dispositivos. */
export function achicarFoto(img: HTMLImageElement, { x, y, lado }: Recorte) {
  const lienzo = document.createElement('canvas')
  lienzo.width = lienzo.height = 192
  const c = lienzo.getContext('2d')!
  c.fillStyle = '#fff' // las fotos con transparencia no quedan sobre negro
  c.fillRect(0, 0, 192, 192)
  c.drawImage(img, x, y, lado, lado, 0, 0, 192, 192)
  for (const calidad of [0.85, 0.7, 0.5, 0.3, 0.1]) {
    const url = lienzo.toDataURL('image/jpeg', calidad)
    if (url.length < 14_000) return url
  }
  throw new Error('La foto no se pudo achicar lo suficiente')
}
