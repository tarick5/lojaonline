import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

// Prepara uma chave JWT local segura sem guardar segredos no repositório.
const serverDirectory = resolve('server');
const environmentFile = resolve(serverDirectory, '.env');
const exampleFile = resolve(serverDirectory, '.env.example');

mkdirSync(resolve(serverDirectory, 'data'), { recursive: true });

if (!existsSync(environmentFile)) {
  const example = readFileSync(exampleFile, 'utf8');
  const secret = randomBytes(32).toString('hex');
  const localEnvironment = example.replace(
    /^JWT_SECRET=.*$/m,
    `JWT_SECRET=${secret}`,
  );
  mkdirSync(dirname(environmentFile), { recursive: true });
  writeFileSync(environmentFile, localEnvironment, { mode: 0o600 });
  console.log('Foi criado server/.env com uma chave local. Este ficheiro não é enviado para o Git.');
}

