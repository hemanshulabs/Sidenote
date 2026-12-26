import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  worker: { format: 'es' },
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  clearScreen: false,
  server: {
    host: '127.0.0.1',
    port: 1420,
    strictPort: true,
    fs: {
      deny: [
        '.env', '.env.*', '*.{crt,pem,key,pfx,p12}', '**/.git/**',
        '**/*.md', '**/assets/refrence-image/**', '**/src-tauri/**',
        '**/{private,secrets,.secrets,recordings,transcripts,sessions,logs}/**',
      ],
    },
    watch: { ignored: ['**/src-tauri/**', '**/assets/refrence-image/**'] },
  },
})
