import { pool } from './db.js';

export async function initializeSuiviSchema() {
  // un PFE par sujet attribue (UNI-23)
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

  // les etapes d'un PFE, termine_par et termine_le gardent qui a valide et quand (UNI-25)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS jalons (
      id SERIAL PRIMARY KEY,
      pfe_id INTEGER NOT NULL REFERENCES pfes (id),
      titre VARCHAR(200) NOT NULL,
      echeance DATE NOT NULL,
      statut VARCHAR(20) NOT NULL DEFAULT 'a_faire',
      cree_par UUID NOT NULL,
      cree_le TIMESTAMPTZ NOT NULL DEFAULT now(),
      termine_par UUID,
      termine_le TIMESTAMPTZ
    )
  `);
}
