import 'dotenv/config';
import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { schema } from './schema.js';
import { seedDatabase } from './seedData.js';

// Resolve um caminho absoluto para a base, independentemente da pasta de onde o servidor é iniciado.
const moduleDirectory = dirname(fileURLToPath(import.meta.url));
const defaultDatabasePath = resolve(moduleDirectory, '../../data/artcoimbra.sqlite');
const databasePath = process.env.DATABASE_FILE
  ? resolve(process.cwd(), process.env.DATABASE_FILE)
  : defaultDatabasePath;
mkdirSync(dirname(databasePath), { recursive: true });

export const db = new Database(databasePath);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');
db.exec(schema);

// O seed só é executado quando não existem utilizadores na base.
const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
if (userCount === 0) seedDatabase(db);

const paisagemCategory = db.prepare("SELECT id FROM categories WHERE name = 'Paisagem'").get();
const seller = db.prepare("SELECT id FROM users WHERE role = 'seller' LIMIT 1").get();
const extraLandscapes = [
  ['Manhã sobre a Serra', 'Neblina suave atravessando serras verdes ao amanhecer. Pintura contemporânea sobre tela, 50 × 70 cm.', 118, 3, '/artworks/paisagem-1.jpg'],
  ['Rio Entre Vilas', 'Casa junto ao rio numa composição serena de verde e azul. Técnica mista sobre tela, 60 × 80 cm.', 142, 2, '/artworks/paisagem-2.jpg'],
  ['Colinas de Outono', 'Horizonte dourado inspirado nas paisagens do interior de Portugal. Acrílico sobre tela, 40 × 60 cm.', 105, 4, '/artworks/paisagem-3.jpg'],
  ['Vale Desperta', 'Vale iluminado por uma manhã tranquila, com pinceladas largas e luminosas. Acrílico sobre tela, 50 × 70 cm.', 128, 2, '/artworks/paisagem-4.jpg'],
  ['Noite na Cidade', 'Silhuetas urbanas refletidas numa noite azul profunda. Técnica mista sobre tela, 40 × 50 cm.', 98, 3, '/artworks/paisagem-5.jpg'],
  ['Lago Esmeralda', 'Paisagem aquática em tons esmeralda, evocando silêncio e distância. Óleo sobre tela, 60 × 60 cm.', 132, 2, '/artworks/paisagem-6.jpg'],
  ['Estrada do Monte', 'Caminho de terra a atravessar montanhas sob uma luz quente. Acrílico sobre tela, 50 × 60 cm.', 115, 4, '/artworks/paisagem-7.jpg'],
  ['Horizonte Azul', 'Mar e céu fundidos num horizonte amplo e contemplativo. Óleo sobre tela, 70 × 100 cm.', 149, 1, '/artworks/paisagem-8.jpg'],
];
if (paisagemCategory && seller) {
  const insert = db.prepare(`
    INSERT INTO products (seller_id, category_id, name, description, price, stock, image_url)
    SELECT ?, ?, ?, ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM products WHERE name = ?)
  `);
  for (const [name, description, price, stock, imageUrl] of extraLandscapes) {
    insert.run(seller.id, paisagemCategory.id, name, description, price, stock, imageUrl, name);
  }
}

const artworkImages = [
  '/artworks/obra-1.jpg',
  '/artworks/obra-2.jpg',
  '/artworks/obra-3.jpg',
  '/artworks/obra-4.jpg',
  '/artworks/obra-5.jpg',
  '/artworks/obra-6.jpg',
  '/artworks/obra-7.jpg',
  '/artworks/obra-1.jpg',
];
const updateImage = db.prepare('UPDATE products SET image_url = ? WHERE id = ?');
for (const product of db.prepare('SELECT id FROM products ORDER BY id').all()) {
  updateImage.run(artworkImages[(product.id - 1) % artworkImages.length], product.id);
}
