import { z } from 'zod';
import { store } from '../repositories/store.js';

// Agrupa as operações de categorias, favoritos, avaliações, encomendas e estados.
// Lista as categorias usadas pelo filtro público.
export function categories(_req, res) {
  res.json(store.categories());
}

// Devolve os favoritos guardados pelo utilizador.
export function favorites(req, res) {
  res.json(store.favorites(req.user.id));
}

// Adiciona ou remove um favorito conforme o estado atual.
export function toggleFavorite(req, res) {
  res.json({ favorite: store.toggleFavorite(req.user.id, req.params.productId) });
}

// Valida uma classificação e comentário antes de guardar a avaliação.
export function createReview(req, res, next) {
  try {
    const data = z.object({ rating: z.coerce.number().int().min(1).max(5), comment: z.string().trim().min(4).max(600) }).parse(req.body);
    store.createReview(req.user.id, req.params.id, data.rating, data.comment);
    res.status(201).json({ ok: true });
  } catch (error) { next(error); }
}

// Valida o checkout e delega cálculo do total e stock ao repositório transacional.
export function createOrder(req, res, next) {
  try {
    const data = z.object({
      address: z.string().trim().min(5),
      city: z.string().trim().min(2),
      postalCode: z.string().trim().min(4),
      items: z.array(z.object({ productId: z.coerce.number(), quantity: z.coerce.number().int().positive() })).min(1),
    }).parse(req.body);
    const id = store.createOrder(req.user.id, data);
    res.status(201).json({ id });
  } catch (error) {
    if (error.message === 'STOCK') return res.status(409).json({ error: 'Uma das obras já não tem stock suficiente.' });
    next(error);
  }
}

// Devolve encomendas próprias do comprador ou relacionadas com o vendedor.
export function orders(req, res) {
  res.json(store.ordersFor(req.user));
}

// Permite ao vendedor mudar o estado apenas de encomendas que incluem as suas obras.
export function updateOrderStatus(req, res, next) {
  try {
    const data = z.object({ status: z.enum(['pending', 'sent', 'delivered']) }).parse(req.body);
    if (!store.orderOwnedBySeller(req.params.id, req.user.id)) return res.status(404).json({ error: 'Encomenda não encontrada.' });
    store.updateOrderStatus(req.params.id, data.status);
    res.json({ id: Number(req.params.id), status: data.status });
  } catch (error) { next(error); }
}
