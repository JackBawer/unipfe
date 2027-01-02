import { useEffect, useState } from 'react';
import { appeler, telecharger } from '../api.js';
import Badge from './Badge.jsx';
import Bouton from './Bouton.jsx';
import Carte from './Carte.jsx';
import ChampFichier from './ChampFichier.jsx';
import FenetreConfirmation from './FenetreConfirmation.jsx';
import Message from './Message.jsx';

const TAILLE_MAX = 10 * 1024 * 1024; // comme le service suivi

function erreurDuFichier(fichier) {
  if (!fichier) return 'Le fichier est obligatoire.';
  if (!fichier.name.toLowerCase().endsWith('.pdf')) return 'Le dossier final doit être un PDF.';
  if (fichier.size > TAILLE_MAX) return 'Le fichier est trop lourd.';
  return '';
}

// Le dossier final d'un PFE (UNI-30)
// depot : vrai pour les etudiants du binome, les autres peuvent seulement consulter
// nomDe : donne le nom d'une personne a partir de son id
export default function DossierFinal({ pfe, depot, nomDe }) {
  const [dossier, setDossier] = useState(undefined); // undefined = pas encore charge, null = rien de depose
  const [ouverte, setOuverte] = useState(false);
  const [fichier, setFichier] = useState(null);
  const [erreur, setErreur] = useState('');
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);

  useEffect(() => {
    appeler('suivi', `/pfes/${pfe.id}/dossier`)
      .then((reponse) => setDossier(reponse.dossier))
      .catch((e) => setMessage({ type: 'erreur', texte: e.message }));
  }, []);

  function ouvrir() {
    setFichier(null);
    setErreur('');
    setMessage(null);
    setOuverte(true);
  }

  async function deposer() {
    const manque = erreurDuFichier(fichier);
    setErreur(manque);
    if (manque) return;

    const corps = new FormData(); // un fichier ne s'envoie pas en JSON
    corps.append('fichier', fichier);
    setChargement(true);
    try {
      setDossier(await appeler('suivi', `/pfes/${pfe.id}/dossier`, { methode: 'POST', corps }));
      setMessage({ type: 'succes', texte: 'Dossier final déposé. Le responsable va le vérifier.' });
      setOuverte(false);
    } catch (err) {
      setErreur(err.message); // la fenetre reste ouverte
    }
    setChargement(false);
  }

  async function recuperer() {
    setMessage(null);
    try {
      await telecharger('suivi', `/pfes/${pfe.id}/dossier/fichier`, dossier.nomFichier);
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  const peutDeposer = depot && dossier !== undefined && dossier?.statut !== 'valide';

  return (
    <section className="suite">
      {message && <Message type={message.type}>{message.texte}</Message>}

      <div className="rangee entre">
        <h2>Dossier final</h2>
        {peutDeposer && <Bouton onClick={ouvrir}>{dossier ? 'Remplacer le dossier' : 'Déposer le dossier final'}</Bouton>}
      </div>

      {dossier === null && <p className="vide">Aucun dossier final déposé.</p>}
      {dossier && (
        <Carte actions={<Bouton variante="secondaire" onClick={recuperer}>Télécharger</Bouton>}>
          <dl className="infos">
            <dt>Statut</dt><dd><Badge statut={dossier.statut} /></dd>
            {dossier.statut === 'renvoye' && <><dt>Motif</dt><dd>{dossier.motif}</dd></>}
            <dt>Fichier</dt><dd>{dossier.nomFichier}</dd>
            <dt>Dépôt</dt><dd>{new Date(dossier.date).toLocaleDateString('fr-FR')}, {nomDe(dossier.deposePar)}</dd>
          </dl>
        </Carte>
      )}

      <FenetreConfirmation
        ouverte={ouverte}
        titre={dossier ? 'Remplacer le dossier final' : 'Déposer le dossier final'}
        texteBouton="Déposer"
        chargement={chargement}
        onConfirmer={deposer}
        onAnnuler={() => setOuverte(false)}
      >
        {ouverte && (
          <>
            {dossier && <p>Le nouveau fichier remplace « {dossier.nomFichier} ».</p>}
            <ChampFichier label="Fichier" types=".pdf" aide="PDF, 10 Mo maximum" erreur={erreur} onChange={setFichier} />
          </>
        )}
      </FenetreConfirmation>
    </section>
  );
}
