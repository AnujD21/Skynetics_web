import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** Fetches the headline font right away. (Preloading the 3D code too would delay the text on slow connections.) */
const preloadFont = () => ({
  name: 'preload-font',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(_, { bundle }) {
      const font = Object.keys(bundle).find((f) => /archivo-latin-standard.*\.woff2$/.test(f))
      if (!font) throw new Error('preload-font: headline font not found')
      return [{ tag: 'link', attrs: { rel: 'preload', href: `./${font}`, as: 'font', type: 'font/woff2', crossorigin: true }, injectTo: 'head' }]
    },
  },
})

// Relative base: the same build works on GitHub Pages (/repo-name/) and Cloudflare Pages (/).
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), preloadFont()],
  build: { chunkSizeWarningLimit: 1200 },
})
