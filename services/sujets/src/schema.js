import { pool } from './db.js';

// cree la table au lancement si elle existe pas encore
export async function initializeSujetsSchema() {
  // pour chercher sans les accents dans le catalogue (UNI-19)
  await pool.query('CREATE EXTENSION IF NOT EXISTS unaccent');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sujets (
      id SERIAL PRIMARY KEY,
      titre VARCHAR(200) NOT NULL,
      description TEXT NOT NULL,
      specialite VARCHAR(255) NOT NULL,
      domaine VARCHAR(100) NOT NULL,
      enseignant_id UUID NOT NULL,
      statut VARCHAR(20) NOT NULL DEFAULT 'en_attente',
      motif_refus TEXT,
      decide_par UUID,
      decide_le TIMESTAMPTZ,
      cree_le TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}
