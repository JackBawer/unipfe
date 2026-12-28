import { useId } from 'react';

// options : [{ valeur: 1, texte: 'Salle A' }, ...]
// Attention : onChange recoit toujours du texte ("1"), pas un nombre.
export default function ListeDeroulante({ label, valeur, onChange, options, vide = 'Choisir…', ...reste }) {
  const id = useId();
  return (
    <div className="champ">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={valeur} onChange={(e) => onChange(e.target.value)} {...reste}>
        <option value="">{vide}</option>
        {options.map((option) => (
          <option key={option.valeur} value={option.valeur}>{option.texte}</option>
        ))}
      </select>
    </div>
  );
}
