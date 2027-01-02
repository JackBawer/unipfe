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
- `GET /users?role=` -> [user avec actif] (admin, responsable, et étudiant avec role=etudiant pour chercher un binôme : id, nom, prenom, email, specialite)
- `POST /users` {nom, prenom, email, motDePasse, roles, specialite} (admin)
- `PATCH /users/:id` (admin, 409 si retrait du rôle admin au dernier administrateur actif)
- `POST /users/noms` {ids} -> [{id, nom, prenom}] (tous les connectés, pour afficher les noms quand on a seulement les id)
- `PATCH /users/:id/actif` {actif} (admin, 409 si désactivation de son propre compte ou du dernier administrateur actif)

user : {id, nom, prenom, email, roles, specialite}, jamais le mot de passe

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
- `GET /candidatures?statut=` (responsable) -> [{id, binomeId, etudiant1Id, etudiant2Id, sujetId, sujetTitre, enseignantId, date, statut, motif}]
- `PATCH /candidatures/:id/decision` {decision, motif} (responsable, decision = accepte ou refuse, motif obligatoire si refuse, accepter met le sujet en attribue et ferme les autres candidatures du sujet et du binôme)
- `POST /affectations` {candidatureId, encadrantId} -> {id, candidatureId, encadrantId, date} (responsable, candidature acceptee, crée le PFE dans le service suivi, 409 si déjà un encadrant)
- `GET /affectations` (responsable) -> [{id, candidatureId, encadrantId, date, sujetId, sujetTitre, etudiant1Id, etudiant2Id}]

statut : en_attente, acceptee, refusee, close

## suivi (4003)

- `POST /pfes` {sujetId, titre, etudiant1Id, etudiant2Id, encadrantId} -> pfe avec son id (appelé par le service sujets, avec `x-internal-key`)
- `GET /pfes` -> [{id, sujetId, titre, etudiant1Id, etudiant2Id, encadrantId, jalons}] (étudiant et encadrant : seulement les siens, responsable : tous)

Jalons (encadrant du PFE seulement)
- `POST /pfes/:id/jalons` {titre, echeance} -> jalon
- `PATCH /jalons/:id` {titre, echeance} -> jalon (409 si terminé)
- `PATCH /jalons/:id/statut` {statut} -> jalon (statut = a_faire ou termine)
- `DELETE /jalons/:id` -> 204 (409 si terminé)

jalon : {id, titre, echeance, statut, termineLe}, echeance au format AAAA-MM-JJ

statut : a_faire, termine (en retard = a_faire avec une échéance passée, calculé par le frontend)

Livrables (le binôme et son encadrant seulement)
- `GET /pfes/:id/livrables` -> [{id, titre, versions: [{id, numero, nomFichier, taille, statut, deposePar, date, commentaires}]}], la dernière version en premier, taille en octets
- `POST /pfes/:id/livrables` titre + fichier -> {id, numero} (étudiant du binôme, 409 si le titre existe déjà)
- `POST /livrables/:id/versions` fichier -> {id, numero} (étudiant du binôme, les anciennes versions restent)
- `GET /versions/:id/fichier` -> le fichier
- `POST /versions/:id/commentaires` {texte} -> commentaire (binôme et encadrant, 2000 caractères maximum)

commentaire : {id, auteurId, texte, date}

Les deux dépôts reçoivent un FormData, pas du JSON. Fichier : pdf, docx, pptx ou zip, 10 Mo maximum.

statut : depose (valide et a_revoir pour la validation par l'encadrant, pas encore fait)

Rendez-vous (le binôme et son encadrant seulement)
- `GET /pfes/:id/rendezvous` -> [rendezvous], le plus récent en premier
- `POST /pfes/:id/rendezvous` {date, motif} -> rendezvous (étudiant du binôme, date future, motif de 500 caractères maximum)
- `PATCH /rendezvous/:id` {reponse} -> rendezvous (encadrant du PFE, reponse = accepte ou refuse, 409 si déjà traité)

rendezvous : {id, demandeurId, date, motif, statut}, date au format 2027-01-10T09:00:00.000Z

statut : en_attente, accepte, refuse

Dossier final
- `POST /pfes/:id/dossier` fichier -> dossier (étudiant du binôme, FormData, PDF de 10 Mo maximum, remplace l'ancien, 409 si déjà validé)
- `GET /pfes/:id/dossier` -> {dossier}, null si rien n'est déposé (binôme, encadrant, responsable)
- `GET /pfes/:id/dossier/fichier` -> le PDF (binôme, encadrant, responsable)
- `GET /dossiers?statut=` (responsable) -> [{id, pfeId, titre, etudiant1Id, etudiant2Id, encadrantId, statut, motif, nomFichier, date}]
- `PATCH /dossiers/:id/decision` {decision, motif} -> dossier (responsable, decision = valide ou renvoye, motif obligatoire si renvoye, 409 si déjà traité)

dossier : {id, statut, motif, nomFichier, taille, deposePar, date}

statut : a_verifier, valide, renvoye

Le reste (soutenances, notifications) : on l'ajoute au sprint 2.
