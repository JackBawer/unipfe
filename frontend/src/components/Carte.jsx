// actions : les boutons en bas de la carte
export default function Carte({ titre, actions, children }) {
  return (
    <section className="carte">
      {titre && <h2>{titre}</h2>}
      <div>{children}</div>
      {actions && <div className="actions">{actions}</div>}
    </section>
  );
}
