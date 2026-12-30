import { pool } from './db.js';

// Une seule modification de la table a la fois, les autres attendent. Sans ca, deux
// clics en meme temps pourraient passer tous les deux les verifications.
// action renvoie { code, corps } : la reponse a envoyer.
export async function modifierTable(res, table, action) {
  const client = await pool.connect();
  let resultat;
  try {
    await client.query('BEGIN');
    await client.query(`LOCK TABLE ${table} IN SHARE ROW EXCLUSIVE MODE`);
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

export const refus = (code, erreur) => ({ code, corps: { erreur } });
