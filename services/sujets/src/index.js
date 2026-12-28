import cors from 'cors';
import express from 'express';
import pg from 'pg';

const { Pool } = pg;
const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

app.use((req, _res, next) => {
  req.user = {
    id: req.headers['x-user-id'] || null,
    roles: String(req.headers['x-user-roles'] || '').split(',').filter(Boolean)
  };
  next();
});

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'ok', service: 'sujets', database: 'ok' });
  } catch (error) {
    res.status(503).json({ erreur: 'Base sujets indisponible' });
  }
});

app.use((_req, res) => res.status(404).json({ erreur: 'Route inexistante' }));

const port = process.env.PORT || 4002;
app.listen(port, '0.0.0.0', () => console.log(`Sujets service listening on ${port}`));
