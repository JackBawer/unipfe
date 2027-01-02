import express from 'express';
import { pool } from '../db.js';
import { autoriser } from '../middleware/autoriser.js';
import { recevoirFichier } from '../middleware/recevoirFichier.js';
import { verifierToken } from '../middleware/verifierToken.js';

export const livrablesRouter = express.Router();

// le PFE qui correspond a l'id de l'url, selon ce que cet id designe
const PFE = 'SELECT p.* FROM pfes p WHERE p.id = $1';
const PFE_DU_LIVRABLE = 'SELECT p.* FROM livrables l JOIN pfes p ON p.id = l.pfe_id WHERE l.id = $1';
const PFE_DE_LA_VERSION = `SELECT p.* FROM versions v JOIN livrables l ON l.id = v.livrable_id
                           JOIN pfes p ON p.id = l.pfe_id WHERE v.id = $1`;

// les documents sont reserves au binome et a son encadrant (ENF-03)
function membreDuPfe(requete) {
  return async (req, res, next) => {
    const { rows: [pfe] } = /^\d{1,9}$/.test(req.params.id) ? await pool.query(requete, [req.params.id]) : { rows: [] };
    if (!pfe) return res.status(404).json({ erreur: 'Introuvable' });
    if (![pfe.etudiant1_id, pfe.etudiant2_id, pfe.encadrant_id].includes(req.user.id)) {
      return res.status(403).json({ erreur: 'Réservé au binôme et à son encadrant' });
    }
    req.pfe = pfe;
    next();
  };
}

// a mettre apres membreDuPfe
function binomeSeulement(req, res, next) {
  if (req.user.id === req.pfe.encadrant_id) return res.status(403).json({ erreur: 'Seul le binôme dépose ses livrables' });
  next();
}

// a mettre apres membreDuPfe
function encadrantSeulement(req, res, next) {
  if (req.user.id !== req.pfe.encadrant_id) return res.status(403).json({ erreur: "Réservé à l'encadrant du PFE" });
  next();
}

// renvoie le message d'erreur, null si le commentaire est bon
function erreurDuTexte(texte) {
  if (typeof texte !== 'string' || !texte.trim()) return 'Le commentaire est vide';
  if (texte.trim().length > 2000) return 'Le commentaire est trop long (2000 caractères maximum)';
  return null;
}

// les livrables d'un PFE avec toutes leurs versions, la plus recente en premier (RG-07),
// et les commentaires de chaque version, le plus ancien en premier (UNI-27)
livrablesRouter.get('/pfes/:id/livrables', verifierToken, autoriser('etudiant', 'encadrant'), membreDuPfe(PFE), async (req, res) => {
  const { rows } = await pool.query(
    `SELECT l.id, l.titre,
            json_agg(json_build_object(
              'id', v.id, 'numero', v.numero, 'nomFichier', v.nom_fichier, 'taille', octet_length(v.contenu),
              'statut', v.statut, 'deposePar', v.depose_par, 'date', v.depose_le, 'decideLe', v.decide_le,
              'commentaires', (
                SELECT COALESCE(json_agg(json_build_object(
                  'id', c.id, 'auteurId', c.auteur_id, 'texte', c.texte, 'date', c.cree_le
                ) ORDER BY c.id), '[]') FROM commentaires c WHERE c.version_id = v.id
              )
            ) ORDER BY v.numero DESC) AS versions
     FROM livrables l JOIN versions v ON v.livrable_id = l.id
     WHERE l.pfe_id = $1 GROUP BY l.id ORDER BY l.id DESC`,
    [req.params.id]
  );
  res.json(rows);
});

// deposer un nouveau livrable, qui commence a la version 1 (UNI-26)
livrablesRouter.post(
  '/pfes/:id/livrables', verifierToken, autoriser('etudiant'), membreDuPfe(PFE), binomeSeulement, recevoirFichier,
  async (req, res) => {
    const titre = req.body.titre;
    if (typeof titre !== 'string' || !titre.trim()) return res.status(400).json({ erreur: 'Le titre est obligatoire' });
    if (titre.trim().length > 200) return res.status(400).json({ erreur: 'Le titre est trop long (200 caractères maximum)' });

    // le livrable et sa version dans la meme requete : on ne peut pas avoir l'un sans l'autre
    try {
      const { rows: [livrable] } = await pool.query(
        `WITH l AS (INSERT INTO livrables (pfe_id, titre) VALUES ($1, $2) RETURNING id, titre)
         INSERT INTO versions (livrable_id, numero, nom_fichier, contenu, depose_par) SELECT id, 1, $3, $4, $5 FROM l
         RETURNING livrable_id AS id, numero`,
        [req.params.id, titre.trim(), req.file.originalname, req.file.buffer, req.user.id]
      );
      res.status(201).json(livrable);
    } catch (error) {
      if (error.code !== '23505') throw error;
      res.status(409).json({ erreur: 'Ce livrable existe déjà. Dépose plutôt une nouvelle version.' });
    }
  }
);

// deposer une nouvelle version, les anciennes ne bougent pas (RG-07)
livrablesRouter.post(
  '/livrables/:id/versions', verifierToken, autoriser('etudiant'), membreDuPfe(PFE_DU_LIVRABLE), binomeSeulement, recevoirFichier,
  async (req, res) => {
    // le UPDATE bloque le livrable : deux depots en meme temps n'ont pas le meme numero
    const { rows: [version] } = await pool.query(
      `WITH l AS (UPDATE livrables SET derniere_version = derniere_version + 1 WHERE id = $1 RETURNING id, derniere_version)
       INSERT INTO versions (livrable_id, numero, nom_fichier, contenu, depose_par) SELECT id, derniere_version, $2, $3, $4 FROM l
       RETURNING livrable_id AS id, numero`,
      [req.params.id, req.file.originalname, req.file.buffer, req.user.id]
    );
    res.status(201).json(version);
  }
);

// telecharger le fichier d'une version
livrablesRouter.get('/versions/:id/fichier', verifierToken, autoriser('etudiant', 'encadrant'), membreDuPfe(PFE_DE_LA_VERSION), async (req, res) => {
  const { rows: [version] } = await pool.query('SELECT nom_fichier, contenu FROM versions WHERE id = $1', [req.params.id]);
  // attachment : le navigateur telecharge le fichier, il ne l'ouvre pas dans le site
  res.attachment(version.nom_fichier).set('X-Content-Type-Options', 'nosniff').send(version.contenu);
});

// commenter une version : l'encadrant donne son avis, le binome peut repondre (UNI-27)
livrablesRouter.post(
  '/versions/:id/commentaires', verifierToken, autoriser('etudiant', 'encadrant'), membreDuPfe(PFE_DE_LA_VERSION),
  async (req, res) => {
    const { texte } = req.body || {};
    const erreur = erreurDuTexte(texte);
    if (erreur) return res.status(400).json({ erreur });

    const { rows: [commentaire] } = await pool.query(
      `INSERT INTO commentaires (version_id, auteur_id, texte) VALUES ($1, $2, $3)
       RETURNING id, auteur_id AS "auteurId", texte, cree_le AS "date"`,
      [req.params.id, req.user.id, texte.trim()]
    );
    res.status(201).json(commentaire);
  }
);

// valider une version ou demander une revision (UNI-28)
livrablesRouter.patch(
  '/versions/:id/decision', verifierToken, autoriser('encadrant'), membreDuPfe(PFE_DE_LA_VERSION), encadrantSeulement,
  async (req, res) => {
    const { decision, commentaire } = req.body || {};
    if (decision !== 'valide' && decision !== 'a_revoir') {
      return res.status(400).json({ erreur: 'La décision doit être valide ou a_revoir' });
    }
    // une revision sans commentaire n'aide pas le binome (RG-08)
    const revision = decision === 'a_revoir';
    const erreur = revision && erreurDuTexte(commentaire);
    if (erreur) return res.status(400).json({ erreur });

    // On decide une seule fois, et seulement sur la derniere version.
    // Le commentaire est dans la meme requete : pas de revision enregistree sans lui.
    const { rows: [version] } = await pool.query(
      `WITH v AS (
         UPDATE versions SET statut = $2, decide_par = $3, decide_le = now()
         WHERE id = $1 AND statut = 'depose'
           AND numero = (SELECT derniere_version FROM livrables WHERE id = versions.livrable_id)
         RETURNING id, numero, statut, decide_le AS "decideLe"
       ), c AS (
         INSERT INTO commentaires (version_id, auteur_id, texte) SELECT id, $3, $4 FROM v WHERE $4::text IS NOT NULL
       )
       SELECT * FROM v`,
      [req.params.id, decision, req.user.id, revision ? commentaire.trim() : null]
    );
    if (!version) {
      return res.status(409).json({ erreur: 'Cette version a déjà une décision, ou le binôme en a déposé une plus récente' });
    }
    res.json(version);
  }
);
