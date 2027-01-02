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

const pfe = {
  id: 1, titre: 'Application de suivi des stages', etudiant1Id: 1, etudiant2Id: 2, encadrantId: 3,
  jalons: [{ id: 1, titre: 'Cadrage', echeance: '2027-02-01', statut: 'a_faire', termineLe: null }],
};
const rendezvous = [];
let dossier = null;
let fichierDossier = null;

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

  const membre = [pfe.etudiant1Id, pfe.etudiant2Id, pfe.encadrantId].includes(moi.id);
  if (route === 'GET /pfes') return ok(membre || moi.roles.includes('responsable') ? [pfe] : []);
  if (route === 'POST /users/noms') return ok(comptes.filter((c) => corps.ids.includes(c.id)));
  if (route === 'GET /pfes/1/livrables') return ok([]);

  if (route === 'GET /pfes/1/rendezvous') return ok([...rendezvous]);
  if (route === 'POST /pfes/1/rendezvous') {
    rendezvous.unshift({ id: rendezvous.length + 1, demandeurId: moi.id, ...corps, statut: 'en_attente' });
    return ok(rendezvous[0]);
  }
  if (route.startsWith('PATCH /rendezvous/')) {
    const choisi = rendezvous.find((r) => r.id === Number(chemin.split('/')[2]));
    choisi.statut = corps.reponse;
    return ok({ ...choisi });
  }

  if (route === 'GET /pfes/1/dossier') return ok({ dossier });
  if (route === 'GET /pfes/1/dossier/fichier') return ok(fichierDossier);
  if (route === 'POST /pfes/1/dossier') {
    fichierDossier = corps.get('fichier');
    dossier = {
      id: 1, statut: 'a_verifier', motif: null, nomFichier: fichierDossier.name, taille: fichierDossier.size,
      deposePar: moi.id, date: new Date().toISOString(),
    };
    return ok(dossier);
  }

  if (route === 'GET /dossiers?statut=a_verifier') {
    return ok(dossier?.statut === 'a_verifier' ? [{ ...pfe, ...dossier, pfeId: pfe.id }] : []);
  }
  if (route === 'PATCH /dossiers/1/decision') {
    dossier = { ...dossier, statut: corps.decision, motif: corps.motif || null };
    return ok(dossier);
  }

  return refus(404, `Route pas encore simulée : ${route}`);
}
