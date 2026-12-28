import { useEffect, useState } from 'react';
import { appeler } from '../api.js';
import { Bouton, Carte, Champ, Message } from '../components';
import { useSession } from '../session.jsx';

export default function Profil() {
  const { setUtilisateur } = useSession();
  const [profil, setProfil] = useState(null);       // ce que le serveur a donne
  const [brouillon, setBrouillon] = useState(null); // ce qu'on est en train d'ecrire
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);

  useEffect(() => {
    appeler('users', '/users/me')
      .then(setProfil)
      .catch((e) => setMessage({ type: 'erreur', texte: e.message }));
  }, []);

  function modifier() {
    setMessage(null);
    setBrouillon({ nom: profil.nom, prenom: profil.prenom, specialite: profil.specialite || '' });
  }

  async function enregistrer(e) {
    e.preventDefault();
    setChargement(true);
    setMessage(null);
    try {
      const nouveau = await appeler('users', '/users/me', { methode: 'PATCH', corps: brouillon });
      setProfil(nouveau);
      setUtilisateur(nouveau); // met a jour le nom dans l'en-tete
      setBrouillon(null);
      setMessage({ type: 'succes', texte: 'Profil enregistré.' });
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
    setChargement(false);
  }

  const changer = (champ) => (valeur) => setBrouillon({ ...brouillon, [champ]: valeur });

  return (
    <>
      {message && <Message type={message.type}>{message.texte}</Message>}
      {!profil && !message && <p>Chargement…</p>}

      {profil && !brouillon && (
        <Carte actions={<Bouton onClick={modifier}>Modifier</Bouton>}>
          <dl className="infos">
            <dt>Prénom</dt><dd>{profil.prenom}</dd>
            <dt>Nom</dt><dd>{profil.nom}</dd>
            <dt>Spécialité</dt><dd>{profil.specialite || 'Non renseignée'}</dd>
            <dt>Email</dt><dd>{profil.email}</dd>
            <dt>Rôles</dt><dd>{profil.roles.join(', ')}</dd>
          </dl>
        </Carte>
      )}

      {brouillon && (
        <form className="carte" onSubmit={enregistrer}>
          <Champ label="Prénom" valeur={brouillon.prenom} onChange={changer('prenom')} />
          <Champ label="Nom" valeur={brouillon.nom} onChange={changer('nom')} />
          <Champ label="Spécialité" valeur={brouillon.specialite} onChange={changer('specialite')} />
          <div className="actions">
            <Bouton variante="secondaire" onClick={() => { setBrouillon(null); setMessage(null); }}>Annuler</Bouton>
            <Bouton type="submit" chargement={chargement}>Enregistrer</Bouton>
          </div>
        </form>
      )}
    </>
  );
}
