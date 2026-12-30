import { useEffect, useState } from 'react';
import { appeler } from '../api.js';
import { Bouton, Carte, FenetreConfirmation, ListeDeroulante, Message, Tableau } from '../components';

// le responsable choisit l'encadrant des candidatures acceptees (UNI-23)
export default function Affectations() {
  const [donnees, setDonnees] = useState(null); // { utilisateurs, aAffecter, affectations }
  const [choix, setChoix] = useState({}); // l'encadrant choisi pour chaque candidature
  const [aConfirmer, setAConfirmer] = useState(null); // la candidature choisie, null = fenetre fermee
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);

  // le service sujets donne seulement les id, les noms viennent du service users
  async function charger() {
    try {
      const [utilisateurs, acceptees, affectations] = await Promise.all([
        appeler('users', '/users'),
        appeler('sujets', '/candidatures?statut=acceptee'),
        appeler('sujets', '/affectations'),
      ]);
      const aAffecter = acceptees.filter((c) => !affectations.some((a) => a.candidatureId === c.id));
      setDonnees({ utilisateurs, aAffecter, affectations });
    } catch (e) {
      setMessage({ type: 'erreur', texte: e.message });
    }
  }

  useEffect(() => { charger(); }, []);

  const alerte = message && <Message type={message.type}>{message.texte}</Message>;
  if (!donnees) return alerte || <p>Chargement…</p>;

  const { utilisateurs, aAffecter, affectations } = donnees;
  const encadrants = utilisateurs.filter((u) => u.actif && u.roles.includes('encadrant'));

  function nomDe(id) {
    const utilisateur = utilisateurs.find((u) => u.id === id);
    return utilisateur ? `${utilisateur.prenom} ${utilisateur.nom}` : 'Utilisateur introuvable';
  }
  const binomeDe = (c) => `${nomDe(c.etudiant1Id)} et ${nomDe(c.etudiant2Id)}`;

  // on propose d'abord l'enseignant qui a depose le sujet, s'il peut encadrer
  function encadrantDe(c) {
    return choix[c.id] ?? (encadrants.some((e) => e.id === c.enseignantId) ? c.enseignantId : '');
  }

  const options = encadrants.map((e) => {
    const nombre = affectations.filter((a) => a.encadrantId === e.id).length;
    return { valeur: e.id, texte: `${nomDe(e.id)} (${nombre} PFE)` };
  });

  async function affecter() {
    setMessage(null);
    setChargement(true);
    const encadrantId = encadrantDe(aConfirmer);
    try {
      await appeler('sujets', '/affectations', { methode: 'POST', corps: { candidatureId: aConfirmer.id, encadrantId } });
      setMessage({ type: 'succes', texte: `${nomDe(encadrantId)} encadre maintenant « ${aConfirmer.sujetTitre} ».` });
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
    await charger(); // meme apres une erreur : la liste a peut etre change entre temps
    setAConfirmer(null);
    setChargement(false);
    window.scrollTo(0, 0); // le message est en haut
  }

  const colonnes = [
    { cle: 'sujetTitre', titre: 'Sujet' },
    { cle: 'binome', titre: 'Binôme', rendu: binomeDe },
    { cle: 'encadrant', titre: 'Encadrant', rendu: (a) => nomDe(a.encadrantId) },
    { cle: 'date', titre: 'Date', rendu: (a) => new Date(a.date).toLocaleDateString('fr-FR') },
  ];

  return (
    <>
      {alerte}

      <h2>Encadrant à choisir</h2>
      {aAffecter.length === 0 && <p className="vide">Aucune candidature acceptée sans encadrant.</p>}
      {aAffecter.map((c) => (
        <Carte
          key={c.id}
          titre={c.sujetTitre}
          actions={<Bouton disabled={!encadrantDe(c) || chargement} onClick={() => setAConfirmer(c)}>Affecter</Bouton>}
        >
          <p>{binomeDe(c)}</p>
          <ListeDeroulante
            label="Encadrant" valeur={encadrantDe(c)} options={options}
            onChange={(id) => setChoix({ ...choix, [c.id]: id })}
          />
        </Carte>
      ))}

      <h2>Affectations</h2>
      <Tableau colonnes={colonnes} lignes={affectations} vide="Aucune affectation pour le moment." />

      <FenetreConfirmation
        ouverte={aConfirmer !== null}
        titre="Affecter l'encadrant"
        texteBouton="Affecter"
        chargement={chargement}
        onConfirmer={affecter}
        onAnnuler={() => setAConfirmer(null)}
      >
        <p>{aConfirmer && `${nomDe(encadrantDe(aConfirmer))} va encadrer ${binomeDe(aConfirmer)} pour « ${aConfirmer.sujetTitre} ».`}</p>
      </FenetreConfirmation>
    </>
  );
}
