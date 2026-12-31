import { useEffect, useState } from 'react';
import { appeler } from '../api.js';
import { Bouton, Carte, Champ, FenetreConfirmation, Message } from '../components';

// le responsable accepte ou refuse les candidatures (UNI-22)
export default function Candidatures() {
  const [candidatures, setCandidatures] = useState(null);
  const [etudiants, setEtudiants] = useState([]);
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [aAccepter, setAAccepter] = useState(null); // la candidature choisie, null = fenetre fermee
  const [aRefuser, setARefuser] = useState(null);
  const [motif, setMotif] = useState('');
  const [erreurMotif, setErreurMotif] = useState('');

  // le service sujets donne seulement les id, les noms viennent du service users
  async function charger() {
    try {
      const [liste, enAttente] = await Promise.all([
        appeler('users', '/users?role=etudiant'),
        appeler('sujets', '/candidatures?statut=en_attente'),
      ]);
      setEtudiants(liste);
      setCandidatures(enAttente);
    } catch (e) {
      setMessage({ type: 'erreur', texte: e.message });
    }
  }

  useEffect(() => { charger(); }, []);

  function nomDe(id) {
    const etudiant = etudiants.find((e) => e.id === id);
    return etudiant ? `${etudiant.prenom} ${etudiant.nom}` : 'Étudiant introuvable';
  }
  const binomeDe = (c) => `${nomDe(c.etudiant1Id)} et ${nomDe(c.etudiant2Id)}`;
  const nombrePour = (sujetId) => candidatures.filter((c) => c.sujetId === sujetId).length;

  async function decider(candidature, corps) {
    setMessage(null);
    setChargement(true);
    try {
      await appeler('sujets', `/candidatures/${candidature.id}/decision`, { methode: 'PATCH', corps });
      const resultat = corps.decision === 'accepte' ? 'acceptée' : 'refusée';
      setMessage({ type: 'succes', texte: `Candidature de ${binomeDe(candidature)} ${resultat} pour « ${candidature.sujetTitre} ».` });
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
    await charger(); // accepter ferme aussi d'autres candidatures
    setAAccepter(null);
    setARefuser(null);
    setChargement(false);
    window.scrollTo(0, 0); // le message est en haut
  }

  function ouvrirRefus(candidature) {
    setMotif('');
    setErreurMotif('');
    setARefuser(candidature);
  }

  function refuser() {
    if (!motif.trim()) return setErreurMotif('Le motif est obligatoire.');
    decider(aRefuser, { decision: 'refuse', motif });
  }

  return (
    <>
      {message && <Message type={message.type}>{message.texte}</Message>}

      {candidatures?.length === 0 && <p className="vide">Aucune candidature en attente.</p>}
      {candidatures?.map((c) => (
        <Carte
          key={c.id}
          titre={c.sujetTitre}
          actions={(
            <>
              <Bouton variante="danger" disabled={chargement} onClick={() => ouvrirRefus(c)}>Refuser</Bouton>
              <Bouton disabled={chargement} onClick={() => setAAccepter(c)}>Accepter</Bouton>
            </>
          )}
        >
          <p>{binomeDe(c)}</p>
          <p className="motif">
            Déposée le {new Date(c.date).toLocaleDateString('fr-FR')}
            {nombrePour(c.sujetId) > 1 && <><br />{nombrePour(c.sujetId)} binômes demandent ce sujet</>}
          </p>
        </Carte>
      ))}

      <FenetreConfirmation
        ouverte={aAccepter !== null}
        titre="Accepter la candidature"
        texteBouton="Accepter"
        chargement={chargement}
        onConfirmer={() => decider(aAccepter, { decision: 'accepte' })}
        onAnnuler={() => setAAccepter(null)}
      >
        <p>{aAccepter && `« ${aAccepter.sujetTitre} » sera attribué à ${binomeDe(aAccepter)}.`}</p>
        <p>Les autres candidatures à ce sujet et celles de ce binôme seront closes.</p>
      </FenetreConfirmation>

      <FenetreConfirmation
        ouverte={aRefuser !== null}
        titre="Refuser la candidature"
        texteBouton="Refuser"
        danger
        chargement={chargement}
        onConfirmer={refuser}
        onAnnuler={() => setARefuser(null)}
      >
        <p>{aRefuser && `${binomeDe(aRefuser)}, pour « ${aRefuser.sujetTitre} »`}</p>
        <Champ label="Motif" valeur={motif} onChange={setMotif} erreur={erreurMotif} multiligne />
      </FenetreConfirmation>
    </>
  );
}
