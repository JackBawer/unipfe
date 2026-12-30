import cors from 'cors';
import express from 'express';
import { pool } from './db.js';
import { initializeSujetsSchema } from './schema.js';
import { affectationsRouter } from './routes/affectations.js';
import { binomesRouter } from './routes/binomes.js';
import { candidaturesRouter } from './routes/candidatures.js';
import { sujetsRouter } from './routes/sujets.js';

const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

app.use((req, _res, next) => {
  req.user = {
    id: req.headers['x-user-id'] || null,
    roles: String(req.headers['x-user-roles'] || '').split(',').filter(Boolean)
  };
  next();
});

app.use(sujetsRouter);
app.use(binomesRouter);
app.use(candidaturesRouter);
app.use(affectationsRouter);

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'ok', service: 'sujets', database: 'ok' });
  } catch (error) {
    res.status(503).json({ erreur: 'Base sujets indisponible' });
  }
});

app.use((_req, res) => res.status(404).json({ erreur: 'Route inexistante' }));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({
    erreur: err.status ? 'Requête invalide' : 'Erreur serveur'
  });
});

const port = process.env.PORT || 4002;

initializeSujetsSchema()
  .catch((error) => console.error('Impossible de créer les tables :', error.message))
  .then(() => app.listen(port, '0.0.0.0', () => console.log(`Sujets service listening on ${port}`)));
