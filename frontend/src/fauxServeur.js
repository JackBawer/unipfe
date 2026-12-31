// Faux serveur pour "npm run demo" : sert a tester les pages avant que les
// vrais services soient prets. Rafraichir la page remet les donnees a zero.
// Tous les comptes ont le mot de passe : demo1234

const comptes = [
  { id: 1, prenom: 'Amina', nom: 'Test', email: 'etudiant@unipfe.dz', roles: ['etudiant'], specialite: 'Génie logiciel' },
  { id: 2, prenom: 'Yacine', nom: 'Test', email: 'sansbinome@unipfe.dz', roles: ['etudiant'], specialite: 'Génie logiciel' },
  { id: 3, prenom: 'Karim', nom: 'Test', email: 'enseignant@unipfe.dz', roles: ['enseignant', 'encadrant', 'jury'], specialite: 'Réseaux' },
  { id: 4, prenom: 'Nadia', nom: 'Test', email: 'responsable@unipfe.dz', roles: ['responsable'], specialite: '' },
  { id: 5, prenom: 'Samir', nom: 'Test', email: 'admin@unipfe.dz', roles: ['admin'], specialite: '' },
];

const candidatures = [
  { id: 1, sujetId: 11, sujetTitre: 'Détection de plagiat dans le code source', date: '2026-12-29T09:10:00Z', statut: 'en_attente', motif: null },
  { id: 2, sujetId: 12, sujetTitre: 'Suivi de colis en temps réel', date: '2026-12-28T15:30:00Z', statut: 'refusee', motif: 'Sujet réservé à la spécialité Réseaux.' },
];

const ok = (donnees) => ({ code: 200, donnees });
const refus = (code, erreur) => ({ code, donnees: { erreur } });

export async function repondre(chemin, methode, corps, token) {
  await new Promise((fini) => setTimeout(fini, 300)); // imite le temps du reseau
  const route = `${methode} ${chemin}`;

  if (route === 'POST /auth/login') {
    const compte = comptes.find((c) => c.email === corps.email);
    if (!compte || corps.motDePasse !== 'demo1234') return refus(401, 'Email ou mot de passe incorrect');
    return ok({ token: `faux-${compte.id}`, user: compte });
  }

  const moi = comptes.find((c) => token === `faux-${c.id}`);
  if (!moi) return refus(401, 'Tu dois te connecter');

  if (route === 'GET /auth/me' || route === 'GET /users/me') return ok({ ...moi });

  if (route === 'PATCH /users/me') {
    if (!corps.nom?.trim() || !corps.prenom?.trim()) return refus(400, 'Le nom et le prénom sont obligatoires');
    Object.assign(moi, { nom: corps.nom.trim(), prenom: corps.prenom.trim(), specialite: corps.specialite });
    return ok({ ...moi });
  }

  if (route === 'GET /candidatures/mes') {
    if (moi.id === 1) return ok({ binomeId: 7, candidatures });
    return ok({ binomeId: null, candidatures: [] });
  }

  return refus(404, `Route pas encore simulée : ${route}`);
}
