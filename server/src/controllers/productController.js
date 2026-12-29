import { z } from 'zod';
import { store } from '../repositories/store.js';

export function listProducts(req, res) {
  res.json(store.listProducts(req.query));
}

export function getProduct(req, res) {
  const product = store.findProduct(req.params.id);
  if (!product) return res.status(404).json({ error: 'Obra não encontrada.' });
  res.json(product);
}

export function createProduct(req, res, next) {
  try {
    const data = z.object({
      name: z.string().trim().min(2).max(100),
      description: z.string().trim().min(10).max(2000),
      price: z.coerce.number().positive(),
      stock: z.coerce.number().int().nonnegative(),
      categoryId: z.coerce.number().int().positive(),
      imageUrl: z.string().trim().optional().default('/artworks/mondego.svg'),
    }).parse(req.body);
    res.status(201).json(store.createProduct(req.user.id, data));
  } catch (error) { next(error); }
}

export function updateProduct(req, res, next) {
  try {
    const data = z.object({
      name: z.string().trim().min(2).max(100),
      description: z.string().trim().min(10).max(2000),
      price: z.coerce.number().positive(),
      stock: z.coerce.number().int().nonnegative(),
      categoryId: z.coerce.number().int().positive(),
      imageUrl: z.string().trim().optional(),
    }).parse(req.body);
    if (!store.findOwnedProduct(req.params.id, req.user.id)) return res.status(404).json({ error: 'Obra não encontrada.' });
    store.updateProduct(req.params.id, data);
    res.json(store.findProduct(req.params.id));
  } catch (error) { next(error); }
}

export function deleteProduct(req, res) {
  if (!store.findOwnedProduct(req.params.id, req.user.id)) return res.status(404).json({ error: 'Obra não encontrada.' });
  store.deleteProduct(req.params.id);
  res.status(204).end();
}
