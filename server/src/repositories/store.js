import { db } from '../db/database.js';

// O repositório concentra o SQL; os controladores não escrevem consultas diretamente.
export const store = {
  findUserByEmail: (email) => db.prepare('SELECT * FROM users WHERE email=?').get(email),
  findUserById: (id) => db.prepare('SELECT id, name, email, role, created_at FROM users WHERE id=?').get(id),
  createUser: (name, email, passwordHash, role = 'buyer') =>
    db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)').run(name, email, passwordHash, role),
  updateUser: (id, name, email) => db.prepare('UPDATE users SET name=?, email=? WHERE id=?').run(name, email, id),
  findEmailOwnedByAnother: (email, id) => db.prepare('SELECT id FROM users WHERE email=? AND id<>?').get(email, id),
  categories: () => db.prepare('SELECT * FROM categories ORDER BY name').all(),
  listProducts(query) {
    // Constrói filtros e paginação com parâmetros separados; nunca concatena texto digitado pelo utilizador no SQL.
    const search = String(query.search || '').trim();
    const category = String(query.category || '').trim();
    const sort = String(query.sort || 'recent');
    const page = Math.max(1, Number.parseInt(String(query.page || '1'), 10) || 1);
    const limit = Math.min(48, Math.max(1, Number.parseInt(String(query.limit || '12'), 10) || 12));
    const offset = (page - 1) * limit;
    const params = [];
    let sql = `SELECT p.*, c.name AS category_name,
      COALESCE(ROUND(AVG(r.rating),1),0) AS rating_average, COUNT(r.id) AS review_count
      FROM products p JOIN categories c ON c.id=p.category_id
      LEFT JOIN reviews r ON r.product_id=p.id`;
    const where = [];
    if (search) { where.push('(p.name LIKE ? OR p.description LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
    if (category) { where.push('c.name=?'); params.push(category); }
    if (where.length) sql += ` WHERE ${where.join(' AND ')}`;
    sql += ' GROUP BY p.id';
    const orderBy = { priceAsc: ' p.price ASC', priceDesc: ' p.price DESC', old: ' p.created_at ASC', recent: ' p.created_at DESC' }[sort] || ' p.created_at DESC';
    sql += ` ORDER BY${orderBy} LIMIT ? OFFSET ?`;
    const countSql = `SELECT COUNT(*) AS count FROM products p JOIN categories c ON c.id=p.category_id${where.length ? ` WHERE ${where.join(' AND ')}` : ''}`;
    const total = db.prepare(countSql).get(...params).count;
    const items = db.prepare(sql).all(...params, limit, offset);
    return { items, pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } };
  },
  findProduct(id) {
    const product = db.prepare(`SELECT p.*, c.name AS category_name, u.name AS seller_name,
      COALESCE(ROUND(AVG(r.rating),1),0) AS rating_average, COUNT(r.id) AS review_count
      FROM products p JOIN categories c ON c.id=p.category_id JOIN users u ON u.id=p.seller_id
      LEFT JOIN reviews r ON r.product_id=p.id WHERE p.id=? GROUP BY p.id`).get(id);
    if (!product) return null;
    product.reviews = db.prepare(`SELECT r.id,r.rating,r.comment,r.created_at,u.name AS author
      FROM reviews r JOIN users u ON u.id=r.buyer_id WHERE r.product_id=? ORDER BY r.created_at DESC`).all(id);
    return product;
  },
  createProduct(userId, data) {
    const result = db.prepare(`INSERT INTO products (seller_id,category_id,name,description,price,stock,image_url)
      VALUES (?,?,?,?,?,?,?)`).run(userId, data.categoryId, data.name, data.description, data.price, data.stock, data.imageUrl);
    return db.prepare('SELECT * FROM products WHERE id=?').get(result.lastInsertRowid);
  },
  findOwnedProduct(id, sellerId) {
    return db.prepare('SELECT * FROM products WHERE id=? AND seller_id=?').get(id, sellerId);
  },
  updateProduct(id, data) {
    db.prepare(`UPDATE products SET name=?,description=?,price=?,stock=?,category_id=?,image_url=COALESCE(?,image_url) WHERE id=?`)
      .run(data.name, data.description, data.price, data.stock, data.categoryId, data.imageUrl, id);
  },
  deleteProduct(id) { db.prepare('DELETE FROM products WHERE id=?').run(id); },
  favorites(userId) {
    return db.prepare(`SELECT p.* FROM favorites f JOIN products p ON p.id=f.product_id
      WHERE f.user_id=? ORDER BY f.created_at DESC`).all(userId);
  },
  toggleFavorite(userId, productId) {
    const exists = db.prepare('SELECT 1 FROM favorites WHERE user_id=? AND product_id=?').get(userId, productId);
    if (exists) db.prepare('DELETE FROM favorites WHERE user_id=? AND product_id=?').run(userId, productId);
    else db.prepare('INSERT INTO favorites (user_id,product_id) VALUES (?,?)').run(userId, productId);
    return !exists;
  },
  createReview(userId, productId, rating, comment) {
    db.prepare('INSERT INTO reviews (buyer_id,product_id,rating,comment) VALUES (?,?,?,?)').run(userId, productId, rating, comment);
  },
  createOrder(userId, data) {
    // Esta transação lê o stock, calcula o total e altera a encomenda e o stock em conjunto.
    return db.transaction(() => {
      let total = 0;
      const items = data.items.map((item) => {
        const product = db.prepare('SELECT * FROM products WHERE id=?').get(item.productId);
        if (!product || product.stock < item.quantity) throw new Error('STOCK');
        total += product.price * item.quantity;
        return { product, quantity: item.quantity };
      });
      const result = db.prepare(`INSERT INTO orders (buyer_id,address,city,postal_code,total,status)
        VALUES (?,?,?,?,?,'pending')`).run(userId, data.address, data.city, data.postalCode, total);
      const orderId = Number(result.lastInsertRowid);
      for (const item of items) {
        db.prepare(`INSERT INTO order_items (order_id,product_id,seller_id,product_name,unit_price,quantity)
          VALUES (?,?,?,?,?,?)`).run(orderId, item.product.id, item.product.seller_id, item.product.name, item.product.price, item.quantity);
        db.prepare('UPDATE products SET stock=stock-? WHERE id=?').run(item.quantity, item.product.id);
      }
      return orderId;
    })();
  },
  ordersFor(user) {
    const orders = user.role === 'seller'
      ? db.prepare(`SELECT DISTINCT o.* FROM orders o JOIN order_items oi ON oi.order_id=o.id
          WHERE oi.seller_id=? ORDER BY o.created_at DESC`).all(user.id)
      : db.prepare('SELECT * FROM orders WHERE buyer_id=? ORDER BY created_at DESC').all(user.id);
    for (const order of orders) {
      order.items = user.role === 'seller'
        ? db.prepare(`SELECT oi.*,p.image_url FROM order_items oi JOIN products p ON p.id=oi.product_id
            WHERE oi.order_id=? AND oi.seller_id=?`).all(order.id, user.id)
        : db.prepare(`SELECT oi.*,p.image_url FROM order_items oi JOIN products p ON p.id=oi.product_id
            WHERE oi.order_id=?`).all(order.id);
    }
    return orders;
  },
  orderOwnedBySeller(orderId, sellerId) {
    return db.prepare(`SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id=o.id
      WHERE o.id=? AND oi.seller_id=? LIMIT 1`).get(orderId, sellerId);
  },
  updateOrderStatus(orderId, status) {
    db.prepare('UPDATE orders SET status=? WHERE id=?').run(status, orderId);
  },
};
