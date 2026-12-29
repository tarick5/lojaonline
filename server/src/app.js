import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { routes } from './routes/index.js';
import { errorHandler } from './middleware/error.js';

// Esta função cria a aplicação sem iniciar automaticamente o servidor.
// Assim pode ser testada com Supertest e continua a funcionar no arranque normal.
export function createApp() {
  const app = express();
  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', routes);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint não encontrado.' }));

  const serverDirectory = dirname(fileURLToPath(import.meta.url));
  const clientDist = resolve(serverDirectory, '../../client/dist');
  app.use('/uploads', express.static(resolve(serverDirectory, '../uploads')));
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((req, res, next) => {
      if (req.method === 'GET' && req.accepts('html')) {
        const knownRoute = req.path === '/'
          || req.path === '/catalogo'
          || req.path === '/entrar'
          || req.path === '/cesto'
          || req.path === '/conta'
          || req.path === '/vendedor'
          || req.path.startsWith('/obra/')
          || req.path.startsWith('/informacao/');
        return res.status(knownRoute ? 200 : 404).sendFile(resolve(clientDist, 'index.html'));
      }
      next();
    });
  }
  app.use(errorHandler);
  return app;
}

const app = createApp();
const port = Number(process.env.PORT || 3001);
const directExecution = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (directExecution) {
  app.listen(port, () => console.log(`ArtCoimbra API disponível em http://localhost:${port}`));
}
