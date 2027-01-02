import { useEffect, useState } from 'react';
import { appeler } from '../api.js';
import Badge from './Badge.jsx';
import Bouton from './Bouton.jsx';
import Champ from './Champ.jsx';
import FenetreConfirmation from './FenetreConfirmation.jsx';
import Message from './Message.jsx';
import Tableau from './Tableau.jsx';

const dateHeure = (date) => new Date(date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

// Les rendez-vous d'un PFE (UNI-29)
// demande : vrai pour les etudiants du binome. Sinon c'est l'encadrant, qui repond.
// nomDe : donne le nom d'une personne a partir de son id
export default function RendezVous({ pfe, demande, nomDe }) {
  const [liste, setListe] = useState(null);
  const [formulaire, setFormulaire] = useState(null); // { date, motif }, null = ferme
  const [erreurs, setErreurs] = useState({});
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);

  async function charger() {
    try {
      setListe(await appeler('suivi', `/pfes/${pfe.id}/rendezvous`));
    } catch (e) {
      setMessage({ type: 'erreur', texte: e.message });
    }
  }

  useEffect(() => { charger(); }, []);

  function ouvrir() {
    setErreurs({});
    setMessage(null);
    setFormulaire({ date: '', motif: '' });
  }

  async function demander() {
    const { date, motif } = formulaire;
    const manque = {
      date: !date ? 'La date est obligatoire.' : new Date(date) <= new Date() ? 'La date est déjà passée.' : '',
      motif: motif.trim() ? '' : 'Le motif est obligatoire.',
    };
    setErreurs(manque);
    if (manque.date || manque.motif) return;

    setChargement(true);
    try {
      // toISOString envoie l'heure avec son fuseau
      const corps = { date: new Date(date).toISOString(), motif };
      await appeler('suivi', `/pfes/${pfe.id}/rendezvous`, { methode: 'POST', corps });
      setMessage({ type: 'succes', texte: 'Demande de rendez-vous envoyée.' });
      setFormulaire(null);
      await charger();
    } catch (err) {
      setErreurs({ envoi: err.message }); // la fenetre reste ouverte, le texte n'est pas perdu
    }
    setChargement(false);
  }

  async function repondre(rendezvous, reponse) {
    setMessage(null);
    setChargement(true);
    try {
      await appeler('suivi', `/rendezvous/${rendezvous.id}`, { methode: 'PATCH', corps: { reponse } });
      setMessage({ type: 'succes', texte: reponse === 'accepte' ? 'Rendez-vous accepté.' : 'Rendez-vous refusé.' });
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
    await charger(); // meme apres une erreur : la liste a peut etre change entre temps
    setChargement(false);
  }

  const colonnes = [
    { cle: 'date', titre: 'Date', rendu: (r) => dateHeure(r.date) },
    { cle: 'motif', titre: 'Motif', rendu: (r) => <span className="nom-fichier">{r.motif}</span> },
    { cle: 'demandeur', titre: 'Demandé par', rendu: (r) => nomDe(r.demandeurId) },
    {
      cle: 'statut',
      titre: 'Statut',
      rendu: (r) => (!demande && r.statut === 'en_attente' ? (
        <div className="rangee">
          <Bouton disabled={chargement} onClick={() => repondre(r, 'accepte')}>Accepter</Bouton>
          <Bouton variante="secondaire" disabled={chargement} onClick={() => repondre(r, 'refuse')}>Refuser</Bouton>
        </div>
      ) : <Badge statut={r.statut} />),
    },
  ];

  return (
    <section className="suite">
      {message && <Message type={message.type}>{message.texte}</Message>}

      <div className="rangee entre">
        <h2>Rendez-vous</h2>
        {demande && <Bouton onClick={ouvrir}>Demander un rendez-vous</Bouton>}
      </div>
      {liste && <Tableau colonnes={colonnes} lignes={liste} vide="Aucun rendez-vous pour le moment." />}

      <FenetreConfirmation
        ouverte={formulaire !== null}
        titre="Demander un rendez-vous"
        texteBouton="Envoyer"
        chargement={chargement}
        onConfirmer={demander}
        onAnnuler={() => setFormulaire(null)}
      >
        {erreurs.envoi && <Message type="erreur">{erreurs.envoi}</Message>}
        <Champ
          label="Date et heure" type="datetime-local" valeur={formulaire?.date ?? ''} erreur={erreurs.date}
          onChange={(date) => setFormulaire({ ...formulaire, date })}
        />
        <Champ
          label="Motif" valeur={formulaire?.motif ?? ''} erreur={erreurs.motif} maxLength={500} multiligne
          onChange={(motif) => setFormulaire({ ...formulaire, motif })}
        />
      </FenetreConfirmation>
    </section>
  );
}
