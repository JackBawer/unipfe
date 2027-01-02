import { useEffect, useState } from 'react';
import { appeler } from '../api.js';
import { Badge, Bouton, Carte, Message, Tableau } from '../components';
import DossierFinal from '../components/DossierFinal.jsx';
import Jalons, { Avancement, enRetard } from '../components/Jalons.jsx';
import Livrables from '../components/Livrables.jsx';
import RendezVous from '../components/RendezVous.jsx';
import { useSession } from '../session.jsx';

// l'avancement des PFE et leurs jalons (UNI-25)
export default function Pfe() {
  const { utilisateur } = useSession();
  const [pfes, setPfes] = useState(null);
  const [noms, setNoms] = useState([]);
  const [idOuvert, setIdOuvert] = useState(null); // le PFE choisi dans la liste
  const [erreur, setErreur] = useState('');

  // le service suivi donne seulement les id, les noms viennent du service users
  async function charger() {
    try {
      const liste = await appeler('suivi', '/pfes');
      const ids = liste.flatMap((p) => [p.etudiant1Id, p.etudiant2Id, p.encadrantId]);
      setNoms(await appeler('users', '/users/noms', { methode: 'POST', corps: { ids: [...new Set(ids)] } }));
      setPfes(liste);
      setErreur('');
    } catch (e) {
      setErreur(e.message);
    }
  }

  useEffect(() => { charger(); }, []);

  const alerte = <Message type="erreur">{erreur}</Message>;
  if (!pfes) return erreur ? alerte : <p>Chargement…</p>;

  function nomDe(id) {
    const personne = noms.find((n) => n.id === id);
    return personne ? `${personne.prenom} ${personne.nom}` : 'Utilisateur introuvable';
  }
  const binomeDe = (p) => `${nomDe(p.etudiant1Id)} et ${nomDe(p.etudiant2Id)}`;

  if (pfes.length === 0) {
    const etudiant = utilisateur.roles.includes('etudiant');
    return (
      <Carte titre={etudiant ? "Tu n'as pas encore de PFE" : 'Aucun PFE pour le moment'}>
        {etudiant
          ? 'Il apparaîtra ici quand ta candidature sera acceptée et que tu auras un encadrant.'
          : 'Un PFE apparaît ici quand le responsable affecte un encadrant à un binôme.'}
      </Carte>
    );
  }

  // avec un seul PFE, pas besoin de liste
  const pfe = pfes.length === 1 ? pfes[0] : pfes.find((p) => p.id === idOuvert);

  if (!pfe) {
    const colonnes = [
      { cle: 'titre', titre: 'Sujet' },
      { cle: 'binome', titre: 'Binôme', rendu: binomeDe },
      { cle: 'encadrant', titre: 'Encadrant', rendu: (p) => nomDe(p.encadrantId) },
      {
        cle: 'avancement',
        titre: 'Avancement',
        rendu: (p) => (
          <>
            <Avancement jalons={p.jalons} />
            {p.jalons.some(enRetard) && <Badge statut="en_retard" />}
          </>
        ),
      },
      { cle: 'voir', titre: 'Détail', rendu: (p) => <Bouton variante="secondaire" onClick={() => setIdOuvert(p.id)}>Voir</Bouton> },
    ];
    return <>{alerte}<Tableau colonnes={colonnes} lignes={pfes} /></>;
  }

  const encadrant = pfe.encadrantId === utilisateur.id;
  const etudiant = [pfe.etudiant1Id, pfe.etudiant2Id].includes(utilisateur.id);

  return (
    <>
      {alerte}
      {pfes.length > 1 && (
        <p><Bouton variante="secondaire" onClick={() => setIdOuvert(null)}>Retour à la liste</Bouton></p>
      )}
      <Carte titre={pfe.titre}>
        <dl className="infos">
          <dt>Binôme</dt><dd>{binomeDe(pfe)}</dd>
          <dt>Encadrant</dt><dd>{nomDe(pfe.encadrantId)}</dd>
          <dt>Avancement</dt><dd><Avancement jalons={pfe.jalons} /></dd>
        </dl>
      </Carte>
      <Jalons key={pfe.id} pfe={pfe} modifiable={encadrant} onChange={charger} />
      {(encadrant || etudiant) && <Livrables key={`livrables-${pfe.id}`} pfe={pfe} depot={etudiant} nomDe={nomDe} />}
      {(encadrant || etudiant) && <RendezVous key={`rendezvous-${pfe.id}`} pfe={pfe} demande={etudiant} nomDe={nomDe} />}
      <DossierFinal key={`dossier-${pfe.id}`} pfe={pfe} depot={etudiant} nomDe={nomDe} />
    </>
  );
}
