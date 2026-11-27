/**
 * Configurazione dell'app.
 *
 * - `apiUrl`: prefisso di tutte le chiamate REST. In Docker nginx inoltra `/api` al backend,
 *   in sviluppo locale lo fa il proxy di `ng serve` (vedi proxy.conf.mjs).
 * - `useMockApi`: `true` usa un backend finto nel browser (IndexedDB), utile per lavorare
 *   sul frontend senza avviare backend e database. Con `false` si usa il backend vero.
 */
export const environment = {
  apiUrl: '/api',
  useMockApi: false,
};
