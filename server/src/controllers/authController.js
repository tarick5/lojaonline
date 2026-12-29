import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { store } from '../repositories/store.js';

const secret = process.env.JWT_SECRET || 'artcoimbra-local-development-only';

// Valida os dados de registo, cifra a palavra-passe e cria o utilizador.
export function register(req, res, next) {
  try {
    const data = z.object({
      name: z.string().trim().min(2, 'Indique um nome válido.'),
      email: z.email('Indique um email válido.').toLowerCase(),
      password: z.string().min(8, 'A palavra-passe deve ter pelo menos 8 caracteres.'),
      role: z.enum(['buyer', 'seller']).default('buyer'),
    }).parse(req.body);
    if (store.findUserByEmail(data.email)) {
      return res.status(409).json({ error: 'Já existe uma conta com este email.' });
    }
    // O perfil escolhido na interface é guardado como parte da conta.
    const result = store.createUser(data.name, data.email, bcrypt.hashSync(data.password, 10), data.role);
    const user = { id: Number(result.lastInsertRowid), name: data.name, email: data.email, role: data.role };
    res.status(201).json({ token: jwt.sign(user, secret, { expiresIn: '7d' }), user });
  } catch (error) { next(error); }
}

// Verifica a palavra-passe, confirma o perfil escolhido e cria o JWT.
export function login(req, res, next) {
  try {
    const data = z.object({
      email: z.email().toLowerCase(),
      password: z.string().min(1),
      role: z.enum(['buyer', 'seller']).optional(),
    }).parse(req.body);
    const account = store.findUserByEmail(data.email);
    if (!account || !bcrypt.compareSync(data.password, account.password_hash)) {
      return res.status(401).json({ error: 'Email ou palavra-passe incorretos.' });
    }
    if (data.role && account.role !== data.role) {
      return res.status(403).json({ error: 'As credenciais não correspondem ao perfil escolhido.' });
    }
    const user = { id: account.id, name: account.name, email: account.email, role: account.role };
    res.json({ token: jwt.sign(user, secret, { expiresIn: '7d' }), user });
  } catch (error) { next(error); }
}

// Devolve os dados básicos do utilizador identificado pelo token.
export function me(req, res) {
  res.json(store.findUserById(req.user.id));
}

// Atualiza nome e email depois de verificar que o email não pertence a outro utilizador.
export function updateMe(req, res, next) {
  try {
    const data = z.object({ name: z.string().trim().min(2).max(80), email: z.email().toLowerCase() }).parse(req.body);
    if (store.findEmailOwnedByAnother(data.email, req.user.id)) {
      return res.status(409).json({ error: 'Já existe uma conta com este email.' });
    }
    store.updateUser(req.user.id, data.name, data.email);
    res.json(store.findUserById(req.user.id));
  } catch (error) { next(error); }
}
