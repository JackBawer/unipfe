import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Bouton, Champ, Message } from '../components';
import { useSession } from '../session.jsx';

export default function Connexion() {
  const { utilisateur, connecter } = useSession();
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(false);

  // Deja connecte (ou connexion reussie) : on va a l'accueil
  if (utilisateur) return <Navigate to="/" replace />;

  async function envoyer(e) {
    e.preventDefault(); // empeche le navigateur de recharger la page
    setErreur('');
    setChargement(true);
    try {
      await connecter(email.trim(), motDePasse);
    } catch (err) {
      setErreur(err.message);
      setChargement(false);
    }
  }

  return (
    <main className="connexion">
      <form className="carte" onSubmit={envoyer}>
        <p className="logo"><img src="/logo.svg" alt="" />UniPFE</p>
        <h1>Connexion</h1>
        <Message type="erreur">{erreur}</Message>
        <Champ label="Email" type="email" valeur={email} onChange={setEmail} autoComplete="username" required />
        <Champ
          label="Mot de passe" type="password" valeur={motDePasse} onChange={setMotDePasse}
          autoComplete="current-password" required
        />
        <Bouton type="submit" chargement={chargement}>Se connecter</Bouton>
      </form>
    </main>
  );
}
