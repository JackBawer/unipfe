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

  // un livrable a une ou plusieurs versions, et un seul livrable par titre dans un PFE (UNI-26)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS livrables (
      id SERIAL PRIMARY KEY,
      pfe_id INTEGER NOT NULL REFERENCES pfes (id),
      titre VARCHAR(200) NOT NULL,
      derniere_version INTEGER NOT NULL DEFAULT 1
    )
  `);
  await pool.query('CREATE UNIQUE INDEX IF NOT EXISTS livrables_titre ON livrables (pfe_id, lower(titre))');

  // le fichier est dans la base (contenu), comme ca il est sauvegarde avec le reste
  await pool.query(`
    CREATE TABLE IF NOT EXISTS versions (
      id SERIAL PRIMARY KEY,
      livrable_id INTEGER NOT NULL REFERENCES livrables (id),
      numero INTEGER NOT NULL,
      nom_fichier VARCHAR(200) NOT NULL,
      contenu BYTEA NOT NULL,
      statut VARCHAR(20) NOT NULL DEFAULT 'depose',
      depose_par UUID NOT NULL,
      depose_le TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (livrable_id, numero)
    )
  `);

  // un commentaire porte sur une version precise du livrable (UNI-27)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS commentaires (
      id SERIAL PRIMARY KEY,
      version_id INTEGER NOT NULL REFERENCES versions (id),
      auteur_id UUID NOT NULL,
      texte TEXT NOT NULL,
      cree_le TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  // un etudiant du binome demande un rendez-vous, l'encadrant repond (UNI-29)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS rendezvous (
      id SERIAL PRIMARY KEY,
      pfe_id INTEGER NOT NULL REFERENCES pfes (id),
      demandeur_id UUID NOT NULL,
      date TIMESTAMPTZ NOT NULL,
      motif VARCHAR(500) NOT NULL,
      statut VARCHAR(20) NOT NULL DEFAULT 'en_attente',
      cree_le TIMESTAMPTZ NOT NULL DEFAULT now(),
      repondu_le TIMESTAMPTZ
    )
  `);

  // le dossier final, un seul par PFE (UNI-30). Le responsable le valide ou le renvoie avec un motif (UNI-31)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS dossiers (
      id SERIAL PRIMARY KEY,
      pfe_id INTEGER NOT NULL UNIQUE REFERENCES pfes (id),
      nom_fichier VARCHAR(200) NOT NULL,
      contenu BYTEA NOT NULL,
      statut VARCHAR(20) NOT NULL DEFAULT 'a_verifier',
      motif TEXT,
      depose_par UUID NOT NULL,
      depose_le TIMESTAMPTZ NOT NULL DEFAULT now(),
      verifie_par UUID,
      verifie_le TIMESTAMPTZ
    )
  `);
}
