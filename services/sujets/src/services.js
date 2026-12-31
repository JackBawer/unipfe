// Les appels vers les autres services
const USERS_URL = process.env.USERS_URL || 'http://localhost:4001';
const SUIVI_URL = process.env.SUIVI_URL || 'http://localhost:4003';

// renvoie le JSON de la reponse, null si le service ne repond pas ou renvoie une erreur
async function demander(url, options) {
  try {
    const reponse = await fetch(url, { ...options, signal: AbortSignal.timeout(5000) });
    if (!reponse.ok) throw new Error(`code ${reponse.status}`);
    return await reponse.json();
  } catch (error) {
    console.error(`${url} :`, error.message);
    return null;
  }
}

// on transmet le token recu : le service users verifie lui-meme les droits
export function listerUtilisateurs(req, role) {
  return demander(`${USERS_URL}/users?role=${role}`, { headers: { Authorization: req.headers.authorization } });
}

export function creerPfe(pfe) {
  return demander(`${SUIVI_URL}/pfes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-internal-key': process.env.INTERNAL_KEY || '' },
    body: JSON.stringify(pfe)
  });
}
