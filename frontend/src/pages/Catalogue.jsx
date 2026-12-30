import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { appeler } from '../api.js';
import { Badge, Bouton, Carte, Champ, FenetreConfirmation, Message } from '../components';

const VIDE = { q: '', specialite: '', domaine: '' };

// les sujets acceptes, avec recherche et filtres (UNI-19), et postuler avec son binome (UNI-21)
export default function Catalogue() {
  const [sujets, setSujets] = useState(null);
  const [mes, setMes] = useState(null); // { binomeId, candidatures }
  const [choisi, setChoisi] = useState(null); // le sujet auquel on postule, null = fenetre fermee
  const [filtres, setFiltres] = useState(VIDE);
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);

  async function charger(f = filtres) {
    try {
      const [liste, candidatures] = await Promise.all([
        appeler('sujets', `/catalogue?${new URLSearchParams(f)}`),
        appeler('sujets', '/candidatures/mes'),
      ]);
      setSujets(liste);
      setMes(candidatures);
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

  async function postuler() {
    setMessage(null);
    setChargement(true);
    try {
      await appeler('sujets', '/candidatures', { methode: 'POST', corps: { sujetId: choisi.id } });
      setMessage({ type: 'succes', texte: `Candidature envoyée pour « ${choisi.titre} ».` });
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
    await charger(); // meme apres une erreur : le binome ou le sujet a peut etre change entre temps
    setChoisi(null);
    setChargement(false);
    window.scrollTo(0, 0); // le message est en haut
  }

  const sansBinome = mes !== null && mes.binomeId === null;
  const aUnSujet = mes !== null && mes.candidatures.some((c) => c.statut === 'acceptee');

  // le bouton Postuler, ou le statut si le binome a deja postule
  function action(sujet) {
    const candidature = mes.candidatures.find((c) => c.sujetId === sujet.id);
    if (candidature) return <span className="rangee">Ta candidature : <Badge statut={candidature.statut} /></span>;
    return <Bouton disabled={sansBinome || aUnSujet || chargement} onClick={() => setChoisi(sujet)}>Postuler</Bouton>;
  }

  return (
    <>
      {message && <Message type={message.type}>{message.texte}</Message>}
      {sansBinome && <Message>Il faut un binôme pour postuler. <Link to="/binome">Créer mon binôme</Link></Message>}
      {aUnSujet && <Message>Ton binôme a déjà un sujet.</Message>}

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
        <Carte key={s.id} titre={s.titre} actions={action(s)}>
          <p>{s.description}</p>
          <p className="motif">Spécialité : {s.specialite}<br />Domaine : {s.domaine}</p>
        </Carte>
      ))}

      <FenetreConfirmation
        ouverte={choisi !== null}
        titre="Postuler à ce sujet"
        texteBouton="Postuler"
        chargement={chargement}
        onConfirmer={postuler}
        onAnnuler={() => setChoisi(null)}
      >
        <p>{choisi?.titre}</p>
        <p>La candidature est envoyée au nom de ton binôme.</p>
      </FenetreConfirmation>
    </>
  );
}
