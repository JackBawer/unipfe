// colonnes : [{ cle: 'titre', titre: 'Sujet' },
//             { cle: 'statut', titre: 'Statut', rendu: (ligne) => <Badge statut={ligne.statut} /> }]
// lignes   : un tableau d'objets qui ont chacun un id
export default function Tableau({ colonnes, lignes, vide = 'Rien à afficher pour le moment.' }) {
  if (lignes.length === 0) return <p className="vide">{vide}</p>;
  return (
    <table className="tableau">
      <thead>
        <tr>{colonnes.map((colonne) => <th key={colonne.cle}>{colonne.titre}</th>)}</tr>
      </thead>
      <tbody>
        {lignes.map((ligne) => (
          <tr key={ligne.id}>
            {colonnes.map((colonne) => (
              // data-titre : sur telephone, le CSS affiche le titre a cote de la valeur
              <td key={colonne.cle} data-titre={colonne.titre}>
                <div>{colonne.rendu ? colonne.rendu(ligne) : ligne[colonne.cle]}</div>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
