const HttpError = require('./HttpError');

/**
 * SELECT comune per le canzoni, con il flag "liked" dell'utente loggato.
 * userParam è il segnaposto del parametro con l'id utente (es. "$1").
 */
function songSelect(userParam) {
  return `
    SELECT s.id, s.title, s.artist, s.album, s.genre, s.duration_seconds, s.file_name,
           s.file_size_bytes, s.mime_type, s.cover_url, s.play_count, s.created_at,
           s.uploaded_by, u.username AS uploaded_by_username,
           (f.user_id IS NOT NULL) AS liked
    FROM songs s
    JOIN users u ON u.id = s.uploaded_by
    LEFT JOIN favorites f ON f.song_id = s.id AND f.user_id = ${userParam}
  `;
}

function toSongDto(row) {
  return {
    id: row.id,
    title: row.title,
    artist: row.artist,
    album: row.album,
    genre: row.genre,
    durationSeconds: row.duration_seconds,
    fileName: row.file_name,
    fileSizeBytes: Number(row.file_size_bytes),
    mimeType: row.mime_type,
    coverUrl: row.cover_url,
    playCount: row.play_count,
    liked: Boolean(row.liked),
    createdAt: row.created_at,
    uploadedBy: { id: row.uploaded_by, username: row.uploaded_by_username },
    streamUrl: `/api/songs/${row.id}/stream`,
  };
}

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'ID non valido');
  return id;
}

function optionalText(value, max) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  if (!text) return null;
  if (text.length > max) throw new HttpError(400, `Testo troppo lungo (max ${max} caratteri)`);
  return text;
}

module.exports = { songSelect, toSongDto, parseId, optionalText };
