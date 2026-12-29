# Planner

App personal de Kratos (React + Vite, datos en Supabase). Los textos y el código están en español rioplatense.
Cada push a esta rama publica la app, después de pasar `npm test` y `npm run build`.

## El tutorial se actualiza junto con la app

Pedido de Kratos: el tutorial tiene que estar siempre al día y explicar también lo externo (Scriptable, Groq, Voice Studio, etc.) y por qué se usa.
Un cambio que se nota al usar la app no está terminado hasta que `src/guia.ts` lo cuenta, en el mismo commit:

- **Función nueva:** sumá su paso, con `data-guia` en lo que señala.
- **Función que cambió:** corregí el texto de su paso. Ningún control detecta un texto viejo, hay que releerlo.
- **Servicio o programa externo nuevo, o que cambió:** paso en el tema `externos`, con `porque`, y qué pasa si no responde.
- En los pasos nuevos o que cambiaron, poné `desde` con la edición siguiente (la más alta que haya, más uno; la misma para todo el cambio). Así la app lo anuncia con un punto en Ayuda y ofrece ver solo eso.

`src/guia.test.ts` corta la publicación si hay una pantalla, una marca o un servicio externo sin explicar.
