import { useEffect, useState } from 'react';
import { appeler } from '../api.js';
import { Bouton, Carte, Champ, Message } from '../components';

const VIDE = { q: '', specialite: '', domaine: '' };

// les sujets acceptes, avec recherche et filtres (UNI-19)
export default function Catalogue() {
  const [sujets, setSujets] = useState(null);
  const [filtres, setFiltres] = useState(VIDE);
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);

  async function charger(f = filtres) {
    try {
      setSujets(await appeler('sujets', `/catalogue?${new URLSearchParams(f)}`));
    } catch (e) {
      setMessage({ type: 'erreur', texte: e.message });
    }
  }

  useEffect(() => { charger(); }, []);

  const changer = (champ) => (valeur) => setFiltres({ ...filtres, [champ]: valeur });

  async function rechercher(f) {
    setMessage(null);
    setFiltres(f);
    setChargement(true);
    await charger(f);
    setChargement(false);
  }

  return (
    <>
      {message && <Message type={message.type}>{message.texte}</Message>}

      <form className="carte" onSubmit={(e) => { e.preventDefault(); rechercher(filtres); }}>
        <div className="filtres">
          <Champ label="Mot-clé" valeur={filtres.q} onChange={changer('q')} />
          <Champ label="Spécialité" valeur={filtres.specialite} onChange={changer('specialite')} />
          <Champ label="Domaine" valeur={filtres.domaine} onChange={changer('domaine')} />
        </div>
        <div className="actions">
          <Bouton variante="secondaire" disabled={chargement} onClick={() => rechercher(VIDE)}>Effacer</Bouton>
          <Bouton type="submit" chargement={chargement}>Rechercher</Bouton>
        </div>
      </form>

      {sujets?.length === 0 && <p className="vide">Aucun sujet trouvé.</p>}
      {sujets?.map((s) => (
        <Carte key={s.id} titre={s.titre}>
          <p>{s.description}</p>
          <p className="motif">Spécialité : {s.specialite}<br />Domaine : {s.domaine}</p>
        </Carte>
      ))}
    </>
  );
}
