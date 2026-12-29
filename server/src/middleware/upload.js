import multer from 'multer';
import { mkdirSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Guarda imagens enviadas pelo vendedor e limita o ficheiro a formatos comuns.
const middlewareDirectory = dirname(fileURLToPath(import.meta.url));
const uploadDirectory = resolve(middlewareDirectory, '../../uploads');
mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDirectory),
  filename: (_req, file, callback) => {
    const extension = extname(file.originalname).toLowerCase();
    callback(null, `obra-${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`);
  },
});

export const productUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return callback(new Error('Formato de imagem inválido.'));
    }
    callback(null, true);
  },
}).single('image');
