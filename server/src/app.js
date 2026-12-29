import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { db } from './db/database.js';

const app = express();
const port = Number(process.env.PORT || 3001);
const secret = process.env.JWT_SECRET || 'artcoimbra-local-development-only';

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors());
app.use(express.json({ limit: '1mb' }));

function userFromToken(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'Inicie sessão para continuar.' });
  try {
    req.user = jwt.verify(token, secret);
    next();
  } catch {
    res.status(401).json({ error: 'Sessão inválida ou expirada.' });
  }
}

function requireSeller(req, res, next) {
  if (req.user.role !== 'seller') return res.status(403).json({ error: 'Apenas vendedores podem realizar esta ação.' });
  next();
}

function sendError(res, error) {
  if (error instanceof z.ZodError) {
    return res.status(400).json({ error: error.issues[0]?.message || 'Dados inválidos.' });
  }
  console.error(error);
  return res.status(500).json({ error: 'Ocorreu um erro interno.' });
}

app.get('/api/health', (_req, res) => res.json({ ok: true, store: 'ArtCoimbra' }));

app.post('/api/auth/register', (req, res) => {
  try {
    const data = z.object({
      name: z.string().trim().min(2, 'Indique um nome válido.'),
      email: z.email('Indique um email válido.').toLowerCase(),
      password: z.string().min(8, 'A palavra-passe deve ter pelo menos 8 caracteres.'),
    }).parse(req.body);
    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(data.email);
    if (exists) return res.status(409).json({ error: 'Já existe uma conta com este email.' });
    const result = db.prepare(`
      INSERT INTO users (name, email, password_hash, role)
      VALUES (?, ?, ?, 'buyer')
    `).run(data.name, data.email, bcrypt.hashSync(data.password, 10));
    const user = { id: Number(result.lastInsertRowid), name: data.name, email: data.email, role: 'buyer' };
    const token = jwt.sign(user, secret, { expiresIn: '7d' });
    res.status(201).json({ token, user });
  } catch (error) { sendError(res, error); }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const data = z.object({
      email: z.email().toLowerCase(),
      password: z.string().min(1),
    }).parse(req.body);
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(data.email);
    if (!user || !bcrypt.compareSync(data.password, user.password_hash)) {
      return res.status(401).json({ error: 'Email ou palavra-passe incorretos.' });
    }
    const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
    res.json({ token: jwt.sign(safeUser, secret, { expiresIn: '7d' }), user: safeUser });
  } catch (error) { sendError(res, error); }
});

app.get('/api/me', userFromToken, (req, res) => {
  const user = db.prepare('SELECT id, name, email, role, created_at FROM users WHERE id = ?').get(req.user.id);
  res.json(user);
});

app.put('/api/me', userFromToken, (req, res) => {
  try {
    const data = z.object({
      name: z.string().trim().min(2).max(80),
      email: z.email('Indique um email válido.').toLowerCase(),
    }).parse(req.body);
    const existing = db.prepare('SELECT id FROM users WHERE email=? AND id<>?').get(data.email, req.user.id);
    if (existing) return res.status(409).json({ error: 'Já existe uma conta com este email.' });
    db.prepare('UPDATE users SET name=?, email=? WHERE id=?').run(data.name, data.email, req.user.id);
    const user = db.prepare('SELECT id, name, email, role, created_at FROM users WHERE id=?').get(req.user.id);
    res.json(user);
  } catch (error) { sendError(res, error); }
});

app.get('/api/categories', (_req, res) => {
  res.json(db.prepare('SELECT * FROM categories ORDER BY name').all());
});

app.get('/api/products', (req, res) => {
  const search = String(req.query.search || '').trim();
  const category = String(req.query.category || '').trim();
  const sort = String(req.query.sort || 'recent');
  const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
  const limit = Math.min(48, Math.max(1, Number.parseInt(String(req.query.limit || '12'), 10) || 12));
  const offset = (page - 1) * limit;
  const params = [];
  let sql = `
    SELECT p.*, c.name AS category_name,
      COALESCE(ROUND(AVG(r.rating), 1), 0) AS rating_average,
      COUNT(r.id) AS review_count
    FROM products p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN reviews r ON r.product_id = p.id
  `;
  const where = [];
  if (search) { where.push('(p.name LIKE ? OR p.description LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
  if (category) { where.push('c.name = ?'); params.push(category); }
  if (where.length) sql += ` WHERE ${where.join(' AND ')}`;
  sql += ' GROUP BY p.id';
  const orderBy = {
    priceAsc: ' p.price ASC',
    priceDesc: ' p.price DESC',
    old: ' p.created_at ASC',
    recent: ' p.created_at DESC',
  }[sort] || ' p.created_at DESC';
  sql += ` ORDER BY${orderBy}`;

  const countSql = `
    SELECT COUNT(*) AS count FROM products p
    JOIN categories c ON c.id=p.category_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
  `;
  const countParams = params.slice();
  const total = db.prepare(countSql).get(...countParams).count;
  sql += ' LIMIT ? OFFSET ?';
  const products = db.prepare(sql).all(...params, limit, offset);
  res.json({ items: products, pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } });
});

app.get('/api/products/:id', (req, res) => {
  const product = db.prepare(`
    SELECT p.*, c.name AS category_name, u.name AS seller_name,
      COALESCE(ROUND(AVG(r.rating), 1), 0) AS rating_average,
      COUNT(r.id) AS review_count
    FROM products p JOIN categories c ON c.id = p.category_id
    JOIN users u ON u.id=p.seller_id
    LEFT JOIN reviews r ON r.product_id = p.id
    WHERE p.id = ? GROUP BY p.id
  `).get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Obra não encontrada.' });
  const reviews = db.prepare(`
    SELECT r.id, r.rating, r.comment, r.created_at, u.name AS author
    FROM reviews r JOIN users u ON u.id = r.buyer_id
    WHERE r.product_id = ? ORDER BY r.created_at DESC
  `).all(req.params.id);
  res.json({ ...product, reviews });
});

app.post('/api/products', userFromToken, requireSeller, (req, res) => {
  try {
    const data = z.object({
      name: z.string().trim().min(2).max(100),
      description: z.string().trim().min(10).max(2000),
      price: z.coerce.number().positive(),
      stock: z.coerce.number().int().nonnegative(),
      categoryId: z.coerce.number().int().positive(),
      imageUrl: z.string().trim().optional().default('/artworks/mondego.svg'),
    }).parse(req.body);
    const result = db.prepare(`
      INSERT INTO products (seller_id, category_id, name, description, price, stock, image_url)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(req.user.id, data.categoryId, data.name, data.description, data.price, data.stock, data.imageUrl);
    res.status(201).json(db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid));
  } catch (error) { sendError(res, error); }
});

app.put('/api/products/:id', userFromToken, requireSeller, (req, res) => {
  try {
    const data = z.object({
      name: z.string().trim().min(2).max(100),
      description: z.string().trim().min(10).max(2000),
      price: z.coerce.number().positive(),
      stock: z.coerce.number().int().nonnegative(),
      categoryId: z.coerce.number().int().positive(),
      imageUrl: z.string().trim().optional(),
    }).parse(req.body);
    const product = db.prepare('SELECT * FROM products WHERE id = ? AND seller_id = ?').get(req.params.id, req.user.id);
    if (!product) return res.status(404).json({ error: 'Obra não encontrada.' });
    db.prepare(`
      UPDATE products SET name=?, description=?, price=?, stock=?, category_id=?, image_url=COALESCE(?, image_url)
      WHERE id=?
    `).run(data.name, data.description, data.price, data.stock, data.categoryId, data.imageUrl, req.params.id);
    res.json(db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id));
  } catch (error) { sendError(res, error); }
});

app.delete('/api/products/:id', userFromToken, requireSeller, (req, res) => {
  const product = db.prepare('SELECT id FROM products WHERE id = ? AND seller_id = ?').get(req.params.id, req.user.id);
  if (!product) return res.status(404).json({ error: 'Obra não encontrada.' });
  db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

app.get('/api/favorites', userFromToken, (req, res) => {
  const products = db.prepare(`
    SELECT p.* FROM favorites f JOIN products p ON p.id=f.product_id
    WHERE f.user_id=? ORDER BY f.created_at DESC
  `).all(req.user.id);
  res.json(products);
});

app.put('/api/favorites/:productId', userFromToken, (req, res) => {
  const exists = db.prepare('SELECT 1 FROM favorites WHERE user_id=? AND product_id=?').get(req.user.id, req.params.productId);
  if (exists) db.prepare('DELETE FROM favorites WHERE user_id=? AND product_id=?').run(req.user.id, req.params.productId);
  else db.prepare('INSERT INTO favorites (user_id, product_id) VALUES (?, ?)').run(req.user.id, req.params.productId);
  res.json({ favorite: !exists });
});

app.post('/api/products/:id/reviews', userFromToken, (req, res) => {
  try {
    const data = z.object({
      rating: z.coerce.number().int().min(1).max(5),
      comment: z.string().trim().min(4).max(600),
    }).parse(req.body);
    db.prepare('INSERT INTO reviews (buyer_id, product_id, rating, comment) VALUES (?, ?, ?, ?)').run(req.user.id, req.params.id, data.rating, data.comment);
    res.status(201).json({ ok: true });
  } catch (error) {
    if (error?.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Já avaliou esta obra.' });
    sendError(res, error);
  }
});

app.post('/api/orders', userFromToken, (req, res) => {
  try {
    const data = z.object({
      address: z.string().trim().min(5),
      city: z.string().trim().min(2),
      postalCode: z.string().trim().min(4),
      items: z.array(z.object({ productId: z.coerce.number(), quantity: z.coerce.number().int().positive() })).min(1),
    }).parse(req.body);
    const create = db.transaction(() => {
      let total = 0;
      const items = data.items.map((item) => {
        const product = db.prepare('SELECT * FROM products WHERE id=?').get(item.productId);
        if (!product || product.stock < item.quantity) throw new Error('STOCK');
        total += product.price * item.quantity;
        return { product, quantity: item.quantity };
      });
      const order = db.prepare(`
        INSERT INTO orders (buyer_id, address, city, postal_code, total, status)
        VALUES (?, ?, ?, ?, ?, 'pending')
      `).run(req.user.id, data.address, data.city, data.postalCode, total);
      const orderId = Number(order.lastInsertRowid);
      for (const item of items) {
        db.prepare(`
          INSERT INTO order_items (order_id, product_id, seller_id, product_name, unit_price, quantity)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(orderId, item.product.id, item.product.seller_id, item.product.name, item.product.price, item.quantity);
        db.prepare('UPDATE products SET stock=stock-? WHERE id=?').run(item.quantity, item.product.id);
      }
      return orderId;
    });
    const orderId = create();
    res.status(201).json({ id: orderId });
  } catch (error) {
    if (error.message === 'STOCK') return res.status(409).json({ error: 'Uma das obras já não tem stock suficiente.' });
    sendError(res, error);
  }
});

app.get('/api/orders', userFromToken, (req, res) => {
  const orders = req.user.role === 'seller'
    ? db.prepare(`
        SELECT DISTINCT o.* FROM orders o JOIN order_items oi ON oi.order_id=o.id
        WHERE oi.seller_id=? ORDER BY o.created_at DESC
      `).all(req.user.id)
    : db.prepare('SELECT * FROM orders WHERE buyer_id=? ORDER BY created_at DESC').all(req.user.id);
  for (const order of orders) {
    if (req.user.role === 'seller') {
      order.items = db.prepare(`
        SELECT oi.*, p.image_url FROM order_items oi JOIN products p ON p.id=oi.product_id
        WHERE oi.order_id=? AND oi.seller_id=?
      `).all(order.id, req.user.id);
    } else {
      order.items = db.prepare(`
        SELECT oi.*, p.image_url FROM order_items oi JOIN products p ON p.id=oi.product_id
        WHERE oi.order_id=?
      `).all(order.id);
    }
  }
  res.json(orders);
});

app.patch('/api/orders/:id/status', userFromToken, requireSeller, (req, res) => {
  try {
    const data = z.object({ status: z.enum(['pending', 'sent', 'delivered']) }).parse(req.body);
    const owned = db.prepare(`
      SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id=o.id
      WHERE o.id=? AND oi.seller_id=? LIMIT 1
    `).get(req.params.id, req.user.id);
    if (!owned) return res.status(404).json({ error: 'Encomenda não encontrada.' });
    db.prepare('UPDATE orders SET status=? WHERE id=?').run(data.status, req.params.id);
    res.json(db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id));
  } catch (error) { sendError(res, error); }
});

const clientDist = resolve(process.cwd(), 'client/dist').includes('/server/client/dist')
  ? resolve(process.cwd(), '../client/dist')
  : resolve(process.cwd(), 'client/dist');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.use((req, res, next) => {
    if (req.method === 'GET' && req.accepts('html')) {
      return res.sendFile(resolve(clientDist, 'index.html'));
    }
    next();
  });
}

app.listen(port, () => console.log(`ArtCoimbra API disponível em http://localhost:${port}`));
