import { useEffect, useState } from 'react';
import { appeler, telecharger } from '../api.js';
import Badge from './Badge.jsx';
import Bouton from './Bouton.jsx';
import Carte from './Carte.jsx';
import Champ from './Champ.jsx';
import ChampFichier from './ChampFichier.jsx';
import FenetreConfirmation from './FenetreConfirmation.jsx';
import Message from './Message.jsx';
import Tableau from './Tableau.jsx';

// Les memes limites que le service suivi (recevoirFichier.js) : on previent avant l'envoi
const TYPES = ['.pdf', '.docx', '.pptx', '.zip'];
const TAILLE_MAX = 10 * 1024 * 1024;

function tailleLisible(octets) {
  const ko = octets / 1024;
  if (ko < 1024) return `${Math.max(1, Math.round(ko))} Ko`;
  return `${(ko / 1024).toFixed(1).replace('.', ',')} Mo`;
}

function erreurDuFichier(fichier) {
  if (!fichier) return 'Le fichier est obligatoire.';
  if (!TYPES.some((type) => fichier.name.toLowerCase().endsWith(type))) return "Ce type de fichier n'est pas accepté.";
  if (fichier.size > TAILLE_MAX) return 'Le fichier est trop lourd.';
  return '';
}

// Les livrables d'un PFE et toutes leurs versions (UNI-26)
// depot : vrai pour les etudiants du binome, l'encadrant peut seulement consulter
// nomDe : donne le nom d'une personne a partir de son id
export default function Livrables({ pfe, depot, nomDe }) {
  const [livrables, setLivrables] = useState(null);
  const [formulaire, setFormulaire] = useState(null); // { livrable, titre, fichier }, livrable null = nouveau, null = ferme
  const [erreurs, setErreurs] = useState({});
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);

  async function charger() {
    try {
      setLivrables(await appeler('suivi', `/pfes/${pfe.id}/livrables`));
    } catch (e) {
      setMessage({ type: 'erreur', texte: e.message });
    }
  }

  useEffect(() => { charger(); }, []);

  function ouvrir(livrable) {
    setErreurs({});
    setMessage(null);
    setFormulaire({ livrable, titre: '', fichier: null });
  }

  async function deposer() {
    const { livrable, titre, fichier } = formulaire;
    const manque = {
      titre: livrable || titre.trim() ? '' : 'Le titre est obligatoire.',
      fichier: erreurDuFichier(fichier),
    };
    setErreurs(manque);
    if (manque.titre || manque.fichier) return;

    const corps = new FormData();
    if (!livrable) corps.append('titre', titre);
    corps.append('fichier', fichier);

    setChargement(true);
    try {
      const chemin = livrable ? `/livrables/${livrable.id}/versions` : `/pfes/${pfe.id}/livrables`;
      const { numero } = await appeler('suivi', chemin, { methode: 'POST', corps });
      setMessage({ type: 'succes', texte: `« ${livrable ? livrable.titre : titre.trim()} » : version ${numero} déposée.` });
      setFormulaire(null);
      await charger();
    } catch (err) {
      // la fenetre reste ouverte pour ne pas devoir tout recommencer
      setErreurs({ envoi: err.message });
    }
    setChargement(false);
  }

  async function recuperer(version) {
    setMessage(null);
    try {
      await telecharger('suivi', `/versions/${version.id}/fichier`, version.nomFichier);
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  const colonnes = [
    { cle: 'numero', titre: 'Version' },
    { cle: 'nomFichier', titre: 'Fichier', rendu: (v) => <span className="nom-fichier">{v.nomFichier} ({tailleLisible(v.taille)})</span> },
    {
      cle: 'date',
      titre: 'Dépôt',
      rendu: (v) => `${new Date(v.date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}, ${nomDe(v.deposePar)}`,
    },
    { cle: 'statut', titre: 'Statut', rendu: (v) => <Badge statut={v.statut} /> },
    {
      cle: 'telecharger',
      titre: 'Action',
      rendu: (v) => <Bouton variante="secondaire" aria-label={`Télécharger la version ${v.numero}`} onClick={() => recuperer(v)}>Télécharger</Bouton>,
    },
  ];

  return (
    <section className="suite">
      {message && <Message type={message.type}>{message.texte}</Message>}

      <div className="rangee entre">
        <h2>Livrables</h2>
        {depot && <Bouton onClick={() => ouvrir(null)}>Déposer un livrable</Bouton>}
      </div>

      {livrables?.length === 0 && (
        <p className="vide">{depot ? 'Dépose le premier livrable de ton PFE.' : "Le binôme n'a pas encore déposé de livrable."}</p>
      )}
      {livrables?.map((l) => (
        <Carte
          key={l.id}
          titre={l.titre}
          actions={depot && <Bouton variante="secondaire" onClick={() => ouvrir(l)}>Déposer une nouvelle version</Bouton>}
        >
          <Tableau colonnes={colonnes} lignes={l.versions} />
        </Carte>
      ))}

      <FenetreConfirmation
        ouverte={formulaire !== null}
        titre={formulaire?.livrable ? `Nouvelle version de « ${formulaire.livrable.titre} »` : 'Déposer un livrable'}
        texteBouton="Déposer"
        chargement={chargement}
        onConfirmer={deposer}
        onAnnuler={() => setFormulaire(null)}
      >
        {formulaire && (
          <>
            {erreurs.envoi && <Message type="erreur">{erreurs.envoi}</Message>}
            {!formulaire.livrable && (
              <Champ
                label="Titre" valeur={formulaire.titre} erreur={erreurs.titre} maxLength={200}
                onChange={(titre) => setFormulaire({ ...formulaire, titre })}
              />
            )}
            <ChampFichier
              label="Fichier" types={TYPES.join(',')} aide="PDF, Word, PowerPoint ou ZIP, 10 Mo maximum" erreur={erreurs.fichier}
              onChange={(fichier) => setFormulaire({ ...formulaire, fichier })}
            />
          </>
        )}
      </FenetreConfirmation>
    </section>
  );
}
