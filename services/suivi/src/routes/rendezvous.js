import express from 'express';
import { pool } from '../db.js';
import { autoriser } from '../middleware/autoriser.js';
import { verifierToken } from '../middleware/verifierToken.js';

export const rendezvousRouter = express.Router();

const COLONNES = 'id, demandeur_id AS "demandeurId", date, motif, statut';

// met le PFE de l'url dans req.pfe, seulement pour le binome et son encadrant
async function membreDuPfe(req, res, next) {
  if (!/^\d{1,9}$/.test(req.params.id)) return res.status(404).json({ erreur: 'PFE introuvable' });
  const { rows: [pfe] } = await pool.query('SELECT * FROM pfes WHERE id = $1', [req.params.id]);
  if (!pfe) return res.status(404).json({ erreur: 'PFE introuvable' });
  if (![pfe.etudiant1_id, pfe.etudiant2_id, pfe.encadrant_id].includes(req.user.id)) {
    return res.status(403).json({ erreur: 'Réservé au binôme et à son encadrant' });
  }
  req.pfe = pfe;
  next();
}

// les rendez-vous d'un PFE, le plus recent en premier (UNI-29)
rendezvousRouter.get('/pfes/:id/rendezvous', verifierToken, autoriser('etudiant', 'encadrant'), membreDuPfe, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${COLONNES} FROM rendezvous WHERE pfe_id = $1 ORDER BY date DESC, id DESC`,
    [req.pfe.id]
  );
  res.json(rows);
});

// demander un rendez-vous a son encadrant (UNI-29)
rendezvousRouter.post('/pfes/:id/rendezvous', verifierToken, autoriser('etudiant'), membreDuPfe, async (req, res) => {
  if (req.user.id === req.pfe.encadrant_id) {
    return res.status(403).json({ erreur: 'Seul le binôme peut demander un rendez-vous' });
  }

  const { date, motif } = req.body || {};
  // la date arrive avec son fuseau (2027-01-10T09:00:00.000Z), sinon l'heure serait decalee
  const jour = new Date(date);
  if (typeof date !== 'string' || !/^20\d\d-\d\d-\d\dT.*Z$/.test(date) || isNaN(jour)) {
    return res.status(400).json({ erreur: "La date n'est pas valide" });
  }
  if (jour <= new Date()) return res.status(400).json({ erreur: 'La date est déjà passée' });
  if (typeof motif !== 'string' || !motif.trim()) return res.status(400).json({ erreur: 'Le motif est obligatoire' });
  if (motif.trim().length > 500) return res.status(400).json({ erreur: 'Le motif est trop long (500 caractères maximum)' });

  const { rows: [rendezvous] } = await pool.query(
    `INSERT INTO rendezvous (pfe_id, demandeur_id, date, motif) VALUES ($1, $2, $3, $4) RETURNING ${COLONNES}`,
    [req.pfe.id, req.user.id, jour, motif.trim()]
  );
  res.status(201).json(rendezvous);
});

// l'encadrant accepte ou refuse une demande (UNI-29)
rendezvousRouter.patch('/rendezvous/:id', verifierToken, autoriser('encadrant'), async (req, res) => {
  if (!/^\d{1,9}$/.test(req.params.id)) return res.status(404).json({ erreur: 'Rendez-vous introuvable' });
  const { rows: [demande] } = await pool.query(
    'SELECT p.encadrant_id FROM rendezvous r JOIN pfes p ON p.id = r.pfe_id WHERE r.id = $1',
    [req.params.id]
  );
  if (!demande) return res.status(404).json({ erreur: 'Rendez-vous introuvable' });
  if (demande.encadrant_id !== req.user.id) return res.status(403).json({ erreur: "Tu n'encadres pas ce PFE" });

  const { reponse } = req.body || {};
  if (reponse !== 'accepte' && reponse !== 'refuse') {
    return res.status(400).json({ erreur: 'La réponse doit être accepte ou refuse' });
  }

  // "AND statut = 'en_attente'" : si on a deja repondu, aucune ligne ne change
  const { rows: [rendezvous] } = await pool.query(
    `UPDATE rendezvous SET statut = $1, repondu_le = now() WHERE id = $2 AND statut = 'en_attente' RETURNING ${COLONNES}`,
    [reponse, req.params.id]
  );
  if (!rendezvous) return res.status(409).json({ erreur: 'Ce rendez-vous est déjà traité' });
  res.json(rendezvous);
});
