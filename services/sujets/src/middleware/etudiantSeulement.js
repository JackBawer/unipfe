// a mettre apres verifierToken
export function etudiantSeulement(req, res, next) {
  if (!req.user.roles.includes('etudiant')) return res.status(403).json({ erreur: 'Réservé aux étudiants' });
  next();
}
