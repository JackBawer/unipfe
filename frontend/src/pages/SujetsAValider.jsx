import { useEffect, useState } from 'react';
import { appeler } from '../api.js';
import { Bouton, Carte, Champ, FenetreConfirmation, Message } from '../components';

// le responsable accepte ou refuse les sujets (UNI-18)
export default function SujetsAValider() {
  const [sujets, setSujets] = useState(null);
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [aRefuser, setARefuser] = useState(null); // le sujet qu'on refuse, null = fenetre fermee
  const [motif, setMotif] = useState('');
  const [erreurMotif, setErreurMotif] = useState('');

  function charger() {
    appeler('sujets', '/sujets?statut=en_attente')
      .then(setSujets)
      .catch((e) => setMessage({ type: 'erreur', texte: e.message }));
  }

  useEffect(charger, []);

  async function decider(sujet, corps) {
    setMessage(null);
    setChargement(true);
    try {
      await appeler('sujets', `/sujets/${sujet.id}/decision`, { methode: 'PATCH', corps });
      setSujets(sujets.filter((s) => s.id !== sujet.id));
      setMessage({ type: 'succes', texte: `« ${sujet.titre} » est ${corps.decision === 'accepte' ? 'accepté' : 'refusé'}.` });
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
      charger(); // la liste a peut etre change entre temps
    }
    setARefuser(null);
    setChargement(false);
    window.scrollTo(0, 0); // le message est en haut
  }

  function ouvrirRefus(sujet) {
    setMotif('');
    setErreurMotif('');
    setARefuser(sujet);
  }

  function refuser() {
    if (!motif.trim()) return setErreurMotif('Le motif est obligatoire.');
    decider(aRefuser, { decision: 'refuse', motif });
  }

  return (
    <>
      {message && <Message type={message.type}>{message.texte}</Message>}

      {sujets?.length === 0 && <p className="vide">Aucun sujet à valider.</p>}
      {sujets?.map((s) => (
        <Carte
          key={s.id}
          titre={s.titre}
          actions={(
            <>
              <Bouton variante="danger" disabled={chargement} onClick={() => ouvrirRefus(s)}>Refuser</Bouton>
              <Bouton disabled={chargement} onClick={() => decider(s, { decision: 'accepte' })}>Accepter</Bouton>
            </>
          )}
        >
          <p>{s.description}</p>
          <p className="motif">Spécialité : {s.specialite}<br />Domaine : {s.domaine}</p>
        </Carte>
      ))}

      <FenetreConfirmation
        ouverte={aRefuser !== null}
        titre="Refuser le sujet"
        texteBouton="Refuser"
        danger
        chargement={chargement}
        onConfirmer={refuser}
        onAnnuler={() => setARefuser(null)}
      >
        <p>{aRefuser?.titre}</p>
        <Champ label="Motif" valeur={motif} onChange={setMotif} erreur={erreurMotif} multiligne />
      </FenetreConfirmation>
    </>
  );
}
