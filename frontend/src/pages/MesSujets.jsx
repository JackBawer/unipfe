import { useState } from 'react';
import { appeler } from '../api.js';
import { Bouton, Champ, Message } from '../components';

const VIDE = { titre: '', description: '', specialite: '', domaine: '' };

// formulaire pour ajouter un sujet, la liste sera faite dans UNI-17
export default function MesSujets() {
  const [sujet, setSujet] = useState(VIDE);
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);

  const changer = (champ) => (valeur) => setSujet({ ...sujet, [champ]: valeur });

  async function envoyer(e) {
    e.preventDefault();
    setMessage(null);
    setChargement(true);
    try {
      await appeler('sujets', '/sujets', { methode: 'POST', corps: sujet });
      setSujet(VIDE); // on vide le formulaire
      setMessage({ type: 'succes', texte: 'Sujet envoyé, il est en attente de validation.' });
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
    setChargement(false);
  }

  return (
    <form className="carte" onSubmit={envoyer}>
      <h2>Proposer un sujet</h2>
      {message && <Message type={message.type}>{message.texte}</Message>}
      <Champ label="Titre" valeur={sujet.titre} onChange={changer('titre')} maxLength={200} required />
      <Champ label="Description" valeur={sujet.description} onChange={changer('description')} multiligne required />
      <Champ label="Spécialité" valeur={sujet.specialite} onChange={changer('specialite')} maxLength={255} required />
      <Champ label="Domaine" valeur={sujet.domaine} onChange={changer('domaine')} maxLength={100} required />
      <div className="actions">
        <Bouton type="submit" chargement={chargement}>Proposer le sujet</Bouton>
      </div>
    </form>
  );
}
