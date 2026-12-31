import { menuDe } from './apartados'
import { enApp } from './android'
import type { Planner, Vista } from './datos'
import type { Seccion } from './PantallaPerfil'
import { telefono, type Telefono } from './telefono'

type Texto = string | { pc: string; cel: string }
export type Paso = {
  titulo: string
  texto: Texto
  /** Por qué es así. Va después de “Por qué:”, en minúscula. */
  porque?: Texto
  enlace?: { texto: string; url: string }
  /** Edición del tutorial en que se sumó o cambió. La más alta es la actual; ver CLAUDE.md. */
  desde?: number
  vista?: Vista
  seccion?: Seccion
  /** Se señala el primero que esté a la vista; si no hay ninguno, el paso se muestra solo. */
  en?: string[]
  solo?: 'pc' | 'cel'
  /** Lo que existe en un solo teléfono no se cuenta en el otro. En la PC se cuentan los dos. */
  telefono?: Telefono
  /** Lo que cambia si el planner corre dentro de la app de Android. En la PC se cuentan los dos. */
  app?: 'dentro' | 'afuera'
}
export type Tema = { id: string; icono: string; nombre: string; resumen: string; pasos: Paso[] }

const marca = (n: string) => `[data-guia="${n}"]`

export const temas: Tema[] = [
  { id: 'basico', icono: '👋', nombre: 'Lo básico', resumen: 'Cómo moverte y cargar algo', pasos: [
    { titulo: 'Este es tu planner', texto: 'Te muestro cada función sobre la pantalla real. Nada de lo que veas acá cambia tus datos, y podés salir cuando quieras.', vista: 'hoy' },
    { desde: 13, titulo: 'El menú', vista: 'hoy', en: [marca('menu')], texto: {
      pc: 'Cada pantalla es un apartado: tu día, la semana, el sueño, el gimnasio, las comidas y los que vos crees. El número dice cuánto te falta hacer.',
      cel: 'Cada pantalla es un apartado: tu día, la semana, el sueño, el gimnasio, las comidas y los que vos crees. El número dice cuánto te falta hacer.' } },
    { desde: 13, titulo: 'Más apartados', solo: 'cel', vista: 'hoy', en: [marca('mas'), marca('menu')], texto: 'Abajo entran cinco. En “Más” están los otros, y desde ahí podés elegir cuáles van primero.' },
    { titulo: 'Agregar algo', vista: 'hoy', en: [marca('nueva'), 'button[aria-label="Nueva actividad"]'], texto: {
      pc: 'Tocá acá o apretá la tecla N. Escribís todo en una línea, por ejemplo “estudiar mañana 15:00 1h”, y el planner acomoda el día, la hora y la duración.',
      cel: 'Tocá el + y escribí todo en una línea, por ejemplo “estudiar mañana 15:00 1h”. El planner acomoda el día, la hora y la duración.' } },
    { desde: 4, titulo: 'Escribir con atajos', vista: 'hoy', texto: 'Decilo como te salga: “mañana casa de Leo a las 14 horas” y “casa de Leo 2 de la tarde mañana” son lo mismo. Antes de guardar ves cómo se entendió. “gimnasio lunes y jueves 19:00” crea una rutina. “#estudio” le pone categoría y “urgente” la marca como prioritaria. Si pegás un enlace, queda como botón. Con “Guardar y sumar otra” anotás varias seguidas, y con “Más opciones” completás todo a mano.' },
    { desde: 8, titulo: 'Que se repita', vista: 'hoy', en: [marca('nueva'), 'button[aria-label="Nueva actividad"]'], texto: 'Decilo al anotar: “los martes y jueves”, “cada 3 días”, “semana por medio”, “el 10 de cada mes”, “el último viernes de cada mes” o “todos los años el 5 de marzo”. Con “hasta julio” le ponés un final. En “Más opciones” lo elegís con botones. Si después editás una, decidís si el cambio vale solo para ese día o también para los que siguen.' },
    { desde: 8, titulo: 'Notas y pasos', vista: 'hoy', en: [marca('dia'), marca('dia-vacio')], texto: 'En “Más opciones”, o al tocar una actividad, le sumás notas y una lista de pasos. Si pegás una lista, cada renglón es un paso. En Hoy los tildás tocando “0 de 3 pasos”. En lo que se repite, empiezan sin tildar cada vez.' },
    { desde: 13, titulo: 'Buscar', vista: 'hoy', en: [marca('buscar')], texto: {
      pc: 'Encuentra lo que anotaste por el título, una nota, un paso o la categoría, aunque sea de hace meses. Ahí mismo lo completás, o lo tocás para editarlo. Si escribís un día, como “5 de marzo”, te lleva a ese día. También busca en tus apartados, en esta ayuda y en tus eventos de Google. Se abre con Ctrl K o con la tecla /.',
      cel: 'Encuentra lo que anotaste por el título, una nota, un paso o la categoría, aunque sea de hace meses. Ahí mismo lo completás, o lo tocás para editarlo. Si escribís un día, como “5 de marzo”, te lleva a ese día. También busca en tus apartados, en esta ayuda y en tus eventos de Google.' } },
    { titulo: 'Si te equivocás', vista: 'hoy', texto: 'Después de agregar, mover o borrar aparece un cartel abajo con “Deshacer” durante unos segundos.' },
  ] },
  { id: 'hoy', icono: '☀️', nombre: 'Tu día', resumen: 'Completar, enfocarte y cerrar el día', pasos: [
    { titulo: 'Tu día', vista: 'hoy', en: [marca('dia'), marca('dia-vacio')], texto: 'Todo lo de hoy, primero lo que tiene hora. Tocá el círculo o el ícono de la izquierda para completar, y el nombre para editar o borrar.' },
    { titulo: 'Enfocarte', vista: 'hoy', en: ['main button[aria-label^="Iniciar temporizador"]', marca('dia-vacio')], texto: 'El botón ▶ de cada actividad arranca una cuenta regresiva con su duración, o 25 minutos si no tiene.' },
    { titulo: 'Resumen de hoy', vista: 'hoy', en: ['[aria-label="Resumen de hoy"]'], texto: 'Cuántas cosas tenés, cuántas son prioritarias, cuánto llevás hecho y tu racha de días seguidos completando algo.' },
    { desde: 13, titulo: 'También hoy', vista: 'hoy', en: [marca('tambien-hoy'), marca('dia'), marca('dia-vacio')], texto: 'Lo de hoy de cada apartado, para resolverlo sin salir de acá: cómo dormiste, qué toca entrenar, qué comés y lo que lleves en los tuyos. También la recomendación más importante. En Perfil, Apartados elegís qué aparece.' },
    { titulo: 'Los próximos días', solo: 'cel', vista: 'hoy', en: [marca('dias')], texto: 'Tocá un día para ver cómo viene.' },
    { titulo: 'Tus horarios', solo: 'pc', vista: 'hoy', en: [marca('bloques')], texto: 'El día en bloques. Tocá un hueco para agregar algo a esa hora, o un bloque para editarlo.' },
    { desde: 8, titulo: 'Hábitos', vista: 'hoy', en: [marca('habitos')], texto: 'Lo que hacés seguido, por semana o cada pocos días, aparece acá. Marcá cada día que lo cumpliste, también los que ya pasaron. Lo que se repite por mes o por año no cuenta como hábito.' },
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
    { desde: 10, titulo: 'Tus eventos de Google', vista: 'calendario', en: [marca('del-dia'), marca('mes')], texto: 'Si conectás Google Calendar en Perfil, Cuenta, sus eventos se ven acá, en Hoy y en Semana, con el fondo apagado y sin casilla. Tocá uno para ver el lugar y las notas, entrar a la reunión o copiarlo a tu planner. No cuentan como tareas, y con los filtros los podés esconder.' },
  ] },
  { id: 'progreso', icono: '📈', nombre: 'Tu progreso', resumen: 'Metas, horas y rachas', pasos: [
    { titulo: 'Tu semana en números', vista: 'progreso', en: [marca('resumen')], texto: 'Horas, tareas y hábitos cumplidos, comparados con la semana pasada. Las horas se suman cuando la actividad tiene duración.' },
    { titulo: 'Tus metas', vista: 'progreso', en: [marca('metas')], texto: 'Cuántas veces por semana querés hacer algo de cada categoría. Tocá el número para cambiarlo.' },
    { titulo: 'Compartir', solo: 'cel', vista: 'progreso', en: ['button[aria-label="Compartir resumen"]'], texto: 'Manda un resumen de tu semana por WhatsApp o donde quieras.' },
  ] },
  { id: 'apartados', icono: '🧩', nombre: 'Tus apartados', resumen: 'Elegir, ordenar y crear', pasos: [
    { desde: 13, titulo: 'Armar tu menú', vista: 'perfil', seccion: 'apartados', en: [marca('apartados')], texto: 'Apagá lo que no uses, arrastrá de ⠿ para ordenar, tocá el nombre para cambiarlo y el dibujo para elegir otro. Lo que escondés no se borra: al prenderlo, vuelve con todo. También elegís con qué pantalla se abre el planner.' },
    { desde: 13, titulo: 'Crear un apartado', vista: 'perfil', seccion: 'apartados', en: [marca('fichas'), marca('crear-apartado')], texto: 'Para lo que quieras llevar: agua, gastos, estudio, mascotas. Cada uno se arma con listas para tildar, cosas de sí o no por día, cantidades con una meta y textos. Hay algunos armados para empezar, y después lo cambiás con el botón “Cambiar”.' },
    { desde: 13, titulo: 'Las tarjetas de Hoy', vista: 'perfil', seccion: 'apartados', en: [marca('tarjetas-hoy')], texto: 'Qué se ve al lado de tu lista del día y en qué orden.' },
  ] },
  { id: 'sueño', icono: '🌙', nombre: 'Tu sueño', resumen: 'Tus noches y la alarma', pasos: [
    { desde: 13, titulo: 'Anotar una noche', vista: 'sueño', en: [marca('noche')], texto: 'A la noche tocás “Me voy a dormir” y a la mañana “Me levanté”. Si te olvidaste, te propone tus horas de siempre y las confirmás con un toque. También podés decírselo al asistente: “dormí de 12 a 7”.' },
    { desde: 13, titulo: 'Tus noches', vista: 'sueño', en: [marca('sueño-semana')], texto: 'Cada barra va de cuando te dormiste a cuando te despertaste: más abajo es más tarde. Las que llegan a tu meta llevan ✓. Tocá un día para corregirlo, contar cómo descansaste o sumar la siesta.' },
    { desde: 13, titulo: 'A qué hora despertarte', vista: 'sueño', en: [marca('despertador')], texto: 'Una hora para cada día. Con eso te dice a qué hora acostarte, y te avisa si mañana tenés algo antes de levantarte. Podés cambiarla para un solo día.' },
    { desde: 15, titulo: 'Recomendaciones', vista: 'sueño', en: [marca('consejos')], texto: 'Salen de lo que anotás y de guías oficiales de salud. Hay en Sueño, Gimnasio, Comidas, Salud y Progreso. Algunas se resuelven con un toque, y las que no te sirvan las sacás. No reemplazan a un médico.' },
    { desde: 15, titulo: 'Para ver y leer', vista: 'sueño', en: [marca('aprender')], texto: 'Videos y páginas de gente que sabe del tema: médicos, nutricionistas, entrenadores e instituciones. En Gimnasio y Comidas cambian según tu objetivo y cómo comés. Se abren aparte.' },
  ] },
  { id: 'salud', icono: '❤️', nombre: 'Tu salud', resumen: 'Tus datos, cómo estás y cómo venís', pasos: [
    { desde: 15, titulo: 'Tus datos y tu objetivo', vista: 'perfil', seccion: 'salud', en: [marca('datos-salud')], texto: 'Edad, altura, peso, cuánto te movés y qué querés lograr: ganar músculo, subir o bajar de peso, mantenerte o sentirte mejor. Con eso cambian los modelos de rutinas, las ideas de comidas, los consejos y los videos. Todo es opcional y se guarda al elegirlo.' },
    { desde: 15, titulo: 'Los mismos datos, desde Salud', vista: 'salud', en: [marca('mis-datos')], texto: 'Acá ves tu objetivo y tus datos. Con un toque los cambiás, sin ir hasta el perfil.' },
    { desde: 15, titulo: 'Cómo estás hoy', vista: 'salud', en: [marca('salud-hoy')], texto: 'Agua, pasos, ánimo, peso y lo que quieras seguir: vos elegís qué aparece y la meta de cada cosa. También se lo decís al asistente: “peso 72 kilos”, “tomé dos vasos de agua” o “caminé 8000 pasos”.' },
    { desde: 15, titulo: 'Cómo venís', vista: 'salud', en: [marca('salud-tiempo')], texto: 'Lo que anotaste, en una línea de tiempo. Elegí arriba qué mirar. Para el peso, lo que importa es la tendencia de varias semanas, no el número de un día.' },
    { desde: 15, titulo: 'Tus números', vista: 'salud', en: [marca('salud-numeros')], texto: 'Cuentas orientativas con tus datos: la franja de peso saludable para tu altura, la proteína y la energía de un día. Son promedios para adultos, cada una con su fuente, y no son un diagnóstico ni una dieta. No aparecen si sos menor o si marcaste que te atiende un profesional.' },
    { desde: 15, titulo: 'Recordatorios de salud', vista: 'salud', en: [marca('recordatorios')], texto: 'Tomar agua, moverte, estirar, un control médico: con un toque queda en tu semana y te avisa como cualquier actividad. Después le cambiás la hora.' },
    { desde: 15, titulo: 'Respirar un minuto', vista: 'salud', en: [marca('respirar')], texto: 'Una pausa guiada para bajar un cambio: seguís el círculo, que crece cuando tomás aire y se achica cuando lo soltás.' },
  ] },
  { id: 'gimnasio', icono: '💪', nombre: 'El gimnasio', resumen: 'Rutinas, entrenar y tus marcas', pasos: [
    { desde: 15, titulo: 'Cargar una rutina', vista: 'gimnasio', en: [marca('importar-rutina')], texto: 'Pegá el enlace de un TikTok, de YouTube, de una página o de una planilla de Google, o subí un Excel, un Word, una foto o un video. El planner arma la rutina y te la muestra para corregirla antes de guardar. Lo que tiene ≈ no estaba escrito. Si el video no trae la rutina en la descripción, guardalo en tu teléfono y subilo: lo escucha.' },
    { desde: 15, titulo: 'Tus rutinas', vista: 'gimnasio', en: [marca('rutinas')], texto: 'Elegí un modelo, y arriba salen los que van con tu objetivo, o armá la tuya: ejercicios, series, repeticiones, peso y descanso. En cada ejercicio hay un botón para ver videos de cómo se hace. Si le ponés días, aparece sola en Hoy, en tu semana y en el widget, y te avisa como cualquier actividad.' },
    { desde: 13, titulo: 'Entrenar', vista: 'gimnasio', en: [marca('entrenar')], texto: 'Tocá “Empezar” y tildá cada serie: ya está escrito lo que hiciste la vez pasada, y arranca la cuenta del descanso. Al terminar queda guardado y la rutina, marcada como hecha. Si cerrás en el medio, seguís donde estabas, en ese mismo dispositivo.' },
    { desde: 13, titulo: 'Tus mejores marcas', vista: 'gimnasio', en: [marca('marcas')], texto: 'Lo mejor que hiciste en cada ejercicio. Tocá uno para ver cómo fue subiendo.' },
    { desde: 13, titulo: 'Tu semana de entreno', vista: 'gimnasio', en: [marca('semana-gimnasio')], texto: 'Los días que entrenaste y los que tocan. Abajo cambiás tu meta, el descanso de siempre y si pesás en kilos o en libras.' },
    { desde: 13, titulo: 'Lo que entrenaste', vista: 'gimnasio', en: [marca('entreno')], texto: 'Cada entrenamiento, con sus series si lo tocás. Lo que hacés sin rutina, como un partido, lo anotás acá. Lo que tenías en Progreso está en esta lista.' },
  ] },
  { id: 'comidas', icono: '🍽️', nombre: 'Las comidas', resumen: 'La semana, las compras y tus platos', pasos: [
    { desde: 15, titulo: 'Tu forma de comer', vista: 'comidas', en: [marca('estilo-comidas'), marca('como-como')], texto: 'Elegí un estilo (mediterránea, con más proteína, vegetariana, vegana, económica, rápida), tu objetivo, lo que no comés y lo que no te gusta. Las ideas y la propuesta de la semana salen de ahí. Si es por una alergia, revisá siempre la etiqueta.' },
    { desde: 13, titulo: 'Planear la semana', vista: 'comidas', en: [marca('comidas-semana')], texto: 'Tocá un lugar y escribí qué vas a comer, o elegí de la lista. “Proponeme lo que falta” llena lo que está libre, y si algo no te gusta lo cambiás. En “Comidas y horarios” elegís cuántas hacés por día.' },
    { desde: 13, titulo: 'Las compras', vista: 'comidas', en: [marca('compras')], texto: 'Una lista para tildar en el súper. Con un toque se le suma lo que llevan las comidas de la semana. También se lo decís al asistente: “agregá leche a las compras”.' },
    { desde: 15, titulo: 'Cargar comidas', vista: 'comidas', en: [marca('importar-comidas')], texto: 'Un menú en Excel, una receta de internet, un TikTok, una foto o un texto. Los platos quedan guardados con lo que llevan, y si el menú dice los días, también se ponen en la semana que estás mirando.' },
    { desde: 15, titulo: 'Tus platos', vista: 'comidas', en: [marca('platos')], texto: 'Guardá los que hacés siempre, con lo que llevan. Son los primeros que te propone. Con “Pedir ideas a mi medida”, Groq piensa platos según cómo comés, y elegís cuáles guardar.' },
  ] },
  { id: 'voz', icono: '🎙️', nombre: 'El asistente', resumen: 'Hablarle, preguntarle y que te responda', pasos: [
    { desde: 14, titulo: 'Hablarle', vista: 'hoy', en: ['nav button[aria-label="Hablarle al planner"]', marca('voz')], texto: {
      pc: 'Tocá el micrófono o apretá la tecla V, esperá a que diga “Te escucho” y hablá tranquilo. Si no te oyó bien, te muestra lo que entendió para que lo corrijas antes de anotar. Si ya lo hizo, tocá “No dije eso”: lo deshace y te deja arreglarlo.',
      cel: 'Tocá el micrófono, esperá a que diga “Te escucho” y hablá tranquilo. Si no te oyó bien, te muestra lo que entendió para corregirlo antes de anotar. Si ya lo hizo, tocá “No dije eso”.' } },
    { desde: 13, titulo: 'Qué podés pedirle', vista: 'hoy', texto: 'Hablale con tus palabras y en el orden que quieras: “anotá dentista mañana a las 3”, “pagar el alquiler el 10 de cada mes”, “¿qué tengo hoy?”, “¿cuándo estoy libre el viernes?”, “sacar la ropa en dos horas”, “ya hice gimnasio”, “pasá estudiar al jueves”, “buscá la cédula” o “deshacer”. Si entendió mal, seguí hablando: “no, a las 5”, “mejor el jueves” o “borrala” corrigen lo último que anotaste.' },
    { desde: 15, titulo: 'Pedirle por tus apartados', vista: 'hoy', texto: '“Me voy a dormir”, “dormí de 12 a 7”, “despertame mañana a las 7”, “¿qué me toca entrenar?”, “¿qué hay de cena?”, “de cena mañana pizza”, “agregá leche a las compras”, “tomé dos vasos de agua” o “peso 72 kilos”. Con Groq también le podés pedir “armame las cenas de la semana”. En el iPhone, Siri entiende lo mismo.' },
    { titulo: 'Voz y respuestas', vista: 'perfil', seccion: 'voz', en: ['[role="tabpanel"]'], texto: 'Acá elegís si responde en voz alta y si te cuenta el día al entrar. Con Voice Studio usa la voz que elijas en tu PC, y con Groq responde preguntas de cualquier tema.' },
    { desde: 21, titulo: 'Cambiar la voz', vista: 'perfil', seccion: 'voz', en: [marca('voz-propia')], texto: {
      pc: 'Elegí una de la lista y suena enseguida. Son las que trae tu navegador, y la elección vale para este dispositivo. Si todas suenan a robot, abrí el planner con Edge: trae gratis voces naturales, también de Uruguay. Otra opción es conectar Voice Studio, más abajo.',
      cel: 'Elegí una de la lista y suena enseguida. Son las que trae tu teléfono, y la elección vale para este dispositivo. En la app de Android la voz se cambia en los ajustes del teléfono, en “Texto a voz”.' } },
  ] },
  { id: 'avisos', icono: '🔔', nombre: 'Los avisos', resumen: 'Que te avise antes de cada cosa', pasos: [
    { desde: 19, titulo: 'Activarlos', vista: 'perfil', seccion: 'avisos', en: [marca('avisos')], texto: {
      pc: 'Se activan en cada dispositivo. En la PC llegan con Chrome abierto, aunque el planner esté cerrado.',
      cel: 'Se activan en cada dispositivo. En el iPhone, primero agregá el planner a la pantalla de inicio y abrilo desde ese ícono. En Android se activan desde la app del planner o desde Chrome; en uno solo, para que no te lleguen dos veces.' } },
    { titulo: 'Cuánto antes', vista: 'perfil', seccion: 'avisos', en: [marca('cuanto-antes')], texto: 'Marcá todos los que quieras, o sumá el tuyo con “Otro”. Valen para lo que tenga hora, y al editar una actividad podés ponerle otros.' },
    { desde: 7, titulo: 'Resumen del día', vista: 'perfil', seccion: 'avisos', en: [marca('resumen-dia')], texto: 'A la hora que elijas llega un solo aviso con todo lo que tenés para hoy. Si el día está vacío, no llega nada. Se apaga sacando el tilde.' },
    { titulo: 'No molestar', vista: 'perfil', seccion: 'avisos', en: [marca('silencio')], texto: 'Los avisos que caen en ese horario esperan a que termine.' },
  ] },
  { id: 'externos', icono: '🧩', nombre: 'Con qué funciona', resumen: 'Google, Siri, Scriptable, KWGT, dictado, Groq, Voice Studio y por qué', pasos: [
    { desde: 2, titulo: 'Los programas de afuera', vista: 'hoy', texto: 'Algunas funciones usan programas o servicios que no son del planner. Acá te muestro cuáles son, qué hace cada uno y qué pasa si no responde.',
      porque: 'el planner es una página web. Por eso anda igual en la PC y en el celular, pero hay cosas que una página no puede hacer sola.' },
    { desde: 17, titulo: 'Supabase: tus datos', vista: 'perfil', seccion: 'cuenta', en: [marca('cuenta')], texto: 'Es donde se guardan tu cuenta, tus actividades, lo de cada apartado y una copia de cada noche. A cada cuenta le muestra solo lo suyo, y todo viaja cifrado. El registro está abierto: cualquiera puede crear su cuenta, con Google o con su correo, y empieza con un planner vacío. Si no hay internet seguís usando el planner, y lo que cambies se sube al volver.',
      porque: 'si los datos quedaran solo en el navegador, la PC y el celular no verían lo mismo.' },
    { desde: 19, titulo: 'Google: entrar', vista: 'perfil', seccion: 'cuenta', en: [marca('cuenta')], texto: 'Google le dice al planner quién sos: tu nombre, tu correo y tu foto. No le da acceso a tus correos ni a tu calendario de Google. En la app de Android se abre el navegador para entrar, y después volvés solo.',
      porque: 'así no tenés que crear otra contraseña. También podés entrar con correo y contraseña.' },
    { desde: 11, titulo: 'Google Calendar: ver tus eventos', vista: 'perfil', seccion: 'cuenta', en: [marca('google-ver')], texto: 'Google le da a cada calendario una dirección secreta que sirve para leerlo. La copiás una vez desde una computadora, la pegás acá y tus eventos aparecen en el planner y en el widget del teléfono. Mientras lo usás se revisan cada 15 minutos. Si Google no responde, seguís viendo lo último que se trajo. Los avisos de esos eventos te los sigue mandando Google, y tampoco entran en el resumen del día.',
      porque: 'así el planner no te pide permiso para entrar a tu cuenta de Google: con esa dirección solo puede leer ese calendario. Si se te escapa, en Google la cambiás con “Restablecer”.' },
    { desde: 10, titulo: 'Tu planner en otro calendario', vista: 'perfil', seccion: 'cuenta', en: [marca('google-enlace')], texto: 'Crea un enlace privado, y con él tus actividades aparecen en Google Calendar, en el calendario del iPhone o en Outlook. Muestra un mes para atrás y seis para adelante. Allá solo se ven: para cambiarlas o completarlas, usá el planner. Quien tenga el enlace puede verlas, así que no lo compartas; si se te escapa, tocá “Anular el enlace”.',
      porque: 'es la forma que entienden todos los calendarios. La contra es que ellos deciden cuándo mirarlo: Google lo hace pocas veces por día, y lo que cambies hoy puede aparecer allá recién mañana.' },
    { desde: 12, titulo: 'Brevo: los correos', vista: 'perfil', seccion: 'cuenta', en: [marca('cuenta')], texto: 'Manda el código que confirma tu correo al crear una cuenta, y el que sirve para recuperar la contraseña. También te avisa cada vez que tu contraseña cambia. A Brevo le llega tu dirección, nunca tus tareas. Si el código no aparece, mirá en el correo no deseado o pedí otro después de un minuto. Con Google entrás sin códigos, también si Brevo no anda.',
      porque: 'el correo que trae Supabase es de prueba: solo le escribe al dueño del proyecto y manda dos por hora. Brevo le escribe a cualquiera, hasta 300 correos por día gratis.' },
    { desde: 6, titulo: 'Have I Been Pwned: contraseñas robadas', vista: 'perfil', seccion: 'cuenta', en: [marca('cuenta')], texto: 'Cuando elegís una contraseña, se fija si ya apareció en robos de datos de otras páginas. Si apareció, el planner te pide otra. La contraseña no sale de acá: viaja solo el principio de su huella, que no alcanza para saber cuál es. Si el servicio no responde, se acepta igual.',
      porque: 'para entrar a cuentas ajenas se prueban primero las contraseñas que ya se robaron en otro lado. Es gratis y no pide cuenta.' },
    { desde: 7, titulo: 'App de códigos: el segundo paso', vista: 'perfil', seccion: 'cuenta', en: [marca('segundo-paso')], texto: 'Es una app de tu teléfono que muestra un número nuevo cada 30 segundos, y anda sin internet. El iPhone ya trae una, Contraseñas; también sirve Google Authenticator. Si activás el segundo paso, el planner te pide ese número cada vez que entrás en un dispositivo nuevo. Si perdés el teléfono, quitalo desde un dispositivo que siga abierto, o cargá en otra app la clave que guardaste al activarlo.',
      porque: 'una contraseña se puede robar o adivinar. Con esto no alcanza para entrar, porque hace falta también tu teléfono. Es opcional.' },
    { desde: 2, telefono: 'iphone', titulo: 'Scriptable: el widget', vista: 'perfil', seccion: 'cuenta', en: [marca('widget-que')], texto: 'Es una app gratis del iPhone que muestra tus tareas en la pantalla de inicio. Se prepara una sola vez, con los pasos de acá abajo.',
      porque: 'Apple no deja que una página web ponga widgets, solo las apps. Hacer una app propia pide una Mac y una cuenta de Apple de 99 dólares por año. Scriptable ya es una app y nos presta ese lugar.',
      enlace: { texto: 'Ver Scriptable en la App Store', url: 'https://apps.apple.com/app/id1405459188' } },
    { desde: 11, telefono: 'iphone', titulo: 'Usar el widget', vista: 'perfil', seccion: 'cuenta', en: [marca('widget-que')], texto: 'Tocalo y se abre la lista con todas tus tareas, separadas por día. El círculo marca una como hecha y se puede deshacer. Tocá el nombre para ver sus notas, cambiarlo o cambiar cuándo es. Si tiene pasos, tocá “0/3” para verlos y tildarlos. Con Agregar escribís una nueva: “dentista mañana 15:00”. Los eventos de Google Calendar van con ◆, y al tocarlos entrás a la reunión o los abrís en Google. Para salir, tocá la X.',
      porque: 'en el widget chico el iPhone permite un solo toque para todo el cuadro, por eso abre la lista. En el mediano y el grande cada parte tiene el suyo: el círculo marca, el nombre abre esa tarea, + anota varias juntas y el micrófono escucha.' },
    { desde: 5, telefono: 'iphone', titulo: 'Cuándo se actualiza el widget', vista: 'perfil', seccion: 'cuenta', en: [marca('widget-que')], texto: 'Lo que cambiás en el planner se guarda al momento, pero el dibujo de la pantalla de inicio puede tardar media hora en mostrarlo. Para verlo ya, tocá el widget: la lista siempre trae lo último, y al cerrarla el widget se vuelve a dibujar.',
      porque: 'el iPhone decide cada cuánto se redibuja un widget para cuidar la batería, y una página no puede apurarlo.' },
    { desde: 19, telefono: 'android', app: 'afuera', titulo: 'La app de Android', vista: 'perfil', seccion: 'cuenta', en: [marca('app-android'), marca('telefono')], texto: 'Se instala con un archivo, planner.apk, sin pasar por Play Store. Es este mismo planner, con tu cuenta y tus datos, y trae su propio widget, los avisos y la alarma. Anda desde Android 8. Al instalarla, Android te pide permitir apps de ese origen. Para entrar con Google abre un momento el navegador, y después vuelve sola.',
      porque: 'una página web no puede poner widgets ni alarmas, y una app sí. No está en Play Store porque es para uso personal. Las mejoras del planner le llegan solas; solo hay que instalarla de nuevo si cambia el widget o la alarma.' },
    { desde: 19, telefono: 'android', app: 'dentro', titulo: 'El widget de la app', vista: 'perfil', seccion: 'cuenta', en: [marca('app-android'), marca('telefono')], texto: 'Tocá “Poner el widget” y elegí dónde. La lista se desliza: el círculo marca algo como hecho, el nombre abre el planner, + anota y el micrófono escucha. Los eventos de Google Calendar van con ◆ y no se marcan. Sin internet muestra lo último que supo, y lo que marques se sube al volver.',
      porque: 'la app le pregunta a Supabase cada media hora qué cambió en otro dispositivo; más seguido gastaría batería. Usa una clave propia de este teléfono, que se anula al salir de la cuenta.' },
    { desde: 19, telefono: 'android', app: 'dentro', titulo: 'La alarma de la app', vista: 'sueño', en: [marca('alarma-app'), marca('despertador')], texto: 'Suena a la hora que pusiste acá, sin pasar por Reloj, también con el teléfono en silencio o sin internet. La apagás o pedís 10 minutos más. Tocá “Probar cómo suena” antes de confiar en ella, y los primeros días dejá también la de siempre. Si cambiás la hora desde otro dispositivo, puede tardar una media hora en llegar: abrí la app para apurarla.',
      porque: 'algunos teléfonos, sobre todo Samsung, duermen las apps que no abrís. Si la alarma o los avisos fallan, buscá Batería en los ajustes de la app Planner y elegí “Sin restricciones”.' },
    { desde: 18, telefono: 'android', app: 'afuera', titulo: 'KWGT: el widget de Android', vista: 'perfil', seccion: 'cuenta', en: [marca('widget-android'), marca('telefono')], texto: 'Es una app gratis para armar widgets. Creás tu fórmula acá, la pegás una vez en KWGT, y tus próximas tareas quedan en la pantalla de inicio. Lo nuevo puede tardar una media hora en verse. Desde el widget solo se mira: al tocarlo se abre el planner. Si no hay internet, puede quedar lo último que mostró o verse vacío.',
      porque: 'una página web no puede poner widgets en Android, y Scriptable, la que se usa en el iPhone, ahí no existe. KWGT ya es una app y puede mostrar lo que contesta una dirección. La tuya es privada y solo deja leer tus tareas.',
      enlace: { texto: 'Ver KWGT en Google Play', url: 'https://play.google.com/store/apps/details?id=org.kustom.widget' } },
    { desde: 19, telefono: 'android', titulo: 'Anotar desde el ícono', vista: 'perfil', seccion: 'cuenta', en: [marca('icono-android'), marca('telefono')], texto: 'Con el planner instalado, mantené apretado su ícono: “Anotar” abre directo para escribir y “Hablarle” enciende el micrófono. Si arrastrás uno de los dos a la pantalla de inicio, lo tenés a un toque.',
      porque: 'así no hay que abrirlo y buscar el botón. Los dos son del propio planner: no hace falta otra app.' },
    { desde: 19, titulo: 'Ordenar el widget', vista: 'perfil', seccion: 'cuenta', en: [marca('widget-orden'), marca('widget-android'), marca('app-android')], texto: 'Por tiempo pone arriba la tarea que falta menos y al final las que no tienen día. Si preferís tu orden, arrastrá las tareas desde ⠿.',
      porque: 'dentro de un widget no se puede arrastrar, por eso se ordena acá. En el chico del iPhone entran cuatro tareas y en el de KWGT, ocho: las de arriba son las que se ven.' },
    { desde: 14, telefono: 'iphone', titulo: 'Hablarle al widget', vista: 'perfil', seccion: 'cuenta', en: [marca('widget-que')], texto: 'Tocá el micrófono: está en la lista y también en el widget mediano y grande. Decí lo que quieras anotar, mover o marcar como hecho y tocá Done. Si es algo suelto, sin día ni hora, primero te pregunta si lo anotó bien. Después te muestra la lista, y si entendió mal tocás Corregir, o el micrófono otra vez y decís “no, a las 5”. Si ponés “voz” en el Parameter del chico, al tocarlo escucha directo.',
      porque: 'el iPhone no deja usar el micrófono desde la pantalla de inicio, por eso se abre Scriptable un momento. El dictado es el del iPhone. El widget solo conoce tus actividades: para borrar, para los apartados o para preguntas de otros temas, usá el planner.' },
    { desde: 18, telefono: 'android', app: 'afuera', titulo: 'La alarma en Android', vista: 'sueño', en: [marca('alarma-android'), marca('despertador')], texto: 'El planner te dice a qué hora levantarte y cuándo acostarte. La alarma la ponés vos en Reloj, o se la pedís al asistente del teléfono. Si después cambiás la hora en el planner, cambiala también en Reloj.',
      porque: 'Android no deja que una página web ponga alarmas, y Atajos, la app que lo hace en el iPhone, ahí no existe.' },
    { desde: 13, telefono: 'iphone', titulo: 'Atajos: la alarma del iPhone', vista: 'sueño', en: [marca('alarma-iphone'), marca('despertador')], texto: 'Atajos ya viene en el iPhone. Armás uno una sola vez, con los pasos que están acá, y cada noche le pregunta al planner a qué hora te levantás y pone la alarma “Planner” en Reloj. Necesita internet a esa hora: si no hay, queda la alarma que estaba. Hasta que la veas sonar, dejá también la de siempre.',
      porque: 'Apple no deja que una página web ponga alarmas ni haga sonar el teléfono en silencio. Reloj sí, y Atajos puede hablar con los dos. El enlace que usa solo dice tu hora de despertar y puede anotar cuándo dormiste: no muestra nada más.' },
    { desde: 15, titulo: 'Guías de salud: las recomendaciones', vista: 'sueño', en: [marca('consejos')], texto: 'Salen de la Organización Mundial de la Salud, los CDC, el Departamento de Salud de Estados Unidos, MedlinePlus, la guía alimentaria de Uruguay y estudios publicados. Cada una dice cuál. En “Para ver y leer” hay además videos y artículos de médicos, nutricionistas y entrenadores, con su nombre. Los enlaces abren su página; si alguna no abre, las recomendaciones siguen.',
      porque: 'así sabés de dónde sale cada una.' },
    { desde: 13, telefono: 'iphone', titulo: 'Siri: pedirle sin abrirlo', vista: 'perfil', seccion: 'cuenta', en: [marca('siri')], texto: 'Decís “Oye Siri, mi agenda” y le pedís al planner lo mismo que a su asistente. Se arma una sola vez en Atajos, una app que ya viene en el iPhone: un atajo escucha lo que decís y se lo pasa al planner por un enlace privado. Necesita internet. Si no contesta, tocá el atajo en la app Atajos para ver qué pasó.',
      porque: 'Apple no deja que una página web hable con Siri, pero un atajo sí puede. Como ese enlace se puede escapar, desde ahí no se borra lo que ya tenías: solo se deshace lo último que pediste.' },
    { desde: 19, titulo: 'Quién entrega los avisos', vista: 'perfil', seccion: 'avisos', en: [marca('avisos')], texto: {
      pc: 'Supabase revisa cada minuto qué viene y manda el aviso. Lo entrega Google si usás Chrome o Android, y Apple en el iPhone. Viaja cifrado, así que ellos no pueden leerlo. En la app de Android los muestra el propio teléfono, sin internet.',
      cel: 'Supabase revisa cada minuto qué viene y manda el aviso. En el iPhone lo entrega Apple, y en Android, Google. Viaja cifrado, así que no pueden leerlo. En la app de Android los muestra el propio teléfono, sin internet.' },
      porque: 'el planner cerrado no puede avisarte solo. En el iPhone, Apple lo permite únicamente si lo abrís desde un ícono en la pantalla de inicio.' },
    { desde: 15, titulo: 'Groq: preguntas libres', vista: 'perfil', seccion: 'voz', en: [marca('groq')], texto: 'Es una inteligencia artificial por internet, y responde también cuando preguntás por Siri. Le llegan tu pregunta, las actividades cercanas, un resumen de los apartados que tengas a la vista (sueño, rutinas, comidas y los tuyos, sin los textos), tu objetivo y cómo comés y, si conectaste Google Calendar, esos eventos. Lo que escondas no se le manda. Si no hay Voice Studio, también tu voz, para pasarla a texto.',
      porque: 'el planner entiende solo los pedidos sobre lo que anotás. Para hablar de cualquier otro tema hace falta un modelo grande, y Groq es rápido y tiene un plan gratis.' },
    { desde: 20, telefono: 'android', app: 'dentro', titulo: 'El dictado de Android', vista: 'perfil', seccion: 'voz', en: [marca('groq')], texto: 'Si tu cuenta no tiene Groq, tu voz la pasa a texto el dictado del teléfono, que casi siempre es el de Google. La primera vez te pide permiso para el micrófono. Puede mandar el audio a Google, y sin internet a veces no anda. Si dice que falta el dictado, instalá o actualizá la app “Google”. Si no responde, siempre podés escribirle.',
      porque: 'ya viene en el teléfono, es gratis y le sirve a cualquier cuenta. La app lo trae desde la versión 1.1.' },
    { desde: 15, titulo: 'Groq: leer enlaces, fotos y videos', vista: 'gimnasio', en: [marca('importar-rutina')], texto: 'Cuando cargás una rutina o una comida, Supabase abre el enlace y Groq ordena lo que dice. A Groq le llega ese texto, la foto o el sonido del video, nada más. El Excel y el Word se leen en tu dispositivo, y solo si no se entienden le pide ayuda. Para las ideas de comidas le llega cómo comés y tu objetivo, nunca tu edad ni tu peso. Si no responde, el Excel y los textos claros se cargan igual.',
      porque: 'cada página, video o foto trae la rutina escrita de otra forma, y hace falta una inteligencia artificial que la entienda.' },
    { desde: 15, titulo: 'YouTube, TikTok y Google Drive: tus enlaces', vista: 'gimnasio', en: [marca('importar-rutina')], texto: 'De un video se lee la descripción, y en TikTok a veces también lo que dice. Si la rutina solo se habla o aparece en la pantalla, guardá el video y subilo, o subí una captura. Instagram casi nunca deja entrar: ahí conviene la captura. Una planilla de Google se lee si está compartida con “Cualquier persona con el enlace”. Los botones para ver cómo se hace un ejercicio abren una búsqueda en YouTube.',
      porque: 'esos sitios no dejan que otra página baje sus videos.' },
    { desde: 17, titulo: 'Si Groq no responde', vista: 'perfil', seccion: 'voz', en: [marca('groq')], texto: 'Acá ves cómo está. El plan gratis tiene un límite de preguntas por día; si se termina, el asistente sigue anotando y moviendo tus tareas. Si dice que falta la clave, se crea en Groq y se guarda en Supabase con el nombre GROQ_API_KEY. Las cuentas nuevas usan todo lo demás, pero Groq se habilita cuenta por cuenta, para que ese límite no lo gaste otra persona.',
      porque: 'la clave no se escribe en el planner porque la página es pública y cualquiera podría copiarla.',
      enlace: { texto: 'Abrir las claves de Groq', url: 'https://console.groq.com/keys' } },
    { desde: 2, titulo: 'Voice Studio: la voz', vista: 'perfil', seccion: 'voz', en: [marca('studio')], texto: {
      pc: 'Es el programa de tu PC que crea voces. Tiene que estar abierto: tocá Conectar y elegí la voz del asistente. La primera vez pide un permiso, y acá mismo aparece cómo dárselo.',
      cel: 'Es un programa de tu PC que crea voces. Se conecta desde esa PC; en el celular el asistente habla con la voz del teléfono.' },
      porque: {
        pc: 'las voces suenan mejor que la del navegador y tu voz se procesa en tu PC. Si está cerrado, habla el navegador.',
        cel: 'Voice Studio, tal como viene, solo acepta conexiones de la misma PC, así que el celular no puede llegar hasta él.' } },
    { desde: 2, titulo: 'Open-Meteo: el clima', vista: 'hoy', en: [marca('clima')], texto: 'Tocá “Ver el clima” y dale permiso a la ubicación. Se redondea a unos 10 km, queda en este dispositivo y solo se usa para pedir el clima.',
      porque: 'el clima lo tiene que dar alguien de afuera, y Open-Meteo es gratis y no pide cuenta.' },
    { desde: 16, titulo: 'Cloudflare: la página', vista: 'hoy', texto: 'Es donde está publicado el planner: midailyplanner.pages.dev, y writenoxstudio.com te lleva ahí. Cada mejora se publica sola y se instala cuando entrás. Las direcciones de antes, la de GitHub y la de Render, abren el mismo planner con tu misma cuenta, pero en cada dirección se entra aparte. Si activás los avisos en la nueva, apagalos en la vieja para que no te lleguen dos veces.',
      porque: 'es gratis, abre rápido y le da al planner una dirección propia y fácil de recordar. Si un día no responde, entrá por la de GitHub: tus tareas están en Supabase, no en la página.',
      enlace: { texto: 'Abrir midailyplanner.pages.dev', url: 'https://midailyplanner.pages.dev/' } },
    { desde: 16, titulo: 'GitHub: el código', vista: 'hoy', texto: 'Ahí está guardado el código del planner, con cada cambio que se hizo. Cloudflare lo lee de ahí para publicar la página, y solo si pasan todas las pruebas. El widget del iPhone también se actualiza desde GitHub. Tus tareas no están ahí.',
      porque: 'guarda todas las versiones, así un cambio que sale mal se puede deshacer. Si no responde, el planner sigue abriendo; lo que espera son las mejoras.' },
  ] },
  { id: 'perfil', icono: '🎨', nombre: 'A tu gusto', resumen: 'Foto, colores, categorías y cuenta', pasos: [
    { titulo: 'Vos', vista: 'perfil', seccion: 'vos', en: ['main header'], texto: 'Tocá la foto para cambiarla y el lápiz para cambiar tu nombre. Más abajo podés poner una frase que te acompañe cada día.' },
    { titulo: 'Aspecto', vista: 'perfil', seccion: 'aspecto', en: ['[role="tabpanel"]'], texto: 'Tema, color, fondo, tipo y tamaño de letra, esquinas y animaciones. Se ve igual en todos tus dispositivos.' },
    { titulo: 'Categorías', solo: 'pc', vista: 'perfil', seccion: 'categorías', en: ['[role="tabpanel"]'], texto: 'Creá las tuyas, cambiales el nombre o el color, o borrá las que no uses.' },
    { titulo: 'Categorías', solo: 'cel', vista: 'perfil', seccion: 'aspecto', en: [marca('categorias')], texto: 'Creá las tuyas, cambiales el nombre o el color, o borrá las que no uses.' },
    { desde: 12, titulo: 'Tu cuenta', vista: 'perfil', seccion: 'cuenta', en: [marca('cuenta')], texto: 'Tus datos se guardan solos en tu cuenta. Acá cambiás la contraseña o salís. Cada vez que cambia te llega un correo: si no fuiste vos, recuperala desde la pantalla de entrada y después tocá “Cerrar las demás sesiones”. Eso sirve también si perdiste un dispositivo: deja tu cuenta abierta solo acá, y desconecta los widgets, Siri y el enlace del calendario. Al salir, tus datos se borran de este dispositivo y siguen en tu cuenta.' },
    { desde: 13, titulo: 'Recuperar algo borrado', vista: 'perfil', seccion: 'cuenta', en: [marca('copias')], texto: 'Cada noche se guarda una copia sola. Elegí la de un día en que todavía estaba lo que buscás: te muestra qué falta, también apartados, rutinas y platos, y lo traés de vuelta con un toque, sin perder lo demás. También podés volver todo a como estaba. Quedan las últimas 14 y una por mes durante medio año. Con “Descargar copia” te llevás un archivo tuyo.' },
    { desde: 7, titulo: 'Borrar la cuenta', vista: 'perfil', seccion: 'cuenta', en: [marca('borrar-cuenta')], texto: 'Está al final y te pide confirmarlo por escrito. Se cierra enseguida en todos los dispositivos y se borra a los siete días. Si volvés a entrar antes, se cancela y no perdés nada.' },
    { telefono: 'iphone', titulo: 'Widget del iPhone', vista: 'perfil', seccion: 'cuenta', en: [marca('widget')], texto: 'Pone tus tareas en la pantalla de inicio. Al tocarlo se abre la lista completa. Seguí estos pasos una sola vez.' },
    { titulo: 'Volver a esta ayuda', vista: 'hoy', en: [marca('ayuda')], texto: {
      pc: 'Está siempre acá. También se abre con la tecla ?, o diciéndole “tutorial” al asistente.',
      cel: 'Está siempre acá y arriba en Perfil. También se abre diciéndole “tutorial” al asistente.' } },
  ] },
]

export const edicion = Math.max(...temas.flatMap(t => t.pasos.map(p => p.desde ?? 1)))

/** Sin tema, todos. Con `nuevo`, lo que se sumó después de la edición que ya vio. */
export const pasosDe = (movil: boolean, id?: string, visto = 0, plan?: Pick<Planner, 'apartados'>, tel = telefono, dentro = enApp) => {
  // De un apartado escondido no se cuenta nada: el recorrido lo tendría que abrir
  const ve = plan && new Set<string>(menuDe(plan).map(a => a.id))
  const texto = (t?: Texto) => typeof t === 'object' ? movil ? t.cel : t.pc : t
  return temas
    .filter(t => !id || id === 'nuevo' || t.id === id)
    .flatMap(t => t.pasos
      .filter(p => (!ve || !p.vista || ve.has(p.vista)) && (!p.solo || p.solo === (movil ? 'cel' : 'pc')) && (!tel || !p.telefono || p.telefono === tel) && (!tel || !p.app || p.app === (dentro ? 'dentro' : 'afuera')) && (id !== 'nuevo' || (p.desde ?? 1) > visto))
      .map(p => ({ ...p, idTema: t.id, tema: t.nombre, texto: texto(p.texto)!, porque: texto(p.porque) })))
}
