import express from 'express';
import { pool } from '../db.js';
import { etudiantSeulement } from '../middleware/etudiantSeulement.js';
import { verifierToken } from '../middleware/verifierToken.js';

export const candidaturesRouter = express.Router();

// l'id du binome actif de l'etudiant, null s'il n'en a pas
async function trouverBinome(etudiantId) {
  const { rows: [binome] } = await pool.query(
    `SELECT id FROM binomes WHERE statut = 'actif' AND (etudiant1_id = $1 OR etudiant2_id = $1)`,
    [etudiantId]
  );
  return binome ? binome.id : null;
}

// postuler a un sujet avec son binome (UNI-21)
candidaturesRouter.post('/candidatures', verifierToken, etudiantSeulement, async (req, res) => {
  const sujetId = String(req.body?.sujetId ?? '');
  if (!/^\d{1,9}$/.test(sujetId)) return res.status(400).json({ erreur: 'Le sujet est obligatoire' });

  const binomeId = await trouverBinome(req.user.id);
  if (!binomeId) return res.status(409).json({ erreur: 'Il faut un binôme pour postuler à un sujet' });

  // un binome recoit un seul sujet (RG-05)
  const { rowCount: dejaUnSujet } = await pool.query(
    `SELECT 1 FROM candidatures WHERE binome_id = $1 AND statut = 'acceptee'`,
    [binomeId]
  );
  if (dejaUnSujet) return res.status(409).json({ erreur: 'Ton binôme a déjà un sujet' });

  // on ajoute seulement si le sujet est au catalogue (RG-01). FOR SHARE : le sujet ne
  // change pas pendant l'ajout. ON CONFLICT : les deux etudiants ont pu cliquer en meme temps.
  const { rows: [candidature] } = await pool.query(
    `INSERT INTO candidatures (binome_id, sujet_id, depose_par)
     SELECT $1, id, $2 FROM sujets WHERE id = $3 AND statut = 'accepte' FOR SHARE
     ON CONFLICT (binome_id, sujet_id) DO NOTHING
     RETURNING id, binome_id AS "binomeId", sujet_id AS "sujetId", cree_le AS "date", statut, motif`,
    [binomeId, req.user.id, sujetId]
  );
  if (candidature) return res.status(201).json(candidature);

  // rien n'a ete ajoute : on cherche pourquoi
  const { rows: [sujet] } = await pool.query('SELECT statut FROM sujets WHERE id = $1', [sujetId]);
  if (sujet?.statut === 'attribue') return res.status(409).json({ erreur: 'Ce sujet est déjà pris' });
  if (sujet?.statut !== 'accepte') return res.status(404).json({ erreur: "Ce sujet n'est pas au catalogue" });
  res.status(409).json({ erreur: 'Ton binôme a déjà postulé à ce sujet' });
});

// les candidatures de mon binome (UNI-21)
candidaturesRouter.get('/candidatures/mes', verifierToken, etudiantSeulement, async (req, res) => {
  const binomeId = await trouverBinome(req.user.id);
  const { rows } = await pool.query(
    `SELECT c.id, c.sujet_id AS "sujetId", s.titre AS "sujetTitre", c.cree_le AS "date", c.statut, c.motif
     FROM candidatures c JOIN sujets s ON s.id = c.sujet_id
     WHERE c.binome_id = $1 ORDER BY c.id DESC`,
    [binomeId]
  );
  res.json({ binomeId, candidatures: rows });
});
