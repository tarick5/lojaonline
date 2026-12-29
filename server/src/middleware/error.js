import { ZodError } from 'zod';

// Normaliza todos os erros da API para o mesmo formato JSON.
export function errorHandler(error, _req, res, _next) {
  if (error instanceof ZodError) {
    return res.status(400).json({ error: error.issues[0]?.message || 'Dados inválidos.' });
  }
  if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({ error: 'Já existe um registo com estes dados.' });
  }
  if (error.message === 'Formato de imagem inválido.') {
    return res.status(400).json({ error: 'Use uma imagem JPG, PNG ou WebP.' });
  }
  console.error(error);
  return res.status(500).json({ error: 'Ocorreu um erro interno.' });
}

