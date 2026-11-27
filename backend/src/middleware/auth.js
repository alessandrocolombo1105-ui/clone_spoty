const jwt = require('jsonwebtoken');
const config = require('../config/config');
const HttpError = require('../utils/HttpError');

/**
 * Verifica il JWT e mette l'utente in req.user.
 * Il token arriva nell'header "Authorization: Bearer <token>".
 * Solo per le rotte con allowQueryToken (lo stream audio) è accettato anche "?token=<token>",
 * perché il tag <audio src="..."> del browser non può inviare header.
 */
function authenticate({ allowQueryToken = false } = {}) {
  return (req, res, next) => {
    let token = null;

    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      token = header.slice(7);
    } else if (allowQueryToken && typeof req.query.token === 'string') {
      token = req.query.token;
    }

    if (!token) return next(new HttpError(401, 'Token mancante'));

    try {
      const payload = jwt.verify(token, config.jwt.secret);
      req.user = { id: payload.sub, username: payload.username };
      next();
    } catch {
      next(new HttpError(401, 'Token non valido o scaduto'));
    }
  };
}

module.exports = authenticate;
