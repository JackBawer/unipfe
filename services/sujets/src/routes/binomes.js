import express from 'express';
import { pool } from '../db.js';
import { verifierToken } from '../middleware/verifierToken.js';

export const binomesRouter = express.Router();

const USERS_URL = process.env.USERS_URL || 'http://localhost:4001';

// etudiant1 = celui qui invite, etudiant2 = celui qui est invite
const COLONNES = `id, etudiant1_id AS "etudiant1Id", etudiant2_id AS "etudiant2Id", statut, cree_le AS "date"`;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function etudiantSeulement(req, res, next) {
  if (!req.user.roles.includes('etudiant')) return res.status(403).json({ erreur: 'Réservé aux étudiants' });
  next();
}

// Une seule modification des binomes a la fois. Sans ca, deux reponses envoyees
// en meme temps pourraient mettre un etudiant dans deux binomes (RG-03).
// action renvoie { code, corps } : la reponse a envoyer.
async function modifierBinomes(res, action) {
  const client = await pool.connect();
  let resultat;
  try {
    await client.query('BEGIN');
    await client.query('LOCK TABLE binomes IN SHARE ROW EXCLUSIVE MODE');
    resultat = await action(client);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
  res.status(resultat.code).json(resultat.corps);
}

const refus = (code, erreur) => ({ code, corps: { erreur } });

// inviter un etudiant (UNI-20)
binomesRouter.post('/binomes', verifierToken, etudiantSeulement, async (req, res) => {
  const moi = req.user.id;
  const invite = String(req.body?.etudiantId || '').toLowerCase();
  if (!UUID.test(invite)) return res.status(400).json({ erreur: "L'étudiant à inviter est obligatoire" });
  if (invite === moi) return res.status(400).json({ erreur: "Impossible de s'inviter soi-même" });

  // les comptes sont dans le service users : on lui demande si c'est bien un etudiant
  let etudiants;
  try {
    const reponse = await fetch(`${USERS_URL}/users?role=etudiant`, {
      headers: { Authorization: req.headers.authorization },
      signal: AbortSignal.timeout(5000)
    });
    if (!reponse.ok) throw new Error(`code ${reponse.status}`);
    etudiants = await reponse.json();
  } catch (error) {
    console.error('Service users :', error.message);
    return res.status(503).json({ erreur: 'Le service users ne répond pas. Réessaie dans un instant.' });
  }
  if (!etudiants.some((e) => e.id === invite)) return res.status(404).json({ erreur: 'Étudiant introuvable' });

  await modifierBinomes(res, async (client) => {
    // les binomes actifs de l'un ou l'autre, et les invitations entre les deux
    const { rows } = await client.query(
      `SELECT ${COLONNES} FROM binomes
       WHERE (statut = 'actif' AND (etudiant1_id IN ($1, $2) OR etudiant2_id IN ($1, $2)))
          OR (statut = 'en_attente' AND etudiant1_id IN ($1, $2) AND etudiant2_id IN ($1, $2))`,
      [moi, invite]
    );
    const actifs = rows.filter((b) => b.statut === 'actif');
    if (actifs.some((b) => b.etudiant1Id === moi || b.etudiant2Id === moi)) return refus(409, 'Tu as déjà un binôme');
    if (actifs.length > 0) return refus(409, 'Cet étudiant a déjà un binôme');
    if (rows.length > 0) return refus(409, 'Une invitation est déjà en attente entre vous deux');

    const { rows: [binome] } = await client.query(
      `INSERT INTO binomes (etudiant1_id, etudiant2_id) VALUES ($1, $2) RETURNING ${COLONNES}`,
      [moi, invite]
    );
    return { code: 201, corps: binome };
  });
});

// mon binome et mes invitations (UNI-20)
binomesRouter.get('/binomes/moi', verifierToken, etudiantSeulement, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${COLONNES} FROM binomes WHERE etudiant1_id = $1 OR etudiant2_id = $1 ORDER BY id DESC`,
    [req.user.id]
  );
  res.json({
    binome: rows.find((b) => b.statut === 'actif') || null,
    recues: rows.filter((b) => b.statut === 'en_attente' && b.etudiant2Id === req.user.id),
    envoyees: rows.filter((b) => b.statut !== 'actif' && b.etudiant1Id === req.user.id)
  });
});

// accepter ou refuser une invitation (UNI-20)
binomesRouter.patch('/binomes/:id/reponse', verifierToken, etudiantSeulement, async (req, res) => {
  if (!/^\d{1,9}$/.test(req.params.id)) return res.status(404).json({ erreur: 'Invitation introuvable' });

  const { reponse } = req.body || {};
  if (reponse !== 'accepte' && reponse !== 'refuse') {
    return res.status(400).json({ erreur: 'La réponse doit être accepte ou refuse' });
  }

  await modifierBinomes(res, async (client) => {
    const { rows: [invitation] } = await client.query(`SELECT ${COLONNES} FROM binomes WHERE id = $1`, [req.params.id]);
    if (!invitation) return refus(404, 'Invitation introuvable');
    if (invitation.etudiant2Id !== req.user.id) return refus(403, "Seul l'étudiant invité peut répondre");
    if (invitation.statut !== 'en_attente') return refus(409, "Cette invitation n'est plus en attente");

    const { rows: [binome] } = await client.query(
      `UPDATE binomes SET statut = $1, repondu_le = now() WHERE id = $2 RETURNING ${COLONNES}`,
      [reponse === 'accepte' ? 'actif' : 'refuse', invitation.id]
    );

    // un seul binome par etudiant (RG-03) : les autres invitations des deux sont refusees
    if (reponse === 'accepte') {
      await client.query(
        `UPDATE binomes SET statut = 'refuse', repondu_le = now()
         WHERE statut = 'en_attente' AND (etudiant1_id IN ($1, $2) OR etudiant2_id IN ($1, $2))`,
        [invitation.etudiant1Id, invitation.etudiant2Id]
      );
    }
    return { code: 200, corps: binome };
  });
});
