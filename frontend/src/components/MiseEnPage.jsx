import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { aLeDroit, PAGES } from '../menu.js';
import { useSession } from '../session.jsx';
import Bouton from './Bouton.jsx';

export default function MiseEnPage({ children }) {
  const { utilisateur, deconnecter } = useSession();
  const [menuOuvert, setMenuOuvert] = useState(false); // sert seulement sur telephone

  return (
    <div className="page">
      <header className="en-tete">
        <button
          type="button" className="bouton-menu" aria-expanded={menuOuvert}
          onClick={() => setMenuOuvert(!menuOuvert)}
        >
          Menu
        </button>
        <NavLink to="/" className="logo"><img src="/logo.svg" alt="" />UniPFE</NavLink>
        <span className="nom-utilisateur">{utilisateur.prenom} {utilisateur.nom}</span>
        <Bouton variante="secondaire" onClick={deconnecter}>Se déconnecter</Bouton>
      </header>

      <nav className={menuOuvert ? 'menu menu-ouvert' : 'menu'} aria-label="Menu principal">
        {PAGES.filter((page) => aLeDroit(utilisateur, page)).map((page) => (
          <NavLink key={page.chemin} to={page.chemin} end onClick={() => setMenuOuvert(false)}>
            {page.titre}
          </NavLink>
        ))}
      </nav>

      <main className="contenu">{children}</main>
    </div>
  );
}
