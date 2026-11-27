/**
 * Configurazione dell'app.
 *
 * - `apiUrl`: prefisso di tutte le chiamate REST. In Docker nginx inoltra `/api` al backend,
 *   in sviluppo locale lo fa il proxy di `ng serve` (vedi proxy.conf.mjs).
 * - `useMockApi`: `true` usa un backend finto nel browser (IndexedDB), utile per lavorare
 *   sul frontend senza avviare backend e database. Con `false` si usa il backend vero.
 * - `features.favorites`: il backend non espone ancora le rotte dei preferiti
 *   (`PUT/DELETE /api/songs/:id/like`); quando ci saranno basta impostarlo a `true`.
 */
export const environment = {
  apiUrl: '/api',
  useMockApi: false,
  features: {
    favorites: false,
  },
};
