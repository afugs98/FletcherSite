import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import netlify from '@netlify/vite-plugin'

// The Netlify plugin runs the functions and a local copy of the pin storage during `npm run dev`.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'test' ? [] : [netlify({ edgeFunctions: { enabled: false }, database: { enabled: false } })])],
  server: { port: 5173, strictPort: true }, // the local Mapbox token only allows ports 5173 and 4173
  build: { chunkSizeWarningLimit: 2000 }, // mapbox-gl is large; it loads after the page is usable
}))
