import express from 'express';
import { pool } from '../db.js';

export const pfesRouter = express.Router();

// creer un PFE, appele par le service sujets au moment de l'affectation (UNI-23)
pfesRouter.post('/pfes', async (req, res) => {
  const cle = process.env.INTERNAL_KEY;
  if (!cle || req.headers['x-internal-key'] !== cle) return res.status(403).json({ erreur: 'Réservé aux services' });

  const { sujetId, titre, etudiant1Id, etudiant2Id, encadrantId } = req.body || {};
  if (!sujetId || !titre || !etudiant1Id || !etudiant2Id || !encadrantId) {
    return res.status(400).json({ erreur: 'Il manque des informations pour créer le PFE' });
  }

  // si le service sujets reessaie apres une panne, on met a jour au lieu de creer un doublon
  const { rows: [pfe] } = await pool.query(
    `INSERT INTO pfes (sujet_id, titre, etudiant1_id, etudiant2_id, encadrant_id) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (sujet_id) DO UPDATE
     SET titre = $2, etudiant1_id = $3, etudiant2_id = $4, encadrant_id = $5
     RETURNING id, sujet_id AS "sujetId", titre, etudiant1_id AS "etudiant1Id", etudiant2_id AS "etudiant2Id",
               encadrant_id AS "encadrantId"`,
    [sujetId, titre, etudiant1Id, etudiant2Id, encadrantId]
  );
  res.status(201).json(pfe);
});
