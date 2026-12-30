export function autoriser(...rolesAutorises) {
  return (req, res, next) => {
    const roles = req.user?.roles || [];
    if (!rolesAutorises.some((role) => roles.includes(role))) {
      return res.status(403).json({ erreur: 'Accès interdit' });
    }
    next();
  };
}
