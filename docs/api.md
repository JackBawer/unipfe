# Routes API

- JSON partout, sauf les fichiers
- Token : `Authorization: Bearer ...`
- Erreur : `{"erreur": "..."}`
- 400 mauvaise donnée, 401 pas connecté, 403 pas le droit, 404 existe pas, 409 déjà fait ou déjà pris

Rôles : etudiant, enseignant, encadrant, responsable, jury, admin

## users (4001)

- `POST /auth/login` {email, motDePasse} -> {token, user}
- `GET /auth/me` -> user
- `GET /users/me` -> user
- `PATCH /users/me` {nom, prenom, specialite} -> user
- `GET /users?role=` -> [user] (admin, responsable, et étudiant avec role=etudiant pour chercher un binôme)
- `POST /users` {nom, prenom, email, motDePasse, roles, specialite} (admin)
- `PATCH /users/:id` (admin, 409 si retrait du rôle admin au dernier administrateur actif)
- `PATCH /users/:id/actif` {actif} (admin, 409 si désactivation de son propre compte ou du dernier administrateur actif)

user : {id, nom, prenom, email, roles, specialite}, jamais le mot de passe (`actif` en plus sur `/auth/login`, `/auth/me` et les listes admin/responsable ; étudiant sur `/users?role=etudiant` reçoit seulement id, nom, prenom, email)

## sujets (4002)

Sujets
- `POST /sujets` {titre, description, specialite, domaine} (enseignant)
- `GET /sujets/mes` (enseignant)
- `PATCH /sujets/:id` (enseignant, seulement les siens, le sujet repasse en_attente)
- `GET /sujets?statut=en_attente` (responsable)
- `PATCH /sujets/:id/decision` {decision, motif} (responsable, decision = accepte ou refuse, motif obligatoire si refuse)
- `GET /catalogue?q=&specialite=&domaine=` -> [sujet] acceptés (tous les connectés, q cherche dans le titre et la description, filtre encadrant pas encore fait)
- `GET /sujets/:id`

statut : en_attente, accepte, refuse, attribue

Binômes
- `POST /binomes` {etudiantId} -> binome en_attente (étudiant, 409 si l'un des deux a déjà un binôme)
- `GET /binomes/moi` (étudiant) -> {binome, recues, envoyees}, binome null sans binôme actif
- `PATCH /binomes/:id/reponse` {reponse} (étudiant invité, reponse = accepte ou refuse, accepter refuse les autres invitations des deux étudiants)

binome : {id, etudiant1Id, etudiant2Id, statut, date}, etudiant1 est celui qui invite

statut : en_attente, actif, refuse

Candidatures
- `POST /candidatures` {sujetId} -> {id, binomeId, sujetId, date, statut, motif} (étudiant avec un binôme actif, 409 si déjà postulé ou sujet déjà pris)
- `GET /candidatures/mes` (étudiant) -> {binomeId, candidatures: [{id, sujetId, sujetTitre, date, statut, motif}]}, binomeId null sans binôme
- `GET /candidatures?statut=` (responsable)
- `PATCH /candidatures/:id/decision` {decision, motif} (responsable)
- `POST /affectations` {candidatureId, encadrantId} (responsable)
- `GET /affectations` (responsable)

statut : en_attente, acceptee, refusee, close

## suivi (4003)

- `POST /pfes` {sujetId, titre, etudiant1Id, etudiant2Id, encadrantId} (appelé par le service sujets, avec `x-internal-key`)

Le reste (livrables, rendez-vous, soutenances, notifications) : on l'ajoute au sprint 2.
