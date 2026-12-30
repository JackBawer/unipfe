import { pool } from './db.js';

// un PFE par sujet attribue (UNI-23)
export async function initializeSuiviSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS pfes (
      id SERIAL PRIMARY KEY,
      sujet_id INTEGER NOT NULL UNIQUE,
      titre VARCHAR(200) NOT NULL,
      etudiant1_id UUID NOT NULL,
      etudiant2_id UUID NOT NULL,
      encadrant_id UUID NOT NULL,
      cree_le TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}
