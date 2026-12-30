// UNI-16, repris du service users (UNI-11)
import jwt from 'jsonwebtoken';

export function verifierToken(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ erreur: 'Authentification requise' });
  }

  try {
    const utilisateur = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    if (!utilisateur.id || !Array.isArray(utilisateur.roles)) {
      return res.status(401).json({ erreur: 'Token invalide' });
    }
    req.user = utilisateur;
    next();
  } catch (_error) {
    res.status(401).json({ erreur: 'Token invalide' });
  }
}
