// Faux serveur pour "npm run demo" : sert a tester les pages avant que les
// vrais services soient prets. Rafraichir la page remet les donnees a zero.

const refus = (code, erreur) => ({ code, donnees: { erreur } });

export async function repondre(chemin, methode, corps, token) {
  await new Promise((fini) => setTimeout(fini, 300)); // imite le temps du reseau
  const route = `${methode} ${chemin}`;

  // Une ancienne connexion est encore dans le navigateur : on l'oublie
  if (route === 'GET /auth/me') return refus(401, 'Tu dois te connecter');

  return refus(404, `Route pas encore simulée : ${route}`);
}
