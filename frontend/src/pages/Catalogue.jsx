import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { appeler } from '../api.js';
import { Badge, Bouton, Carte, FenetreConfirmation, Message } from '../components';

// voir les sujets acceptes et postuler avec son binome (UNI-21)
// la recherche et les filtres arrivent avec UNI-19
export default function Catalogue() {
  const [sujets, setSujets] = useState(null);
  const [mes, setMes] = useState(null); // { binomeId, candidatures }
  const [choisi, setChoisi] = useState(null); // le sujet auquel on postule, null = fenetre fermee
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);

  async function charger() {
    try {
      const [liste, candidatures] = await Promise.all([
        appeler('sujets', '/catalogue'),
        appeler('sujets', '/candidatures/mes'),
      ]);
      setSujets(liste);
      setMes(candidatures);
    } catch (e) {
      setMessage({ type: 'erreur', texte: e.message });
    }
  }

  useEffect(() => { charger(); }, []);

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

  const alerte = message && <Message type={message.type}>{message.texte}</Message>;
  if (!sujets) return alerte || <p>Chargement…</p>;

  const aUnSujet = mes.candidatures.some((c) => c.statut === 'acceptee');
  const peutPostuler = mes.binomeId !== null && !aUnSujet;

  return (
    <>
      {alerte}
      {mes.binomeId === null && (
        <Message>Il faut un binôme pour postuler. <Link to="/binome">Créer mon binôme</Link></Message>
      )}
      {aUnSujet && <Message>Ton binôme a déjà un sujet.</Message>}

      {sujets.length === 0 && <p className="vide">Aucun sujet au catalogue pour le moment.</p>}
      {sujets.map((s) => {
        const candidature = mes.candidatures.find((c) => c.sujetId === s.id);
        return (
          <Carte
            key={s.id}
            titre={s.titre}
            actions={candidature ? (
              <span className="rangee">Ta candidature : <Badge statut={candidature.statut} /></span>
            ) : (
              <Bouton disabled={!peutPostuler || chargement} onClick={() => setChoisi(s)}>Postuler</Bouton>
            )}
          >
            <p>{s.description}</p>
            <p className="motif">Spécialité : {s.specialite}<br />Domaine : {s.domaine}</p>
          </Carte>
        );
      })}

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
