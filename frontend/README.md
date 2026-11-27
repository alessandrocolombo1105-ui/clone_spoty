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

Errori: status HTTP + `{ "error": "testo leggibile" }`, mostrato all'utente. `401` → logout automatico.

### Preferiti

Il database ha la tabella `favorites` ma il backend non espone ancora le rotte, quindi cuori e
pagina Preferiti sono nascosti. Quando il backend avrà `PUT/DELETE /api/songs/:id/like` e il campo
`liked` nei brani, basta impostare `features.favorites: true` in `environment.ts`.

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
