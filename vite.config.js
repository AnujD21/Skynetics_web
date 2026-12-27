import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** Lets the browser fetch the 3D code and the headline font right away, instead of after the main script has run. */
const preloads = () => ({
  name: 'preloads',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(_, { bundle }) {
      const files = Object.values(bundle)
      const stage = files.find((f) => f.type === 'chunk' && f.name === 'Stage')
      const font = files.find((f) => /archivo-latin-standard.*\.woff2$/.test(f.fileName))
      if (!stage || !font) throw new Error('preloads: Stage chunk or headline font not found')
      return [
        { tag: 'link', attrs: { rel: 'preload', href: `./${font.fileName}`, as: 'font', type: 'font/woff2', crossorigin: true }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'modulepreload', href: `./${stage.fileName}`, crossorigin: true }, injectTo: 'head' },
      ]
    },
  },
})

// Relative base: the same build works on GitHub Pages (/repo-name/) and Cloudflare Pages (/).
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), preloads()],
  build: { chunkSizeWarningLimit: 1200 },
})
