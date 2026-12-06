import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    // Listen on all interfaces (incl. Tailscale) so the dev server is
    // reachable from other devices on the tailnet, not just localhost.
    host: true,
    port: 5173,
    // Allow the request Host when reached over Tailscale (MagicDNS / `tailscale
    // serve`), otherwise Vite blocks it as a disallowed host.
    allowedHosts: ['.ts.net'],
    // The dev server is reachable from other devices: never serve local
    // credential/session state (Vite's defaults only deny .env*, certs and .git).
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/.claude/**', '**/.vercel/**'],
    },
    proxy: {
      // Proxy API calls to the remote backend server-side so the browser
      // only ever talks same-origin (no CORS). changeOrigin rewrites the
      // Host header so the upstream accepts the forwarded request.
      // To use the local Docker backend instead, set target to
      // 'http://localhost:4000'.
      '/api': {
        target: 'https://koto-backend-production.up.railway.app',
        changeOrigin: true,
        secure: true,
      },
    },
  },
  // `vite preview` serves the production build (few bundled files) — loads fine
  // over a relayed Tailscale connection, unlike the chatty dev server.
  preview: {
    host: true,
    port: 4173,
    allowedHosts: ['.ts.net'],
    proxy: {
      '/api': {
        target: 'https://koto-backend-production.up.railway.app',
        changeOrigin: true,
        secure: true,
      },
    },
  },
})
