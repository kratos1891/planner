import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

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
    for (const [ruta, a] of Object.entries(archivos)) {
      const adentro = a.type === 'chunk' ? `<script type="module">${a.code.replace(/<\/(script)/gi, '<\\/$1')}</script>`
        : ruta.endsWith('.css') ? `<style>${String(a.source).replace(/url\(\.\//g, 'url(./assets/')}</style>` : ''
      if (!adentro) continue
      const etiqueta = new RegExp(a.type === 'chunk' ? `<script[^>]*${ruta}[^>]*></script>` : `<link[^>]*${ruta}[^>]*>`)
      if (!etiqueta.test(texto)) throw new Error(`index.html no usa ${ruta}`)
      texto = texto.replace(etiqueta, () => adentro)
      delete archivos[ruta]
    }
    html.source = texto
  },
}

// El widget del iPhone baja estos archivos sueltos (src/widget/codigo.ts)
const widget: Plugin = {
  name: 'widget',
  apply: 'build',
  async generateBundle() {
    const armar = async (entrada: string, format: 'cjs' | 'iife') =>
      (await build({ entryPoints: [entrada], bundle: true, minify: true, write: false, format, target: 'es2020', charset: 'utf8' })).outputFiles[0].text
    const [codigo, pagina, html] = await Promise.all([armar('src/widget/scriptable.ts', 'cjs'), armar('src/widget/pagina.ts', 'iife'), readFile('src/widget/pagina.html', 'utf8')])
    const lista = html.replace('/*CODIGO*/', () => pagina.replace(/<\/(script)/gi, '<\\/$1'))
    const version = createHash('sha256').update(codigo + lista).digest('hex').slice(0, 12)
    this.emitFile({ type: 'asset', fileName: 'widget.js', source: `// PLANNER-WIDGET\n${codigo.replace(/__VERSION__/g, () => `'${version}'`)}` })
    this.emitFile({ type: 'asset', fileName: 'widget-lista.html', source: `${lista.trimEnd()}\n<!-- PLANNER-LISTA ${version} -->\n` })
    this.emitFile({ type: 'asset', fileName: 'widget-version.txt', source: version })
  },
}

export default defineConfig({
  base: './', // relativa: la misma versión sirve en /planner/ de GitHub Pages y en la raíz de otro sitio
  plugins: [
    react(),
    tailwindcss(),
    enUnSoloArchivo,
    widget,
    VitePWA({
      // La versión nueva se instala sola; Actualizacion.tsx decide cuándo recargar
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      workbox: { importScripts: ['recargar.js', 'avisos.js'], skipWaiting: true, clientsClaim: true, globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], globIgnores: ['widget.js', 'widget-lista.html', 'recargar.js', 'avisos.js', '**/*-{latin-ext,cyrillic,cyrillic-ext,vietnamese,extra}-wght*'] },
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
