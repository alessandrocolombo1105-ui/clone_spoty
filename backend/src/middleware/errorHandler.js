const multer = require('multer');
const config = require('../config/config');

function notFound(req, res) {
  res.status(404).json({ error: `Rotta non trovata: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message || 'Errore interno del server';

  if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE'
      ? `File troppo grande (max ${config.upload.maxFileSizeBytes / 1024 / 1024} MB)`
      : `Errore upload: ${err.message}`;
  }

  // Violazione di vincolo UNIQUE in PostgreSQL
  if (err.code === '23505') {
    status = 409;
    message = 'Elemento già esistente';
  }
  // Violazione di vincolo CHECK in PostgreSQL
  if (err.code === '23514') {
    status = 400;
    message = 'Dati non validi';
  }

  if (status >= 500) {
    console.error(err);
    if (config.env === 'production') message = 'Errore interno del server';
  }

  res.status(status).json({ error: message });
}

module.exports = { notFound, errorHandler };
