import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('error', (error, request) => {
            console.error(`[vite] API proxy failed for ${request.method} ${request.url?.split('?')[0]}: ${error.message}`)
          })
        },
      },
    },
  },
})
