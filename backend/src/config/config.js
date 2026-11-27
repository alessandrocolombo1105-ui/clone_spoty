require('dotenv').config();

const config = {
  port: parseInt(process.env.PORT, 10) || 3000,
  env: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:4200',

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    database: process.env.DB_NAME || 'clone_spoty',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
  },

  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },

  upload: {
    dir: process.env.UPLOAD_DIR || 'uploads/songs',
    maxFileSizeBytes: (parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 20) * 1024 * 1024,
  },
};

if (!config.jwt.secret) {
  throw new Error('JWT_SECRET non impostata: aggiungila al file .env');
}

module.exports = config;
