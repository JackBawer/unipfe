// Page /demo : montre tous les composants. Regarde ici avant de creer un bouton.
import { useState } from 'react';
import { Badge, Bouton, Carte, Champ, FenetreConfirmation, ListeDeroulante, Message, Tableau } from '../components';
import { aLeDroit, PAGES } from '../menu.js';

const ROLES = ['etudiant', 'enseignant', 'encadrant', 'responsable', 'jury', 'admin'];

const LIGNES = [
  { id: 1, sujet: 'Détection de plagiat', statut: 'accepte' },
  { id: 2, sujet: 'Suivi de colis', statut: 'en_attente' },
  { id: 3, sujet: 'Emploi du temps', statut: 'refuse' },
];

export default function Demo() {
  const [titre, setTitre] = useState('');
  const [salle, setSalle] = useState('');
  const [role, setRole] = useState('etudiant');
  const [ouverte, setOuverte] = useState(false);

  return (
    <main className="contenu demo">
      <h1>Composants UniPFE</h1>

      <Carte titre="Boutons">
        <div className="rangee">
          <Bouton>Principal</Bouton>
          <Bouton variante="secondaire">Secondaire</Bouton>
          <Bouton variante="danger">Danger</Bouton>
          <Bouton chargement>Envoyer</Bouton>
        </div>
      </Carte>

      <Carte titre="Champs">
        <Champ label="Titre" valeur={titre} onChange={setTitre} />
        <Champ label="Champ avec erreur" valeur="" onChange={() => {}} erreur="Ce champ est obligatoire" />
        <Champ label="Description" valeur="" onChange={() => {}} multiligne />
        <ListeDeroulante
          label="Salle" valeur={salle} onChange={setSalle}
          options={[{ valeur: 'A', texte: 'Salle A' }, { valeur: 'B', texte: 'Salle B' }]}
        />
      </Carte>

      <Carte titre="Badges de statut">
        <div className="rangee">
          <Badge statut="accepte" /><Badge statut="en_attente" /><Badge statut="refuse" /><Badge statut="attribue" />
        </div>
      </Carte>

      <Carte titre="Messages">
        <Message type="succes">Sujet envoyé.</Message>
        <Message type="erreur">Ce sujet est déjà pris.</Message>
        <Message>Tu as 2 candidatures en attente.</Message>
      </Carte>

      <Carte titre="Tableau">
        <Tableau
          colonnes={[
            { cle: 'sujet', titre: 'Sujet' },
            { cle: 'statut', titre: 'Statut', rendu: (l) => <Badge statut={l.statut} /> },
          ]}
          lignes={LIGNES}
        />
      </Carte>

      <Carte titre="Menu selon le rôle">
        <ListeDeroulante
          label="Rôle" valeur={role} onChange={setRole}
          options={ROLES.map((r) => ({ valeur: r, texte: r }))}
        />
        <p>{PAGES.filter((page) => aLeDroit({ roles: [role] }, page)).map((page) => page.titre).join(', ')}</p>
      </Carte>

      <Carte titre="Fenêtre de confirmation">
        <Bouton variante="danger" onClick={() => setOuverte(true)}>Refuser</Bouton>
        <FenetreConfirmation
          ouverte={ouverte} titre="Refuser ce sujet ?" texteBouton="Refuser" danger
          onAnnuler={() => setOuverte(false)} onConfirmer={() => setOuverte(false)}
        >
          L'enseignant verra le refus dans ses sujets.
        </FenetreConfirmation>
      </Carte>
    </main>
  );
}
