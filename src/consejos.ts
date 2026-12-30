import { ajustar, menuDe } from './apartados.ts'
import { anotarCompras, comidaDe, comidasDel, conPescado, conVerdura, cuantasComidas, faltaComprar, ideas, ponerComida, proponer } from './comidas.ts'
import { clave, crear, enHora, enMinutos, semanaDe, sumarDias, textoMinutos, type Pantalla, type Planner } from './datos.ts'
import { choque, despertarSolo, despiertaEl, dormido, paraAcostarse, proximaAlarma, resumenDeSueño } from './dormir.ts'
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

// Recomendaciones generales de organismos de salud, para adultos sanos. No hay cuentas de calorías ni dietas.
export const fuentes = {
  dormir: { nombre: 'CDC, sobre el sueño', url: 'https://www.cdc.gov/sleep/about/index.html' },
  fuerza: { nombre: 'Departamento de Salud de EE. UU.', url: 'https://odphp.health.gov/espanol/moveyourway/activity-planner/why-these-goals' },
  peso: { nombre: 'Colegio Americano de Medicina del Deporte', url: 'https://pubmed.ncbi.nlm.nih.gov/19204579/' },
  comer: { nombre: 'Guía alimentaria de Uruguay', url: 'https://www.gub.uy/ministerio-desarrollo-social/comunicacion/publicaciones/guia-alimentaria-para-la-poblacion-uruguaya' },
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

/** Lo que se puede sugerir ahora con lo que hay anotado, de los apartados a la vista. Lo que se descartó no vuelve hasta su fecha. */
export function consejosDe(p: Planner, ahora: Date, tema?: Pantalla): Consejo[] {
  const hoy = clave(ahora), fuera = p.ajustes.consejos ?? {}, ve = new Set(menuDe(p).map(a => a.id))
  const van = (t: Pantalla) => ve.has(t) && (!tema || tema === t)
  return [...(van('sueño') ? deSueño(p, ahora) : []), ...(van('gimnasio') ? deGimnasio(p, hoy) : []), ...(van('comidas') ? deComidas(p, hoy) : [])]
    .filter(c => fuera[c.id] !== 'nunca' && !(fuera[c.id] > hoy))
}

/** `dias` sin valor: nunca más. */
export function descartar(p: Planner, id: string, hoy: string, dias?: number): Planner {
  const quedan = Object.entries(p.ajustes.consejos ?? {}).filter(([, f]) => f === 'nunca' || f > hoy)
  return ajustar(p, 'consejos', { ...Object.fromEntries(quedan), [id]: dias ? sumarDias(hoy, dias) : 'nunca' })
}

/** El que vale la pena mostrar en Hoy: solo de lo que ya se usa. */
export const consejoDeHoy = (p: Planner, ahora: Date) => consejosDe(p, ahora).find(c => !['gimnasio-empezar', 'comidas-planear', 'sueño-pantallas'].includes(c.id))
