// Une ligne par page. Le menu et les droits d'acces viennent de cette liste.
// fichier : le nom du fichier dans src/pages. Pour brancher ta page, cree
// simplement ce fichier : tu n'as rien a changer ici ni dans App.jsx.
export const PAGES = [
  { chemin: '/', titre: 'Accueil', roles: 'tous', fichier: 'Accueil', ticket: 'UNI-10' },
  { chemin: '/catalogue', titre: 'Catalogue', roles: ['etudiant'], fichier: 'Catalogue', ticket: 'UNI-19' },
  { chemin: '/binome', titre: 'Mon binôme', roles: ['etudiant'], fichier: 'MonBinome', ticket: 'UNI-20' },
  { chemin: '/candidatures/mes', titre: 'Mes candidatures', roles: ['etudiant'], fichier: 'MesCandidatures', ticket: 'UNI-24' },
  { chemin: '/pfe', titre: 'PFE', roles: ['etudiant', 'encadrant', 'responsable'], fichier: 'Pfe', ticket: 'UNI-25' },
  { chemin: '/sujets/mes', titre: 'Mes sujets', roles: ['enseignant'], fichier: 'MesSujets', ticket: 'UNI-17' },
  { chemin: '/jurys/mes', titre: 'Mes jurys', roles: ['jury'], fichier: 'MesJurys', ticket: 'UNI-34' },
  { chemin: '/sujets/a-valider', titre: 'Sujets à valider', roles: ['responsable'], fichier: 'SujetsAValider', ticket: 'UNI-18' },
  { chemin: '/candidatures', titre: 'Candidatures', roles: ['responsable'], fichier: 'Candidatures', ticket: 'UNI-22' },
  { chemin: '/affectations', titre: 'Affectations', roles: ['responsable'], fichier: 'Affectations', ticket: 'UNI-23' },
  { chemin: '/conflits', titre: 'Conflits', roles: ['responsable'], fichier: 'Conflits', ticket: 'UNI-36' },
  { chemin: '/dossiers', titre: 'Dossiers à vérifier', roles: ['responsable'], fichier: 'Dossiers', ticket: 'UNI-31' },
  { chemin: '/soutenances', titre: 'Soutenances', roles: ['responsable'], fichier: 'Soutenances', ticket: 'UNI-32' },
  { chemin: '/statistiques', titre: 'Statistiques', roles: ['responsable'], fichier: 'Statistiques', ticket: 'UNI-39' },
  { chemin: '/comptes', titre: 'Comptes', roles: ['admin'], fichier: 'Comptes', ticket: 'UNI-14' },
  { chemin: '/profil', titre: 'Mon profil', roles: 'tous', fichier: 'Profil', ticket: 'UNI-15' },
];

export function aLeDroit(utilisateur, page) {
  if (page.roles === 'tous') return true;
  return page.roles.some((role) => utilisateur.roles.includes(role));
}
