import { useEffect, useState } from 'react';
import { appeler } from '../api.js';
import { Badge, Bouton, Carte, Champ, ListeDeroulante, Message, Tableau } from '../components';

const VIDE = { nom: '', prenom: '', email: '', motDePasse: '', specialite: '', roles: ['etudiant'] };
const ROLES = ['admin', 'responsable', 'enseignant', 'encadrant', 'etudiant', 'jury'];

export default function Comptes() {
  const [users, setUsers] = useState(null);
  const [filtreRole, setFiltreRole] = useState('');
  const [form, setForm] = useState(VIDE);
  const [edition, setEdition] = useState(null);
  const [message, setMessage] = useState(null);
  const [chargement, setChargement] = useState(false);

  function charger(role = filtreRole) {
    const q = role ? `?role=${encodeURIComponent(role)}` : '';
    appeler('users', `/users${q}`)
      .then(setUsers)
      .catch((e) => setMessage({ type: 'erreur', texte: e.message }));
  }

  useEffect(() => { charger(''); }, []);

  function changer(champ) {
    return (valeur) => setForm({ ...form, [champ]: valeur });
  }

  function basculerRole(role, cible = form, setCible = setForm) {
    const roles = cible.roles.includes(role)
      ? cible.roles.filter((r) => r !== role)
      : [...cible.roles, role];
    setCible({ ...cible, roles });
  }

  async function creer(e) {
    e.preventDefault();
    setMessage(null);
    setChargement(true);
    try {
      const cree = await appeler('users', '/users', { methode: 'POST', corps: form });
      setUsers([cree, ...(users || [])]);
      setForm(VIDE);
      setMessage({ type: 'succes', texte: `Compte créé pour ${cree.prenom} ${cree.nom}.` });
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
    setChargement(false);
  }

  function ouvrirEdition(u) {
    setMessage(null);
    setEdition({ id: u.id, nom: u.nom, roles: [...u.roles], specialite: u.specialite || '' });
    window.scrollTo(0, 0);
  }

  async function enregistrerEdition(e) {
    e.preventDefault();
    setMessage(null);
    setChargement(true);
    try {
      const modifie = await appeler('users', `/users/${edition.id}`, {
        methode: 'PATCH',
        corps: { nom: edition.nom, roles: edition.roles, specialite: edition.specialite },
      });
      setUsers(users.map((u) => (u.id === modifie.id ? modifie : u)));
      setEdition(null);
      setMessage({ type: 'succes', texte: 'Compte modifié.' });
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
    setChargement(false);
  }

  async function basculerActif(u) {
    setMessage(null);
    try {
      const modifie = await appeler('users', `/users/${u.id}/actif`, {
        methode: 'PATCH',
        corps: { actif: !u.actif },
      });
      setUsers(users.map((x) => (x.id === modifie.id ? modifie : x)));
    } catch (err) {
      setMessage({ type: 'erreur', texte: err.message });
    }
  }

  const colonnes = [
    { cle: 'nom', titre: 'Nom', rendu: (u) => `${u.prenom} ${u.nom}` },
    { cle: 'email', titre: 'Email' },
    { cle: 'roles', titre: 'Rôles', rendu: (u) => u.roles.join(', ') },
    { cle: 'specialite', titre: 'Spécialité', rendu: (u) => u.specialite || '—' },
    { cle: 'actif', titre: 'Statut', rendu: (u) => <Badge statut={u.actif ? 'accepte' : 'refuse'} /> },
    {
      cle: 'actions',
      titre: 'Actions',
      rendu: (u) => (
        <div className="actions">
          <Bouton variante="secondaire" onClick={() => ouvrirEdition(u)}>Modifier</Bouton>
          <Bouton variante={u.actif ? 'danger' : 'principal'} onClick={() => basculerActif(u)}>
            {u.actif ? 'Désactiver' : 'Activer'}
          </Bouton>
        </div>
      ),
    },
  ];

  const optionsRole = [{ valeur: '', texte: 'Tous les rôles' }, ...ROLES.map((r) => ({ valeur: r, texte: r }))];

  return (
    <>
      {message && <Message type={message.type}>{message.texte}</Message>}

      {edition && (
        <form className="carte" onSubmit={enregistrerEdition}>
          <h2>Modifier le compte</h2>
          <Champ label="Nom" valeur={edition.nom} onChange={(v) => setEdition({ ...edition, nom: v })} required />
          <Champ label="Spécialité" valeur={edition.specialite} onChange={(v) => setEdition({ ...edition, specialite: v })} />
          <fieldset className="champ">
            <legend>Rôles</legend>
            {ROLES.map((role) => (
              <label key={role} style={{ display: 'block' }}>
                <input
                  type="checkbox"
                  checked={edition.roles.includes(role)}
                  onChange={() => basculerRole(role, edition, setEdition)}
                /> {role}
              </label>
            ))}
          </fieldset>
          <div className="actions">
            <Bouton variante="secondaire" onClick={() => setEdition(null)}>Annuler</Bouton>
            <Bouton type="submit" chargement={chargement}>Enregistrer</Bouton>
          </div>
        </form>
      )}

      <form className="carte" onSubmit={creer}>
        <h2>Créer un compte</h2>
        <Champ label="Nom" valeur={form.nom} onChange={changer('nom')} required />
        <Champ label="Prénom" valeur={form.prenom} onChange={changer('prenom')} required />
        <Champ label="Email" valeur={form.email} onChange={changer('email')} type="email" required />
        <Champ label="Mot de passe" valeur={form.motDePasse} onChange={changer('motDePasse')} type="password" required />
        <Champ label="Spécialité" valeur={form.specialite} onChange={changer('specialite')} />
        <fieldset className="champ">
          <legend>Rôles</legend>
          {ROLES.map((role) => (
            <label key={role} style={{ display: 'block' }}>
              <input type="checkbox" checked={form.roles.includes(role)} onChange={() => basculerRole(role)} /> {role}
            </label>
          ))}
        </fieldset>
        <Bouton type="submit" chargement={chargement}>Créer le compte</Bouton>
      </form>

      <Carte titre="Comptes">
        <ListeDeroulante
          label="Filtrer par rôle"
          valeur={filtreRole}
          onChange={(v) => { setFiltreRole(v); charger(v); }}
          options={optionsRole}
        />
        {users && <Tableau colonnes={colonnes} lignes={users} vide="Aucun compte trouvé." />}
      </Carte>
    </>
  );
}
