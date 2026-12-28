// Garde l'utilisateur connecte et le donne a toutes les pages :
//   const { utilisateur, connecter, deconnecter } = useSession();
import { createContext, useContext, useEffect, useState } from 'react';
import { appeler, garderToken, lireToken, supprimerToken } from './api.js';

const SessionContexte = createContext(null);

export function useSession() {
  return useContext(SessionContexte);
}

export function SessionProvider({ children }) {
  const [utilisateur, setUtilisateur] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState('');

  // Au demarrage (ou apres un rafraichissement) : si on a un token,
  // on demande au serveur a qui il appartient.
  useEffect(() => {
    async function retrouverSession() {
      if (lireToken()) {
        try {
          setUtilisateur(await appeler('users', '/auth/me'));
        } catch (e) {
          if (e.code !== 401) setErreur(e.message);
        }
      }
      setChargement(false);
    }
    retrouverSession();

    // api.js envoie cet evenement quand un service repond 401
    const oublier = () => setUtilisateur(null);
    window.addEventListener('session-expiree', oublier);
    return () => window.removeEventListener('session-expiree', oublier);
  }, []);

  async function connecter(email, motDePasse) {
    const { token, user } = await appeler('users', '/auth/login', {
      methode: 'POST',
      corps: { email, motDePasse },
    });
    garderToken(token);
    setErreur('');
    setUtilisateur(user);
  }

  function deconnecter() {
    supprimerToken();
    setUtilisateur(null);
  }

  return (
    <SessionContexte.Provider
      value={{ utilisateur, setUtilisateur, chargement, erreur, connecter, deconnecter }}
    >
      {children}
    </SessionContexte.Provider>
  );
}
