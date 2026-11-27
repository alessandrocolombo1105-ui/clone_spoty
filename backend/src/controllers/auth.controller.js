const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const config = require('../config/config');
const HttpError = require('../utils/HttpError');

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const USERNAME_REGEX = /^[A-Za-z0-9_.]{3,50}$/;

function signToken(user) {
  return jwt.sign({ sub: user.id, username: user.username }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
}

function publicUser(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at,
  };
}

// POST /api/auth/register   { username, email, password }
async function register(req, res) {
  const username = String(req.body?.username ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (!USERNAME_REGEX.test(username)) {
    throw new HttpError(400, 'Username non valido (3-50 caratteri: lettere, numeri, _ e .)');
  }
  if (!EMAIL_REGEX.test(email)) throw new HttpError(400, 'Email non valida');
  if (password.length < 8) throw new HttpError(400, 'La password deve avere almeno 8 caratteri');

  const existing = await db.query(
    'SELECT username, email FROM users WHERE LOWER(username) = LOWER($1) OR email = $2',
    [username, email],
  );
  if (existing.rowCount > 0) {
    const taken = existing.rows[0].email === email ? 'Email' : 'Username';
    throw new HttpError(409, `${taken} già registrato`);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const { rows } = await db.query(
    `INSERT INTO users (username, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, username, email, avatar_url, created_at`,
    [username, email, passwordHash],
  );

  const user = rows[0];
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}

// POST /api/auth/login   { email, password }   (email oppure username)
async function login(req, res) {
  const identifier = String(req.body?.email ?? req.body?.username ?? '').trim();
  const password = String(req.body?.password ?? '');

  if (!identifier || !password) throw new HttpError(400, 'Email e password sono obbligatorie');

  const { rows } = await db.query(
    `SELECT id, username, email, password_hash, avatar_url, created_at
     FROM users
     WHERE email = LOWER($1) OR LOWER(username) = LOWER($1)`,
    [identifier],
  );

  const user = rows[0];
  // Stesso messaggio per utente inesistente e password errata (non rivela quali email esistono)
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new HttpError(401, 'Credenziali non valide');
  }

  res.json({ token: signToken(user), user: publicUser(user) });
}

// GET /api/auth/me   (richiede token)
async function me(req, res) {
  const { rows } = await db.query(
    'SELECT id, username, email, avatar_url, created_at FROM users WHERE id = $1',
    [req.user.id],
  );
  if (rows.length === 0) throw new HttpError(404, 'Utente non trovato');
  res.json(publicUser(rows[0]));
}

module.exports = { register, login, me };
