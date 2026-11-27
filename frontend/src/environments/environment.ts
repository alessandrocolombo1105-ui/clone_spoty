/**
 * Configurazione dell'app.
 *
 * - `apiUrl`: prefisso di tutte le chiamate REST. In Docker nginx inoltra `/api` al backend,
 *   in sviluppo locale lo fa il proxy di `ng serve` (vedi proxy.conf.mjs).
 * - `useMockApi`: finché il backend non è pronto, `true` usa un backend finto nel browser
 *   (IndexedDB): utenti, brani e preferiti restano salvati tra una sessione e l'altra.
 *   Quando il backend è disponibile basta impostarlo a `false`.
 */
export const environment = {
  apiUrl: '/api',
  useMockApi: true,
};
