const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const config = require('../config/config');
const HttpError = require('../utils/HttpError');
const { UPLOAD_DIR } = require('../utils/paths');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  // Nome univoco: evita collisioni e caratteri strani nel nome originale
  filename: (req, file, cb) => {
    cb(null, `${req.user.id}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.mp3`);
  },
});

const ALLOWED_MIME = ['audio/mpeg', 'audio/mp3', 'audio/mpeg3', 'audio/x-mpeg-3'];

function fileFilter(req, file, cb) {
  const isMp3Ext = path.extname(file.originalname).toLowerCase() === '.mp3';
  if (!isMp3Ext || !ALLOWED_MIME.includes(file.mimetype)) {
    return cb(new HttpError(400, 'Sono accettati solo file .mp3'));
  }
  cb(null, true);
}

// Campo del form multipart: "file"
const uploadMp3 = multer({
  storage,
  fileFilter,
  limits: { fileSize: config.upload.maxFileSizeBytes, files: 1 },
}).single('file');

module.exports = uploadMp3;
