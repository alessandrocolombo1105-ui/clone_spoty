const fs = require('fs');
const db = require('../config/db');
const HttpError = require('../utils/HttpError');
const { toAbsolute, toRelative } = require('../utils/paths');

const SONG_COLUMNS = `
  s.id, s.title, s.artist, s.album, s.genre, s.duration_seconds, s.file_name,
  s.file_size_bytes, s.mime_type, s.cover_url, s.play_count, s.created_at,
  s.uploaded_by, u.username AS uploaded_by_username
`;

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

// Controlla i primi byte: un vero mp3 inizia con "ID3" (tag) o con un frame sync MPEG (0xFFEx)
function looksLikeMp3(absolutePath) {
  const fd = fs.openSync(absolutePath, 'r');
  try {
    const buf = Buffer.alloc(3);
    fs.readSync(fd, buf, 0, 3, 0);
    const isId3 = buf.toString('latin1') === 'ID3';
    const isFrameSync = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
    return isId3 || isFrameSync;
  } finally {
    fs.closeSync(fd);
  }
}

function removeFile(absolutePath) {
  fs.promises.unlink(absolutePath).catch(() => {});
}

// GET /api/songs?search=&mine=true&limit=&offset=
async function listSongs(req, res) {
  const params = [];
  const where = [];

  if (req.query.search) {
    params.push(`%${String(req.query.search).trim()}%`);
    where.push(`(s.title ILIKE $${params.length} OR s.artist ILIKE $${params.length} OR s.album ILIKE $${params.length})`);
  }
  if (req.query.mine === 'true') {
    params.push(req.user.id);
    where.push(`s.uploaded_by = $${params.length}`);
  }

  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
  const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
  params.push(limit, offset);

  const { rows } = await db.query(
    `SELECT ${SONG_COLUMNS}
     FROM songs s JOIN users u ON u.id = s.uploaded_by
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY s.created_at DESC, s.id DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );

  res.json(rows.map(toSongDto));
}

// GET /api/songs/:id
async function getSong(req, res) {
  const id = parseId(req.params.id);
  const { rows } = await db.query(
    `SELECT ${SONG_COLUMNS} FROM songs s JOIN users u ON u.id = s.uploaded_by WHERE s.id = $1`,
    [id],
  );
  if (rows.length === 0) throw new HttpError(404, 'Canzone non trovata');
  res.json(toSongDto(rows[0]));
}

// POST /api/songs   multipart/form-data: file (.mp3), title, artist, album?, genre?, durationSeconds?
async function uploadSong(req, res) {
  if (!req.file) throw new HttpError(400, 'Nessun file caricato (campo "file")');

  const absolutePath = req.file.path;
  try {
    if (!looksLikeMp3(absolutePath)) throw new HttpError(400, 'Il file non è un mp3 valido');

    const title = optionalText(req.body.title, 200)
      ?? req.file.originalname.replace(/\.mp3$/i, '').slice(0, 200);
    const artist = optionalText(req.body.artist, 200) ?? 'Sconosciuto';
    const album = optionalText(req.body.album, 200);
    const genre = optionalText(req.body.genre, 50);

    let durationSeconds = null;
    if (req.body.durationSeconds) {
      durationSeconds = Math.round(Number(req.body.durationSeconds));
      if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
        throw new HttpError(400, 'durationSeconds non valido');
      }
    }

    const { rows } = await db.query(
      `INSERT INTO songs (title, artist, album, genre, duration_seconds, file_name, file_path, file_size_bytes, mime_type, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'audio/mpeg', $9)
       RETURNING id`,
      [title, artist, album, genre, durationSeconds, req.file.originalname.slice(0, 255),
        toRelative(absolutePath), req.file.size, req.user.id],
    );

    const song = await db.query(
      `SELECT ${SONG_COLUMNS} FROM songs s JOIN users u ON u.id = s.uploaded_by WHERE s.id = $1`,
      [rows[0].id],
    );
    res.status(201).json(toSongDto(song.rows[0]));
  } catch (err) {
    // Se qualcosa va storto non lasciamo file orfani su disco
    removeFile(absolutePath);
    throw err;
  }
}

// GET /api/songs/:id/stream   supporta l'header Range (seek nel player)
async function streamSong(req, res) {
  const id = parseId(req.params.id);
  const { rows } = await db.query('SELECT file_path, mime_type FROM songs WHERE id = $1', [id]);
  if (rows.length === 0) throw new HttpError(404, 'Canzone non trovata');

  const absolutePath = toAbsolute(rows[0].file_path);
  let stat;
  try {
    stat = await fs.promises.stat(absolutePath);
  } catch {
    throw new HttpError(404, 'File audio non presente sul server');
  }

  const fileSize = stat.size;
  const range = req.headers.range;
  let start = 0;
  let end = fileSize - 1;

  res.setHeader('Content-Type', rows[0].mime_type);
  res.setHeader('Accept-Ranges', 'bytes');

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (match[1] === '' && match[2] === '')) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      return res.status(416).end();
    }
    if (match[1] === '') {
      // "bytes=-500" = ultimi 500 byte
      start = Math.max(fileSize - Number(match[2]), 0);
    } else {
      start = Number(match[1]);
      if (match[2] !== '') end = Math.min(Number(match[2]), fileSize - 1);
    }
    if (start > end || start >= fileSize) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      return res.status(416).end();
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
  } else {
    res.status(200);
  }

  res.setHeader('Content-Length', end - start + 1);

  // Conta un ascolto solo quando si parte dall'inizio del file
  if (start === 0) {
    db.query('UPDATE songs SET play_count = play_count + 1 WHERE id = $1', [id])
      .then(() => db.query('INSERT INTO play_history (user_id, song_id) VALUES ($1, $2)', [req.user.id, id]))
      .catch((err) => console.error('Errore aggiornamento ascolti:', err.message));
  }

  const stream = fs.createReadStream(absolutePath, { start, end });
  stream.on('error', (err) => {
    console.error('Errore lettura file audio:', err.message);
    res.destroy(err);
  });
  stream.pipe(res);
}

// DELETE /api/songs/:id   solo chi l'ha caricata
async function deleteSong(req, res) {
  const id = parseId(req.params.id);
  const { rows } = await db.query('SELECT uploaded_by, file_path FROM songs WHERE id = $1', [id]);
  if (rows.length === 0) throw new HttpError(404, 'Canzone non trovata');
  if (rows[0].uploaded_by !== req.user.id) {
    throw new HttpError(403, 'Puoi eliminare solo le canzoni che hai caricato');
  }

  await db.query('DELETE FROM songs WHERE id = $1', [id]);
  removeFile(toAbsolute(rows[0].file_path));
  res.status(204).end();
}

module.exports = { listSongs, getSong, uploadSong, streamSong, deleteSong };
