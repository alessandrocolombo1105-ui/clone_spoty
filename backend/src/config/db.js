const { Pool } = require('pg');
const config = require('./config');

const pool = new Pool(config.db);

pool.on('error', (err) => {
  console.error('Errore inatteso sul pool PostgreSQL:', err);
});

// Riprova la connessione: in Docker il DB può essere pronto qualche secondo dopo il backend
async function waitForDb(retries = 10, delayMs = 2000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await pool.query('SELECT 1');
      console.log(`Connesso a PostgreSQL (${config.db.host}:${config.db.port}/${config.db.database})`);
      return;
    } catch (err) {
      console.warn(`DB non raggiungibile (tentativo ${attempt}/${retries}): ${err.message}`);
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
  waitForDb,
};
