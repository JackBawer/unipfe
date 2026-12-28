import bcrypt from 'bcrypt';
import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { verifierToken } from '../middleware/verifierToken.js';

export const authRouter = express.Router();

function publicUser(row) {
  return {
    id: row.id,
    nom: row.nom,
    prenom: row.prenom,
    email: row.email,
    roles: row.roles,
    specialite: row.specialite,
    actif: row.actif
  };
}

authRouter.post('/auth/login', async (req, res, next) => {
  try {
    const { email, motDePasse } = req.body;

    if (!email || !motDePasse) {
      return res.status(400).json({ erreur: 'Email et mot de passe requis' });
    }

    const result = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [String(email).toLowerCase().trim()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ erreur: 'Email ou mot de passe incorrect' });
    }

    const user = result.rows[0];

    if (!await bcrypt.compare(motDePasse, user.mot_de_passe_hash)) {
      return res.status(401).json({ erreur: 'Email ou mot de passe incorrect' });
    }

    if (!user.actif) {
      return res.status(403).json({ erreur: 'Compte désactivé' });
    }

    const token = jwt.sign(
      { id: user.id, roles: user.roles },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.status(200).json({ token, user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

authRouter.get('/auth/me', verifierToken, async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT * FROM users WHERE id = $1',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ erreur: 'Utilisateur introuvable' });
    }

    res.status(200).json(publicUser(result.rows[0]));
  } catch (error) {
    next(error);
  }
});
