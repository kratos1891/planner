import type { Pantalla, Planner } from './datos.ts'
import { objetivoDe, saludDe, type Estilo, type Objetivo } from './salud.ts'

/** Un video o una página de alguien que sabe del tema. Antes de ponerlo se comprobó que exista, y de quién es. */
export type Recurso = { tema: Pantalla; tipo: 'video' | 'página'; titulo: string; quien: string; url: string; objetivos?: Objetivo[]; estilos?: Estilo[] }

const yt = (id: string) => `https://www.youtube.com/watch?v=${id}`
export const recursos: Recurso[] = [
  { tema: 'sueño', tipo: 'video', titulo: 'Mitos sobre el sueño que te impiden dormir bien', quien: 'Nuria Roure, psicóloga especialista en sueño', url: 'https://aprendemosjuntos.bbva.com/especial/mitos-sobre-el-sueno-que-te-impiden-dormir-bien-nuria-roure/' },
  { tema: 'sueño', tipo: 'video', titulo: 'Las cinco pautas para evitar el insomnio', quien: 'Dr. Javier Albares, especialista en medicina del sueño', url: 'https://aprendemosjuntos.bbva.com/especial/como-afecta-el-sueno-al-rendimiento-escolar-javier-albares/' },
  { tema: 'sueño', tipo: 'video', titulo: 'Cómo afectan la cafeína y el alcohol al sueño', quien: 'Matt Walker, científico del sueño. En inglés', url: 'https://www.ted.com/talks/matt_walker_how_caffeine_and_alcohol_affect_your_sleep?language=es' },

  { tema: 'gimnasio', tipo: 'video', titulo: 'Cuánta proteína hace falta para ganar músculo', quien: 'Adrián Díaz, dietista deportivo, en Fit Generation', url: yt('2v25sKvMC6Q'), objetivos: ['musculo', 'subir'] },
  { tema: 'gimnasio', tipo: 'video', titulo: 'Las claves para ganar músculo', quien: 'Fitness Revolucionario', url: yt('zi3EsyoaX8o'), objetivos: ['musculo', 'subir'] },
  { tema: 'gimnasio', tipo: 'video', titulo: 'Press de banca: técnica, consejos y errores', quien: 'Powerexplosive', url: yt('7aQY3u0Dk-Q') },
  { tema: 'gimnasio', tipo: 'video', titulo: 'Cinco variantes de press de banca', quien: 'Fit Generation', url: yt('UU0a7dbs4NI') },
  { tema: 'gimnasio', tipo: 'página', titulo: 'Cuánto ejercicio se recomienda y por qué', quien: 'Departamento de Salud de EE. UU.', url: 'https://odphp.health.gov/espanol/moveyourway/activity-planner/why-these-goals' },
  { tema: 'gimnasio', tipo: 'página', titulo: 'Ejercicio y actividad para bajar de peso', quien: 'MedlinePlus, Biblioteca Nacional de Medicina', url: 'https://medlineplus.gov/spanish/ency/patientinstructions/000385.htm', objetivos: ['bajar'] },

  { tema: 'comidas', tipo: 'video', titulo: 'Ideas prácticas para organizar tu menú semanal', quien: 'Alimmenta, nutricionistas', url: yt('39UdwPacsWY') },
  { tema: 'comidas', tipo: 'video', titulo: 'Un menú semanal saludable y equilibrado', quien: 'Nerea Segura, nutricionista, en EITB', url: yt('vL3QoRnr42U') },
  { tema: 'comidas', tipo: 'video', titulo: 'Dieta para ganar masa muscular', quien: 'Menjasa, dietistas nutricionistas', url: yt('JH1pJiXxBrg'), objetivos: ['musculo', 'subir'] },
  { tema: 'comidas', tipo: 'video', titulo: 'Ganar músculo con una dieta vegana o vegetariana', quien: 'Alimmenta, nutricionistas', url: yt('jNw_Br4Yv50'), estilos: ['vegana', 'vegetariana'] },
  { tema: 'comidas', tipo: 'página', titulo: 'Cómo subir de peso de manera saludable', quien: 'Maite Zudaire, en Consumer', url: 'https://www.consumer.es/alimentacion/como-subir-de-peso-de-manera-saludable.html', objetivos: ['subir'] },
  { tema: 'comidas', tipo: 'página', titulo: 'Hábitos saludables para bajar de peso', quien: 'MedlinePlus, Biblioteca Nacional de Medicina', url: 'https://medlineplus.gov/spanish/ency/patientinstructions/000733.htm', objetivos: ['bajar'] },
  { tema: 'comidas', tipo: 'página', titulo: 'Alimentación vegetariana y vegana', quien: 'Comunidad de Madrid', url: 'https://www.comunidad.madrid/salud/alimentacion-vegetariana-vegana', estilos: ['vegana', 'vegetariana'] },
  { tema: 'comidas', tipo: 'página', titulo: 'La dieta mediterránea', quien: 'Comunidad de Madrid', url: 'https://www.comunidad.madrid/salud/dieta-mediterranea', estilos: ['mediterranea'] },
  { tema: 'comidas', tipo: 'página', titulo: 'El plato para comer saludable', quien: 'Escuela de Salud Pública de Harvard', url: 'https://nutritionsource.hsph.harvard.edu/healthy-eating-plate/translations/spanish_spain' },

  { tema: 'progreso', tipo: 'video', titulo: 'Hábitos: pequeños cambios para vivir mejor', quien: 'Patri Psicóloga, en Podium Podcast', url: yt('FEh5xOdn6U8') },
  { tema: 'progreso', tipo: 'página', titulo: 'Procrastinar: qué es y cómo evitarlo', quien: 'OCU, organización de consumidores', url: 'https://www.ocu.org/salud/salud-mental/informe/procrastinar' },
  { tema: 'progreso', tipo: 'página', titulo: 'Cómo organizar tu semana', quien: 'Universidad de Navarra', url: 'https://www.unav.edu/web/portal-del-mentor/programa-de-competencias-profesionales/gestion-del-tiempo' },

  { tema: 'salud', tipo: 'página', titulo: 'En tiempos de estrés, hacé lo que importa', quien: 'Organización Mundial de la Salud. Guía ilustrada', url: 'https://www.paho.org/es/documentos/tiempos-estres-haz-lo-que-importa-guia-ilustrada-version-adaptada-para-america-latina' },
  { tema: 'salud', tipo: 'página', titulo: 'Actividad física: cuánta y para qué sirve', quien: 'Organización Mundial de la Salud', url: 'https://www.who.int/es/news-room/fact-sheets/detail/physical-activity' },
  { tema: 'salud', tipo: 'página', titulo: 'Qué dice y qué no dice el IMC', quien: 'MedlinePlus, Biblioteca Nacional de Medicina', url: 'https://medlineplus.gov/spanish/ency/article/007196.htm' },
  { tema: 'salud', tipo: 'página', titulo: 'Cuánta agua tomar', quien: 'OCU, organización de consumidores', url: 'https://www.ocu.org/alimentacion/agua/consejos/ingesta-agua' },
]

/** Los de ese apartado que le sirven, primero los hechos para su objetivo o su forma de comer. */
export function recursosDe(p: Planner, tema: Pantalla, hoy: string): Recurso[] {
  const o = objetivoDe(p, hoy), e = saludDe(p).estilo
  return recursos.filter(r => r.tema === tema && (!r.objetivos || (o && r.objetivos.includes(o))) && (!r.estilos || (e && r.estilos.includes(e))))
    .sort((a, b) => Number(!!(b.objetivos || b.estilos)) - Number(!!(a.objetivos || a.estilos)))
}
/** Para ver cómo se hace un ejercicio, o una receta. */
export const buscarVideo = (que: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(que)}`
