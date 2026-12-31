import bcrypt from 'bcrypt';
import express from 'express';
import { pool } from '../db.js';
import { autoriser } from '../middleware/autoriser.js';
import { verifierToken } from '../middleware/verifierToken.js';

export const comptesRouter = express.Router();

const COLONNES = 'id, nom, prenom, email, roles, specialite, actif';
const ROLES = new Set(['admin', 'responsable', 'enseignant', 'encadrant', 'etudiant', 'jury']);

function validateIdentity(body) {
  for (const champ of ['nom', 'prenom', 'email']) {
    if (typeof body[champ] !== 'string' || !body[champ].trim()) {
      return `Le champ ${champ} est obligatoire`;
    }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
    return 'Adresse email invalide';
  }
  return null;
}

comptesRouter.get('/users', verifierToken, autoriser('admin', 'responsable', 'etudiant'), async (req, res, next) => {
  try {
    const role = req.query.role ? String(req.query.role).trim() : null;
    const gestion = req.user.roles.includes('admin') || req.user.roles.includes('responsable');

    if (!gestion && !(req.user.roles.includes('etudiant') && role === 'etudiant')) {
      return res.status(403).json({ erreur: "Accès refusé à cette liste d'utilisateurs" });
    }

    const { rows } = await pool.query(
      `SELECT ${COLONNES} FROM users
       WHERE ($1::text IS NULL OR $1 = ANY(roles))
         AND (actif OR $2)
       ORDER BY nom, prenom`,
      [role, gestion]
    );

    if (req.user.roles.includes('etudiant') && !gestion) {
      return res.json(rows.map(({ id, nom, prenom, email, specialite }) => ({ id, nom, prenom, email, specialite })));
    }

    res.json(rows);
  } catch (error) {
    next(error);
  }
});

comptesRouter.post('/users', verifierToken, autoriser('admin'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const erreur = validateIdentity(body);
    if (erreur) return res.status(400).json({ erreur });

    if (typeof body.motDePasse !== 'string' || body.motDePasse.length < 8) {
      return res.status(400).json({ erreur: 'Le mot de passe doit contenir au moins 8 caractères' });
    }

    const roles = Array.isArray(body.roles) ? [...new Set(body.roles)] : [];
    if (roles.length === 0 || roles.some((role) => !ROLES.has(role))) {
      return res.status(400).json({ erreur: 'Rôles invalides' });
    }

    const email = body.email.trim().toLowerCase();
    const hash = await bcrypt.hash(body.motDePasse, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (nom, prenom, email, mot_de_passe_hash, roles, specialite, actif)
       VALUES ($1, $2, $3, $4, $5, $6, true)
       RETURNING ${COLONNES}`,
      [body.nom.trim(), body.prenom.trim(), email, hash, roles, body.specialite?.trim() || null]
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ erreur: 'Cette adresse email est déjà utilisée' });
    }
    next(error);
  }
});

comptesRouter.patch('/users/:id/actif', verifierToken, autoriser('admin'), async (req, res, next) => {
  try {
    if (typeof req.body?.actif !== 'boolean') {
      return res.status(400).json({ erreur: 'Le champ actif doit être vrai ou faux' });
    }

    if (req.body.actif === false) {
      if (req.user.id === req.params.id) {
        return res.status(409).json({ erreur: 'Vous ne pouvez pas désactiver votre propre compte' });
      }

      // Un admin ne doit pas pouvoir laisser le système sans aucun administrateur actif.
      const { rows: admins } = await pool.query(
        `SELECT id FROM users WHERE actif AND 'admin' = ANY(roles)`
      );
      if (admins.length === 1 && admins[0].id === req.params.id) {
        return res.status(409).json({ erreur: 'Impossible de désactiver le dernier administrateur actif' });
      }
    }

    const { rows } = await pool.query(
      `UPDATE users SET actif = $1 WHERE id = $2 RETURNING ${COLONNES}`,
      [req.body.actif, req.params.id]
    );

    if (rows.length === 0) return res.status(404).json({ erreur: 'Utilisateur introuvable' });
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
});

comptesRouter.patch('/users/:id', verifierToken, autoriser('admin'), async (req, res, next) => {
  try {
    const body = req.body || {};
    const fields = {};

    for (const champ of ['nom', 'roles', 'specialite']) {
      if (Object.prototype.hasOwnProperty.call(body, champ)) fields[champ] = body[champ];
    }

    if (Object.keys(fields).length === 0) {
      return res.status(400).json({ erreur: 'Aucune donnée à modifier' });
    }

    if (fields.nom !== undefined && (typeof fields.nom !== 'string' || !fields.nom.trim())) {
      return res.status(400).json({ erreur: 'Le nom est obligatoire' });
    }

    if (fields.roles !== undefined) {
      if (!Array.isArray(fields.roles) || fields.roles.length === 0 || fields.roles.some((role) => !ROLES.has(role))) {
        return res.status(400).json({ erreur: 'Rôles invalides' });
      }
      fields.roles = [...new Set(fields.roles)];
    }

    if (fields.specialite !== undefined && fields.specialite !== null && typeof fields.specialite !== 'string') {
      return res.status(400).json({ erreur: 'La spécialité doit être du texte' });
    }

    if (fields.roles !== undefined && !fields.roles.includes('admin')) {
      const { rows: admins } = await pool.query(
        `SELECT id FROM users WHERE actif AND 'admin' = ANY(roles)`
      );
      if (admins.length === 1 && admins[0].id === req.params.id) {
        return res.status(409).json({ erreur: 'Impossible de retirer le rôle admin au dernier administrateur actif' });
      }
    }

    const specialite = fields.specialite === undefined ? undefined : (String(fields.specialite).trim() || null);
    const { rows } = await pool.query(
      `UPDATE users
       SET nom = COALESCE($1, nom), roles = COALESCE($2, roles),
           specialite = CASE WHEN $3::boolean THEN $4 ELSE specialite END
       WHERE id = $5
       RETURNING ${COLONNES}`,
      [fields.nom?.trim(), fields.roles || null, fields.specialite !== undefined, specialite, req.params.id]
    );

    if (rows.length === 0) return res.status(404).json({ erreur: 'Utilisateur introuvable' });
    res.json(rows[0]);
  } catch (error) {
    next(error);
  }
});
