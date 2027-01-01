import { useState } from 'react';
import { appeler } from '../api.js';
import Badge from './Badge.jsx';
import Bouton from './Bouton.jsx';
import Champ from './Champ.jsx';
import FenetreConfirmation from './FenetreConfirmation.jsx';
import Message from './Message.jsx';
import Tableau from './Tableau.jsx';

// '2027-03-15' -> '15/03/2027'
const enFrancais = (date) => date.split('-').reverse().join('/');

// le format en-CA donne AAAA-MM-JJ, comme l'echeance : on peut comparer les deux textes
export function enRetard(jalon) {
  return jalon.statut === 'a_faire' && jalon.echeance < new Date().toLocaleDateString('en-CA');
}

// "2 jalons terminés sur 5" et la barre (UNI-25)
export function Avancement({ jalons }) {
  if (jalons.length === 0) return <p className="vide">Aucun jalon défini</p>;
  const termines = jalons.filter((j) => j.statut === 'termine').length;
  const texte = `${termines} ${termines > 1 ? 'jalons terminés' : 'jalon terminé'} sur ${jalons.length}`;
  return (
    <div className="avancement">
      <span>{texte}</span>
      <progress value={termines} max={jalons.length} aria-label={texte} />
    </div>
  );
}

// Les jalons d'un PFE (UNI-25)
// modifiable : vrai seulement pour l'encadrant du PFE
// onChange : recharge les PFE apres une modification
export default function Jalons({ pfe, modifiable, onChange }) {
  const [formulaire, setFormulaire] = useState(null); // { id, titre, echeance }, sans id = nouveau jalon, null = ferme
  const [erreurs, setErreurs] = useState({});
  const [aSupprimer, setASupprimer] = useState(null);
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);

  async function envoyer(chemin, options, succes) {
    setMessage(null);
    setChargement(true);
    try {
      await appeler('suivi', chemin, options);
      setMessage({ type: 'succes', texte: succes });
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
    await onChange(); // meme apres une erreur : la liste a peut etre change entre temps
    setFormulaire(null);
    setASupprimer(null);
    setChargement(false);
  }

  function ouvrir(jalon) {
    setErreurs({});
    setFormulaire(jalon);
  }

  function enregistrer() {
    const { id, titre, echeance } = formulaire;
    const manque = {
      titre: titre.trim() ? '' : 'Le titre est obligatoire.',
      echeance: echeance ? '' : "L'échéance est obligatoire.",
    };
    setErreurs(manque);
    if (manque.titre || manque.echeance) return;
    const corps = { titre, echeance };
    if (id) envoyer(`/jalons/${id}`, { methode: 'PATCH', corps }, 'Jalon modifié.');
    else envoyer(`/pfes/${pfe.id}/jalons`, { methode: 'POST', corps }, 'Jalon ajouté.');
  }

  function changerStatut(jalon, statut) {
    const succes = statut === 'termine' ? `« ${jalon.titre} » est terminé.` : `« ${jalon.titre} » est rouvert.`;
    envoyer(`/jalons/${jalon.id}/statut`, { methode: 'PATCH', corps: { statut } }, succes);
  }

  const colonnes = [
    { cle: 'titre', titre: 'Jalon' },
    { cle: 'echeance', titre: 'Échéance', rendu: (j) => enFrancais(j.echeance) },
    {
      cle: 'statut',
      titre: 'Statut',
      rendu: (j) => (
        <>
          <Badge statut={enRetard(j) ? 'en_retard' : j.statut} />
          {j.termineLe && <p className="motif">le {new Date(j.termineLe).toLocaleDateString('fr-FR')}</p>}
        </>
      ),
    },
  ];
  if (modifiable) {
    colonnes.push({
      cle: 'actions',
      titre: 'Actions',
      rendu: (j) => (
        <div className="rangee">
          {j.statut === 'termine' ? (
            <Bouton variante="secondaire" disabled={chargement} onClick={() => changerStatut(j, 'a_faire')}>Rouvrir</Bouton>
          ) : (
            <>
              <Bouton disabled={chargement} onClick={() => changerStatut(j, 'termine')}>Terminer</Bouton>
              <Bouton variante="secondaire" disabled={chargement} onClick={() => ouvrir(j)}>Modifier</Bouton>
              <Bouton variante="secondaire" disabled={chargement} onClick={() => setASupprimer(j)}>Supprimer</Bouton>
            </>
          )}
        </div>
      ),
    });
  }

  return (
    <>
      {message && <Message type={message.type}>{message.texte}</Message>}

      <div className="rangee entre">
        <h2>Jalons</h2>
        {modifiable && (
          <Bouton disabled={chargement} onClick={() => ouvrir({ titre: '', echeance: '' })}>Ajouter un jalon</Bouton>
        )}
      </div>
      <Tableau
        colonnes={colonnes}
        lignes={pfe.jalons}
        vide={modifiable ? 'Ajoute le premier jalon de ce PFE.' : "L'encadrant n'a pas encore défini de jalon."}
      />

      <FenetreConfirmation
        ouverte={formulaire !== null}
        titre={formulaire?.id ? 'Modifier le jalon' : 'Ajouter un jalon'}
        texteBouton={formulaire?.id ? 'Enregistrer' : 'Ajouter'}
        chargement={chargement}
        onConfirmer={enregistrer}
        onAnnuler={() => setFormulaire(null)}
      >
        <Champ
          label="Titre" valeur={formulaire?.titre ?? ''} erreur={erreurs.titre} maxLength={200}
          onChange={(titre) => setFormulaire({ ...formulaire, titre })}
        />
        <Champ
          label="Échéance" type="date" valeur={formulaire?.echeance ?? ''} erreur={erreurs.echeance}
          onChange={(echeance) => setFormulaire({ ...formulaire, echeance })}
        />
      </FenetreConfirmation>

      <FenetreConfirmation
        ouverte={aSupprimer !== null}
        titre="Supprimer le jalon"
        texteBouton="Supprimer"
        danger
        chargement={chargement}
        onConfirmer={() => envoyer(`/jalons/${aSupprimer.id}`, { methode: 'DELETE' }, 'Jalon supprimé.')}
        onAnnuler={() => setASupprimer(null)}
      >
        <p>{aSupprimer && `« ${aSupprimer.titre} » sera supprimé définitivement.`}</p>
      </FenetreConfirmation>
    </>
  );
}
