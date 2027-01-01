import express from 'express';
import { pool } from '../db.js';
import { verifierToken } from '../middleware/verifierToken.js';

export const nomsRouter = express.Router();

// les noms des utilisateurs dont on a deja les id (UNI-25). Un encadrant ou un etudiant n'a pas
// acces a GET /users, ici on donne juste le nom. POST car la liste d'id est trop longue pour une url.
nomsRouter.post('/users/noms', verifierToken, async (req, res) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids)) return res.status(400).json({ erreur: 'La liste des id est obligatoire' });

  const { rows } = await pool.query('SELECT id, nom, prenom FROM users WHERE id::text = ANY($1)', [ids.map(String)]);
  res.json(rows);
});
