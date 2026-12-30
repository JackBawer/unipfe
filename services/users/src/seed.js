import bcrypt from 'bcrypt';
import { pool } from './db.js';
import { initializeUsersSchema } from './schema.js';

const testAccounts = [
  ['Administrateur', 'UniPFE', 'admin@unipfe.dz', 'admin123', ['admin']],
  ['Responsable', 'PFE', 'responsable@unipfe.dz', 'responsable123', ['responsable']],
  ['Omar', 'Encadrant', 'encadrant@unipfe.dz', 'encadrant123', ['enseignant', 'encadrant']],
  ['Sara', 'Étudiante', 'etudiante@unipfe.dz', 'etudiante123', ['etudiant']],
  ['Amine', 'Étudiant', 'etudiant2@unipfe.dz', 'etudiant123', ['etudiant']],
  ['Lina', 'Étudiante', 'etudiante3@unipfe.dz', 'etudiante123', ['etudiant']],
  ['Yacine', 'Jury', 'jury@unipfe.dz', 'jury123', ['jury']]
];

async function seed() {
  await initializeUsersSchema();

  for (const [nom, prenom, email, password, roles] of testAccounts) {
    const hash = await bcrypt.hash(password, 10);
    await pool.query(`
      INSERT INTO users (nom, prenom, email, mot_de_passe_hash, roles, actif)
      VALUES ($1, $2, $3, $4, $5, true)
      ON CONFLICT (email) DO NOTHING
    `, [nom, prenom, email, hash, roles]);
  }

  await pool.end();
  console.log('Comptes de test UNI-11 créés');
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
