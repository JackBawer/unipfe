import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { appeler } from '../api.js';
import { Badge, Carte, Message, Tableau } from '../components';

const COLONNES = [
  { cle: 'sujetTitre', titre: 'Sujet' },
  { cle: 'date', titre: 'Envoyée le', rendu: (c) => new Date(c.date).toLocaleDateString('fr-FR') },
  {
    cle: 'statut',
    titre: 'Statut',
    rendu: (c) => (
      <>
        <Badge statut={c.statut} />
        {c.statut === 'refusee' && c.motif && <p className="motif">{c.motif}</p>}
      </>
    ),
  },
];

export default function MesCandidatures() {
  const [reponse, setReponse] = useState(null);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    appeler('sujets', '/candidatures/mes').then(setReponse).catch((e) => setErreur(e.message));
  }, []);

  if (erreur) return <Message type="erreur">{erreur}</Message>;
  if (!reponse) return <p>Chargement…</p>;

  if (!reponse.binomeId) {
    return (
      <Carte titre="Tu n'as pas encore de binôme">
        Il faut un binôme pour postuler à un sujet. <Link to="/binome">Aller à Mon binôme</Link>
      </Carte>
    );
  }

  return (
    <Tableau
      colonnes={COLONNES}
      lignes={reponse.candidatures}
      vide="Vous n'avez pas encore postulé. Les sujets sont dans le catalogue."
    />
  );
}
