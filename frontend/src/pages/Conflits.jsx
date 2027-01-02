import { useEffect, useState } from 'react';
import { appeler } from '../api.js';
import { Bouton, Carte, Champ, FenetreConfirmation, Message, Tableau } from '../components';

// le responsable choisit un binome quand plusieurs veulent le meme sujet (UNI-36)
export default function Conflits() {
  const [conflits, setConflits] = useState(null);
  const [etudiants, setEtudiants] = useState([]);
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [choix, setChoix] = useState(null); // { conflit, candidature }, null = fenetre fermee
  const [motif, setMotif] = useState('');
  const [erreurMotif, setErreurMotif] = useState('');

  async function charger() {
    try {
      const [liste, lesConflits] = await Promise.all([
        appeler('users', '/users?role=etudiant'),
        appeler('sujets', '/conflits'),
      ]);
      setEtudiants(liste);
      setConflits(lesConflits);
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

  function ouvrir(conflit, candidature) {
    setMotif('');
    setErreurMotif('');
    setChoix({ conflit, candidature });
  }

  async function resoudre() {
    if (!motif.trim()) return setErreurMotif('Le motif est obligatoire.');
    const { conflit, candidature } = choix;
    setMessage(null);
    setChargement(true);
    try {
      await appeler('sujets', `/conflits/${conflit.sujetId}/resoudre`, {
        methode: 'POST',
        corps: { candidatureId: candidature.id, motif },
      });
      setMessage({ type: 'succes', texte: `« ${conflit.sujetTitre} » est attribué à ${binomeDe(candidature)}.` });
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
    await charger();
    setChoix(null);
    setChargement(false);
    window.scrollTo(0, 0); // le message est en haut
  }

  const colonnes = (conflit) => [
    { cle: 'binome', titre: 'Binôme', rendu: binomeDe },
    { cle: 'date', titre: 'Déposée le', rendu: (c) => new Date(c.date).toLocaleDateString('fr-FR') },
    {
      cle: 'action',
      titre: 'Action',
      rendu: (c) => <Bouton disabled={chargement} onClick={() => ouvrir(conflit, c)}>Choisir</Bouton>,
    },
  ];

  return (
    <>
      {message && <Message type={message.type}>{message.texte}</Message>}

      {conflits?.length === 0 && <p className="vide">Aucun conflit pour le moment.</p>}
      {conflits?.map((conflit) => (
        <Carte key={conflit.sujetId} titre={conflit.sujetTitre}>
          <p>{conflit.candidatures.length} binômes demandent ce sujet.</p>
          <Tableau colonnes={colonnes(conflit)} lignes={conflit.candidatures} />
        </Carte>
      ))}

      <FenetreConfirmation
        ouverte={choix !== null}
        titre="Choisir ce binôme"
        texteBouton="Choisir"
        chargement={chargement}
        onConfirmer={resoudre}
        onAnnuler={() => setChoix(null)}
      >
        <p>{choix && `« ${choix.conflit.sujetTitre} » sera attribué à ${binomeDe(choix.candidature)}.`}</p>
        <Champ label="Motif du refus pour les autres binômes" valeur={motif} onChange={setMotif} erreur={erreurMotif} multiligne />
      </FenetreConfirmation>
    </>
  );
}
