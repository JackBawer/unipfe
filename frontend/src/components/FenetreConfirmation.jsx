import { useEffect, useRef } from 'react';
import Bouton from './Bouton.jsx';

// {ouverte && ...} n'est pas necessaire : passe simplement ouverte={true/false}.
// children : du texte, ou un Champ (par exemple le motif d'un refus)
export default function FenetreConfirmation({
  ouverte, titre, children, texteBouton = 'Confirmer', danger = false, chargement = false, onConfirmer, onAnnuler,
}) {
  const fenetre = useRef(null);

  // <dialog> est une balise HTML : showModal() bloque la page derriere
  useEffect(() => {
    if (ouverte && !fenetre.current.open) fenetre.current.showModal();
    if (!ouverte && fenetre.current.open) fenetre.current.close();
  }, [ouverte]);

  // onCancel = touche Echap
  return (
    <dialog ref={fenetre} className="fenetre" onCancel={(e) => { e.preventDefault(); onAnnuler(); }}>
      <h2>{titre}</h2>
      <div>{children}</div>
      <div className="actions">
        <Bouton variante="secondaire" onClick={onAnnuler}>Annuler</Bouton>
        <Bouton variante={danger ? 'danger' : 'principal'} chargement={chargement} onClick={onConfirmer}>
          {texteBouton}
        </Bouton>
      </div>
    </dialog>
  );
}
