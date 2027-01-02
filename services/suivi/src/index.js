import cors from 'cors';
import express from 'express';
import { pool } from './db.js';
import { initializeSuiviSchema } from './schema.js';
import { dossiersRouter } from './routes/dossiers.js';
import { jalonsRouter } from './routes/jalons.js';
import { livrablesRouter } from './routes/livrables.js';
import { pfesRouter } from './routes/pfes.js';
import { rendezvousRouter } from './routes/rendezvous.js';

const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'ok', service: 'suivi', database: 'ok' });
  } catch (error) {
    res.status(503).json({ erreur: 'Base suivi indisponible' });
  }
});

app.use(pfesRouter);
app.use(jalonsRouter);
app.use(livrablesRouter);
app.use(rendezvousRouter);
app.use(dossiersRouter);

app.use((_req, res) => res.status(404).json({ erreur: 'Route inexistante' }));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({
    erreur: err.status ? 'Requête invalide' : 'Erreur serveur'
  });
});

const port = process.env.PORT || 4003;

initializeSuiviSchema()
  .catch((error) => console.error('Impossible de créer les tables :', error.message))
  .then(() => app.listen(port, '0.0.0.0', () => console.log(`Suivi service listening on ${port}`)));
