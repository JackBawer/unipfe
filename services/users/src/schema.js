import { pool } from './db.js';

export async function initializeUsersSchema() {
  await pool.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nom VARCHAR(100) NOT NULL,
      prenom VARCHAR(100) NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      mot_de_passe_hash TEXT NOT NULL,
      roles TEXT[] NOT NULL DEFAULT '{}',
      specialite VARCHAR(255),
      actif BOOLEAN NOT NULL DEFAULT TRUE
    )
  `);
}
