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

## Backend finto (mock)

Finché il backend non è pronto, `src/environments/environment.ts` ha `useMockApi: true`:
utenti, brani (file MP3 compresi) e preferiti vengono salvati nel browser con **IndexedDB**,
quindi restano disponibili tra un accesso e l'altro. Al primo accesso la libreria è vuota.

Per collegare il backend vero basta impostare `useMockApi: false`.

> Il mock serve solo per lo sviluppo: le password sono hashate con SHA-256 lato browser,
> il backend reale dovrà usare bcrypt (come previsto nello schema del database).

## Contratto API previsto

Tutte le rotte sono sotto `/api`. Le rotte protette richiedono `Authorization: Bearer <token>`.
I campi possono arrivare in camelCase o snake_case (vedi `core/api/mappers.ts`).

| Metodo | Rotta                     | Body / risposta                                                             |
| ------ | ------------------------- | --------------------------------------------------------------------------- |
| POST   | `/api/auth/register`      | `{ username, email, password }` → `{ token, user }`                         |
| POST   | `/api/auth/login`         | `{ email, password }` → `{ token, user }`                                   |
| GET    | `/api/auth/me`            | → `user`                                                                    |
| GET    | `/api/songs`              | → `Song[]` dell'utente, con `liked: boolean`                                |
| POST   | `/api/songs`              | `multipart/form-data`: `file`, `title`, `artist`, `album?`, `genre?`, `durationSeconds?`, `cover?` → `Song` |
| DELETE | `/api/songs/:id`          | —                                                                           |
| PUT    | `/api/songs/:id/like`     | aggiunge ai preferiti                                                       |
| DELETE | `/api/songs/:id/like`     | rimuove dai preferiti                                                       |
| POST   | `/api/songs/:id/play`     | incrementa `play_count` / scrive `play_history`                             |
| GET    | `/api/songs/:id/stream`   | file `audio/mpeg`                                                           |

Errori: status HTTP + `{ "message": "testo leggibile" }` (mostrato all'utente). `401` → logout automatico.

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
