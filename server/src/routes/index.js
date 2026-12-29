import { Router } from 'express';
import { authenticate, requireSeller } from '../middleware/auth.js';
import { register, login, me, updateMe } from '../controllers/authController.js';
import { categories, favorites, toggleFavorite, createReview, createOrder, orders, updateOrderStatus } from '../controllers/commerceController.js';
import { listProducts, getProduct, createProduct, updateProduct, deleteProduct } from '../controllers/productController.js';
import { productUpload } from '../middleware/upload.js';

// Este ficheiro apenas liga URLs HTTP às respetivas funções de controlo.
export const routes = Router();

routes.get('/health', (_req, res) => res.json({ ok: true, store: 'ArtCoimbra' }));
// Rotas públicas e privadas de autenticação e perfil.
routes.post('/auth/register', register);
routes.post('/auth/login', login);
routes.get('/me', authenticate, me);
routes.put('/me', authenticate, updateMe);
// Rotas públicas do catálogo e ações protegidas de gestão.
routes.get('/categories', categories);
routes.get('/products', listProducts);
routes.get('/products/:id', getProduct);
routes.post('/products', authenticate, requireSeller, createProduct);
routes.put('/products/:id', authenticate, requireSeller, updateProduct);
routes.delete('/products/:id', authenticate, requireSeller, deleteProduct);
// Recebe o ficheiro enviado pelo vendedor e devolve o URL público.
routes.post('/uploads/product-image', authenticate, requireSeller, productUpload, (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Selecione uma imagem.' });
  res.status(201).json({ imageUrl: `/uploads/${req.file.filename}` });
});
// Funcionalidades avançadas: favoritos, avaliações e encomendas.
routes.get('/favorites', authenticate, favorites);
routes.put('/favorites/:productId', authenticate, toggleFavorite);
routes.post('/products/:id/reviews', authenticate, createReview);
routes.post('/orders', authenticate, createOrder);
routes.get('/orders', authenticate, orders);
routes.patch('/orders/:id/status', authenticate, requireSeller, updateOrderStatus);
