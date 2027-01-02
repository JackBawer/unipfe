import express from 'express';
import { pool } from '../db.js';
import { autoriser } from '../middleware/autoriser.js';
import { verifierToken } from '../middleware/verifierToken.js';
import { modifierTable, refus } from '../transaction.js';

export const conflitsRouter = express.Router();

// les sujets demandes par plusieurs binomes (UNI-36)
conflitsRouter.get('/conflits', verifierToken, autoriser('responsable'), async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT s.id AS "sujetId", s.titre AS "sujetTitre",
            json_agg(json_build_object('id', c.id, 'etudiant1Id', b.etudiant1_id,
              'etudiant2Id', b.etudiant2_id, 'date', c.cree_le) ORDER BY c.id) AS candidatures
     FROM candidatures c JOIN sujets s ON s.id = c.sujet_id JOIN binomes b ON b.id = c.binome_id
     WHERE c.statut = 'en_attente' AND s.statut = 'accepte'
     GROUP BY s.id HAVING COUNT(*) > 1 ORDER BY s.id`
  );
  res.json(rows);
});

// choisir un binome et refuser les autres (UNI-36)
conflitsRouter.post('/conflits/:sujetId/resoudre', verifierToken, autoriser('responsable'), async (req, res) => {
  const { sujetId } = req.params;
  if (!/^\d{1,9}$/.test(sujetId)) return res.status(404).json({ erreur: 'Sujet introuvable' });

  const { candidatureId, motif } = req.body || {};
  if (!Number.isInteger(candidatureId)) return res.status(400).json({ erreur: 'Il faut choisir une candidature' });
  if (typeof motif !== 'string' || !motif.trim()) {
    return res.status(400).json({ erreur: 'Le motif est obligatoire pour refuser les autres binômes' });
  }

  await modifierTable(res, 'candidatures', async (client) => {
    const { rows } = await client.query(
      `SELECT id, binome_id FROM candidatures WHERE sujet_id = $1 AND statut = 'en_attente'`,
      [sujetId]
    );
    if (rows.length < 2) return refus(409, "Il n'y a plus de conflit sur ce sujet");
    const choisie = rows.find((c) => c.id === candidatureId);
    if (!choisie) return refus(409, "Cette candidature n'est plus en attente");

    const { rowCount } = await client.query(
      `UPDATE sujets SET statut = 'attribue' WHERE id = $1 AND statut = 'accepte'`,
      [sujetId]
    );
    if (rowCount === 0) return refus(409, "Ce sujet n'est plus au catalogue");

    await client.query(
      `UPDATE candidatures SET statut = 'acceptee', decide_par = $1, decide_le = now() WHERE id = $2`,
      [req.user.id, candidatureId]
    );
    await client.query(
      `UPDATE candidatures SET statut = 'refusee', motif = $1, decide_par = $2, decide_le = now()
       WHERE sujet_id = $3 AND statut = 'en_attente'`,
      [motif.trim(), req.user.id, sujetId]
    );
    // le binome choisi a son sujet, on ferme ses autres candidatures
    await client.query(
      `UPDATE candidatures SET statut = 'close', decide_par = $1, decide_le = now()
       WHERE binome_id = $2 AND statut = 'en_attente'`,
      [req.user.id, choisie.binome_id]
    );
    return { code: 200, corps: { sujetId: Number(sujetId), candidatureId } };
  });
});
