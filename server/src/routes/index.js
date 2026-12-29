import { Router } from 'express';
import { authenticate, requireSeller } from '../middleware/auth.js';
import { register, login, me, updateMe } from '../controllers/authController.js';
import { categories, favorites, toggleFavorite, createReview, createOrder, orders, updateOrderStatus } from '../controllers/commerceController.js';
import { listProducts, getProduct, createProduct, updateProduct, deleteProduct } from '../controllers/productController.js';

export const routes = Router();

routes.get('/health', (_req, res) => res.json({ ok: true, store: 'ArtCoimbra' }));
routes.post('/auth/register', register);
routes.post('/auth/login', login);
routes.get('/me', authenticate, me);
routes.put('/me', authenticate, updateMe);
routes.get('/categories', categories);
routes.get('/products', listProducts);
routes.get('/products/:id', getProduct);
routes.post('/products', authenticate, requireSeller, createProduct);
routes.put('/products/:id', authenticate, requireSeller, updateProduct);
routes.delete('/products/:id', authenticate, requireSeller, deleteProduct);
routes.get('/favorites', authenticate, favorites);
routes.put('/favorites/:productId', authenticate, toggleFavorite);
routes.post('/products/:id/reviews', authenticate, createReview);
routes.post('/orders', authenticate, createOrder);
routes.get('/orders', authenticate, orders);
routes.patch('/orders/:id/status', authenticate, requireSeller, updateOrderStatus);
