import 'dotenv/config';
import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { schema } from './schema.js';
import { seedDatabase } from './seedData.js';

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

const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
if (userCount === 0) seedDatabase(db);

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
