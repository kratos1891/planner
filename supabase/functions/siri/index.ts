// Todo está en siri.ts, que usa las reglas de la app. Se arma al publicar el planner (vite.config.ts) y Supabase lo
// baja de ahí una sola vez, al subir esta función. Si cambian las reglas, la compilación pide poner la versión nueva acá.
import { atender } from 'https://kratos1891.github.io/planner/siri.js?v=296939d1179a'

Deno.serve(atender)
