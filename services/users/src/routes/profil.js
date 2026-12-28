// UNI-15 : chacun voit et corrige son profil
import express from 'express';
import { pool } from '../db.js';
import { verifierToken } from '../middleware/verifierToken.js';

export const profilRouter = express.Router();

// Jamais mot_de_passe_hash dans cette liste
const COLONNES = 'id, nom, prenom, email, roles, specialite';

// Renvoie le message d'erreur, ou null si tout va bien.
// undefined = champ pas envoyé : on garde l'ancienne valeur.
function trouverErreur({ nom, prenom, specialite }) {
  for (const [titre, valeur] of [['Le nom', nom], ['Le prénom', prenom]]) {
    if (valeur === undefined) continue;
    if (typeof valeur !== 'string' || !valeur.trim()) return `${titre} est obligatoire`;
    if (valeur.trim().length > 100) return `${titre} est trop long (100 caractères maximum)`;
  }
  if (specialite !== undefined) {
    if (typeof specialite !== 'string') return 'La spécialité doit être un texte';
    if (specialite.trim().length > 255) return 'La spécialité est trop longue (255 caractères maximum)';
  }
  return null;
}

profilRouter.get('/users/me', verifierToken, async (req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT ${COLONNES} FROM users WHERE id = $1`, [req.user.id]);
    if (rows.length === 0) return res.status(404).json({ erreur: 'Utilisateur introuvable' });
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
});

profilRouter.patch('/users/me', verifierToken, async (req, res, next) => {
  try {
    // On lit seulement ces 3 champs : si quelqu'un envoie roles ou email, c'est ignoré
    const { nom, prenom, specialite } = req.body || {};

    const erreur = trouverErreur({ nom, prenom, specialite });
    if (erreur) return res.status(400).json({ erreur });

    // COALESCE(a, b) : prend a, ou b si a est NULL
    const { rows } = await pool.query(
      `UPDATE users
       SET nom = COALESCE($1, nom), prenom = COALESCE($2, prenom), specialite = COALESCE($3, specialite)
       WHERE id = $4
       RETURNING ${COLONNES}`,
      [nom?.trim(), prenom?.trim(), specialite?.trim(), req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ erreur: 'Utilisateur introuvable' });
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
});
