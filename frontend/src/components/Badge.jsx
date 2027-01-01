// <Badge statut="en_attente" /> : tous les statuts du projet sont ici.
const STATUTS = {
  en_attente: ['orange', 'En attente'],
  a_faire: ['orange', 'À faire'],
  a_verifier: ['orange', 'À vérifier'],
  depose: ['orange', 'Déposé'],
  accepte: ['vert', 'Accepté'],
  acceptee: ['vert', 'Acceptée'],
  termine: ['vert', 'Terminé'],
  valide: ['vert', 'Validé'],
  actif: ['vert', 'Actif'],
  refuse: ['rouge', 'Refusé'],
  refusee: ['rouge', 'Refusée'],
  renvoye: ['rouge', 'Renvoyé'],
  en_retard: ['rouge', 'En retard'],
  a_revoir: ['rouge', 'À revoir'],
  attribue: ['gris', 'Déjà pris'],
  close: ['gris', 'Close'],
};

export default function Badge({ statut }) {
  const [couleur, texte] = STATUTS[statut] || ['gris', statut];
  return <span className={`badge badge-${couleur}`}>{texte}</span>;
}
