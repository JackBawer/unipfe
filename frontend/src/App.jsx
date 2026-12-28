import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { Carte, Message, MiseEnPage } from './components';
import { aLeDroit, PAGES } from './menu.js';
import Demo from './pages/Demo.jsx';
import { useSession } from './session.jsx';

// Vite charge tous les fichiers de src/pages. Si un fichier n'existe pas encore,
// trouverPage renvoie undefined et on affiche "Page à venir".
const FICHIERS = import.meta.glob('./pages/*.jsx', { eager: true });
const trouverPage = (nom) => FICHIERS[`./pages/${nom}.jsx`]?.default;

// Sans connexion : retour a /connexion. Sans le bon role : page refusee.
// Le serveur verifie aussi les droits, c'est lui qui protege vraiment.
function PagePrivee({ page }) {
  const { utilisateur } = useSession();
  if (!utilisateur) return <Navigate to="/connexion" replace />;

  const Contenu = trouverPage(page.fichier);
  return (
    <MiseEnPage>
      <h1>{page.titre}</h1>
      {!aLeDroit(utilisateur, page) ? (
        <Message type="erreur">Tu n'as pas accès à cette page.</Message>
      ) : Contenu ? (
        <Contenu />
      ) : (
        <Carte titre="Page à venir">Cette page arrive avec le ticket {page.ticket}.</Carte>
      )}
    </MiseEnPage>
  );
}

export default function App() {
  const { chargement, erreur } = useSession();
  if (chargement) return <p className="centre">Chargement…</p>;
  if (erreur) return <div className="centre"><Message type="erreur">{erreur}</Message></div>;

  const Connexion = trouverPage('Connexion');
  return (
    <Routes>
      <Route
        path="/connexion"
        element={Connexion ? <Connexion /> : (
          <div className="centre">
            <p>La page de connexion arrive avec le ticket UNI-12.</p>
            <p><Link to="/demo">Voir les composants</Link></p>
          </div>
        )}
      />
      <Route path="/demo" element={<Demo />} />
      {PAGES.map((page) => (
        <Route key={page.chemin} path={page.chemin} element={<PagePrivee page={page} />} />
      ))}
      <Route
        path="*"
        element={<div className="centre"><p>Cette page n'existe pas. <Link to="/">Retour à l'accueil</Link></p></div>}
      />
    </Routes>
  );
}
