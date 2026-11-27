// Proxy di `ng serve`: le chiamate a /api vanno al backend (default localhost:3000).
// Con Docker (profilo dev) BACKEND_URL punta al servizio backend.
export default {
  '/api': {
    target: process.env.BACKEND_URL ?? 'http://localhost:3000',
    secure: false,
    changeOrigin: true,
  },
};
