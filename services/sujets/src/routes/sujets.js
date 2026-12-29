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

// les sujets du prof connecte (UNI-17)
sujetsRouter.get('/sujets/mes', verifierToken, async (req, res) => {
  if (!req.user.roles.includes('enseignant')) {
    return res.status(403).json({ erreur: 'Réservé aux enseignants' });
  }

  const { rows } = await pool.query(
    `SELECT ${COLONNES} FROM sujets WHERE enseignant_id = $1 ORDER BY id DESC`,
    [req.user.id]
  );
  res.json(rows);
});

// modifier un de ses sujets (UNI-17)
sujetsRouter.patch('/sujets/:id', verifierToken, async (req, res) => {
  // si l'id est pas un nombre la requete sql plante
  if (!/^\d{1,9}$/.test(req.params.id)) return res.status(404).json({ erreur: 'Sujet introuvable' });

  const { rows: [ancien] } = await pool.query(`SELECT ${COLONNES} FROM sujets WHERE id = $1`, [req.params.id]);
  if (!ancien) return res.status(404).json({ erreur: 'Sujet introuvable' });
  if (ancien.enseignantId !== req.user.id) {
    return res.status(403).json({ erreur: 'Tu peux modifier seulement tes sujets' });
  }

  // on garde les anciennes valeurs pour les champs pas envoyes
  const sujet = { ...ancien, ...req.body };
  const erreur = trouverErreur(sujet);
  if (erreur) return res.status(400).json({ erreur });

  // le sujet repasse en attente pour que le responsable le revoie
  const { rows } = await pool.query(
    `UPDATE sujets
     SET titre = $1, description = $2, specialite = $3, domaine = $4,
         statut = 'en_attente', motif_refus = NULL, decide_par = NULL, decide_le = NULL
     WHERE id = $5 AND statut <> 'attribue'
     RETURNING ${COLONNES}`,
    [sujet.titre.trim(), sujet.description.trim(), sujet.specialite.trim(), sujet.domaine.trim(), ancien.id]
  );
  if (rows.length === 0) return res.status(409).json({ erreur: 'Ce sujet est déjà attribué, on ne peut plus le modifier' });
  res.json(rows[0]);
});
