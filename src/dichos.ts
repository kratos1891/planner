import { esPropio, menuDe, type Ficha } from './apartados.ts'
import { anotarCompras, comidaDe, faltaComprar, momentosDe, ponerComida, type Momento } from './comidas.ts'
import { enHora, nombreDia, semanaDe, sumarDias, type Planner } from './datos.ts'
import { cuando, duracion, horaHablada, lista } from './decir.ts'
import { acostarse, anotarNoche, despertarSolo, despiertaEl, dormido, dormidoEnTotal, levantarse, metaDe, nocheActual, paraAcostarse, ponerDespertar, proximaAlarma, resumenDeSueño, semanaDeFabrica } from './dormir.ts'
import { aNumero, interpretar, NUM, simple } from './frase.ts'
import { cuantas, diasEntrenados, enPeso, marcas, proximoEntreno, tocan, unidadDe } from './gimnasio.ts'
import { compras, partirRenglones, renglonesDe, sumarRenglones, tildarRenglon } from './listas.ts'
import { anotarValor, enNumero, textoAvance, valorDe } from './propios.ts'
import type { Respuesta } from './reglas.ts'
import { medibles, medidaDe, medir, ultimaDe } from './salud.ts'

// Lo que se le puede decir sobre los apartados: sueño, alarma, comidas, compras, gimnasio y los propios.
// Cada patrón mira la frase entera o casi: lo que no es claramente de un apartado sigue siendo una actividad.

const HORA = `(?:las? )?(${NUM})(?::(\\d{2})| y (media|cuarto))?(?: horas?| hs?\\b)?(?: (?:de|a|por) la (manana|tarde|noche|madrugada)| ?(am|pm)\\b)?`
type Pieza = (string | undefined)[]
/** De noche, "a las 11" son las 23 y "a las 12" es medianoche. Para levantarse vale lo dicho. */
function horaDe([h, m, frac, momento, ampm]: Pieza, alDormir: boolean): string | undefined {
  let n = aNumero(h!)
  if (!(n >= 0 && n < 25) || Number(m ?? 0) > 59) return
  n %= 24
  if (n <= 12) {
    if (momento === 'tarde' || ampm === 'pm' || (momento === 'noche' && n > 4 && n < 12)) n = n === 12 ? 12 : n + 12
    else if (n === 12 && (alDormir || momento === 'noche' || momento === 'madrugada' || ampm === 'am')) n = 0
    else if (alDormir && !momento && !ampm && n >= 7 && n < 12) n += 12
  }
  return enHora(n * 60 + (frac === 'media' ? 30 : frac === 'cuarto' ? 15 : Number(m ?? 0)))
}
const enTexto = (min: number) => duracion(min) || 'nada'
const mayuscula = (s: string) => s.replace(/^./, c => c.toUpperCase())

function deSueño(n: string, t: string, p: Planner, ahora: Date, hoy: string): Respuesta | undefined {
  if (/^(?:buenas noches )?(?:ya )?(?:me voy a (?:dormir|acostar|la cama)|me (?:acuesto|duermo|estoy acostando|estoy yendo a dormir)|voy a (?:dormir|acostarme)|a dormir|a la cama)(?: ya| ahora)?$/.test(n)) {
    const levanta = p.ajustes.sueño?.alarma && despiertaEl(p, nocheActual(ahora))
    return { texto: `Que descanses.${levanta ? ` Te levantás a ${horaHablada(levanta)}.` : ''}`, cambio: q => acostarse(q, ahora), aviso: 'Anotado. Que descanses' }
  }
  if (/^(?:buen(?:os)? dias? )?(?:ya |recien )?me (?:levante|desperte|levanto|despierto)(?: ya| ahora| recien)?$/.test(n)) {
    const d = dormido(levantarse(p, ahora).noches[hoy])
    return { texto: `¡Buen día!${d ? ` Dormiste ${enTexto(d)}.` : ' Si me decís a qué hora te acostaste, calculo cuánto dormiste.'}`, cambio: q => levantarse(q, ahora), aviso: 'Anotado. Buen día' }
  }
  const dos = new RegExp(`^(?:anoche |hoy |ayer )?(?:me )?(?:dormi|acoste|fui a dormir|fui a acostar)\\s+(?:de|desde|a) ${HORA}[, ]+(?:hasta|a|y (?:hoy )?me (?:levante|desperte) a) ${HORA}$`).exec(n)
  if (dos) {
    const acosto = horaDe(dos.slice(1, 6), true), desperto = horaDe(dos.slice(6, 11), false), d = dormido({ acosto, desperto })
    if (acosto && desperto && d) return { texto: `Anotado: dormiste ${enTexto(d)}.${d >= metaDe(p) ? ' Llegaste a tu meta.' : ''}`, cambio: q => anotarNoche(q, hoy, { ...q.noches[hoy], acosto, desperto }), aviso: 'Noche anotada' }
  }
  const una = new RegExp(`^(?:anoche |hoy |ayer )?me (dormi|acoste|fui a dormir|levante|desperte) (?:como )?a ${HORA}$`).exec(n)
  if (una) {
    const duerme = !/levante|desperte/.test(una[1]), h = horaDe(una.slice(2, 7), duerme)
    if (h) {
      const con = { ...p.noches[hoy], [duerme ? 'acosto' : 'desperto']: h }, d = dormido(con)
      return { texto: d ? `Anotado: dormiste ${enTexto(d)}.` : `Anotado, ${duerme ? 'te dormiste' : 'te levantaste'} a ${horaHablada(h)}.`, cambio: q => anotarNoche(q, hoy, { ...q.noches[hoy], [duerme ? 'acosto' : 'desperto']: h }), aviso: 'Noche anotada' }
    }
  }
  const como = /^(?:hoy |anoche )?(?:dormi|descanse) (muy bien|re bien|barbaro|bien|mas o menos|regular|muy mal|re mal|pesimo|mal)$/.exec(n)?.[1]
  if (como) {
    const calidad = /muy bien|re bien|barbaro/.test(como) ? 5 : como === 'bien' ? 4 : /menos|regular/.test(como) ? 3 : como === 'mal' ? 2 : 1
    return { texto: calidad > 3 ? '¡Qué bueno! Lo anoté.' : 'Lo anoté. Ojalá esta noche sea mejor.', cambio: q => anotarNoche(q, hoy, { ...q.noches[hoy], calidad }), aviso: 'Noche anotada' }
  }
  if (new RegExp(`^(?:anoche |hoy )?dormi (?:unas |como )?${NUM} horas?(?: y media)?$`).test(n)) return { texto: '¿A qué hora te acostaste y a qué hora te levantaste? Decime, por ejemplo: dormí de 12 a 7.' }
  if (/^(?:cuant[ao]s? (?:horas )?|como (?:vengo |estoy )?)(?:dormi|durmiendo|duermo|vengo durmiendo)\b/.test(n)) {
    if (!/semana|vengo|durmiendo|duermo|promedio/.test(n)) {
      const noche = p.noches[hoy], d = dormidoEnTotal(noche)
      return { texto: d && dormido(noche) ? `Dormiste ${enTexto(d)}, de ${horaHablada(noche.acosto!)} a ${horaHablada(noche.desperto!)}.` : 'Todavía no anotaste la noche. Decime, por ejemplo: dormí de 12 a 7.' }
    }
    const r = resumenDeSueño(p, Array.from({ length: 7 }, (_, i) => sumarDias(hoy, -i)))
    return { texto: r.promedio ? `En los últimos días dormiste ${enTexto(r.promedio)} por noche. Tu meta es ${enTexto(metaDe(p))}.` : 'Todavía no hay noches anotadas.' }
  }
  if (/^a que hora (?:me (?:acuesto|duermo|tengo que (?:acostar|dormir)|conviene (?:acostarme|dormir))|tengo que (?:acostarme|dormir(?:me)?)|(?:deberia|debo) (?:acostarme|dormir(?:me)?))/.test(n)) {
    const h = despiertaEl(p, nocheActual(ahora) === hoy ? sumarDias(hoy, 1) : nocheActual(ahora))
    return { texto: h ? `Acostate cerca de ${horaHablada(paraAcostarse(p, h))} para levantarte a ${horaHablada(h)}.` : `No tenés hora para levantarte. Tu meta es dormir ${enTexto(metaDe(p))}.` }
  }
  return deAlarma(n, t, p, ahora, hoy)
}

function deAlarma(n: string, t: string, p: Planner, ahora: Date, hoy: string): Respuesta | undefined {
  if (/^(?:(?:a|para) que hora (?:suena|es|esta|tengo|puse)(?: puesta)? (?:la |el )?(?:alarma|despertador)|(?:tengo|hay|puse|esta(?: puesta)?) (?:la |una |alguna )?alarma|que alarma (?:tengo|hay)|a que hora (?:me )?(?:levanto|despierto|tengo que (?:levantarme|despertarme)|me tengo que (?:levantar|despertar)))\b/.test(n)) {
    const a = proximaAlarma(p, ahora)
    return { texto: a ? `Te levantás ${cuando(a.fecha, hoy)} a ${horaHablada(a.hora)}.` : 'No hay ninguna alarma puesta en el planner.' }
  }
  const antes = new RegExp(`^(${DE_DIA}) (?=despert|levantame|pon|la alarma|alarma)`).exec(n)
  if (antes) return deAlarma(`${n.slice(antes[0].length)} ${antes[1]}`, t, p, ahora, hoy)
  const saca = /^(?:saca|apaga|cancela|borra|quita|desactiva)(?:me)? (?:la |el )?(?:alarma|despertador)\b(.*)$/.exec(n)
  const pone = /^(?:despert(?:a|ar)me|levantame|(?:que )?me despiertes?|(?:pone|pon|pona|programa|activa|cambia|quiero)(?:me)? (?:la |el |una? )?(?:alarma|despertador)|(?:la |una )?alarma)\b(.*)$/.exec(n)
  if (!saca && !pone) return
  const cola = (saca ?? pone)![1].trim(), h = pone && new RegExp(`\\b(?:a|para) ${HORA}`).exec(cola)
  const hora = h ? horaDe(h.slice(1, 6), false) : undefined
  if (pone && !hora) return /^(?:despert|levantame|me despiert)/.test(n) && !cola ? { texto: '¿A qué hora? Decime, por ejemplo: despertame mañana a las 7.' } : undefined
  const resto = (h ? cola.replace(h[0], ' ') : cola).replace(/\b(?:de|para|solo|que)\b/g, ' ').replace(/\s+/g, ' ').trim()
  const cual = interpretar(`x ${resto}`, hoy, [], ahora)
  // Si queda algo más que un día, es otra cosa: "poneme una alarma a las 3 para llamar a Juan"
  if (resto && !/^x$/i.test(cual.titulo)) return
  if (pone && !/^(?:despert|levantame|me despiert|que me)/.test(n) && hora! >= '13:00') return
  const dias = cual.dias ?? (cual.cadaDias === 1 || /^todos los dias$/.test(resto) ? [0, 1, 2, 3, 4, 5, 6] : undefined)
  const reloj = 'En el iPhone la pone el atajo del planner, que se arma en Sueño. En Android, ponela también en Reloj.'
  if (dias) return {
    texto: hora ? `Listo, a ${horaHablada(hora)} esos días. ${reloj}` : 'Listo, esos días no suena.',
    cambio: q => ponerDespertar(q, { alarma: true, despertar: (q.ajustes.sueño?.despertar ?? semanaDeFabrica.map(() => null)).map((x, d) => dias.includes(d) ? hora ?? null : x) }, hoy), aviso: 'Alarma cambiada',
  }
  const fecha = cual.fecha ?? (hora ? hora > ahora.toTimeString().slice(0, 5) ? hoy : sumarDias(hoy, 1) : proximaAlarma(p, ahora)?.fecha)
  if (!fecha) return { texto: 'No hay ninguna alarma puesta en el planner.' }
  const cambio = (q: Planner) => {
    const con = despertarSolo(q, fecha, hora ?? '', hoy)
    // Si estaba apagada, prenderla no puede poner también las de los demás días
    return hora && !q.ajustes.sueño?.alarma ? ponerDespertar(con, { alarma: true, despertar: q.ajustes.sueño?.despertar ? con.ajustes.sueño!.despertar : semanaDeFabrica.map(() => null) }, hoy) : con
  }
  return { texto: hora ? `Listo, ${cuando(fecha, hoy)} a ${horaHablada(hora)}. ${reloj}` : `Listo, ${cuando(fecha, hoy)} no suena. Si ya estaba puesta en Reloj, sacala ahí.`, cambio, aviso: 'Alarma cambiada' }
}

const DE_DIA = '(?:hoy|manana|pasado manana|(?:el |este )?(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo))'
const comiendo: [RegExp, string][] = [[/\bdesayun(?:o|amos|ar)\b/, 'desayuno'], [/\balm(?:uerzo|orzamos|orzar)\b/, 'almuerzo'], [/\bmer(?:iendo|endamos|endar|ienda)\b/, 'merienda'], [/\bcen(?:o|amos|ar|a)\b/, 'cena']]

function deComidas(n: string, t: string, p: Planner, hoy: string, conSigno: boolean): Respuesta | undefined {
  const momentos = momentosDe(p), momentoEn = (s: string): Momento | undefined => momentos.find(m => new RegExp(`\\b${simple(m.nombre).replace(/[^a-z0-9 ]/g, '')}\\b`).test(s)) ?? momentos.find(m => comiendo.some(([re, id]) => id === m.id && re.test(s)))
  const fechaEn = (s: string) => interpretar(`x ${new RegExp(DE_DIA).exec(s)?.[0] ?? 'hoy'}`, hoy, []).fecha ?? hoy

  if (/^(?:que|cual) /.test(n) && /\b(?:com(?:er|o|emos|ida)|cocin(?:o|ar|amos)|desayun|almuerz|almorz|merend|meriend|merien|cen(?:a|o|ar|amos))\b/.test(n.replace(/(desayun|almuerz|almorz|meriend|merend)\w*/g, '$1')) && new RegExp(`^(?:que|cual) (?:es |son )?(?:(?:hay|tengo|toca|va|vamos a|voy a|hago|hacemos|planee|puse) )?(?:para |de )?(?:la |el |las )?(?:com|cocin|desayun|almuerz|almorz|meriend|merend|cen)\\w*(?: para)?(?: (?:de |para |del )?${DE_DIA})?$`).test(n)) {
    const f = fechaEn(n), m = momentoEn(n), dia = cuando(f, hoy)
    if (m) {
      const c = comidaDe(p, f, m.id)
      return c ? { texto: `${mayuscula(dia)}, ${m.nombre.toLowerCase()}: ${c.texto}.` } : { dudosa: true, texto: `No planeaste ${m.nombre.toLowerCase()} para ${dia}. En Comidas te propongo algo.` }
    }
    const hay = momentos.flatMap(x => { const c = comidaDe(p, f, x.id); return c ? [`${x.nombre.toLowerCase()}, ${c.texto}`] : [] })
    return hay.length ? { texto: `${mayuscula(dia)}: ${hay.join('; ')}.` } : { dudosa: true, texto: `No hay comidas planeadas para ${dia}. En Comidas te propongo algo.` }
  }
  // "de cena mañana pizza", "poné para el almuerzo del jueves tarta"
  const poner = !conSigno && new RegExp(`^(?:(?:anota|pone|pon|agrega|suma)(?:me)? )?(?:(${DE_DIA}) )?(?:de|para) (?:la |el )?(${momentos.map(m => simple(m.nombre).replace(/[^a-z0-9 ]/g, '')).filter(Boolean).join('|')})(?: (?:de |del |para )?(?:el )?(${DE_DIA}))?[,:]? (.+)$`).exec(n)
  if (poner) {
    const m = momentoEn(poner[2])!, que = t.slice(t.length - poner[4].length).trim(), f = fechaEn(poner[1] ?? poner[3] ?? 'hoy')
    // "para la cena comprar vino" es algo para hacer, y con hora o con alguien es una salida
    if (!/^\w+[aei]r(?:me|la|lo|las|los)?\b|\bcon (?:la |el |los |las |mi )?[A-ZÁÉÍÓÚ]/.test(que) && !interpretar(`x ${que}`, hoy, []).hora) return { texto: `${mayuscula(cuando(f, hoy))}, ${m.nombre.toLowerCase()}: ${que}.`, cambio: q => ponerComida(q, f, m.id, mayuscula(que)), aviso: `${m.nombre}: ${mayuscula(que)}` }
  }
}

const LISTA_COMPRAS = '(?:(?:la|mi) lista(?: de(?:l)? (?:las )?(?:compras|super(?:mercado)?))|(?:las|mis) compras|(?:la )?lista (?:del?|para el) super(?:mercado)?|(?:la )?lista de compras)'
function deListas(n: string, t: string, p: Planner, hoy: string): Respuesta | undefined {
  const propias = menuDe(p).filter(a => esPropio(a.id)).flatMap(a => (a.fichas ?? []).filter(f => f.tipo === 'lista'))
  const enTexto = (rs: { texto: string }[], que: string) => rs.length ? `${mayuscula(que)}: ${lista(rs.map(r => r.texto.toLowerCase()), 12)}.` : `No falta nada en ${que}.`
  if (new RegExp(`^(?:que (?:tengo que|hay que|falta|me falta|necesito) comprar|(?:que (?:hay|tengo|falta) en|leeme|decime|cual es) ${LISTA_COMPRAS}|(?:la )?lista (?:de(?: las)? compras|del super))$`).test(n)) return { texto: enTexto(renglonesDe(p, compras).filter(r => !r.hecho), 'las compras') }
  if (/^(?:agrega|suma|anota|pone)(?:me)? (?:a las compras )?(?:los ingredientes|lo que (?:llevan|falta))(?: (?:para|de) .*)?(?: a las compras)?$/.test(n)) {
    const faltan = faltaComprar(p, semanaDe(hoy).filter(f => f >= hoy))
    return faltan.length ? { texto: `Sumé ${faltan.length} cosas a las compras.`, cambio: q => anotarCompras(q, faltan), aviso: 'Sumado a las compras' } : { texto: 'No falta sumar nada de lo planeado.' }
  }
  const nombres = propias.map(f => simple(f.nombre).replace(/[^a-z0-9 ]/g, '').trim()).filter(Boolean), donde = [LISTA_COMPRAS, ...nombres.map(x => `(?:la lista (?:de )?)?${x}`)].join('|')
  const suma = new RegExp(`^(?:(?:agrega|suma|anota|pone|pon|apunta|mete)(?:me|le)?|(?:agregar|sumar|anotar|poner|apuntar|meter)) (.+?) (?:a|en) (${donde})$`).exec(n)
  const saca = new RegExp(`^(?:saca|tacha|tilda|quita|marca)(?:me)? (.+?) (?:de|en) (${donde})$`).exec(n)
  const dicho = suma ?? saca
  if (!dicho) return
  const ficha = propias.find(f => dicho[2].endsWith(simple(f.nombre).replace(/[^a-z0-9 ]/g, '').trim())), cual = ficha && !new RegExp(`^${LISTA_COMPRAS}$`).test(dicho[2]) ? ficha.id : compras
  const donde2 = cual === compras ? 'las compras' : ficha!.nombre, desde = n.indexOf(dicho[1]), cosas = partirRenglones(t.slice(desde, desde + dicho[1].length)).map(mayuscula)
  if (suma) return { texto: `Sumé ${lista(cosas.map(c => c.toLowerCase()))} a ${donde2}.`, cambio: q => sumarRenglones(q, cual, cosas), aviso: `Sumado a ${donde2}` }
  const sin = (s: string) => simple(s).replace(/^(?:el|la|los|las) /, ''), hallados = renglonesDe(p, cual).filter(r => !r.hecho && cosas.some(c => sin(r.texto) === sin(c)))
  return hallados.length ? { texto: `Taché ${lista(hallados.map(r => r.texto.toLowerCase()))} de ${donde2}.`, cambio: q => hallados.reduce((x, r) => tildarRenglon(x, r.id), q), aviso: `Tachado de ${donde2}` } : { texto: `No encontré eso en ${donde2}.` }
}

function deGimnasio(n: string, p: Planner, hoy: string): Respuesta | undefined {
  if (!p.rutinas.length && !p.entrenos.length) return
  if (new RegExp(`^(?:que (?:me )?(?:toca (?:entrenar|en el (?:gym|gimnasio))|entreno|rutina (?:me )?(?:toca|tengo|hago))|que (?:ejercicios|musculos?) (?:me tocan?|tengo|hago)|cuando (?:entreno|me toca entrenar))(?: ${DE_DIA})?$`).test(n)) {
    const dicha = new RegExp(`${DE_DIA}$`).exec(n)?.[0], f = dicha && interpretar(`x ${dicha}`, hoy, []).fecha
    const o = f ? tocan(p, f)[0] : proximoEntreno(p, hoy), r = o && p.rutinas.find(x => x.id === o.rutina)
    if (!r) return { texto: f ? `No hay ninguna rutina para ${cuando(f, hoy)}.` : 'No hay ninguna rutina con día. Los días se eligen en Gimnasio.' }
    return { texto: `${mayuscula(cuando(o!.fecha, hoy))} toca ${r.nombre}${o!.hora ? `, a ${horaHablada(o!.hora)}` : ''}: ${lista(r.ejercicios.map(e => e.nombre.toLowerCase()), 8)}.` }
  }
  const marca = /^(?:cuant[oa] (?:levanto|levante|hago|peso (?:hago|levanto|uso)) (?:en|de|con)|(?:cual es )?mi (?:record|marca|mejor marca) (?:en|de)) (?:el |la |los |las )?(.+)$/.exec(n)
  if (marca) {
    const m = marcas(p).find(x => simple(x.nombre).includes(marca[1].replace(/s$/, '')))
    if (m) return { texto: `Tu mejor marca en ${m.nombre.toLowerCase()} es ${m.mejor.peso ? `${enPeso(m.mejor.peso)} ${unidadDe(p) === 'lb' ? 'libras' : 'kilos'} por ` : ''}${m.en ? cuantas(m.mejor.n, m.en).replace(/ s$/, ' segundos').replace(/ min$/, ' minutos') : `${m.mejor.n} repeticiones`}, ${cuando(m.fecha, hoy)}.` }
  }
  if (/^cuant[ao]s? (?:veces |dias )?(?:entrene|fui al (?:gym|gimnasio))(?: (?:esta|en la) semana)?$/.test(n)) {
    const x = diasEntrenados(p, semanaDe(hoy)).length
    return { texto: x ? `Esta semana entrenaste ${x} ${x === 1 ? 'vez' : 'veces'}.` : 'Esta semana todavía no entrenaste.' }
  }
}

const sueltas = (s: string) => simple(s).split(/[^a-z0-9$]+/).filter(x => x.length > 2 && !['que', 'los', 'las', 'del', 'una', 'uno', 'con', 'por', 'para', 'hoy'].includes(x)).map(x => x.replace(/(?:es|s)$/, ''))
function dePropios(n: string, p: Planner, hoy: string): Respuesta | undefined {
  const fichas = menuDe(p).filter(a => esPropio(a.id)).flatMap(a => a.fichas ?? [])
  if (!fichas.length) return
  /** La que nombra lo dicho, por su nombre o por su unidad. */
  const cual = (dicho: string, tipo: Ficha['tipo']) => { const d = sueltas(dicho); return fichas.find(f => f.tipo === tipo && [...sueltas(f.nombre), ...sueltas(f.unidad ?? '')].some(x => d.some(y => x === y || (x.length > 3 && y.length > 3 && (x.startsWith(y.slice(0, 4)) && y.startsWith(x.slice(0, 4))))))) }
  const suma = new RegExp(`^(?:hoy |ya )?((?:agrega|suma|anota|pone|tome|gaste|lei|hice|estudie|corri|camine|bebi|use|sume)(?:me|le)?) (?:otros? |otras? )?(\\d+(?:[.,]\\d+)*|${NUM})\\b ?(.*)$`).exec(n)
  if (suma) {
    const f = cual(`${suma[1]} ${suma[3]}`, 'cantidad'), x = /^\d/.test(suma[2]) ? Number(suma[2].replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) : aNumero(suma[2])
    if (f && x > 0) { const q = anotarValor(p, f, hoy, valorDe(p, f, hoy) + x); return { texto: `Sumé ${enNumero(x)}. ${f.nombre}: ${textoAvance(q, f, hoy)}.`, cambio: r => anotarValor(r, f, hoy, valorDe(r, f, hoy) + x), aviso: `${f.nombre}: ${textoAvance(q, f, hoy)}` } }
  }
  if (/^(?:cuant[oa]s?|como (?:voy|vengo) con) /.test(n)) {
    const f = cual(n.replace(/^(?:cuant[oa]s?|como (?:voy|vengo) con)/, ''), 'cantidad') ?? cual(n, 'dia')
    if (f) return { texto: `${f.nombre}: ${textoAvance(p, f, hoy)}.` }
  }
  const si = /^(?:hoy |ya )+?(.+)$/.exec(n)?.[1] ?? n
  if (/^(?:me )?[a-z]+(?:e|i|o)\b/.test(si) && /^(?:me )?(?:tom|le|hic|us|pus|cumpl|com|estir|medit|no )[a-z]*/.test(si)) {
    const f = fichas.find(x => x.tipo === 'dia' && sueltas(x.nombre).length > 0 && sueltas(x.nombre).every(y => sueltas(si).includes(y)))
    if (f && !valorDe(p, f, hoy)) return { texto: `¡Bien! ${f.nombre}: anotado.`, cambio: q => anotarValor(q, f, hoy, 1), aviso: `${f.nombre}: anotado` }
    if (f) return { texto: 'Ya estaba anotado.' }
  }
}

const vasos = (n: number) => `${enNumero(n)} ${n === 1 ? 'vaso' : 'vasos'} de agua`
function deSalud(n: string, p: Planner, hoy: string): Respuesta | undefined {
  const valor = (s: string) => /^\d/.test(s) ? Number(s.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) : aNumero(s)
  const peso = /^(?:hoy )?(?:peso|pese|estoy pesando|estoy en|anota(?:me)? (?:que peso|mi peso(?: en)?|peso)|mi peso es(?: de)?) (?:hoy )?(\d{2,3}(?:[.,]\d{1,2})?)(?: (?:kilos|kg|kilogramos))?(?: hoy)?$/.exec(n)
  if (peso) {
    const kg = valor(peso[1]), antes = ultimaDe(p, 'peso')
    if (kg < medibles.peso.desde || kg > medibles.peso.hasta) return
    return { texto: `Anotado: ${enNumero(kg)} kilos.${antes && antes.fecha < hoy && antes.valor !== kg ? ` La vez pasada eran ${enNumero(antes.valor)}.` : ''}`, cambio: q => medir(q, hoy, 'peso', kg), aviso: `Peso: ${enNumero(kg)} kg` }
  }
  const agua = new RegExp(`^(?:hoy |ya )?(?:(?:me )?(?:tome|bebi)|suma(?:me)?|anota(?:me)?|agrega(?:me)?) (?:otros? )?(?:(\\d+|${NUM}) )?(?:otro )?(vasos?|botellas?|litros?) de agua$`).exec(n)
  if (agua) {
    // Un vaso son 250 ml, y una botella chica 500
    const x = (agua[1] ? valor(agua[1]) : 1) * (agua[2].startsWith('l') ? 4 : agua[2].startsWith('b') ? 2 : 1), van = (medidaDe(p, hoy, 'agua') ?? 0) + x
    if (!(x > 0) || van > medibles.agua.hasta) return
    return { texto: `Sumé ${vasos(x)}. Hoy van ${enNumero(van)}.`, cambio: q => medir(q, hoy, 'agua', (medidaDe(q, hoy, 'agua') ?? 0) + x), aviso: `Agua: ${vasos(van)}` }
  }
  const pasos = /^(?:hoy )?(?:camine|hice|di|llevo) (\d[\d.]*|\d+ mil) pasos(?: hoy)?$/.exec(n)
  if (pasos) {
    const x = pasos[1].endsWith('mil') ? Number(pasos[1].split(' ')[0]) * 1000 : valor(pasos[1])
    if (x > 0 && x <= medibles.pasos.hasta) return { texto: `Anotado: ${x.toLocaleString('es-UY')} pasos.`, cambio: q => medir(q, hoy, 'pasos', x), aviso: `${x.toLocaleString('es-UY')} pasos` }
  }
  if (/^(?:cuanto peso|cual es mi peso|cuanto estoy pesando)$/.test(n)) { const u = ultimaDe(p, 'peso'); return { texto: u ? `Tu último peso es ${enNumero(u.valor)} kilos, ${u.fecha === hoy ? 'de hoy' : `del ${nombreDia(u.fecha, { day: 'numeric', month: 'long' })}`}.` : 'Todavía no anotaste tu peso.' } }
  if (/^cuant[oa]s? (?:vasos de )?agua (?:tome|llevo|bebi|van)(?: hoy)?$/.test(n)) { const v = medidaDe(p, hoy, 'agua'); return { texto: v ? `Hoy van ${vasos(v)}.` : 'Hoy todavía no anotaste agua.' } }
}

/** Si lo dicho es de un apartado que está a la vista, qué contestar y qué hacer. */
export function deApartado(dicho: string, p: Planner, ahora: Date, hoy: string, conSigno: boolean): Respuesta | undefined {
  const t = dicho.replace(/[.,;:]+$/, '').trim(), n = simple(t), ve = new Set(menuDe(p).map(a => a.id))
  if (n.length !== t.length) return
  return (ve.has('sueño') && deSueño(n, t, p, ahora, hoy)) || (ve.has('comidas') && deComidas(n, t, p, hoy, conSigno)) || deListas(n, t, p, hoy) || (ve.has('gimnasio') && deGimnasio(n, p, hoy)) || dePropios(n, p, hoy) || (ve.has('salud') && deSalud(n, p, hoy)) || undefined
}
