import { useId } from 'react';

// <ChampFichier label="Fichier" types=".pdf,.zip" onChange={setFichier} erreur={erreurFichier} />
// onChange recoit le fichier choisi, ou null. Pas de valeur : le navigateur interdit de la changer.
export default function ChampFichier({ label, types, aide, onChange, erreur }) {
  const id = useId();
  return (
    <div className="champ">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="file"
        accept={types}
        onChange={(e) => onChange(e.target.files[0] || null)}
        aria-invalid={Boolean(erreur)}
        aria-describedby={`${id}-aide${erreur ? ` ${id}-erreur` : ''}`}
      />
      {aide && <p className="motif" id={`${id}-aide`}>{aide}</p>}
      {erreur && <p className="champ-erreur" id={`${id}-erreur`}>{erreur}</p>}
    </div>
  );
}
