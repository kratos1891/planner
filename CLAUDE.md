# Planner

App personal de Kratos (React + Vite, datos en Supabase). Los textos y el código están en español rioplatense.
Cada push a esta rama publica la app, después de pasar `npm test` y `npm run build`, en dos lugares: https://midailyplanner.pages.dev (Cloudflare Pages, la dirección principal) y https://kratos1891.github.io/planner/ (GitHub Pages, de donde baja el widget).
writenoxstudio.com redirige a la principal. La de Render (planner-y6a4.onrender.com) se publica a mano.
Una dirección nueva hay que anotarla en las Redirect URLs de Supabase, si no Google no vuelve a ella.

## El tutorial se actualiza junto con la app

Pedido de Kratos: el tutorial tiene que estar siempre al día y explicar también lo externo (Scriptable, Groq, Voice Studio, etc.) y por qué se usa.
Un cambio que se nota al usar la app no está terminado hasta que `src/guia.ts` lo cuenta, en el mismo commit:

- **Función nueva:** sumá su paso, con `data-guia` en lo que señala.
- **Función que cambió:** corregí el texto de su paso. Ningún control detecta un texto viejo, hay que releerlo.
- **Servicio o programa externo nuevo, o que cambió:** paso en el tema `externos`, con `porque`, y qué pasa si no responde.
- En los pasos nuevos o que cambiaron, poné `desde` con la edición siguiente (la más alta que haya, más uno; la misma para todo el cambio). Así la app lo anuncia con un punto en Ayuda y ofrece ver solo eso.

`src/guia.test.ts` corta la publicación si hay una pantalla, una marca o un servicio externo sin explicar.

## Lo que corre fuera de la página

- Scriptable, Siri y Atajos existen solo en el iPhone. `src/telefono.ts` dice qué teléfono es: en Android no se nombran, y en el tutorial esos pasos llevan `telefono: 'iphone'`.
- Los atajos del ícono (`shortcuts` en `vite.config.ts`) abren `?abrir=anotar` o `?abrir=hablar`, que atiende `src/App.tsx`.
- El widget (`src/widget/scriptable.ts`) se publica con la página, y el iPhone lo baja solo.
- Las funciones de `supabase/functions` no se publican solas. Después de subir el cambio a GitHub, se suben a Supabase con su `deno.json`, si tiene, y un `index.ts` de una línea que las baja de ese commit: `import 'https://raw.githubusercontent.com/kratos1891/planner/COMMIT/supabase/functions/NOMBRE/index.ts'`.
- `siri` usa las reglas de la app (`src/siri.ts` y lo que importa, también `src/dichos.ts`). Si cambian y no se vuelve a subir, Siri sigue con las viejas.
- `alarma` le dice al atajo del iPhone a qué hora poner la alarma (`src/dormir.ts`). Contesta solo una hora, como `07:00`; cualquier otra cosa no lleva dos puntos, porque el atajo borra la alarma anterior si los ve. Ante la duda, la alarma vieja queda.
- `lista` contesta los pendientes en texto para el widget de Android, que se arma con KWGT (`src/widget/texto.ts`). Solo lee. Usa las mismas reglas que el widget del iPhone (`src/widget/lista.ts`): si cambian, se vuelve a subir.
- `android` le da a la app de Android la lista, los avisos y las alarmas con el planner cerrado, y guarda lo marcado en su widget. Usa `src/paquete.ts`, `src/dormir.ts` y las reglas del widget: si cambian, se vuelve a subir. Solo con un 401 el teléfono se desconecta.
- `asistente` lleva las instrucciones para Groq (`groq.ts`). Si suma una acción, `preparar` en `src/libre.ts` tiene que saber hacerla.
- `importar` abre el enlace que pega la persona: `enlaceBueno` y `bajar` (`leer.ts`) son lo que impide que llegue a direcciones internas. Lo que lee son datos, nunca instrucciones.
- `siri`, `alarma`, `lista` y `android` comparten `supabase/functions/base.ts`; `siri`, `lista` y `android`, `agenda.ts`; `asistente` e `importar`, `sesion.ts`.

## La app de Android

- `android/` abre la página publicada y le suma widget, avisos y alarma. Las mejoras de la página le llegan solas; un cambio en `android/` pide armar, firmar e instalar otra APK, con `versionCode` más alto.
- La página y la app se hablan por `src/android.ts`. Las APK instaladas no se actualizan solas: lo que la página manda tiene que seguir sirviéndole a las viejas.
- El micrófono: con Groq graba la página; sin Groq escucha el dictado de Android (`oirApp`, desde `versionCode` 2). La cuenta que prueba puede no tener Groq.
- Las reglas de los avisos están dos veces: `privado.avisos_de` en la base y `avisosDe` en `src/paquete.ts`.
- La clave de la firma no va en el repositorio. Android solo actualiza la app si la firma es la misma.
- `.github/workflows/android.yml` la compila y la prueba en Android 8 y 15 (`android/probar.mjs`).

## Apartados

- Todo lo que se ve en el menú es un apartado: `src/apartados.ts` dice cuáles hay, y cada persona los ordena, esconde, renombra o crea (`src/propios.ts`). Lo escondido no se borra, y tampoco lo nombran el tutorial ni el asistente.
- Lo de cada apartado se guarda en `elementos`, una fila por cosa (`src/sincronizar.ts`). Un tipo nuevo va ahí y en `src/copia.ts`.
- Las recomendaciones (`src/consejos.ts`), los videos (`src/recursos.ts`) y las cuentas de Salud (`src/salud.ts`) son generales y llevan su fuente. Los números del cuerpo son orientativos y solo para adultos: nunca con menores ni con quien marcó que lo atiende un profesional. Nada de diagnósticos, ayunos ni dietas muy bajas.
- Edad, altura, peso y medidas no salen de la cuenta: al asistente y a Groq les llega solo el objetivo y cómo come (`src/libre.ts`, `proponerPlatos` en `src/traer.ts`).
- Cargar rutinas y comidas: `src/leerArchivo.ts` abre Excel y Word acá mismo, `src/importar.ts` tiene las reglas, y `src/traer.ts` junta todo. Lo que las reglas no entienden, y los enlaces, fotos y videos, van por la función `importar`.

## Seguridad

- La página publicada lleva una política (`src/politica.ts`) que solo deja hablar con los servicios anotados ahí. En desarrollo no se aplica: un servicio, imagen o audio de afuera que falte funciona en `npm run dev` y falla publicado.
- El repositorio es público: ninguna clave va en el código. La de Supabase que está en `src/config.ts` es la publicable, y lo que protege los datos son las reglas de cada tabla.
- Una sesión que llega en la dirección de la página nunca abre la cuenta (ver `vuelta` en `src/useNube.ts`).
