import express from 'express';
import { pool } from '../db.js';
import { verifierToken } from '../middleware/verifierToken.js';

export const sujetsRouter = express.Router();

const COLONNES = `id, titre, description, specialite, domaine, statut,
  enseignant_id AS "enseignantId", motif_refus AS "motifRefus"`;

// longueur max de chaque champ (pareil que dans la table)
const CHAMPS = { titre: 200, description: null, specialite: 255, domaine: 100 };

// verifie les champs, renvoie null si tout est bon
function trouverErreur(sujet) {
  for (const [champ, max] of Object.entries(CHAMPS)) {
    const valeur = sujet[champ];
    if (typeof valeur !== 'string' || !valeur.trim()) return `Le champ ${champ} est obligatoire`;
    if (max && valeur.trim().length > max) return `Le champ ${champ} est trop long (${max} caractères maximum)`;
  }
  return null;
}

// ajouter un sujet (UNI-16)
sujetsRouter.post('/sujets', verifierToken, async (req, res) => {
  if (!req.user.roles.includes('enseignant')) {
    return res.status(403).json({ erreur: 'Seul un enseignant peut proposer un sujet' });
  }

  const sujet = req.body || {};
  const erreur = trouverErreur(sujet);
  if (erreur) return res.status(400).json({ erreur });

  // on prend l'id du prof dans le token sinon on peut mettre celui d'un autre
  const { rows } = await pool.query(
    `INSERT INTO sujets (titre, description, specialite, domaine, enseignant_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${COLONNES}`,
    [sujet.titre.trim(), sujet.description.trim(), sujet.specialite.trim(), sujet.domaine.trim(), req.user.id]
  );
  res.status(201).json(rows[0]);
});
