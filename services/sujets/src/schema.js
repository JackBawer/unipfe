import { pool } from './db.js';

// cree la table au lancement si elle existe pas encore
export async function initializeSujetsSchema() {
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

  // une invitation est un binome en_attente, il devient actif quand etudiant2 accepte (UNI-20)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS binomes (
      id SERIAL PRIMARY KEY,
      etudiant1_id UUID NOT NULL,
      etudiant2_id UUID NOT NULL,
      statut VARCHAR(20) NOT NULL DEFAULT 'en_attente',
      cree_le TIMESTAMPTZ NOT NULL DEFAULT now(),
      repondu_le TIMESTAMPTZ,
      CHECK (etudiant1_id <> etudiant2_id)
    )
  `);
}
