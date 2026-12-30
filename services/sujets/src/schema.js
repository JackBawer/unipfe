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

  // un binome postule une seule fois au meme sujet (UNI-21)
  // motif, decide_par et decide_le servent a la decision du responsable (UNI-22)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS candidatures (
      id SERIAL PRIMARY KEY,
      binome_id INTEGER NOT NULL REFERENCES binomes (id),
      sujet_id INTEGER NOT NULL REFERENCES sujets (id),
      depose_par UUID NOT NULL,
      statut VARCHAR(20) NOT NULL DEFAULT 'en_attente',
      motif TEXT,
      decide_par UUID,
      decide_le TIMESTAMPTZ,
      cree_le TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (binome_id, sujet_id)
    )
  `);

  // l'encadrant d'une candidature acceptee (UNI-23)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS affectations (
      id SERIAL PRIMARY KEY,
      candidature_id INTEGER NOT NULL UNIQUE REFERENCES candidatures (id),
      encadrant_id UUID NOT NULL,
      affecte_par UUID NOT NULL,
      cree_le TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}
