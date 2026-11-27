import { MAX_UPLOAD_MB } from '../config';

export interface SongMetadata {
  title: string;
  artist: string;
  album: string;
  genre: string;
  durationSeconds: number | null;
  cover: Blob | null;
}

const MP3_TYPES = ['', 'audio/mpeg', 'audio/mp3', 'audio/mpeg3', 'audio/x-mpeg-3'];

/** null se il file è valido, altrimenti il motivo dello scarto. */
export function validateMp3(file: File): string | null {
  if (!file.name.toLowerCase().endsWith('.mp3') || !MP3_TYPES.includes(file.type)) {
    return 'non è un file MP3';
  }
  if (file.size === 0) return 'il file è vuoto';
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `supera il limite di ${MAX_UPLOAD_MB} MB`;
  return null;
}

/** Precompila i campi leggendo i tag ID3, la durata e, in mancanza, il nome del file. */
export async function readSongMetadata(file: File): Promise<SongMetadata> {
  const [tags, durationSeconds] = await Promise.all([readId3(file), readDuration(file)]);
  const fromName = parseFileName(file.name);
  return {
    title: (tags.title || fromName.title).slice(0, 200),
    artist: (tags.artist || fromName.artist).slice(0, 200),
    album: (tags.album ?? '').slice(0, 200),
    genre: (tags.genre ?? '').slice(0, 50),
    durationSeconds,
    cover: tags.cover ?? null,
  };
}

/** "Neon Waves - Midnight Drive.mp3" -> { artist: "Neon Waves", title: "Midnight Drive" } */
export function parseFileName(fileName: string): { title: string; artist: string } {
  const base = fileName
    .replace(/\.mp3$/i, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const separator = base.indexOf(' - ');
  if (separator > 0) {
    return { artist: base.slice(0, separator).trim(), title: base.slice(separator + 3).trim() };
  }
  return { title: base, artist: '' };
}

export function readDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';
    const finish = (value: number | null) => {
      clearTimeout(timeout);
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
      resolve(value);
    };
    const timeout = setTimeout(() => finish(null), 8000);
    audio.addEventListener(
      'loadedmetadata',
      () => finish(Number.isFinite(audio.duration) && audio.duration > 0 ? Math.max(1, Math.round(audio.duration)) : null),
      { once: true },
    );
    audio.addEventListener('error', () => finish(null), { once: true });
    audio.src = url;
  });
}

// ---------------------------------------------------------------------------
// Lettore minimale di tag ID3v2 (v2.2, v2.3, v2.4): titolo, artista, album, genere, copertina.
// ---------------------------------------------------------------------------

interface Id3Tags {
  title?: string;
  artist?: string;
  album?: string;
  genre?: string;
  cover?: Blob;
}

export async function readId3(file: File): Promise<Id3Tags> {
  try {
    const header = new Uint8Array(await file.slice(0, 10).arrayBuffer());
    if (header.length < 10 || header[0] !== 0x49 || header[1] !== 0x44 || header[2] !== 0x33) return {};
    const version = header[3];
    if (version < 2 || version > 4) return {};

    const data = new Uint8Array(await file.slice(10, 10 + syncsafe(header, 6)).arrayBuffer());
    let offset = 0;
    if (version >= 3 && header[5] & 0x40) {
      offset += version === 4 ? syncsafe(data, 0) : be32(data, 0) + 4;
    }

    const idLength = version === 2 ? 3 : 4;
    const headerLength = version === 2 ? 6 : 10;
    const tags: Id3Tags = {};

    while (offset + headerLength <= data.length) {
      const id = String.fromCharCode(...data.subarray(offset, offset + idLength));
      if (!/^[A-Z0-9]+$/.test(id)) break;
      const size =
        version === 2 ? be24(data, offset + 3) : version === 4 ? syncsafe(data, offset + 4) : be32(data, offset + 4);
      if (size <= 0 || offset + headerLength + size > data.length) break;
      const frame = data.subarray(offset + headerLength, offset + headerLength + size);

      switch (id) {
        case 'TIT2':
        case 'TT2':
          tags.title = decodeTextFrame(frame);
          break;
        case 'TPE1':
        case 'TP1':
          tags.artist = decodeTextFrame(frame);
          break;
        case 'TALB':
        case 'TAL':
          tags.album = decodeTextFrame(frame);
          break;
        case 'TCON':
        case 'TCO':
          tags.genre = cleanGenre(decodeTextFrame(frame));
          break;
        case 'APIC':
          tags.cover ??= decodePicture(frame, false);
          break;
        case 'PIC':
          tags.cover ??= decodePicture(frame, true);
          break;
      }
      offset += headerLength + size;
    }
    return tags;
  } catch {
    return {};
  }
}

function syncsafe(b: Uint8Array, i: number): number {
  return ((b[i] & 0x7f) << 21) | ((b[i + 1] & 0x7f) << 14) | ((b[i + 2] & 0x7f) << 7) | (b[i + 3] & 0x7f);
}

function be32(b: Uint8Array, i: number): number {
  return ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
}

function be24(b: Uint8Array, i: number): number {
  return (b[i] << 16) | (b[i + 1] << 8) | b[i + 2];
}

function decodeString(bytes: Uint8Array, encoding: number): string {
  let label = 'iso-8859-1';
  let body = bytes;
  if (encoding === 1) {
    if (body[0] === 0xfe && body[1] === 0xff) {
      label = 'utf-16be';
      body = body.subarray(2);
    } else {
      label = 'utf-16le';
      if (body[0] === 0xff && body[1] === 0xfe) body = body.subarray(2);
    }
  } else if (encoding === 2) {
    label = 'utf-16be';
  } else if (encoding === 3) {
    label = 'utf-8';
  }
  return new TextDecoder(label).decode(body).split('\u0000')[0].trim();
}

function decodeTextFrame(frame: Uint8Array): string {
  return decodeString(frame.subarray(1), frame[0]);
}

function cleanGenre(genre: string): string {
  const cleaned = genre.replace(/^\(\d+\)/, '').trim();
  return /^\d+$/.test(cleaned) ? '' : cleaned;
}

function skipTerminated(b: Uint8Array, start: number, encoding: number): number {
  if (encoding === 1 || encoding === 2) {
    for (let j = start; j + 1 < b.length; j += 2) if (b[j] === 0 && b[j + 1] === 0) return j + 2;
    return b.length;
  }
  const j = b.indexOf(0, start);
  return j < 0 ? b.length : j + 1;
}

function decodePicture(frame: Uint8Array, legacy: boolean): Blob | undefined {
  const encoding = frame[0];
  let i = 1;
  let mime: string;
  if (legacy) {
    const format = String.fromCharCode(...frame.subarray(1, 4)).toLowerCase();
    mime = format === 'png' ? 'image/png' : 'image/jpeg';
    i = 4;
  } else {
    const end = frame.indexOf(0, 1);
    if (end < 0) return undefined;
    mime = String.fromCharCode(...frame.subarray(1, end)).toLowerCase() || 'image/jpeg';
    if (!mime.includes('/')) mime = `image/${mime === 'jpg' ? 'jpeg' : mime}`;
    i = end + 1;
  }
  i += 1; // tipo di immagine (copertina, retro, ...)
  i = skipTerminated(frame, i, encoding); // descrizione
  if (i >= frame.length) return undefined;
  return new Blob([frame.slice(i)], { type: mime });
}
