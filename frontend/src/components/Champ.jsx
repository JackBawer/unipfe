import { useId } from 'react';

// <Champ label="Titre" valeur={titre} onChange={setTitre} erreur={erreurTitre} />
// multiligne : affiche une grande zone de texte
export default function Champ({ label, valeur, onChange, erreur, multiligne = false, type = 'text', ...reste }) {
  const id = useId();
  const Balise = multiligne ? 'textarea' : 'input';
  return (
    <div className="champ">
      <label htmlFor={id}>{label}</label>
      <Balise
        id={id}
        type={multiligne ? undefined : type}
        rows={multiligne ? 4 : undefined}
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(erreur)}
        aria-describedby={erreur ? `${id}-erreur` : undefined}
        {...reste}
      />
      {erreur && <p className="champ-erreur" id={`${id}-erreur`}>{erreur}</p>}
    </div>
  );
}
