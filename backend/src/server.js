const app = require('./app');
const config = require('./config/config');
const { pool, waitForDb } = require('./config/db');

async function start() {
  await waitForDb();

  const server = app.listen(config.port, () => {
    console.log(`Backend in ascolto su http://localhost:${config.port}`);
  });

  // Chiusura pulita quando Docker ferma il container
  const shutdown = (signal) => {
    console.log(`${signal} ricevuto, chiusura in corso...`);
    server.close(() => pool.end().then(() => process.exit(0)));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((err) => {
  console.error('Avvio fallito:', err);
  process.exit(1);
});
