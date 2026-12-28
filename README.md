# UniPFE

Plateforme de gestion des projets de fin d’études.

## Architecture

- Frontend React : `http://localhost:3000`
- Service users : `http://localhost:4001`
- Service sujets : `http://localhost:4002`
- Service suivi : `http://localhost:4003`

Chaque service possède sa propre base PostgreSQL. Un vrai fichier `.env` est localement ignoré par Git.

## Prérequis

- Node.js 22+
- Docker Desktop ou Docker Engine
- Docker Compose V2

## Démarrage

Copier les variables d’exemple :

```bash
cp .env.example .env
```

Puis lancer l’application :

```bash
docker compose up --build
```

## Health checks

- `http://localhost:4001/health`
- `http://localhost:4002/health`
- `http://localhost:4003/health`

## Arrêt

```bash
docker compose down
```

Pour supprimer aussi les données PostgreSQL :

```bash
docker compose down -v
```
