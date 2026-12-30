import { useEffect, useState } from 'react';
import { appeler } from '../api.js';
import { Badge, Bouton, Carte, FenetreConfirmation, ListeDeroulante, Message, Tableau } from '../components';
import { useSession } from '../session.jsx';

// inviter un etudiant, repondre a une invitation, voir son binome (UNI-20)
export default function MonBinome() {
  const { utilisateur } = useSession();
  const [donnees, setDonnees] = useState(null); // { binome, recues, envoyees }
  const [etudiants, setEtudiants] = useState([]);
  const [choix, setChoix] = useState('');
  const [aAccepter, setAAccepter] = useState(null); // l'invitation qu'on accepte, null = fenetre fermee
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);

  // le service sujets donne seulement les id, les noms viennent du service users
  async function charger() {
    try {
      const [liste, binomes] = await Promise.all([
        appeler('users', '/users?role=etudiant'),
        appeler('sujets', '/binomes/moi'),
      ]);
      setEtudiants(liste);
      setDonnees(binomes);
    } catch (e) {
      setMessage({ type: 'erreur', texte: e.message });
    }
  }

  useEffect(() => { charger(); }, []);

  const trouver = (id) => etudiants.find((e) => e.id === id);
  function nomDe(id) {
    const etudiant = trouver(id);
    return etudiant ? `${etudiant.prenom} ${etudiant.nom}` : 'Étudiant introuvable';
  }

  async function envoyer(chemin, options, succes) {
    setMessage(null);
    setChargement(true);
    try {
      await appeler('sujets', chemin, options);
      setMessage({ type: 'succes', texte: succes });
      setChoix('');
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
    await charger(); // meme apres une erreur : la liste a peut etre change entre temps
    setAAccepter(null);
    setChargement(false);
    window.scrollTo(0, 0); // le message est en haut
  }

  function inviter(e) {
    e.preventDefault();
    envoyer('/binomes', { methode: 'POST', corps: { etudiantId: choix } }, `Invitation envoyée à ${nomDe(choix)}.`);
  }

  function repondre(invitation, reponse) {
    const nom = nomDe(invitation.etudiant1Id);
    envoyer(
      `/binomes/${invitation.id}/reponse`,
      { methode: 'PATCH', corps: { reponse } },
      reponse === 'accepte' ? `Tu es maintenant en binôme avec ${nom}.` : `Invitation de ${nom} refusée.`,
    );
  }

  const alerte = message && <Message type={message.type}>{message.texte}</Message>;
  if (!donnees) return alerte || <p>Chargement…</p>;

  const { binome, recues, envoyees } = donnees;

  if (binome) {
    const id = binome.etudiant1Id === utilisateur.id ? binome.etudiant2Id : binome.etudiant1Id;
    const partenaire = trouver(id);
    return (
      <>
        {alerte}
        <Carte titre={nomDe(id)}>
          <dl className="infos">
            <dt>Statut</dt><dd><Badge statut={binome.statut} /></dd>
            <dt>Email</dt><dd>{partenaire?.email || 'Non disponible'}</dd>
            <dt>Spécialité</dt><dd>{partenaire?.specialite || 'Non renseignée'}</dd>
          </dl>
        </Carte>
      </>
    );
  }

  // on ne propose pas soi-meme, ni ceux avec qui une invitation est deja en attente
  const dejaPris = [
    utilisateur.id,
    ...recues.map((i) => i.etudiant1Id),
    ...envoyees.filter((i) => i.statut === 'en_attente').map((i) => i.etudiant2Id),
  ];
  const options = etudiants
    .filter((e) => !dejaPris.includes(e.id))
    .map((e) => ({ valeur: e.id, texte: `${e.prenom} ${e.nom} (${e.email})` }));

  const colonnes = [
    { cle: 'etudiant', titre: 'Étudiant', rendu: (i) => nomDe(i.etudiant2Id) },
    { cle: 'date', titre: 'Date', rendu: (i) => new Date(i.date).toLocaleDateString('fr-FR') },
    { cle: 'statut', titre: 'Statut', rendu: (i) => <Badge statut={i.statut} /> },
  ];

  return (
    <>
      {alerte}

      {recues.map((i) => (
        <Carte
          key={i.id}
          titre={`Invitation de ${nomDe(i.etudiant1Id)}`}
          actions={(
            <>
              <Bouton variante="danger" disabled={chargement} onClick={() => repondre(i, 'refuse')}>Refuser</Bouton>
              <Bouton disabled={chargement} onClick={() => setAAccepter(i)}>Accepter</Bouton>
            </>
          )}
        >
          <p>{trouver(i.etudiant1Id)?.email}</p>
        </Carte>
      ))}

      <form className="carte" onSubmit={inviter}>
        <h2>Inviter un étudiant</h2>
        <p>Le binôme est créé quand l'étudiant accepte ton invitation.</p>
        <ListeDeroulante label="Étudiant" valeur={choix} onChange={setChoix} options={options} required />
        <div className="actions">
          <Bouton type="submit" chargement={chargement}>Envoyer l'invitation</Bouton>
        </div>
      </form>

      <h2>Invitations envoyées</h2>
      <Tableau colonnes={colonnes} lignes={envoyees} vide="Aucune invitation envoyée pour le moment." />

      <FenetreConfirmation
        ouverte={aAccepter !== null}
        titre="Accepter l'invitation"
        texteBouton="Accepter"
        chargement={chargement}
        onConfirmer={() => repondre(aAccepter, 'accepte')}
        onAnnuler={() => setAAccepter(null)}
      >
        <p>Tu seras en binôme avec {aAccepter && nomDe(aAccepter.etudiant1Id)}. Vos autres invitations en attente seront refusées.</p>
      </FenetreConfirmation>
    </>
  );
}
