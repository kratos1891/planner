import { ajustar, menuDe } from './apartados.ts'
import { anotarCompras, comidaDe, comidasDel, conPescado, conVerdura, cuantasComidas, faltaComprar, ideas, ponerComida, proponer } from './comidas.ts'
import { bandeja, clave, crear, delDia, enHora, enMinutos, semanaDe, sumarDias, textoMinutos, type Pantalla, type Planner } from './datos.ts'
import { choque, despertarSolo, despiertaEl, dormido, paraAcostarse, proximaAlarma, resumenDeSueño } from './dormir.ts'
import { cuentasDe, historiaDe, medidaDe, medir, metaDeMedible, objetivoDe, ponerSalud, ritmoReal, saludDe, sigueDe } from './salud.ts'
import { diasEntrenados, enPeso, siguiente, sinTrabajar, unidadDe } from './gimnasio.ts'

export type Fuente = { nombre: string; url: string }
export type Consejo = {
  id: string
  tema: Pantalla
  texto: string
  detalle: string
  fuente?: Fuente
  /** Hacerlo con un toque. Sin esto, se abre su apartado. */
  accion?: { texto: string; hacer: (p: Planner) => Planner; dicho: string }
}

// Recomendaciones generales, para adultos sanos, y cada una con su fuente. Nada de diagnósticos ni de dietas estrictas.
export const fuentes = {
  dormir: { nombre: 'CDC, sobre el sueño', url: 'https://www.cdc.gov/sleep/about/index.html' },
  fuerza: { nombre: 'Departamento de Salud de EE. UU.', url: 'https://odphp.health.gov/espanol/moveyourway/activity-planner/why-these-goals' },
  peso: { nombre: 'Colegio Americano de Medicina del Deporte', url: 'https://pubmed.ncbi.nlm.nih.gov/19204579/' },
  comer: { nombre: 'Guía alimentaria de Uruguay', url: 'https://www.gub.uy/ministerio-desarrollo-social/comunicacion/publicaciones/guia-alimentaria-para-la-poblacion-uruguaya' },
  proteina: { nombre: 'Sociedad Internacional de Nutrición Deportiva', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153' },
  volumen: { nombre: 'Revisión en la revista Sports, 2019', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6680710' },
  bajar: { nombre: 'MedlinePlus, sobre bajar de peso', url: 'https://medlineplus.gov/spanish/ency/patientinstructions/000885.htm' },
  imc: { nombre: 'MedlinePlus, sobre el IMC', url: 'https://medlineplus.gov/spanish/ency/article/007196.htm' },
  energia: { nombre: 'Ecuación de Mifflin y St Jeor', url: 'https://www.qxmd.com/r/2305711' },
  agua: { nombre: 'OCU, según la autoridad europea de alimentos', url: 'https://www.ocu.org/alimentacion/agua/consejos/ingesta-agua' },
  mover: { nombre: 'Organización Mundial de la Salud', url: 'https://www.who.int/es/news-room/fact-sheets/detail/physical-activity' },
  plato: { nombre: 'Escuela de Salud Pública de Harvard', url: 'https://nutritionsource.hsph.harvard.edu/healthy-eating-plate/translations/spanish_spain' },
  vegetal: { nombre: 'Comunidad de Madrid, alimentación vegetariana', url: 'https://www.comunidad.madrid/salud/alimentacion-vegetariana-vegana' },
  estres: { nombre: 'Organización Panamericana de la Salud', url: 'https://www.paho.org/es/documentos/tiempos-estres-haz-lo-que-importa-guia-ilustrada-version-adaptada-para-america-latina' },
} satisfies Record<string, Fuente>

const ultimos = (hoy: string, n: number) => Array.from({ length: n }, (_, i) => sumarDias(hoy, -i))
const nombreCorto = (f: string, hoy: string) => f === hoy ? 'Hoy' : f === sumarDias(hoy, 1) ? 'Mañana' : ''

function deSueño(p: Planner, ahora: Date): Consejo[] {
  const hoy = clave(ahora), r = resumenDeSueño(p, ultimos(hoy, 7)), cs: Consejo[] = []
  const alarma = proximaAlarma(p, ahora, 2), antes = alarma && choque(p, alarma.fecha, alarma.hora)
  if (alarma && antes) cs.push({
    id: `choque-${alarma.fecha}`, tema: 'sueño', texto: `${nombreCorto(alarma.fecha, hoy)} tenés “${antes.titulo}” a las ${antes.hora}`, detalle: `Tu alarma está a las ${alarma.hora}.`,
    accion: { texto: `Levantarme ${antes.conviene}`, hacer: q => despertarSolo(q, alarma.fecha, antes.conviene, hoy), dicho: `Ese día te levantás a las ${antes.conviene}` },
  })
  if (r.noches >= 3 && r.promedio! < 420) {
    const levanta = despiertaEl(p, sumarDias(hoy, 1)) ?? r.desperto!, cama = paraAcostarse(p, levanta), avisa = enHora((enMinutos(cama) + 1410) % 1440)
    const ya = p.actividades.some(a => a.titulo === 'Prepararme para dormir' && !a.hasta)
    cs.push({
      id: 'sueño-poco', tema: 'sueño', texto: `Venís durmiendo ${textoMinutos(r.promedio!)} por noche`, detalle: `Para adultos se recomiendan 7 horas o más, y de 13 a 17 años entre 8 y 10. Para levantarte a las ${levanta}, acostate cerca de las ${cama}.`, fuente: fuentes.dormir,
      ...(!ya && avisa >= '18:00' && { accion: { texto: `Recordarme a las ${avisa}`, hacer: (q: Planner) => crear(q, { titulo: 'Prepararme para dormir', fecha: hoy, dias: [0, 1, 2, 3, 4, 5, 6], hora: avisa, avisos: [0], ...(q.categorias.some(c => c.id === 'salud') && { categoria: 'salud' }) }), dicho: `Todos los días a las ${avisa} lo ves en tu día` } }),
    })
  }
  if (r.vaiven && r.vaiven > 100) cs.push({ id: 'sueño-vaiven', tema: 'sueño', texto: 'Te acostás a horas muy distintas', detalle: `Entre la noche más temprana y la más tarde hay ${textoMinutos(r.vaiven)}. Acostarte y levantarte siempre a la misma hora ayuda a dormir mejor.`, fuente: fuentes.dormir })
  if (r.noches && r.noches < 3) cs.push({ id: 'sueño-anotar', tema: 'sueño', texto: `Con ${3 - r.noches === 1 ? 'una noche más' : 'dos noches más'} te digo cómo venís`, detalle: 'Anotá cómo dormís y acá aparecen recomendaciones hechas con tus datos.' })
  const vacio = !Object.values(p.noches).some(n => dormido(n))
  if (vacio) cs.push({ id: 'sueño-pantallas', tema: 'sueño', texto: 'Para dormir mejor', detalle: 'Acostate siempre a la misma hora, apagá las pantallas media hora antes y dejá el café para la mañana.', fuente: fuentes.dormir })
  return cs
}

function deGimnasio(p: Planner, hoy: string): Consejo[] {
  const cs: Consejo[] = []
  if (!p.rutinas.length) return [{ id: 'gimnasio-empezar', tema: 'gimnasio', texto: 'Armá tu primera rutina', detalle: 'Hay modelos para empezar, con y sin equipo. Lo recomendado es trabajar los músculos al menos 2 veces por semana.', fuente: fuentes.fuerza }]
  let seguidos = 0
  const dias = new Set(diasEntrenados(p, ultimos(hoy, 21)))
  for (let f = dias.has(hoy) ? hoy : sumarDias(hoy, -1); dias.has(f); f = sumarDias(f, -1)) seguidos++
  if (seguidos >= 6) cs.push({ id: 'gimnasio-descanso', tema: 'gimnasio', texto: `Llevás ${seguidos} días seguidos entrenando`, detalle: 'Hasta quienes tienen más experiencia entrenan 4 o 5 días por semana. Un día de descanso también suma.', fuente: fuentes.peso })
  const vistos = new Set<string>()
  for (const e of p.rutinas.flatMap(r => r.ejercicios)) {
    const peso = siguiente(p, e)
    if (!peso || vistos.has(e.nombre) || vistos.size >= 2) continue
    vistos.add(e.nombre)
    cs.push({ id: `subir-${e.nombre.toLowerCase().replace(/[^a-zñ0-9]+/g, '-').slice(0, 40)}`, tema: 'gimnasio', texto: `Podés subir en ${e.nombre}`, detalle: `Las dos últimas veces llegaste al tope en todas las series. Probá con ${enPeso(peso)} ${unidadDe(p)}. Ya va a estar puesto en tu próximo entrenamiento.`, fuente: fuentes.peso })
  }
  const o = objetivoDe(p, hoy), c = cuentasDe(p, hoy)
  if ((o === 'musculo' || o === 'subir') && c.proteina) cs.push({ id: 'gimnasio-proteina', tema: 'gimnasio', texto: `Para ganar músculo, entre ${c.proteina[0]} y ${c.proteina[1]} g de proteína por día`, detalle: 'Es para tu peso y para quien entrena. Repartila entre las comidas: carnes, huevos, lácteos, legumbres o tofu. Si tenés un problema de riñón, consultá antes.', fuente: fuentes.proteina })
  const atras = sinTrabajar(p, hoy)[0]
  if (atras && atras.dias >= 10) cs.push({ id: 'gimnasio-grupo', tema: 'gimnasio', texto: `Hace ${atras.dias} días que no trabajás ${atras.grupo.toLowerCase()}`, detalle: 'Está en tus rutinas: buscale un día de esta semana.' })
  const quincena = diasEntrenados(p, ultimos(hoy, 14)).length
  if (p.entrenos.some(e => e.fecha <= sumarDias(hoy, -10)) && quincena < 4) cs.push({ id: 'gimnasio-dos', tema: 'gimnasio', texto: quincena ? `Entrenaste ${quincena} ${quincena === 1 ? 'vez' : 'veces'} en dos semanas` : 'Hace dos semanas que no entrenás', detalle: 'Lo recomendado es trabajar los músculos al menos 2 veces por semana. Con una rutina corta alcanza.', fuente: fuentes.fuerza })
  return cs
}

function deComidas(p: Planner, hoy: string): Consejo[] {
  const semana = semanaDe(hoy), quedan = semana.filter(f => f >= hoy), prox = quedan.length > 1 ? quedan : [...quedan, ...semanaDe(sumarDias(hoy, 7))], cs: Consejo[] = []
  const puestas = prox.flatMap(f => comidasDel(p, f).flatMap(m => m.comida ? [{ f, m: m.id, c: m.comida }] : []))
  if (puestas.length < 3) return [{
    id: 'comidas-planear', tema: 'comidas', texto: 'Planeá las comidas que vienen', detalle: 'Pensarlas una vez te ahorra decidir cada día, y cocinar en casa es de lo que más recomienda la guía alimentaria.', fuente: fuentes.comer,
    accion: { texto: 'Proponeme', hacer: q => proponer(q, prox), dicho: 'Listo. Cambiá lo que no te guste' },
  }]
  const { estilo } = saludDe(p), o = objetivoDe(p, hoy)
  if (estilo === 'vegana' || estilo === 'vegetariana') cs.push({ id: 'comidas-b12', tema: 'comidas', texto: 'Si no comés carne, cuidá la vitamina B12', detalle: 'Los vegetales no la traen. Hay bebidas y cereales que la tienen agregada, y también suplementos: hablalo con tu médico. Sumá legumbres seguido, y limón o naranja en la misma comida para aprovechar el hierro.', fuente: fuentes.vegetal })
  if (o === 'subir' || o === 'musculo') cs.push({ id: 'comidas-subir', tema: 'comidas', texto: 'Para subir, sumá de a poco', detalle: 'Agregá una colación y porciones algo más grandes de arroz, papa, pan, legumbres y frutos secos. Subir despacio hace que sea más músculo y menos grasa.', fuente: fuentes.volumen })
  if (o === 'bajar') cs.push({ id: 'comidas-bajar', tema: 'comidas', texto: 'Para bajar, media parte del plato de verduras', detalle: 'Otro cuarto de proteína y otro de cereal integral, papa o boniato, y agua para tomar. No hace falta saltear comidas.', fuente: fuentes.plato })
  const faltan = faltaComprar(p, prox)
  if (faltan.length > 2) cs.push({ id: 'comidas-compras', tema: 'comidas', texto: `Te faltan ${faltan.length} cosas para lo planeado`, detalle: faltan.slice(0, 6).join(', ') + (faltan.length > 6 ? '…' : '.'), accion: { texto: 'Sumar a las compras', hacer: q => anotarCompras(q, faltaComprar(q, prox)), dicho: 'Sumadas a la lista de compras' } })
  // El pescado cuenta por semana entera; las verduras, solo en los días que ya están pensados
  const enSemana = semana.flatMap(f => comidasDel(p, f).flatMap(m => m.comida ?? []))
  if (cuantasComidas(p, semana) >= 8 && !enSemana.some(c => conPescado(p, c))) {
    const plato = ideas.find(i => i.nombre.startsWith('Pescado'))!, libre = quedan.flatMap(f => ['cena', 'almuerzo'].map(m => ({ f, m }))).find(x => comidasDel(p, x.f).some(m => m.id === x.m) && !comidaDe(p, x.f, x.m))
    cs.push({ id: 'comidas-pescado', tema: 'comidas', texto: 'Esta semana no hay pescado', detalle: 'La guía alimentaria sugiere comerlo al menos una vez por semana. El atún en lata también cuenta.', fuente: fuentes.comer,
      ...(libre && { accion: { texto: 'Sumar uno', hacer: (q: Planner) => ponerComida(q, libre.f, libre.m, plato.nombre), dicho: `${plato.nombre}: anotado` } }) })
  }
  const sin = prox.find(f => { const cs = comidasDel(p, f).flatMap(m => m.comida ?? []); return cs.length >= 2 && !cs.some(c => conVerdura(p, c)) })
  if (sin) cs.push({ id: `verdura-${sin}`, tema: 'comidas', texto: `${nombreCorto(sin, hoy) || 'Hay un día en que'} no hay frutas ni verduras`, detalle: 'La recomendación es sumar algo en cada comida: una ensalada al lado o una fruta de postre alcanza.', fuente: fuentes.comer })
  return cs
}

function deSalud(p: Planner, ahora: Date): Consejo[] {
  const hoy = clave(ahora), s = saludDe(p), sigue = sigueDe(p), cs: Consejo[] = [], c = cuentasDe(p, hoy)
  if (!s.objetivo || c.sin === 'faltan') cs.push({ id: 'salud-datos', tema: 'salud', texto: 'Contale al planner cómo sos', detalle: 'Con tu edad, tu altura, tu peso y tu objetivo, las rutinas, las comidas y estas recomendaciones se acomodan a vos.' })
  // Lo que preocupa va primero
  const animos = ultimos(hoy, 7).flatMap(f => medidaDe(p, f, 'animo') ?? [])
  if (animos.length >= 4 && animos.filter(n => n <= 2).length >= 4) cs.unshift({ id: 'salud-animo', tema: 'salud', texto: 'Venís con varios días difíciles', detalle: 'Contáselo a alguien de confianza. Si se queda dos semanas o te cuesta hacer lo de siempre, hablá con un profesional: ayuda, y no hace falta estar en una crisis. Acá hay una guía corta y gratis para los días de estrés.', fuente: fuentes.estres })
  const ritmo = ritmoReal(p), o = objetivoDe(p, hoy), peso = historiaDe(p, 'peso').at(-1)?.valor
  if (ritmo !== undefined && peso && c.sin !== 'menor') {
    if (ritmo < -Math.max(1000, peso * 10)) cs.unshift({ id: 'salud-rapido', tema: 'salud', texto: `Estás bajando ${enPeso(-ritmo / 1000)} kg por semana`, detalle: 'Es más rápido de lo que se considera seguro para la mayoría. Comé un poco más y, si no lo estás buscando, consultá a un médico.', fuente: fuentes.bajar })
    else if ((o === 'musculo' || o === 'subir') && c.ritmo && ritmo > c.ritmo[1] * 1.5) cs.push({ id: 'salud-sube-rapido', tema: 'salud', texto: `Subís ${enPeso(ritmo / 1000)} kg por semana`, detalle: `Para que sea más músculo que grasa conviene entre ${c.ritmo[0]} y ${c.ritmo[1]} g. Probá porciones un poco más chicas.`, fuente: fuentes.volumen })
    else if ((o === 'musculo' || o === 'subir') && c.ritmo && ritmo < c.ritmo[0] / 3) cs.push({ id: 'salud-no-sube', tema: 'salud', texto: 'Tu peso casi no se movió', detalle: `Para tu objetivo se busca subir entre ${c.ritmo[0]} y ${c.ritmo[1]} g por semana. Sumá una colación por día y mirá qué pasa en dos semanas.`, fuente: fuentes.volumen })
  }
  const agua = medidaDe(p, hoy, 'agua') ?? 0, meta = metaDeMedible(p, 'agua')
  if (sigue.includes('agua') && meta && historiaDe(p, 'agua').length > 1 && ahora.getHours() >= 16 && agua < meta / 2) cs.push({ id: `agua-${hoy}`, tema: 'salud', texto: `Hoy van ${agua} de ${meta} vasos de agua`, detalle: 'Un vaso con cada comida y otro entre comidas ya hace la diferencia. Con calor o ejercicio hace falta más.', fuente: fuentes.agua, accion: { texto: 'Tomé uno', hacer: q => medir(q, hoy, 'agua', (medidaDe(q, hoy, 'agua') ?? 0) + 1), dicho: 'Un vaso más' } })
  const cafes = ultimos(hoy, 7).filter(f => (medidaDe(p, f, 'cafe') ?? 0) > 4).length
  if (cafes >= 3) cs.push({ id: 'salud-cafe', tema: 'salud', texto: `Tomaste más de 4 cafés ${cafes} días de esta semana`, detalle: 'Para la mayoría de los adultos, 400 mg de cafeína por día es el máximo aconsejado: dos o tres tazas grandes de café. A la tarde, además, cuesta dormirse.', fuente: { nombre: 'FDA, sobre la cafeína', url: 'https://www.fda.gov/consumers/articulos-en-espanol/al-grano-cuanta-cafeina-es-demasiada' } })
  const caminar = 'Caminata de 30 minutos'
  if (!p.rutinas.length && !p.actividades.some(a => a.titulo === caminar && !a.hasta)) cs.push({ id: 'salud-mover', tema: 'salud', texto: 'Media hora de movimiento, cinco días', detalle: 'Para adultos se recomiendan al menos 150 minutos por semana de actividad moderada, como caminar rápido.', fuente: fuentes.mover,
    accion: { texto: 'Ponerla en mi semana', hacer: q => crear(q, { titulo: caminar, fecha: hoy, dias: [1, 2, 3, 4, 5], minutos: 30, ...(q.categorias.some(x => x.id === 'salud') && { categoria: 'salud' }) }), dicho: 'De lunes a viernes. Cambiale la hora cuando quieras' } })
  if (!s.sigue?.includes('respirar') && animos.length > 2 && animos.reduce((a, b) => a + b, 0) / animos.length < 3) cs.push({ id: 'salud-respirar', tema: 'salud', texto: 'Probá una pausa para respirar', detalle: 'Un par de minutos respirando lento ayuda a bajar un cambio en un día cargado.', fuente: fuentes.estres, accion: { texto: 'Sumarla a lo que sigo', hacer: q => ponerSalud(q, { sigue: [...sigueDe(q), 'respirar'] }), dicho: 'Está en Cómo estás hoy' } })
  return cs
}

function deProgreso(p: Planner, hoy: string): Consejo[] {
  const cs: Consejo[] = [], suelto = bandeja(p).length, manana = sumarDias(hoy, 1), deManana = delDia(p, manana)
  if (suelto >= 8) cs.push({ id: 'progreso-bandeja', tema: 'progreso', texto: `Tenés ${suelto} cosas sin día`, detalle: 'Elegí tres para esta semana y dales un día. Lo que lleva meses ahí, borralo sin culpa.' })
  const minutos = deManana.reduce((n, o) => n + (o.minutos ?? 30), 0)
  if (minutos > 600) cs.push({ id: `progreso-lleno-${manana}`, tema: 'progreso', texto: `Mañana tenés ${textoMinutos(minutos)} de actividades`, detalle: 'Dejá lugar para lo que no se planea: si todo no entra, mové lo menos importante hoy y no mañana.' })
  return cs
}

/** Lo que se puede sugerir ahora con lo que hay anotado, de los apartados a la vista. Lo que se descartó no vuelve hasta su fecha. */
export function consejosDe(p: Planner, ahora: Date, tema?: Pantalla): Consejo[] {
  const hoy = clave(ahora), fuera = p.ajustes.consejos ?? {}, ve = new Set(menuDe(p).map(a => a.id))
  const van = (t: Pantalla) => ve.has(t) && (!tema || tema === t)
  return [...(van('sueño') ? deSueño(p, ahora) : []), ...(van('gimnasio') ? deGimnasio(p, hoy) : []), ...(van('comidas') ? deComidas(p, hoy) : []), ...(van('salud') ? deSalud(p, ahora) : []), ...(tema === 'progreso' ? deProgreso(p, hoy) : [])]
    .filter(c => fuera[c.id] !== 'nunca' && !(fuera[c.id] > hoy))
}

/** `dias` sin valor: nunca más. */
export function descartar(p: Planner, id: string, hoy: string, dias?: number): Planner {
  const quedan = Object.entries(p.ajustes.consejos ?? {}).filter(([, f]) => f === 'nunca' || f > hoy)
  return ajustar(p, 'consejos', { ...Object.fromEntries(quedan), [id]: dias ? sumarDias(hoy, dias) : 'nunca' })
}

/** El que vale la pena mostrar en Hoy: solo de lo que ya se usa. */
export const consejoDeHoy = (p: Planner, ahora: Date) => consejosDe(p, ahora).find(c => !['gimnasio-empezar', 'comidas-planear', 'sueño-pantallas', 'salud-datos', 'salud-mover', 'gimnasio-proteina', 'comidas-b12', 'comidas-subir', 'comidas-bajar'].includes(c.id))
