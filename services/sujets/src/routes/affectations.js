import express from 'express';
import { pool } from '../db.js';
import { verifierToken } from '../middleware/verifierToken.js';
import { creerPfe, listerUtilisateurs } from '../services.js';
import { modifierTable, refus } from '../transaction.js';

export const affectationsRouter = express.Router();

// donner un encadrant a une candidature acceptee, ce qui cree le PFE (UNI-23)
affectationsRouter.post('/affectations', verifierToken, async (req, res) => {
  if (!req.user.roles.includes('responsable')) return res.status(403).json({ erreur: 'Réservé au responsable' });

  const candidatureId = String(req.body?.candidatureId ?? '');
  const encadrantId = req.body?.encadrantId;
  if (!/^\d{1,9}$/.test(candidatureId)) return res.status(400).json({ erreur: 'La candidature est obligatoire' });
  if (!encadrantId) return res.status(400).json({ erreur: "L'encadrant est obligatoire" });

  const encadrants = await listerUtilisateurs(req, 'encadrant');
  if (!encadrants) return res.status(503).json({ erreur: 'Le service users ne répond pas. Réessaie dans un instant.' });
  if (!encadrants.some((e) => e.id === encadrantId && e.actif)) {
    return res.status(404).json({ erreur: 'Encadrant introuvable' });
  }

  await modifierTable(res, 'affectations', async (client) => {
    const { rows: [candidature] } = await client.query(
      `SELECT c.statut, c.sujet_id AS "sujetId", s.titre, b.etudiant1_id AS "etudiant1Id", b.etudiant2_id AS "etudiant2Id",
              EXISTS (SELECT 1 FROM affectations a WHERE a.candidature_id = c.id) AS "dejaAffectee"
       FROM candidatures c JOIN binomes b ON b.id = c.binome_id JOIN sujets s ON s.id = c.sujet_id
       WHERE c.id = $1`,
      [candidatureId]
    );
    if (!candidature) return refus(404, 'Candidature introuvable');
    if (candidature.statut !== 'acceptee') return refus(409, "Cette candidature n'est pas acceptée");
    if (candidature.dejaAffectee) return refus(409, 'Ce binôme a déjà un encadrant');

    // le PFE d'abord : s'il n'est pas cree, on n'enregistre pas l'affectation et on peut reessayer
    const { sujetId, titre, etudiant1Id, etudiant2Id } = candidature;
    const pfe = await creerPfe({ sujetId, titre, etudiant1Id, etudiant2Id, encadrantId });
    if (!pfe) return refus(503, 'Le service suivi ne répond pas. Réessaie dans un instant.');

    const { rows: [affectation] } = await client.query(
      `INSERT INTO affectations (candidature_id, encadrant_id, affecte_par) VALUES ($1, $2, $3)
       RETURNING id, candidature_id AS "candidatureId", encadrant_id AS "encadrantId", cree_le AS "date"`,
      [candidatureId, encadrantId, req.user.id]
    );
    return { code: 201, corps: affectation };
  });
});

// la liste des affectations (UNI-23)
affectationsRouter.get('/affectations', verifierToken, async (req, res) => {
  if (!req.user.roles.includes('responsable')) return res.status(403).json({ erreur: 'Réservé au responsable' });

  const { rows } = await pool.query(
    `SELECT a.id, a.candidature_id AS "candidatureId", a.encadrant_id AS "encadrantId", a.cree_le AS "date",
            s.id AS "sujetId", s.titre AS "sujetTitre", b.etudiant1_id AS "etudiant1Id", b.etudiant2_id AS "etudiant2Id"
     FROM affectations a JOIN candidatures c ON c.id = a.candidature_id
     JOIN binomes b ON b.id = c.binome_id JOIN sujets s ON s.id = c.sujet_id
     ORDER BY a.id DESC`
  );
  res.json(rows);
});
