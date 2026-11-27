const db = require('../config/db');
const HttpError = require('../utils/HttpError');
const { songSelect, toSongDto, parseId, optionalText } = require('../utils/songs');

// Playlist con l'elenco ordinato degli id dei brani e la durata totale
const PLAYLIST_SELECT = `
  SELECT p.id, p.name, p.description, p.is_public, p.created_at,
         COALESCE(ARRAY_AGG(ps.song_id ORDER BY ps.position) FILTER (WHERE ps.song_id IS NOT NULL), '{}') AS song_ids,
         COALESCE(SUM(s.duration_seconds), 0) AS duration_seconds
  FROM playlists p
  LEFT JOIN playlist_songs ps ON ps.playlist_id = p.id
  LEFT JOIN songs s ON s.id = ps.song_id
`;

function toPlaylistDto(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isPublic: row.is_public,
    songIds: row.song_ids,
    songCount: row.song_ids.length,
    durationSeconds: Number(row.duration_seconds),
    createdAt: row.created_at,
  };
}

function parseName(value) {
  const name = optionalText(value, 100);
  if (!name) throw new HttpError(400, 'Il nome della playlist è obbligatorio');
  return name;
}

// Restituisce la playlist solo se appartiene all'utente (altrimenti 404)
async function findOwnPlaylist(id, userId) {
  const { rows } = await db.query(
    `${PLAYLIST_SELECT} WHERE p.id = $1 AND p.user_id = $2 GROUP BY p.id`,
    [id, userId],
  );
  if (rows.length === 0) throw new HttpError(404, 'Playlist non trovata');
  return rows[0];
}

// GET /api/playlists
async function listPlaylists(req, res) {
  const { rows } = await db.query(
    `${PLAYLIST_SELECT} WHERE p.user_id = $1 GROUP BY p.id ORDER BY p.created_at, p.id`,
    [req.user.id],
  );
  res.json(rows.map(toPlaylistDto));
}

// GET /api/playlists/:id   playlist con i brani completi
async function getPlaylist(req, res) {
  const playlist = await findOwnPlaylist(parseId(req.params.id), req.user.id);
  const { rows } = await db.query(
    `${songSelect('$2')}
     JOIN playlist_songs ps ON ps.song_id = s.id AND ps.playlist_id = $1
     ORDER BY ps.position`,
    [playlist.id, req.user.id],
  );
  res.json({ ...toPlaylistDto(playlist), songs: rows.map(toSongDto) });
}

// POST /api/playlists   { name, description? }
async function createPlaylist(req, res) {
  const name = parseName(req.body?.name);
  const description = optionalText(req.body?.description, 300);

  const { rows } = await db.query(
    'INSERT INTO playlists (name, description, user_id) VALUES ($1, $2, $3) RETURNING id',
    [name, description, req.user.id],
  );
  res.status(201).json(toPlaylistDto(await findOwnPlaylist(rows[0].id, req.user.id)));
}

// PATCH /api/playlists/:id   { name?, description? }
async function updatePlaylist(req, res) {
  const playlist = await findOwnPlaylist(parseId(req.params.id), req.user.id);
  const body = req.body ?? {};

  const name = body.name !== undefined ? parseName(body.name) : playlist.name;
  const description = body.description !== undefined
    ? optionalText(body.description, 300)
    : playlist.description;

  await db.query('UPDATE playlists SET name = $1, description = $2 WHERE id = $3', [name, description, playlist.id]);
  res.json(toPlaylistDto(await findOwnPlaylist(playlist.id, req.user.id)));
}

// DELETE /api/playlists/:id   (i brani restano nella libreria)
async function deletePlaylist(req, res) {
  const playlist = await findOwnPlaylist(parseId(req.params.id), req.user.id);
  await db.query('DELETE FROM playlists WHERE id = $1', [playlist.id]);
  res.status(204).end();
}

// POST /api/playlists/:id/songs   { songId }   aggiunge in fondo
async function addSong(req, res) {
  const playlist = await findOwnPlaylist(parseId(req.params.id), req.user.id);
  const songId = parseId(req.body?.songId);

  const song = await db.query('SELECT 1 FROM songs WHERE id = $1 AND uploaded_by = $2', [songId, req.user.id]);
  if (song.rowCount === 0) throw new HttpError(404, 'Canzone non trovata');

  const { rowCount } = await db.query(
    `INSERT INTO playlist_songs (playlist_id, song_id, position)
     SELECT $1, $2, COALESCE(MAX(position), 0) + 1 FROM playlist_songs WHERE playlist_id = $1
     ON CONFLICT (playlist_id, song_id) DO NOTHING`,
    [playlist.id, songId],
  );
  if (rowCount === 0) throw new HttpError(409, 'Il brano è già in questa playlist');

  res.status(201).json(toPlaylistDto(await findOwnPlaylist(playlist.id, req.user.id)));
}

// DELETE /api/playlists/:id/songs/:songId
async function removeSong(req, res) {
  const playlist = await findOwnPlaylist(parseId(req.params.id), req.user.id);
  const songId = parseId(req.params.songId);

  await db.query('DELETE FROM playlist_songs WHERE playlist_id = $1 AND song_id = $2', [playlist.id, songId]);
  res.json(toPlaylistDto(await findOwnPlaylist(playlist.id, req.user.id)));
}

module.exports = {
  listPlaylists,
  getPlaylist,
  createPlaylist,
  updatePlaylist,
  deletePlaylist,
  addSong,
  removeSong,
};
