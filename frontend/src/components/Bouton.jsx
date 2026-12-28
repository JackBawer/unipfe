// <Bouton onClick={...}>Envoyer</Bouton>
// variante : "principal" (defaut), "secondaire" ou "danger"
// chargement : desactive le bouton pour eviter le double clic
export default function Bouton({ variante = 'principal', chargement = false, disabled, children, ...reste }) {
  return (
    <button type="button" className={`bouton bouton-${variante}`} disabled={disabled || chargement} {...reste}>
      {chargement ? 'Un instant…' : children}
    </button>
  );
}
