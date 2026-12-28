// type : "succes", "erreur" ou "info". Sans texte, rien ne s'affiche.
export default function Message({ type = 'info', children }) {
  if (!children) return null;
  return <div className={`message message-${type}`} role={type === 'erreur' ? 'alert' : 'status'}>{children}</div>;
}
