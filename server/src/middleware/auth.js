import jwt from 'jsonwebtoken';

const secret = process.env.JWT_SECRET || 'artcoimbra-local-development-only';

// Este middleware valida o JWT em todas as rotas privadas.
export function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Inicie sessão para continuar.' });
  }
  try {
    req.user = jwt.verify(token, secret);
    next();
  } catch {
    res.status(401).json({ error: 'Sessão inválida ou expirada.' });
  }
}

// Confirma que o utilizador tem perfil de vendedor antes da ação.
export function requireSeller(req, res, next) {
  if (req.user.role !== 'seller') {
    return res.status(403).json({ error: 'Apenas vendedores podem realizar esta ação.' });
  }
  next();
}

