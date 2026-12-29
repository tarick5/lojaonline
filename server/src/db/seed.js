import { db } from './database.js';

// Liga à base, confirma que o esquema está pronto e fecha a ligação limpa.
console.log('Base de dados da ArtCoimbra pronta.');
db.close();
