import { supabaseClave, supabaseUrl } from '../config'

/** Lo que se pega en Scriptable. Es corto porque el resto se baja del planner (scriptable.ts). */
export const codigoWidget = (clave: string, sitio: string) => `// Widget del Planner. No compartas este código: lleva tu clave.
const conexion = ${JSON.stringify({ nube: supabaseUrl, publica: supabaseClave, clave, sitio })}
const fm = FileManager.local()
const archivo = fm.joinPath(fm.libraryDirectory(), "planner-widget.js")
try {
  const r = new Request(${JSON.stringify(`${sitio}widget.js?t=`)} + Date.now())
  r.timeoutInterval = 10
  const texto = await r.loadString()
  if (r.response.statusCode === 200 && texto.includes("PLANNER-WIDGET")) fm.writeString(archivo, texto)
} catch (e) {}
const modulo = { exports: {} }
new Function("module", "exports", fm.readString(archivo))(modulo, modulo.exports)
await modulo.exports.correr(conexion)
Script.complete()
`
