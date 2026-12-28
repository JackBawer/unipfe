import { Link } from 'react-router-dom';
import { Carte } from '../components';
import { aLeDroit, PAGES } from '../menu.js';
import { useSession } from '../session.jsx';

// Page simple en attendant le tableau de bord de Rouane (UNI-38)
export default function Accueil() {
  const { utilisateur } = useSession();
  const pages = PAGES.filter((page) => page.chemin !== '/' && aLeDroit(utilisateur, page));
  return (
    <Carte titre={`Bonjour ${utilisateur.prenom}`}>
      <ul className="raccourcis">
        {pages.map((page) => <li key={page.chemin}><Link to={page.chemin}>{page.titre}</Link></li>)}
      </ul>
    </Carte>
  );
}
