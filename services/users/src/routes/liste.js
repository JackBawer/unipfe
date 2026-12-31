// UNI-20 : la liste des utilisateurs, un étudiant s'en sert pour chercher un binôme
import express from 'express';
import { pool } from '../db.js';
import { autoriser } from '../middleware/autoriser.js';
import { verifierToken } from '../middleware/verifierToken.js';

export const listeRouter = express.Router();

listeRouter.get('/users', verifierToken, autoriser('admin', 'responsable', 'etudiant'), async (req, res) => {
  const { role } = req.query;
  const gestion = req.user.roles.includes('admin') || req.user.roles.includes('responsable');

  // un étudiant voit seulement les autres étudiants
  if (!gestion && !(req.user.roles.includes('etudiant') && role === 'etudiant')) {
    return res.status(403).json({ erreur: "Accès refusé à cette liste d'utilisateurs" });
  }

  // les comptes désactivés sont visibles seulement par l'admin et le responsable
  const { rows } = await pool.query(
    `SELECT id, nom, prenom, email, roles, specialite, actif FROM users
     WHERE ($1::text IS NULL OR $1 = ANY(roles)) AND (actif OR $2)
     ORDER BY nom, prenom`,
    [role || null, gestion]
  );
  res.json(rows);
});
