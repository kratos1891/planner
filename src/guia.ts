import type { Vista } from './Navegacion'
import type { Seccion } from './PantallaPerfil'

type Texto = string | { pc: string; cel: string }
export type Paso = {
  titulo: string
  texto: Texto
  vista?: Vista
  seccion?: Seccion
  /** Se señala el primero que esté a la vista; si no hay ninguno, el paso se muestra solo. */
  en?: string[]
  solo?: 'pc' | 'cel'
}
export type Tema = { id: string; icono: string; nombre: string; resumen: string; pasos: Paso[] }

const marca = (n: string) => `[data-guia="${n}"]`

export const temas: Tema[] = [
  { id: 'basico', icono: '👋', nombre: 'Lo básico', resumen: 'Cómo moverte y cargar algo', pasos: [
    { titulo: 'Este es tu planner', texto: 'Te muestro cada función sobre la pantalla real. Nada de lo que veas acá cambia tus datos, y podés salir cuando quieras.', vista: 'hoy' },
    { titulo: 'El menú', vista: 'hoy', en: [marca('menu')], texto: 'Seis pantallas: Hoy, Semana, Bandeja, Calendario, Progreso y Perfil. El número dice cuánto te falta hacer en cada una.' },
    { titulo: 'Agregar algo', vista: 'hoy', en: [marca('nueva'), 'button[aria-label="Nueva actividad"]'], texto: {
      pc: 'Tocá acá o apretá la tecla N. Escribís todo en una línea, por ejemplo “estudiar mañana 15:00 1h”, y el planner acomoda el día, la hora y la duración.',
      cel: 'Tocá el + y escribí todo en una línea, por ejemplo “estudiar mañana 15:00 1h”. El planner acomoda el día, la hora y la duración.' } },
    { titulo: 'Escribir con atajos', vista: 'hoy', texto: '“gimnasio lunes y jueves 19:00” crea una rutina. “#estudio” le pone categoría y “urgente” la marca como prioritaria. Si pegás un enlace, queda como botón. Con “Guardar y sumar otra” anotás varias seguidas, y con “Más opciones” completás todo a mano.' },
    { titulo: 'Si te equivocás', vista: 'hoy', texto: 'Después de agregar, mover o borrar aparece un cartel abajo con “Deshacer” durante unos segundos.' },
  ] },
  { id: 'hoy', icono: '☀️', nombre: 'Tu día', resumen: 'Completar, enfocarte y cerrar el día', pasos: [
    { titulo: 'Tu día', vista: 'hoy', en: [marca('dia'), marca('dia-vacio')], texto: 'Todo lo de hoy, primero lo que tiene hora. Tocá el círculo o el ícono de la izquierda para completar, y el nombre para editar o borrar.' },
    { titulo: 'Enfocarte', vista: 'hoy', en: ['main button[aria-label^="Iniciar temporizador"]', marca('dia-vacio')], texto: 'El botón ▶ de cada actividad arranca una cuenta regresiva con su duración, o 25 minutos si no tiene.' },
    { titulo: 'Resumen de hoy', vista: 'hoy', en: ['[aria-label="Resumen de hoy"]'], texto: 'Cuántas cosas tenés, cuántas son prioritarias, cuánto llevás hecho y tu racha de días seguidos completando algo.' },
    { titulo: 'Los próximos días', solo: 'cel', vista: 'hoy', en: [marca('dias')], texto: 'Tocá un día para ver cómo viene.' },
    { titulo: 'Tus horarios', solo: 'pc', vista: 'hoy', en: [marca('bloques')], texto: 'El día en bloques. Tocá un hueco para agregar algo a esa hora, o un bloque para editarlo.' },
    { titulo: 'Hábitos', vista: 'hoy', en: [marca('habitos')], texto: 'Lo que cargues con “se repite” aparece acá. Marcá cada día que lo cumpliste, también los que ya pasaron.' },
    { titulo: 'Cerrar el día', vista: 'hoy', en: [marca('cerrar'), marca('dia-vacio')], texto: 'Al terminar, te pregunta por lo que quedó pendiente: si pasa a mañana y a qué hora, o si queda sin hacer. Si te olvidás, te lo pregunta al día siguiente.' },
  ] },
  { id: 'semana', icono: '🗓️', nombre: 'La semana', resumen: 'Arrastrar y acomodar horarios', pasos: [
    { titulo: 'Acomodar arrastrando', vista: 'semana', en: [marca('semana')], texto: {
      pc: 'Arrastrá una actividad para cambiarle el día o la hora, y su borde de abajo para que dure más o menos. Un clic en un hueco agrega algo ahí.',
      cel: 'Mantené apretada una actividad y arrastrala para cambiarle la hora. El borde de abajo la hace durar más o menos. Tocá un hueco para agregar algo ahí.' } },
    { titulo: 'Cambiar de día', solo: 'cel', vista: 'semana', en: [marca('siete')], texto: 'Tocá un día para verlo. Si arrastrás una actividad hasta uno de estos, pasa a ese día y conserva la hora.' },
    { titulo: 'La bandeja, a mano', vista: 'semana', en: ['section[aria-label="Bandeja"]'], texto: 'Lo que todavía no tiene día espera acá. Arrastralo a un horario para ubicarlo, o traé algo de vuelta para sacarle la fecha.' },
    { titulo: 'Día, semana o mes', solo: 'pc', vista: 'semana', en: ['[aria-label="Ver por"]'], texto: 'Cambiá cuánto ves de una vez.' },
    { titulo: 'Filtros', vista: 'semana', en: ['button[aria-label="Filtros"]'], texto: 'Elegí qué categorías se muestran, o escondé lo ya hecho. El número avisa que hay filtros puestos.' },
  ] },
  { id: 'bandeja', icono: '📥', nombre: 'La bandeja', resumen: 'Anotar ahora, decidir después', pasos: [
    { titulo: 'Anotar sin pensar', vista: 'bandeja', en: [marca('idea')], texto: 'Escribí la idea y Enter. Queda guardada sin día, para decidir después.' },
    { titulo: 'Darle un lugar', vista: 'bandeja', en: [marca('ordenar'), marca('idea')], texto: 'Cada cosa se pasa con un toque a hoy, a mañana, a un día o a una hora. También podés ponerle categoría, prioridad o borrarla.' },
    { titulo: 'Categorías rápidas', vista: 'bandeja', en: [marca('etiquetas')], texto: 'Tocá una para que lo próximo que anotes quede en esa categoría.' },
  ] },
  { id: 'calendario', icono: '📅', nombre: 'El calendario', resumen: 'El mes de un vistazo', pasos: [
    { titulo: 'El mes', vista: 'calendario', en: [marca('mes')], texto: 'Los colores son tus categorías. Tocá un día para ver qué tiene.' },
    { titulo: 'El día elegido', vista: 'calendario', en: [marca('del-dia')], texto: 'Acá aparece lo de ese día. Podés completarlo, editarlo o agregar algo directamente en esa fecha.' },
  ] },
  { id: 'progreso', icono: '📈', nombre: 'Tu progreso', resumen: 'Metas, horas y rachas', pasos: [
    { titulo: 'Tu semana en números', vista: 'progreso', en: [marca('resumen')], texto: 'Horas, tareas y hábitos cumplidos, comparados con la semana pasada. Las horas se suman cuando la actividad tiene duración.' },
    { titulo: 'Tus metas', vista: 'progreso', en: [marca('metas')], texto: 'Cuántas veces por semana querés hacer algo de cada categoría. Tocá el número para cambiarlo.' },
    { titulo: 'Compartir', solo: 'cel', vista: 'progreso', en: ['button[aria-label="Compartir resumen"]'], texto: 'Manda un resumen de tu semana por WhatsApp o donde quieras.' },
    { titulo: 'Registro de entreno', vista: 'progreso', en: [marca('entreno')], texto: 'Anotá qué entrenaste cada vez, para acordarte de series y pesos.' },
  ] },
  { id: 'voz', icono: '🎙️', nombre: 'El asistente', resumen: 'Hablarle, preguntarle y que te responda', pasos: [
    { titulo: 'Hablarle', vista: 'hoy', en: ['nav button[aria-label="Hablarle al planner"]', marca('voz')], texto: {
      pc: 'Tocá el micrófono o apretá la tecla V, y hablá. También podés escribirle en “Preguntar a Planner AI”.',
      cel: 'Tocá el micrófono y hablá, o tocá el texto para escribirle.' } },
    { titulo: 'Qué podés pedirle', vista: 'hoy', texto: '“Anotá dentista mañana a las 3”, “¿qué tengo hoy?”, “¿cuándo estoy libre el viernes?”, “ya hice gimnasio”, “pasá estudiar al jueves” o “deshacer”.' },
    { titulo: 'Voz y respuestas', vista: 'perfil', seccion: 'voz', en: ['[role="tabpanel"]'], texto: 'Acá elegís si responde en voz alta y si te cuenta el día al entrar. Con Voice Studio usa la voz que elijas en tu PC, y con Groq responde preguntas de cualquier tema.' },
  ] },
  { id: 'avisos', icono: '🔔', nombre: 'Los avisos', resumen: 'Que te avise antes de cada cosa', pasos: [
    { titulo: 'Activarlos', vista: 'perfil', seccion: 'avisos', en: [marca('avisos')], texto: {
      pc: 'Se activan en cada dispositivo. En la PC llegan con Chrome abierto, aunque el planner esté cerrado.',
      cel: 'Se activan en cada dispositivo. En el iPhone, primero agregá el planner a la pantalla de inicio y abrilo desde ese ícono.' } },
    { titulo: 'Cuánto antes', vista: 'perfil', seccion: 'avisos', en: [marca('cuanto-antes')], texto: 'Marcá todos los que quieras, o sumá el tuyo con “Otro”. Valen para lo que tenga hora, y al editar una actividad podés ponerle otros.' },
    { titulo: 'No molestar', vista: 'perfil', seccion: 'avisos', en: [marca('silencio')], texto: 'Los avisos que caen en ese horario esperan a que termine.' },
  ] },
  { id: 'perfil', icono: '🎨', nombre: 'A tu gusto', resumen: 'Foto, colores, categorías y cuenta', pasos: [
    { titulo: 'Vos', vista: 'perfil', seccion: 'vos', en: ['main header'], texto: 'Tocá la foto para cambiarla y el lápiz para cambiar tu nombre. Más abajo podés poner una frase que te acompañe cada día.' },
    { titulo: 'Aspecto', vista: 'perfil', seccion: 'aspecto', en: ['[role="tabpanel"]'], texto: 'Tema, color, fondo, tipo y tamaño de letra, esquinas y animaciones. Se ve igual en todos tus dispositivos.' },
    { titulo: 'Categorías', solo: 'pc', vista: 'perfil', seccion: 'categorías', en: ['[role="tabpanel"]'], texto: 'Creá las tuyas, cambiales el nombre o el color, o borrá las que no uses.' },
    { titulo: 'Categorías', solo: 'cel', vista: 'perfil', seccion: 'aspecto', en: [marca('categorias')], texto: 'Creá las tuyas, cambiales el nombre o el color, o borrá las que no uses.' },
    { titulo: 'Cuenta y copias', vista: 'perfil', seccion: 'cuenta', en: ['[role="tabpanel"]'], texto: 'Tus datos se guardan solos en tu cuenta. Acá cambiás la contraseña, descargás una copia o salís.' },
    { titulo: 'Widget del iPhone', vista: 'perfil', seccion: 'cuenta', en: [marca('widget')], texto: 'Pone tus tareas en la pantalla de inicio y te deja anotar desde ahí. Seguí estos pasos una sola vez.' },
    { titulo: 'Volver a esta ayuda', vista: 'hoy', en: [marca('ayuda')], texto: {
      pc: 'Está siempre acá. También se abre con la tecla ?, o diciéndole “tutorial” al asistente.',
      cel: 'Está siempre acá y arriba en Perfil. También se abre diciéndole “tutorial” al asistente.' } },
  ] },
]

export const pasosDe = (movil: boolean, id?: string) => temas
  .filter(t => !id || t.id === id)
  .flatMap(t => t.pasos.filter(p => !p.solo || p.solo === (movil ? 'cel' : 'pc')).map(p => ({ ...p, tema: t.nombre, texto: typeof p.texto === 'string' ? p.texto : movil ? p.texto.cel : p.texto.pc })))
