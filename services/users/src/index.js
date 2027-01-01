import cors from 'cors';
import express from 'express';
import { pool } from './db.js';
import { initializeUsersSchema } from './schema.js';
import { authRouter } from './routes/auth.js';
import { profilRouter } from './routes/profil.js';
import { comptesRouter } from './routes/comptes.js';
import { nomsRouter } from './routes/noms.js';

const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

app.use(authRouter);
app.use(profilRouter);
app.use(comptesRouter);
app.use(nomsRouter);

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'ok', service: 'users', database: 'ok' });
  } catch (error) {
    res.status(503).json({ erreur: 'Base users indisponible' });
  }
});

app.use((_req, res) => res.status(404).json({ erreur: 'Route inexistante' }));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({
    erreur: err.status ? 'Requête invalide' : 'Erreur serveur'
  });
});

const port = process.env.PORT || 4001;

initializeUsersSchema()
  .then(() => {
    app.listen(port, '0.0.0.0', () => {
      console.log(`Users service listening on ${port}`);
    });
  })
  .catch((error) => {
    console.error('Impossible d’initialiser la base users :', error.message);
    app.listen(port, '0.0.0.0', () => {
      console.log(`Users service listening sans schéma sur ${port}`);
    });
  });
