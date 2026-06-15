const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'photodb',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS photos (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      filename TEXT NOT NULL,
      s3_key TEXT NOT NULL,
      description TEXT,
      cloudfront_url TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
}

async function insertPhoto({ filename, s3_key, description, cloudfront_url }) {
  const result = await pool.query(
    `INSERT INTO photos (filename, s3_key, description, cloudfront_url)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [filename, s3_key, description, cloudfront_url]
  );
  return result.rows[0];
}

async function listPhotos() {
  const result = await pool.query(
    'SELECT * FROM photos ORDER BY created_at DESC'
  );
  return result.rows;
}

module.exports = { pool, initDb, insertPhoto, listPhotos };
