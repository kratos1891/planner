import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'
import { politica } from './src/politica'

const nube = process.env.VITE_SUPABASE_URL ?? /https:\/\/\w+\.supabase\.co/.exec(readFileSync('src/config.ts', 'utf8'))![0]
const huella = (texto: string) => `'sha256-${createHash('sha256').update(texto).digest('base64')}'`

// Todo va dentro de index.html. Con archivos separados, una página guardada en caché podía
// pedir los de una versión ya reemplazada y quedar en blanco.
const enUnSoloArchivo: Plugin = {
  name: 'en-un-solo-archivo',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, archivos) {
    const html = archivos['index.html']
    if (html?.type !== 'asset') throw new Error('Falta index.html')
    let texto = String(html.source)
    const huellas = { script: [] as string[], style: [] as string[] }
    for (const [ruta, a] of Object.entries(archivos)) {
      const programa = a.type === 'chunk'
      if (!programa && !ruta.endsWith('.css')) continue
      const adentro = programa ? a.code.replace(/<\/(script)/gi, '<\\/$1') : String(a.source).replace(/url\(\.\//g, 'url(./assets/')
      const etiqueta = new RegExp(programa ? `<script[^>]*${ruta}[^>]*></script>` : `<link[^>]*${ruta}[^>]*>`)
      if (!etiqueta.test(texto)) throw new Error(`index.html no usa ${ruta}`)
      huellas[programa ? 'script' : 'style'].push(huella(adentro))
      texto = texto.replace(etiqueta, () => programa ? `<script type="module">${adentro}</script>` : `<style>${adentro}</style>`)
      delete archivos[ruta]
    }
    const regla = `<meta http-equiv="Content-Security-Policy" content="${politica(nube, huellas.script.join(' '), huellas.style.join(' '))}" />`
    const antes = '<meta charset="UTF-8" />'
    if (!texto.includes(antes)) throw new Error('No hay dónde poner la política de seguridad')
    html.source = texto.replace(antes, () => `${antes}\n    ${regla}`)
  },
}

// Archivos sueltos que usan las mismas reglas que la app: el widget del iPhone baja el suyo cada vez (src/widget/codigo.ts),
// y Supabase el de Siri al publicar esa función (supabase/functions/siri/index.ts)
const sueltos: Plugin = {
  name: 'sueltos',
  apply: 'build',
  async generateBundle() {
    for (const [nombre, entrada, opciones] of [
      ['widget', 'src/widget/scriptable.ts', { format: 'cjs', banner: { js: '// PLANNER-WIDGET' } }],
      ['siri', 'supabase/functions/siri/siri.ts', { format: 'esm' }],
    ] as const) {
      const r = await build({ entryPoints: [entrada], bundle: true, minify: true, write: false, target: 'es2020', charset: 'utf8', ...opciones })
      const codigo = r.outputFiles[0].text
      const version = createHash('sha256').update(codigo).digest('hex').slice(0, 12)
      if (nombre === 'siri' && !readFileSync('supabase/functions/siri/index.ts', 'utf8').includes(`siri.js?v=${version}'`))
        this.error(`Cambió algo de lo que usa Siri. Poné ?v=${version} en supabase/functions/siri/index.ts y, después de publicar, volvé a subir esa función a Supabase.`)
      this.emitFile({ type: 'asset', fileName: `${nombre}.js`, source: codigo.replace(/__VERSION__/g, () => `'${version}'`) })
      if (nombre === 'widget') this.emitFile({ type: 'asset', fileName: 'widget-version.txt', source: version })
    }
  },
}

export default defineConfig({
  base: './', // relativa: la misma versión sirve en /planner/ de GitHub Pages y en la raíz de otro sitio
  plugins: [
    react(),
    tailwindcss(),
    enUnSoloArchivo,
    sueltos,
    VitePWA({
      // La versión nueva se instala sola; Actualizacion.tsx decide cuándo recargar
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      workbox: { importScripts: ['recargar.js', 'avisos.js'], skipWaiting: true, clientsClaim: true, globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], globIgnores: ['widget.js', 'siri.js', 'recargar.js', 'avisos.js', '**/*-{latin-ext,cyrillic,cyrillic-ext,vietnamese,extra}-wght*'] },
      manifest: {
        name: 'Planner',
        short_name: 'Planner',
        description: 'Tu día y tus rutinas en un solo lugar.',
        lang: 'es',
        display: 'standalone',
        background_color: '#0c1220',
        theme_color: '#0c1220',
        icons: [
          { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icono-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
