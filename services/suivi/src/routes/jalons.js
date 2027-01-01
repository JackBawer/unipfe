import express from 'express';
import { pool } from '../db.js';
import { autoriser } from '../middleware/autoriser.js';
import { verifierToken } from '../middleware/verifierToken.js';

export const jalonsRouter = express.Router();

// to_char : sans ca, pg renvoie une date avec une heure et le jour peut changer
const COLONNES = `id, titre, to_char(echeance, 'YYYY-MM-DD') AS echeance, statut, termine_le AS "termineLe"`;

// renvoie le message d'erreur, null si tout est bon
function trouverErreur({ titre, echeance }) {
  if (typeof titre !== 'string' || !titre.trim()) return 'Le titre est obligatoire';
  if (titre.trim().length > 200) return 'Le titre est trop long (200 caractères maximum)';
  if (!echeance) return "L'échéance est obligatoire";
  // la 2e verification refuse les jours qui n'existent pas, comme le 31 fevrier
  const date = new Date(echeance);
  if (!/^20\d\d-\d\d-\d\d$/.test(echeance) || isNaN(date) || date.toISOString().slice(0, 10) !== echeance) {
    return "L'échéance n'est pas une date valide";
  }
  return null;
}

// seul l'encadrant du PFE peut toucher a ses jalons (ENF-02)
async function monPfe(req, res, next) {
  if (!/^\d{1,9}$/.test(req.params.id)) return res.status(404).json({ erreur: 'PFE introuvable' });
  const { rows: [pfe] } = await pool.query('SELECT encadrant_id FROM pfes WHERE id = $1', [req.params.id]);
  if (!pfe) return res.status(404).json({ erreur: 'PFE introuvable' });
  if (pfe.encadrant_id !== req.user.id) return res.status(403).json({ erreur: "Tu n'encadres pas ce PFE" });
  next();
}

async function monJalon(req, res, next) {
  if (!/^\d{1,9}$/.test(req.params.id)) return res.status(404).json({ erreur: 'Jalon introuvable' });
  const { rows: [jalon] } = await pool.query(
    'SELECT p.encadrant_id FROM jalons j JOIN pfes p ON p.id = j.pfe_id WHERE j.id = $1',
    [req.params.id]
  );
  if (!jalon) return res.status(404).json({ erreur: 'Jalon introuvable' });
  if (jalon.encadrant_id !== req.user.id) return res.status(403).json({ erreur: "Tu n'encadres pas ce PFE" });
  next();
}

const DEJA_TERMINE = "Ce jalon est terminé ou n'existe plus";

// ajouter un jalon a un PFE (UNI-25)
jalonsRouter.post('/pfes/:id/jalons', verifierToken, autoriser('encadrant'), monPfe, async (req, res) => {
  const { titre, echeance } = req.body || {};
  const erreur = trouverErreur({ titre, echeance });
  if (erreur) return res.status(400).json({ erreur });

  const { rows: [jalon] } = await pool.query(
    `INSERT INTO jalons (pfe_id, titre, echeance, cree_par) VALUES ($1, $2, $3, $4) RETURNING ${COLONNES}`,
    [req.params.id, titre.trim(), echeance, req.user.id]
  );
  res.status(201).json(jalon);
});

// changer le titre et l'echeance, seulement si le jalon n'est pas termine (UNI-25)
jalonsRouter.patch('/jalons/:id', verifierToken, autoriser('encadrant'), monJalon, async (req, res) => {
  const { titre, echeance } = req.body || {};
  const erreur = trouverErreur({ titre, echeance });
  if (erreur) return res.status(400).json({ erreur });

  const { rows: [jalon] } = await pool.query(
    `UPDATE jalons SET titre = $1, echeance = $2 WHERE id = $3 AND statut = 'a_faire' RETURNING ${COLONNES}`,
    [titre.trim(), echeance, req.params.id]
  );
  if (!jalon) return res.status(409).json({ erreur: DEJA_TERMINE });
  res.json(jalon);
});

// marquer un jalon comme termine, ou le rouvrir. On garde qui l'a valide et quand (ENF-08)
jalonsRouter.patch('/jalons/:id/statut', verifierToken, autoriser('encadrant'), monJalon, async (req, res) => {
  const { statut } = req.body || {};
  if (statut !== 'a_faire' && statut !== 'termine') {
    return res.status(400).json({ erreur: 'Le statut doit être a_faire ou termine' });
  }

  const termine = statut === 'termine';
  const { rows: [jalon] } = await pool.query(
    `UPDATE jalons SET statut = $1, termine_par = $2, termine_le = $3 WHERE id = $4 RETURNING ${COLONNES}`,
    [statut, termine ? req.user.id : null, termine ? new Date() : null, req.params.id]
  );
  if (!jalon) return res.status(404).json({ erreur: 'Jalon introuvable' });
  res.json(jalon);
});

// supprimer un jalon ajoute par erreur, seulement s'il n'est pas termine (UNI-25)
jalonsRouter.delete('/jalons/:id', verifierToken, autoriser('encadrant'), monJalon, async (req, res) => {
  const { rowCount } = await pool.query(`DELETE FROM jalons WHERE id = $1 AND statut = 'a_faire'`, [req.params.id]);
  if (rowCount === 0) return res.status(409).json({ erreur: DEJA_TERMINE });
  res.status(204).end();
});
