const path = require('path');
const config = require('../config/config');

// Cartella radice del backend (quella che contiene package.json)
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const UPLOAD_DIR = path.resolve(ROOT_DIR, config.upload.dir);

// Converte il percorso salvato nel DB (relativo, es. "uploads/songs/x.mp3") in assoluto
function toAbsolute(relativePath) {
  return path.resolve(ROOT_DIR, relativePath);
}

// Converte un percorso assoluto in relativo alla radice, con "/" anche su Windows
function toRelative(absolutePath) {
  return path.relative(ROOT_DIR, absolutePath).split(path.sep).join('/');
}

module.exports = { ROOT_DIR, UPLOAD_DIR, toAbsolute, toRelative };
