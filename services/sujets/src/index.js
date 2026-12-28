import express from 'express';

const app = express();
app.use(express.json());

app.use((req, _res, next) => {
  req.user = {
    id: req.headers['x-user-id'] || null,
    roles: String(req.headers['x-user-roles'] || '').split(',').filter(Boolean)
  };
  next();
});

app.get('/health', (_req, res) => res.status(200).json({status: 'ok', service: 'sujets'}));

app.use((_req, res) => res.status(404).json({erreur: 'Route inexistante'}));

const port = process.env.PORT || 4002;
app.listen(port, '0.0.0.0', () => console.log(`Sujets service listening on ${port}`));
