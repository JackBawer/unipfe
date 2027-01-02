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

// Ce qu'on peut faire sur une version, avec les textes de la fenetre
const AVIS = {
  commenter: { titre: 'Commenter', bouton: 'Commenter', succes: 'commentaire ajouté' },
  a_revoir: { titre: 'Demander une révision de', bouton: 'Demander une révision', succes: 'révision demandée' },
  valide: { titre: 'Valider', bouton: 'Valider', succes: 'validée' },
};

const dateHeure = (date) => new Date(date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

// Tous les commentaires d'un livrable, du plus ancien au plus recent (UNI-27)
function Commentaires({ livrable, nomDe }) {
  const commentaires = livrable.versions
    .flatMap((v) => v.commentaires.map((c) => ({ ...c, numero: v.numero })))
    .sort((a, b) => a.id - b.id);
  if (commentaires.length === 0) return <p className="vide">Aucun commentaire pour le moment.</p>;
  return (
    <ul className="commentaires">
      {commentaires.map((c) => (
        <li key={c.id}>
          <strong>{nomDe(c.auteurId)}</strong>{' '}
          <span className="vide">sur la version {c.numero}, le {dateHeure(c.date)}</span>
          <p>{c.texte}</p>
        </li>
      ))}
    </ul>
  );
}

// Les livrables d'un PFE, leurs versions (UNI-26), leurs commentaires (UNI-27)
// et la decision de l'encadrant (UNI-28)
// depot : vrai pour les etudiants du binome, qui deposent. Faux pour l'encadrant, qui decide.
// nomDe : donne le nom d'une personne a partir de son id
export default function Livrables({ pfe, depot, nomDe }) {
  const [livrables, setLivrables] = useState(null);
  const [formulaire, setFormulaire] = useState(null); // { livrable, titre, fichier }, livrable null = nouveau, null = ferme
  const [avis, setAvis] = useState(null); // { type, livrable, version, texte }, type = une cle de AVIS, null = ferme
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

  // l'avis porte sur la derniere version affichee
  function ouvrirAvis(type, livrable) {
    setErreurs({});
    setMessage(null);
    setAvis({ type, livrable, version: livrable.versions[0], texte: '' });
  }

  async function envoyerAvis() {
    const { type, livrable, version, texte } = avis;
    if (type !== 'valide' && !texte.trim()) return setErreurs({ texte: 'Le commentaire est vide.' });
    setChargement(true);
    try {
      if (type === 'commenter') {
        await appeler('suivi', `/versions/${version.id}/commentaires`, { methode: 'POST', corps: { texte } });
      } else {
        const corps = { decision: type, commentaire: texte };
        await appeler('suivi', `/versions/${version.id}/decision`, { methode: 'PATCH', corps });
      }
      setMessage({ type: 'succes', texte: `« ${livrable.titre} », version ${version.numero} : ${AVIS[type].succes}.` });
      setAvis(null);
    } catch (err) {
      setErreurs({ envoi: err.message }); // la fenetre reste ouverte, le texte n'est pas perdu
    }
    await charger(); // meme apres une erreur : le binome a peut etre depose une nouvelle version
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
      rendu: (v) => `${dateHeure(v.date)}, ${nomDe(v.deposePar)}`,
    },
    {
      cle: 'statut',
      titre: 'Statut',
      rendu: (v) => (
        <>
          <Badge statut={v.statut} />
          {v.decideLe && <p className="motif">le {new Date(v.decideLe).toLocaleDateString('fr-FR')}</p>}
        </>
      ),
    },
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
          actions={(
            <>
              <Bouton variante="secondaire" onClick={() => ouvrirAvis('commenter', l)}>Commenter</Bouton>
              {depot && <Bouton variante="secondaire" onClick={() => ouvrir(l)}>Déposer une nouvelle version</Bouton>}
              {!depot && l.versions[0].statut === 'depose' && (
                <>
                  <Bouton variante="secondaire" onClick={() => ouvrirAvis('a_revoir', l)}>Demander une révision</Bouton>
                  <Bouton onClick={() => ouvrirAvis('valide', l)}>Valider</Bouton>
                </>
              )}
            </>
          )}
        >
          <Tableau colonnes={colonnes} lignes={l.versions} />
          <h3>Commentaires</h3>
          <Commentaires livrable={l} nomDe={nomDe} />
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

      <FenetreConfirmation
        ouverte={avis !== null}
        titre={avis ? `${AVIS[avis.type].titre} « ${avis.livrable.titre} », version ${avis.version.numero}` : ''}
        texteBouton={avis ? AVIS[avis.type].bouton : ''}
        chargement={chargement}
        onConfirmer={envoyerAvis}
        onAnnuler={() => setAvis(null)}
      >
        {avis && (
          <>
            {erreurs.envoi && <Message type="erreur">{erreurs.envoi}</Message>}
            {avis.type === 'valide' ? (
              <p>Le binôme verra que cette version est validée. Tu ne pourras pas revenir en arrière.</p>
            ) : (
              <Champ
                label={avis.type === 'a_revoir' ? 'Ce que le binôme doit corriger' : 'Commentaire'}
                valeur={avis.texte} erreur={erreurs.texte} maxLength={2000} multiligne
                onChange={(texte) => setAvis({ ...avis, texte })}
              />
            )}
          </>
        )}
      </FenetreConfirmation>
    </section>
  );
}
