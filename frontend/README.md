# clone_spoty · Frontend

Web app Angular per caricare i propri brani MP3 e ascoltarli: registrazione, login, libreria personale,
preferiti, player con coda/shuffle/repeat e tema chiaro/scuro.

## Stack

- **Angular 22** (standalone components, signals, zoneless)
- SCSS con design token (`src/styles/_tokens.scss`) per tema chiaro e scuro
- **Docker**: build multi-stage Node → nginx, con proxy `/api` verso il backend

## Avvio

### Con Docker (consigliato)

```bash
docker compose up -d --build        # build di produzione → http://localhost:8080
docker compose --profile dev up frontend-dev   # sviluppo con hot reload → http://localhost:4200
```

`BACKEND_URL` (default `http://backend:3000`) indica a nginx dove inoltrare le chiamate `/api/*`.

### Senza Docker

```bash
npm install
npm start          # http://localhost:4200 (proxy /api → http://localhost:3000)
npm test           # unit test (Vitest)
npm run build
```

## Backend

Di default il frontend usa il backend vero (`../backend`): in sviluppo `npm start` inoltra `/api`
a `http://localhost:3000`, in Docker lo fa nginx.

Per lavorare solo sull'interfaccia senza avviare backend e database, in
`src/environments/environment.ts` si può mettere `useMockApi: true`: utenti e brani vengono
salvati nel browser con IndexedDB (le password sono hashate con SHA-256 solo per il mock).

## Rotte del backend usate dal frontend

Tutte sotto `/api`; quelle protette richiedono `Authorization: Bearer <token>`.

| Metodo | Rotta                          | Uso nel frontend                                                    |
| ------ | ------------------------------ | ------------------------------------------------------------------- |
| POST   | `/api/auth/register`           | registrazione → `{ token, user }`                                   |
| POST   | `/api/auth/login`              | login con email **o** username → `{ token, user }`                  |
| GET    | `/api/songs?mine=true`         | libreria dell'utente (paginata con `limit`/`offset`, max 100)      |
| POST   | `/api/songs`                   | upload `multipart/form-data`: `file`, `title`, `artist`, `album?`, `genre?`, `durationSeconds?` (max 20 MB) |
| DELETE | `/api/songs/:id`               | eliminazione (solo i propri brani)                                  |
| GET    | `/api/songs/:id/stream?token=` | riproduzione diretta con supporto Range; conta anche l'ascolto      |
| PUT/DELETE | `/api/songs/:id/like`      | cuore: aggiunge / toglie dai preferiti                              |
| GET    | `/api/playlists`               | playlist nella sidebar (con `songIds` in ordine)                    |
| POST   | `/api/playlists`               | nuova playlist `{ name, description? }`                             |
| PATCH  | `/api/playlists/:id`           | modifica nome e descrizione                                         |
| DELETE | `/api/playlists/:id`           | elimina la playlist                                                 |
| POST   | `/api/playlists/:id/songs`     | aggiunge un brano `{ songId }`                                      |
| DELETE | `/api/playlists/:id/songs/:songId` | toglie un brano dalla playlist                                  |

Errori: status HTTP + `{ "error": "testo leggibile" }`, mostrato all'utente. `401` → logout automatico.

### Preferiti e playlist

- Il cuore accanto a ogni brano (e nel player) lo aggiunge ai **Preferiti** (`/liked`).
- Le **playlist** sono nella sidebar: `+` per crearne una, clic per aprirla (`/playlist/:id`).
  Dalla pagina della playlist si può rinominarla, eliminarla e togliere brani.
- Il pulsante *Aggiungi a playlist* accanto a ogni brano apre un menu con le playlist esistenti
  e la voce *Nuova playlist*.
- Le playlist salvano solo gli id dei brani: titolo, cuore ecc. vengono dalla libreria, quindi
  restano sempre allineati, e un brano eliminato sparisce anche dalle playlist.

## Struttura

```
src/app
├── core            # modelli, API (http + mock), auth, player, libreria, utility
├── shared          # icone, copertine, toggle tema, toast, dialog di conferma
└── features
    ├── auth        # login, registrazione, layout comune
    ├── shell       # sidebar, topbar, drag & drop
    ├── library     # libreria, preferiti, lista brani
    ├── player      # barra di riproduzione
    └── upload      # finestra di caricamento MP3 (legge i tag ID3)
```
