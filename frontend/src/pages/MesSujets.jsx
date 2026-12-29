import { useEffect, useState } from 'react';
import { appeler } from '../api.js';
import { Badge, Bouton, Champ, Message, Tableau } from '../components';

const VIDE = { titre: '', description: '', specialite: '', domaine: '' };

// ajouter un sujet (UNI-16), voir et modifier ses sujets (UNI-17)
export default function MesSujets() {
  const [sujets, setSujets] = useState(null);
  const [sujet, setSujet] = useState(VIDE);
  const [enModif, setEnModif] = useState(null); // le sujet qu'on modifie, null = ajout
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);

  useEffect(() => {
    appeler('sujets', '/sujets/mes')
      .then(setSujets)
      .catch((e) => setMessage({ type: 'erreur', texte: e.message }));
  }, []);

  const changer = (champ) => (valeur) => setSujet({ ...sujet, [champ]: valeur });

  function modifier(s) {
    setMessage(null);
    setEnModif(s);
    setSujet({ titre: s.titre, description: s.description, specialite: s.specialite, domaine: s.domaine });
    window.scrollTo(0, 0); // le formulaire est en haut
  }

  function fermer() {
    setEnModif(null);
    setSujet(VIDE);
  }

  async function envoyer(e) {
    e.preventDefault();
    setMessage(null);
    setChargement(true);
    try {
      if (enModif) {
        const nouveau = await appeler('sujets', `/sujets/${enModif.id}`, { methode: 'PATCH', corps: sujet });
        setSujets(sujets.map((s) => (s.id === nouveau.id ? nouveau : s)));
        setMessage({ type: 'succes', texte: 'Sujet modifié, il est en attente de validation.' });
      } else {
        const nouveau = await appeler('sujets', '/sujets', { methode: 'POST', corps: sujet });
        setSujets([nouveau, ...(sujets || [])]);
        setMessage({ type: 'succes', texte: 'Sujet envoyé, il est en attente de validation.' });
      }
      fermer();
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
    setChargement(false);
  }

  const colonnes = [
    { cle: 'titre', titre: 'Titre' },
    { cle: 'specialite', titre: 'Spécialité' },
    { cle: 'domaine', titre: 'Domaine' },
    {
      cle: 'statut',
      titre: 'Statut',
      rendu: (s) => (
        <>
          <Badge statut={s.statut} />
          {s.motifRefus && <p className="motif">{s.motifRefus}</p>}
        </>
      ),
    },
    {
      cle: 'action',
      titre: 'Action',
      // un sujet attribue ne se modifie plus
      rendu: (s) => s.statut !== 'attribue' && (
        <Bouton variante="secondaire" onClick={() => modifier(s)}>Modifier</Bouton>
      ),
    },
  ];

  return (
    <>
      {message && <Message type={message.type}>{message.texte}</Message>}

      <form className="carte" onSubmit={envoyer}>
        <h2>{enModif ? 'Modifier le sujet' : 'Proposer un sujet'}</h2>
        {enModif?.statut === 'accepte' && (
          <Message>Ce sujet est déjà accepté. En cas de modification, il repasse en attente.</Message>
        )}
        <Champ label="Titre" valeur={sujet.titre} onChange={changer('titre')} maxLength={200} required />
        <Champ label="Description" valeur={sujet.description} onChange={changer('description')} multiligne required />
        <Champ label="Spécialité" valeur={sujet.specialite} onChange={changer('specialite')} maxLength={255} required />
        <Champ label="Domaine" valeur={sujet.domaine} onChange={changer('domaine')} maxLength={100} required />
        <div className="actions">
          {enModif && <Bouton variante="secondaire" onClick={fermer}>Annuler</Bouton>}
          <Bouton type="submit" chargement={chargement}>{enModif ? 'Enregistrer' : 'Proposer le sujet'}</Bouton>
        </div>
      </form>

      <h2>Mes propositions</h2>
      {sujets && <Tableau colonnes={colonnes} lignes={sujets} vide="Aucun sujet proposé pour le moment." />}
    </>
  );
}
