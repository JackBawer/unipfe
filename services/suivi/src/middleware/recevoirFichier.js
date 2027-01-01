import multer from 'multer';

const TAILLE_MAX_MO = 10;

// Les types acceptes et les premiers octets du fichier : un .exe renomme en .pdf est refuse.
// docx et pptx sont en fait des zip, ils commencent donc pareil.
const ZIP = 'PK\x03\x04';
const SIGNATURES = new Map([['pdf', '%PDF-'], ['docx', ZIP], ['pptx', ZIP], ['zip', ZIP]]);

const lecture = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: TAILLE_MAX_MO * 1024 * 1024, files: 1 },
  defParamCharset: 'utf8' // sinon les accents du nom de fichier sont casses
}).single('fichier');

// Lit le formulaire envoye et met le fichier dans req.file (ENF-07).
// A mettre apres la verification des droits, pour ne pas lire un fichier refuse.
export function recevoirFichier(req, res, next) {
  lecture(req, res, (error) => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ erreur: `Le fichier est trop lourd (${TAILLE_MAX_MO} Mo maximum)` });
    }
    if (error) return res.status(400).json({ erreur: "Le fichier n'a pas pu être lu" });
    if (!req.file) return res.status(400).json({ erreur: 'Le fichier est obligatoire' });

    const { originalname: nom, buffer } = req.file;
    if (nom.length > 200) return res.status(400).json({ erreur: 'Le nom du fichier est trop long (200 caractères maximum)' });

    const signature = SIGNATURES.get(nom.split('.').pop().toLowerCase());
    if (!signature || !buffer.subarray(0, signature.length).equals(Buffer.from(signature, 'latin1'))) {
      return res.status(400).json({ erreur: 'Il faut un vrai fichier PDF, Word (.docx), PowerPoint (.pptx) ou ZIP' });
    }
    next();
  });
}
