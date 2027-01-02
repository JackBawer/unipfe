import express from 'express';
import { pool } from '../db.js';
import { autoriser } from '../middleware/autoriser.js';
import { recevoirFichier } from '../middleware/recevoirFichier.js';
import { verifierToken } from '../middleware/verifierToken.js';

export const dossiersRouter = express.Router();

// sans le contenu du fichier, qui est lourd
const COLONNES = `id, statut, motif, nom_fichier AS "nomFichier", octet_length(contenu) AS taille,
                  depose_par AS "deposePar", depose_le AS "date"`;

// met le PFE de l'url dans req.pfe
async function trouverPfe(req, res, next) {
  const { rows: [pfe] } = /^\d{1,9}$/.test(req.params.id)
    ? await pool.query('SELECT * FROM pfes WHERE id = $1', [req.params.id])
    : { rows: [] };
  if (!pfe) return res.status(404).json({ erreur: 'PFE introuvable' });
  req.pfe = pfe;
  next();
}

// a mettre apres trouverPfe
function binomeSeulement(req, res, next) {
  if (![req.pfe.etudiant1_id, req.pfe.etudiant2_id].includes(req.user.id)) {
    return res.status(403).json({ erreur: 'Seul le binôme dépose son dossier final' });
  }
  next();
}

// le binome, son encadrant et le responsable. UNI-34 : ajouter ici les membres du jury.
function lectureAutorisee(req, res, next) {
  const { id, roles } = req.user;
  const membre = [req.pfe.etudiant1_id, req.pfe.etudiant2_id, req.pfe.encadrant_id].includes(id);
  if (!membre && !roles.includes('responsable')) return res.status(403).json({ erreur: "Tu n'as pas accès à ce dossier" });
  next();
}

// deposer le dossier final, ou le remplacer tant qu'il n'est pas valide (UNI-30)
dossiersRouter.post(
  '/pfes/:id/dossier', verifierToken, autoriser('etudiant'), trouverPfe, binomeSeulement, recevoirFichier,
  async (req, res) => {
    // recevoirFichier accepte aussi Word et ZIP, mais le dossier final est un PDF
    const { originalname: nom, buffer } = req.file;
    if (!nom.toLowerCase().endsWith('.pdf')) return res.status(400).json({ erreur: 'Le dossier final doit être un PDF' });

    // un seul dossier par PFE. S'il existe deja on le remplace, sauf s'il est valide :
    // dans ce cas aucune ligne ne change
    const { rows: [dossier] } = await pool.query(
      `INSERT INTO dossiers (pfe_id, nom_fichier, contenu, depose_par) VALUES ($1, $2, $3, $4)
       ON CONFLICT (pfe_id) DO UPDATE
       SET nom_fichier = $2, contenu = $3, depose_par = $4, depose_le = now(),
           statut = 'a_verifier', motif = NULL, verifie_par = NULL, verifie_le = NULL
       WHERE dossiers.statut <> 'valide'
       RETURNING ${COLONNES}`,
      [req.pfe.id, nom, buffer, req.user.id]
    );
    if (!dossier) return res.status(409).json({ erreur: 'Le dossier final est déjà validé' });
    res.status(201).json(dossier);
  }
);

// l'etat du dossier, { dossier: null } si rien n'est depose (UNI-30)
dossiersRouter.get(
  '/pfes/:id/dossier', verifierToken, autoriser('etudiant', 'encadrant', 'responsable'), trouverPfe, lectureAutorisee,
  async (req, res) => {
    const { rows: [dossier] } = await pool.query(`SELECT ${COLONNES} FROM dossiers WHERE pfe_id = $1`, [req.pfe.id]);
    res.json({ dossier: dossier || null });
  }
);

// telecharger le PDF (UNI-30)
dossiersRouter.get(
  '/pfes/:id/dossier/fichier', verifierToken, autoriser('etudiant', 'encadrant', 'responsable'), trouverPfe, lectureAutorisee,
  async (req, res) => {
    const { rows: [dossier] } = await pool.query('SELECT nom_fichier, contenu FROM dossiers WHERE pfe_id = $1', [req.pfe.id]);
    if (!dossier) return res.status(404).json({ erreur: 'Aucun dossier déposé' });
    res.attachment(dossier.nom_fichier).set('X-Content-Type-Options', 'nosniff').send(dossier.contenu);
  }
);
