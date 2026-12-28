// Toutes les pages passent par ce fichier pour parler aux services.
//
// Exemples :
//   const sujets = await appeler('sujets', '/catalogue');
//   await appeler('sujets', '/candidatures', { methode: 'POST', corps: { sujetId: 3 } });
//
// Si le service repond par une erreur, appeler() lance une Error :
//   erreur.message = le texte a afficher, erreur.code = 400, 403, 409...

const ADRESSES = {
  users: import.meta.env.VITE_USERS_URL || 'http://localhost:4001',
  sujets: import.meta.env.VITE_SUJETS_URL || 'http://localhost:4002',
  suivi: import.meta.env.VITE_SUIVI_URL || 'http://localhost:4003',
};

const FAUX_SERVEUR = import.meta.env.VITE_FAUX_SERVEUR === 'true';
const CLE_TOKEN = 'unipfe_token';

export function lireToken() {
  return localStorage.getItem(CLE_TOKEN);
}

export function garderToken(token) {
  localStorage.setItem(CLE_TOKEN, token);
}

export function supprimerToken() {
  localStorage.removeItem(CLE_TOKEN);
}

function creerErreur(message, code) {
  const erreur = new Error(message);
  erreur.code = code;
  return erreur;
}

// Renvoie { code, donnees }
async function envoyer(service, chemin, methode, corps) {
  if (FAUX_SERVEUR) {
    const { repondre } = await import('./fauxServeur.js');
    return repondre(chemin, methode, corps, lireToken());
  }

  const enTetes = {};
  if (lireToken()) enTetes.Authorization = `Bearer ${lireToken()}`;

  // Un fichier part dans un FormData : le navigateur met lui-meme le bon type
  const estUnFichier = corps instanceof FormData;
  if (corps && !estUnFichier) enTetes['Content-Type'] = 'application/json';

  let reponse;
  try {
    reponse = await fetch(ADRESSES[service] + chemin, {
      method: methode,
      headers: enTetes,
      body: corps && !estUnFichier ? JSON.stringify(corps) : corps,
    });
  } catch {
    throw creerErreur(`Le service ${service} ne répond pas. Réessaie dans un instant.`, 0);
  }

  // Si la reponse est vide ou n'est pas du JSON, on continue avec null
  const donnees = await reponse.json().catch(() => null);
  return { code: reponse.status, donnees };
}

export async function appeler(service, chemin, { methode = 'GET', corps } = {}) {
  const { code, donnees } = await envoyer(service, chemin, methode, corps);
  if (code >= 200 && code < 300) return donnees;

  // 401 = token absent ou expire : retour a la connexion.
  // Sauf pour /auth/login, ou 401 veut dire "mauvais mot de passe".
  if (code === 401 && chemin !== '/auth/login') {
    supprimerToken();
    window.dispatchEvent(new Event('session-expiree'));
  }
  throw creerErreur(donnees?.erreur || `Erreur ${code}`, code);
}

// Telecharge un fichier protege. Un simple lien <a href> n'enverrait pas le token.
export async function telecharger(service, chemin, nom) {
  let contenu;
  if (FAUX_SERVEUR) {
    contenu = (await envoyer(service, chemin, 'GET')).donnees;
  } else {
    let reponse;
    try {
      reponse = await fetch(ADRESSES[service] + chemin, { headers: { Authorization: `Bearer ${lireToken()}` } });
    } catch {
      throw creerErreur(`Le service ${service} ne répond pas. Réessaie dans un instant.`, 0);
    }
    if (!reponse.ok) {
      const donnees = await reponse.json().catch(() => null);
      throw creerErreur(donnees?.erreur || `Erreur ${reponse.status}`, reponse.status);
    }
    contenu = await reponse.blob();
  }

  // On cree un lien invisible vers le fichier et on clique dessus
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(contenu);
  lien.download = nom;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 10000);
}
