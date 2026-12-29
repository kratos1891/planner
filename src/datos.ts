export const categorias = {
  estudio: { nombre: 'Estudio', color: '#7fb4e8' },
  entreno: { nombre: 'Entreno', color: '#7fd1a8' },
  proyectos: { nombre: 'Proyectos', color: '#b7a0f0' },
  ocio: { nombre: 'Ocio', color: '#e8b87a' },
}

export type Tarea = {
  id: number
  titulo: string
  categoria: keyof typeof categorias
  hora?: string      // "HH:MM"; sin hora = tarea flexible
  minutos?: number
  hechas?: string[]  // fechas en que se completó (AAAA-MM-DD)
  fecha?: string     // tarea de un solo día (AAAA-MM-DD)
  saltadas?: string[] // días en que una rutina se pasó a otro
  dias?: number[]    // 0 = domingo; sin dias = todos los días
}

// Datos de prueba: en el paso 2 vendrán de Supabase
export const tareasIniciales: Tarea[] = [
  { id: 1, titulo: 'Ejercicio', dias: [1, 3, 5], categoria: 'entreno', hora: '08:00', minutos: 60 },
  { id: 2, titulo: 'Avanzar en el proyecto', categoria: 'proyectos', hora: '10:00', minutos: 120 },
  { id: 3, titulo: 'Estudiar', dias: [1, 2, 3, 4, 5], categoria: 'estudio', hora: '15:00', minutos: 90 },
  { id: 4, titulo: 'Jugar', categoria: 'ocio', hora: '21:00', minutos: 60 },
  { id: 5, titulo: 'Leer 20 minutos', categoria: 'estudio' },
  { id: 6, titulo: 'Ordenar pendientes', categoria: 'proyectos' },
]

export const delDia = (tareas: Tarea[], f: Date) =>
  tareas.filter(t => t.fecha
    ? t.fecha === clave(f)
    : (!t.dias || t.dias.includes(f.getDay())) && !t.saltadas?.includes(clave(f)))

export const clave = (f: Date) => f.toLocaleDateString('sv')

export const estaHecha = (t: Tarea, f: Date) => t.hechas?.includes(clave(f)) ?? false
