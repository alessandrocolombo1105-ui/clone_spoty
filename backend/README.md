# Clone Spoty – Backend

Node.js (Express 5) + PostgreSQL. Gestisce login/registrazione con JWT, upload di file `.mp3` e streaming audio.

## Avvio con Docker

```bash
cp .env.example .env      # poi imposta JWT_SECRET
docker compose up --build
```

- API: http://localhost:3000/api
- PostgreSQL: localhost:5432, database `clone_spoty`

`db/init.sql` (tabelle + dati di prova) viene eseguito **solo al primo avvio**.
Per ricreare il database da zero: `docker compose down -v` (cancella anche gli mp3 caricati) e poi `docker compose up --build`.

## Avvio senza Docker (sviluppo)

Serve un PostgreSQL locale con il database `clone_spoty` già creato e popolato con `db/init.sql`.

```bash
npm install
npm run dev               # riavvio automatico a ogni modifica
```

## Utenti di prova

`mario_rossi`, `giulia_bianchi`, `luca_verdi`, `test_user` (email `...@example.com`), password `Password123!`.
I file mp3 dei dati di prova non esistono: il loro stream risponde 404 finché non carichi canzoni vere.

## API

Tutte le rotte tranne register/login/health richiedono `Authorization: Bearer <token>`.

| Metodo | Rotta | Descrizione |
|---|---|---|
| GET | `/api/health` | Stato del server e del DB |
| POST | `/api/auth/register` | `{ username, email, password }` → `{ token, user }` |
| POST | `/api/auth/login` | `{ email, password }` (va bene anche lo username) → `{ token, user }` |
| GET | `/api/auth/me` | Utente loggato |
| GET | `/api/songs` | Elenco canzoni. Query: `search`, `mine=true`, `limit`, `offset` |
| GET | `/api/songs/:id` | Dettaglio canzone |
| POST | `/api/songs` | Upload `multipart/form-data`: `file` (.mp3, obbligatorio), `title`, `artist`, `album`, `genre`, `durationSeconds` |
| GET | `/api/songs/:id/stream` | Audio con supporto `Range`. Accetta anche `?token=<jwt>` |
| DELETE | `/api/songs/:id` | Elimina la canzone (solo chi l'ha caricata) |

### Uso dal frontend Angular

```html
<audio [src]="'http://localhost:3000/api/songs/' + song.id + '/stream?token=' + token" controls></audio>
```

Il tag `<audio>` non può inviare l'header `Authorization`, per questo lo stream accetta il token nella query string.
