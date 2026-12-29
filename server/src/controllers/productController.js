import { z } from 'zod';
import { store } from '../repositories/store.js';

// Os controladores recebem pedidos HTTP e devolvem respostas JSON.
// Lista pública com pesquisa, filtros, ordenação e paginação.
export function listProducts(req, res) {
  res.json(store.listProducts(req.query));
}

// Consulta uma obra pelo ID e devolve 404 quando não existe.
export function getProduct(req, res) {
  const product = store.findProduct(req.params.id);
  if (!product) return res.status(404).json({ error: 'Obra não encontrada.' });
  res.json(product);
}

// Valida uma nova obra e liga-a ao vendedor autenticado.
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

// Confirma propriedade do recurso antes de atualizar os dados da obra.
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

// Remove uma obra apenas quando pertence ao vendedor autenticado.
export function deleteProduct(req, res) {
  if (!store.findOwnedProduct(req.params.id, req.user.id)) return res.status(404).json({ error: 'Obra não encontrada.' });
  store.deleteProduct(req.params.id);
  res.status(204).end();
}
