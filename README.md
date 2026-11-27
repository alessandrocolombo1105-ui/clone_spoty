# clone_spoty

Web app per caricare i propri brani MP3 e ascoltarli ovunque: registrazione, login,
libreria personale e player.

| Parte      | Tecnologia                      | Cartella    |
| ---------- | ------------------------------- | ----------- |
| Frontend   | Angular 22 servito da nginx     | `frontend/` |
| Backend    | Node.js + Express 5, JWT        | `backend/`  |
| Database   | PostgreSQL 16                   | `backend/db/init.sql` |

## Avvio con Docker (tutto insieme)

Serve solo Docker.

```bash
cp .env.example .env          # poi imposta DB_PASSWORD e JWT_SECRET con valori casuali
docker compose up -d --build
```

L'app è su **http://localhost** (o sulla porta `HTTP_PORT` del file `.env`).

Un solo comando avvia, nell'ordine, database → backend → frontend: ogni servizio parte
quando quello prima è pronto (healthcheck).

```
browser ──► frontend (nginx :80) ──► /api ──► backend (:3000) ──► db (PostgreSQL)
            app Angular                        uploads MP3 su volume
```

- Dall'esterno è aperta solo la porta del frontend; backend e database sono raggiungibili
  solo dalla rete interna di Docker.
- I dati restano nei volumi `db_data` (database) e `songs_data` (file MP3) anche dopo
  `docker compose down` o un riavvio del server.
- `backend/db/init.sql` crea tabelle e dati di prova **solo al primo avvio** (volume vuoto).

Comandi utili:

```bash
docker compose ps                 # stato dei servizi
docker compose logs -f backend    # log del backend
docker compose down               # ferma tutto (i dati restano)
docker compose down -v            # ferma tutto e CANCELLA database e MP3
```

## Online su un server

1. Installa Docker sul server e copia il progetto (es. `git clone`).
2. Crea `.env` da `.env.example` con password e `JWT_SECRET` nuovi e `APP_URL` con il tuo dominio.
3. `docker compose up -d --build`.
4. Punta il record DNS del dominio all'IP del server: l'app risponde sulla porta 80.

Per avere `https://` serve un certificato TLS davanti a nginx (es. il proxy del provider cloud
oppure un reverse proxy come Caddy con Let's Encrypt).

## Sviluppo delle singole parti

Ogni cartella ha ancora il suo README e il suo `docker-compose.yml` per lavorare solo su
quella parte: vedi [frontend/README.md](frontend/README.md) e [backend/README.md](backend/README.md).
