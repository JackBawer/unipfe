import express from 'express';
import { pool } from '../db.js';
import { etudiantSeulement } from '../middleware/etudiantSeulement.js';
import { verifierToken } from '../middleware/verifierToken.js';
import { modifierTable, refus } from '../transaction.js';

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

  // on ajoute seulement si le sujet est au catalogue (RG-01) et si le binome n'a pas deja
  // un sujet (RG-05). FOR SHARE : le sujet ne change pas pendant l'ajout.
  // ON CONFLICT : les deux etudiants ont pu cliquer en meme temps.
  const { rows: [candidature] } = await pool.query(
    `INSERT INTO candidatures (binome_id, sujet_id, depose_par)
     SELECT $1, id, $2 FROM sujets WHERE id = $3 AND statut = 'accepte'
       AND NOT EXISTS (SELECT 1 FROM candidatures WHERE binome_id = $1 AND statut = 'acceptee')
     FOR SHARE
     ON CONFLICT (binome_id, sujet_id) DO NOTHING
     RETURNING id, binome_id AS "binomeId", sujet_id AS "sujetId", cree_le AS "date", statut, motif`,
    [binomeId, req.user.id, sujetId]
  );
  if (candidature) return res.status(201).json(candidature);

  // rien n'a ete ajoute : on cherche pourquoi
  const { rowCount: dejaUnSujet } = await pool.query(
    `SELECT 1 FROM candidatures WHERE binome_id = $1 AND statut = 'acceptee'`,
    [binomeId]
  );
  if (dejaUnSujet) return res.status(409).json({ erreur: 'Ton binôme a déjà un sujet' });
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

// la liste des candidatures pour le responsable (UNI-22)
candidaturesRouter.get('/candidatures', verifierToken, async (req, res) => {
  if (!req.user.roles.includes('responsable')) return res.status(403).json({ erreur: 'Réservé au responsable' });

  // sans statut dans l'url on renvoie toutes les candidatures
  const { rows } = await pool.query(
    `SELECT c.id, c.binome_id AS "binomeId", b.etudiant1_id AS "etudiant1Id", b.etudiant2_id AS "etudiant2Id",
            c.sujet_id AS "sujetId", s.titre AS "sujetTitre", s.enseignant_id AS "enseignantId",
            c.cree_le AS "date", c.statut, c.motif
     FROM candidatures c JOIN binomes b ON b.id = c.binome_id JOIN sujets s ON s.id = c.sujet_id
     WHERE $1::text IS NULL OR c.statut = $1 ORDER BY c.id`,
    [req.query.statut || null]
  );
  res.json(rows);
});

// accepter ou refuser une candidature (UNI-22)
candidaturesRouter.patch('/candidatures/:id/decision', verifierToken, async (req, res) => {
  if (!req.user.roles.includes('responsable')) return res.status(403).json({ erreur: 'Réservé au responsable' });
  if (!/^\d{1,9}$/.test(req.params.id)) return res.status(404).json({ erreur: 'Candidature introuvable' });

  const { decision, motif } = req.body || {};
  if (decision !== 'accepte' && decision !== 'refuse') {
    return res.status(400).json({ erreur: 'La décision doit être accepte ou refuse' });
  }
  // le motif est obligatoire pour que le binome sache pourquoi (RG-02)
  if (decision === 'refuse' && (typeof motif !== 'string' || !motif.trim())) {
    return res.status(400).json({ erreur: 'Le motif est obligatoire pour refuser une candidature' });
  }

  await modifierTable(res, 'candidatures', async (client) => {
    const { rows: [ancienne] } = await client.query(
      'SELECT binome_id, sujet_id, statut FROM candidatures WHERE id = $1',
      [req.params.id]
    );
    if (!ancienne) return refus(404, 'Candidature introuvable');
    if (ancienne.statut !== 'en_attente') return refus(409, "Cette candidature n'est plus en attente");

    // le sujet est pris par ce binome, sauf si le prof l'a modifie entre temps (RG-05)
    if (decision === 'accepte') {
      const { rowCount } = await client.query(
        `UPDATE sujets SET statut = 'attribue' WHERE id = $1 AND statut = 'accepte'`,
        [ancienne.sujet_id]
      );
      if (rowCount === 0) return refus(409, "Ce sujet n'est plus au catalogue");
    }

    const { rows: [candidature] } = await client.query(
      `UPDATE candidatures SET statut = $1, motif = $2, decide_par = $3, decide_le = now()
       WHERE id = $4
       RETURNING id, binome_id AS "binomeId", sujet_id AS "sujetId", cree_le AS "date", statut, motif`,
      [decision === 'accepte' ? 'acceptee' : 'refusee', decision === 'refuse' ? motif.trim() : null, req.user.id, req.params.id]
    );

    // on ferme les autres candidatures a ce sujet et celles de ce binome (RG-06)
    if (decision === 'accepte') {
      await client.query(
        `UPDATE candidatures SET statut = 'close', decide_par = $1, decide_le = now()
         WHERE statut = 'en_attente' AND (sujet_id = $2 OR binome_id = $3)`,
        [req.user.id, ancienne.sujet_id, ancienne.binome_id]
      );
    }
    return { code: 200, corps: candidature };
  });
});
