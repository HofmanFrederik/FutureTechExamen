// Gemeenschappelijke Vite-instellingen voor alle frontend-workspaces.
// /ws wordt doorgestuurd naar de Python-server, zodat ook de gsm via hetzelfde adres werkt.
export const SERVER = process.env.SERVER_URL ?? 'http://localhost:8000';

export const viteConfig = (port) => ({
  server: {
    port,
    strictPort: true,
    host: true,
    proxy: {
      '/ws': { target: SERVER.replace(/^http/, 'ws'), ws: true },
      '/api': { target: SERVER },
    },
  },
});
