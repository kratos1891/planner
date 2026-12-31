// Prueba la app en un Android virtual, con la página recién compilada y sin cuenta: nada toca los datos de nadie.
import { execFileSync } from 'node:child_process'
import { readdirSync, writeFileSync } from 'node:fs'

const version = Number(process.argv[2]), app = 'dev.pages.midailyplanner.prueba', clase = 'dev.pages.midailyplanner'
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8 })
const sh = c => adb('shell', c)
const espera = s => new Promise(r => setTimeout(r, s * 1000))
const foto = n => writeFileSync(`capturas/${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }))
const fallas = []
const ver = (que, bien, detalle = '') => { console.log(`${bien ? 'BIEN ' : 'FALLA'} ${que}${bien ? '' : ` ${detalle}`}`); if (!bien) fallas.push(que) }
async function hasta(f, segundos) { for (const fin = Date.now() + segundos * 1000; Date.now() < fin; await espera(1)) { try { const r = await f(); if (r) return r } catch { /* todavía no */ } } return false }
const pantalla = () => { sh('uiautomator dump /data/local/tmp/v.xml'); return sh('cat /data/local/tmp/v.xml') }
/** El centro de lo primero que diga eso. */
const donde = (xml, re) => { for (const [n] of xml.matchAll(/<node [^>]*>/g)) if (re.test(n)) { const [, a, b, c, d] = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(n); return [(+a + +c) >> 1, (+b + +d) >> 1] } }
const tocar = (re, segundos = 15) => hasta(() => { const p = donde(pantalla(), re); if (p) sh(`input tap ${p[0]} ${p[1]}`); return p }, segundos)

const reloj = min => { const [f, h] = sh(`date -d @$(( $(date +%s) + ${min} * 60 )) +%Y-%m-%d_%H:%M`).trim().split('_'); return `${f}T${h}` }
const hoy = reloj(0).slice(0, 10)
const paquete = (alarmas = [], avisos = []) => ({ dia: hoy, faltan: 2, total: 4, alarmas, avisos, grupos: [
  { titulo: 'Hoy', lista: [{ id: 'a', fecha: hoy, titulo: 'Dentista', hora: '15:00', color: '#7fb4e8' }, { id: 'b', fecha: hoy, titulo: 'Reunión de Google', hora: '17:00', color: '#7fd1a8', ajeno: true }, { id: 'c', fecha: hoy, titulo: 'Comprar pan y todo lo que falta para la cena del viernes', color: '#e8b87a' }] },
  { titulo: 'Mañana', lista: [{ id: 'd', fecha: '2099-01-01', titulo: 'Entrenar piernas', hora: '19:00', color: '#f09a8c' }] }] })
const mandar = (p, ...mas) => adb('shell', 'am', 'broadcast', '-n', `${app}/${clase}.PruebaReceiver`, '--es', 'paquete', Buffer.from(JSON.stringify(p)).toString('base64'), ...mas)

/** Corre algo dentro de la página, por las herramientas de desarrollo. */
async function enPagina(codigo) {
  const pid = sh(`pidof ${app}`).trim()
  adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`)
  const [{ webSocketDebuggerUrl }] = await (await fetch('http://127.0.0.1:9222/json')).json()
  const s = new WebSocket(webSocketDebuggerUrl)
  await new Promise((r, n) => { s.onopen = r; s.onerror = n })
  const r = await new Promise(ok => { s.onmessage = e => { const m = JSON.parse(e.data); if (m.id === 1) ok(m.result) }; s.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: codigo, awaitPromise: true, returnByValue: true, userGesture: true } })) })
  s.close()
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400))
  return r.result.value
}

try {
  sh('settings put global window_animation_scale 0; settings put global transition_animation_scale 0; svc power stayon false; wm dismiss-keyguard')
  adb('reverse', 'tcp:4173', 'tcp:4173')
  adb('install', '-r', 'salida/app-debug.apk')
  if (version >= 33) sh(`pm grant ${app} android.permission.POST_NOTIFICATIONS`)
  sh(`am start -W -n ${app}/${clase}.MainActivity`)
  await espera(12)
  foto('1-abierta')

  if (version >= 33) {
    ver('la página ve el puente', await enPagina('typeof PlannerAndroid') === 'object')
    ver('la página se dibujó', await hasta(() => enPagina('document.querySelector("main")?.innerText.length > 20'), 20))
    const alarma = reloj(60 * 24)
    // Un plan con una tarea y una alarma, como si se hubiera cargado a mano
    await enPagina(`(() => { const g = JSON.parse(localStorage.getItem('planner-v3') ?? '{"plan":{}}'); g.plan.actividades = [{ id: 'x1', titulo: 'Tarea de la página', desde: '${hoy}', hora: '23:59' }]; g.plan.ajustes = { ...g.plan.ajustes, 'sueño': { alarma: true, despertar: Array(7).fill('${alarma.slice(11)}') } }; g.plan.perfil = { ...g.plan.perfil, guiaVista: true, guiaEdicion: 99 }; localStorage.setItem('planner-v3', JSON.stringify(g)); location.reload(); return 1 })()`)
    await espera(6)
    foto('2-con-tareas')
    const guardado = () => sh(`run-as ${app} cat shared_prefs/planner.xml`)
    ver('el plan llega al teléfono', await hasta(() => guardado().includes('Tarea de la p'), 15), guardado().slice(0, 500))
    ver('la alarma queda en el reloj de Android', await hasta(() => /Alarm clock:[\s\S]{0,400}midailyplanner/i.test(sh('dumpsys alarm')) || sh('settings get system next_alarm_formatted').trim().length > 4, 10))
    // Volver cierra lo que está abierto, no la app
    await tocar(/content-desc="Nueva actividad"|text="Nueva actividad"/)
    await espera(2)
    const abierta = await enPagina('!!document.querySelector("dialog[open]")')
    sh('input keyevent 111; input keyevent 4')
    await espera(2)
    ver('volver cierra lo abierto', abierta && !(await enPagina('!!document.querySelector("dialog[open]")')), `abierta: ${abierta}`)
    // Un enlace del widget o del ícono con la app ya abierta
    sh(`am start -n ${app}/${clase}.MainActivity --es abrir anotar`)
    ver('Anotar abre para escribir', await hasta(() => enPagina('!!document.querySelector("dialog[open]")'), 8))
    foto('3-anotar')
    sh('input keyevent 4; input keyevent 4')
    ver('avisos: se activan', await enPagina(`new Promise(ok => { const a = PlannerAndroid.onmessage; PlannerAndroid.onmessage = e => { const m = JSON.parse(e.data); if (m.id === 9001) ok(m.valor.avisos); else a(e) }; PlannerAndroid.postMessage(JSON.stringify({ que: 'avisos-si', id: 9001 })) })`) === 'activos')
    ver('volver de Google abre la app con el código', /Status: ok|Warning/.test(sh(`am start -W -a android.intent.action.VIEW -d 'dev.pages.midailyplanner://entrar?code=prueba' ${app}`)))
    await espera(5)
    foto('4-vuelta')
    // El micrófono, sin Groq: pide permiso, escucha el dictado del teléfono y anota
    sh(`settings put secure voice_recognition_service ${app}/${clase}.PruebaDictado`)
    const micro = () => enPagina(`document.querySelector('[data-guia="voz"] button').click()`)
    await micro()
    ver('el micrófono pide permiso', await tocar(/text="(While using the app|Only this time)"/i))
    const anotada = () => enPagina(`JSON.stringify(JSON.parse(localStorage.getItem('planner-v3')).plan.actividades)`)
    ver('lo que se dicta queda anotado', await hasta(async () => /dentista/i.test(await anotada()), 15), await enPagina('document.querySelector(\'[aria-label="Asistente"]\')?.innerText'))
    foto('4b-dictado')
    // Con Groq graba la página
    ver('la página puede grabar', await enPagina(`navigator.mediaDevices.getUserMedia({ audio: true }).then(m => { const e = m.getAudioTracks()[0].readyState; m.getTracks().forEach(x => x.stop()); return e }, e => e.name + ' ' + e.message)`) === 'live')
    // Con una clave de mentira y sin dirección: marcar queda guardado y no viaja a ningún lado
    await enPagina(`PlannerAndroid.postMessage(JSON.stringify({ que: 'llave', k: 'prueba', url: '' }))`)
    await espera(1)
  } else {
    ver('avisa que falta actualizar el navegador', /Falta actualizar/.test(pantalla()))
    sh(`am start -n ${app}/${clase}.MainActivity`)
  }

  // ---- Widget ----
  mandar(paquete(), '--ez', 'widget', 'true')
  await espera(3)
  foto('5-poner-widget')
  ver('ofrece poner el widget', await tocar(version < 31 ? /text="ADD AUTOMATICALLY"/i : /text="(Add to home screen|Add)"/i))
  await espera(3)
  sh('input keyevent 3')
  await espera(4)
  sh(`am kill ${app}`) // como cuando Android la cierra para hacer lugar: todo lo que sigue anda sin la página
  mandar(paquete())
  await hasta(() => /Dentista/.test(pantalla()), 20)
  foto('6-widget')
  const w = pantalla()
  ver('el widget muestra las tareas', /Dentista/.test(w) && /Te faltan 2 hoy/.test(w), [...w.matchAll(/ text="([^"]+)"/g)].map(x => x[1]).join(' | '))
  if (version >= 33) {
    await tocar(/content-desc="Marcar como hecha"/)
    ver('el círculo marca y la saca de la lista', await hasta(() => { const x = pantalla(); return !/Dentista/.test(x) && /Te falta 1 hoy/.test(x) }, 15))
    foto('7-marcada')
  }

  // ---- Aviso y alarma, con la pantalla apagada ----
  const suena = reloj(2)
  mandar(paquete([suena], [{ id: 'z', cuando: reloj(1), titulo: 'Aviso de prueba', texto: 'En 1 hora, a las 15:00' }]), '--ez', 'avisos', 'true')
  sh('input keyevent 223')
  ver('el aviso llega a su hora', await hasta(() => /Aviso de prueba/.test(sh('dumpsys notification --noredact')), 75))
  const sonando = () => /AlarmaService/.test(sh(`dumpsys activity services ${app}`))
  ver('la alarma suena a su hora', await hasta(sonando, 90))
  ver('usa el volumen de alarma', await hasta(() => /started[^\n]*usage=(USAGE_ALARM|4) /.test(sh('dumpsys audio')), 5), sh('dumpsys audio | grep -iE "usage|player" | head -20'))
  ver('se abre sola con el teléfono bloqueado', await hasta(() => /text="Apagar"/i.test(pantalla()), 15))
  foto('8-alarma')
  await tocar(/text="10 minutos más"/)
  ver('10 minutos más la calla y la vuelve a poner', await hasta(() => !sonando(), 8) && /otraVez" value="[1-9]/.test(sh(`run-as ${app} cat /data/user_de/0/${app}/shared_prefs/alarmas.xml`)))

  // ---- Reinicio ----
  mandar(paquete([reloj(6)]))
  await espera(2)
  adb('reboot')
  await espera(5)
  adb('wait-for-device')
  await hasta(() => sh('getprop sys.boot_completed').trim() === '1', 180)
  ver('después de reiniciar la alarma sigue puesta', await hasta(() => /\*walarm\*:suena/.test(sh('dumpsys alarm')), 60), sh(`dumpsys alarm | grep -A3 ${app} | head -20`))
} catch (e) { ver('la prueba terminó', false, e.stack) } finally {
  try { foto('9-final'); writeFileSync('capturas/registro.txt', adb('logcat', '-d')) } catch { /* sin teléfono */ }
}
// Las capturas también van al registro, en chico
for (const f of readdirSync('capturas').filter(f => f.endsWith('.png'))) try {
  const chica = execFileSync('convert', [`capturas/${f}`, '-resize', '360x', '-quality', '55', 'jpg:-'], { maxBuffer: 1e8 }).toString('base64')
  console.log(`CAPTURA ${f} ${chica}`)
} catch { /* sin convert */ }
try { console.log(adb('logcat', '-d').split('\n').filter(l => /midailyplanner|AlarmaService|ForegroundService/.test(l) && /[EW] /.test(l)).slice(-25).join('\n')) } catch { /* nada */ }
const caidas = (() => { try { return adb('logcat', '-d', '-b', 'crash') } catch { return '' } })()
ver('la app no se cayó', !caidas.includes(app), caidas.slice(0, 1500))
process.exit(fallas.length ? 1 : 0)
