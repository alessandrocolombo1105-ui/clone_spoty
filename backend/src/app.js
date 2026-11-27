const express = require('express');
const cors = require('cors');
const config = require('./config/config');
const db = require('./config/db');
const authRoutes = require('./routes/auth.routes');
const songRoutes = require('./routes/songs.routes');
const playlistRoutes = require('./routes/playlists.routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(cors({
  origin: config.corsOrigin.split(',').map((o) => o.trim()),
  exposedHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length'],
}));
app.use(express.json({ limit: '1mb' }));

// Health check (usato anche da Docker)
app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', db: 'ok' });
  } catch {
    res.status(503).json({ status: 'error', db: 'unreachable' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/songs', songRoutes);
app.use('/api/playlists', playlistRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
