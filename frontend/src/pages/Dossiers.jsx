import { useEffect, useState } from 'react';
import { appeler, telecharger } from '../api.js';
import { Bouton, Carte, Champ, FenetreConfirmation, Message } from '../components';

// le responsable verifie les dossiers finaux (UNI-31)
export default function Dossiers() {
  const [dossiers, setDossiers] = useState(null);
  const [noms, setNoms] = useState([]);
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [aValider, setAValider] = useState(null); // le dossier choisi, null = fenetre fermee
  const [aRenvoyer, setARenvoyer] = useState(null);
  const [motif, setMotif] = useState('');
  const [erreurMotif, setErreurMotif] = useState('');

  // le service suivi donne seulement les id, les noms viennent du service users
  async function charger() {
    try {
      const liste = await appeler('suivi', '/dossiers?statut=a_verifier');
      const ids = liste.flatMap((d) => [d.etudiant1Id, d.etudiant2Id, d.encadrantId]);
      setNoms(await appeler('users', '/users/noms', { methode: 'POST', corps: { ids: [...new Set(ids)] } }));
      setDossiers(liste);
    } catch (e) {
      setMessage({ type: 'erreur', texte: e.message });
    }
  }

  useEffect(() => { charger(); }, []);

  function nomDe(id) {
    const personne = noms.find((n) => n.id === id);
    return personne ? `${personne.prenom} ${personne.nom}` : 'Utilisateur introuvable';
  }

  async function decider(dossier, corps, succes) {
    setMessage(null);
    setChargement(true);
    try {
      await appeler('suivi', `/dossiers/${dossier.id}/decision`, { methode: 'PATCH', corps });
      setMessage({ type: 'succes', texte: succes });
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
    await charger(); // meme apres une erreur : la liste a peut etre change entre temps
    setAValider(null);
    setARenvoyer(null);
    setChargement(false);
    window.scrollTo(0, 0); // le message est en haut
  }

  function ouvrirRenvoi(dossier) {
    setMotif('');
    setErreurMotif('');
    setARenvoyer(dossier);
  }

  function renvoyer() {
    if (!motif.trim()) return setErreurMotif('Le motif est obligatoire.');
    decider(aRenvoyer, { decision: 'renvoye', motif }, `Dossier « ${aRenvoyer.titre} » renvoyé au binôme.`);
  }

  async function recuperer(dossier) {
    setMessage(null);
    try {
      await telecharger('suivi', `/pfes/${dossier.pfeId}/dossier/fichier`, dossier.nomFichier);
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  return (
    <>
      {message && <Message type={message.type}>{message.texte}</Message>}
      {!dossiers && !message && <p>Chargement…</p>}
      {dossiers?.length === 0 && <p className="vide">Aucun dossier à vérifier.</p>}

      {dossiers?.map((d) => (
        <Carte
          key={d.id}
          titre={d.titre}
          actions={(
            <>
              <Bouton variante="secondaire" onClick={() => recuperer(d)}>Télécharger</Bouton>
              <Bouton variante="danger" disabled={chargement} onClick={() => ouvrirRenvoi(d)}>Renvoyer</Bouton>
              <Bouton disabled={chargement} onClick={() => setAValider(d)}>Valider</Bouton>
            </>
          )}
        >
          <dl className="infos">
            <dt>Binôme</dt><dd>{nomDe(d.etudiant1Id)} et {nomDe(d.etudiant2Id)}</dd>
            <dt>Encadrant</dt><dd>{nomDe(d.encadrantId)}</dd>
            <dt>Fichier</dt><dd>{d.nomFichier}</dd>
            <dt>Déposé le</dt><dd>{new Date(d.date).toLocaleDateString('fr-FR')}</dd>
          </dl>
        </Carte>
      ))}

      <FenetreConfirmation
        ouverte={aValider !== null}
        titre="Valider le dossier"
        texteBouton="Valider"
        chargement={chargement}
        onConfirmer={() => decider(aValider, { decision: 'valide' }, `Dossier « ${aValider.titre} » validé.`)}
        onAnnuler={() => setAValider(null)}
      >
        <p>{aValider && `Le binôme ne pourra plus remplacer le dossier de « ${aValider.titre} ».`}</p>
      </FenetreConfirmation>

      <FenetreConfirmation
        ouverte={aRenvoyer !== null}
        titre="Renvoyer le dossier"
        texteBouton="Renvoyer"
        danger
        chargement={chargement}
        onConfirmer={renvoyer}
        onAnnuler={() => setARenvoyer(null)}
      >
        <p>{aRenvoyer && `« ${aRenvoyer.titre} » : le binôme verra le motif et pourra redéposer.`}</p>
        <Champ label="Motif" valeur={motif} onChange={setMotif} erreur={erreurMotif} maxLength={1000} multiligne />
      </FenetreConfirmation>
    </>
  );
}
