import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';

// Estes testes usam uma aplicação Express real, mas não iniciam uma porta permanente.
const app = createApp();

// Testa o estado básico da API.
test('health check responde corretamente', async () => {
  const response = await request(app).get('/api/health');
  assert.equal(response.status, 200);
  assert.equal(response.body.store, 'ArtCoimbra');
});

// Testa filtros, ordenação e tamanho da página.
test('catálogo suporta pesquisa, categoria e paginação', async () => {
  const response = await request(app).get('/api/products').query({
    category: 'Paisagem',
    sort: 'priceAsc',
    page: 1,
    limit: 4,
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.items.length, 4);
  assert.equal(response.body.pagination.limit, 4);
  assert.ok(response.body.pagination.total >= 4);
});

// Confirma que uma rota privada rejeita pedidos sem token.
test('rota privada rejeita pedido sem autenticação', async () => {
  const response = await request(app).get('/api/me');
  assert.equal(response.status, 401);
  assert.equal(response.body.error, 'Inicie sessão para continuar.');
});

// Confirma que uma conta de demonstração pode iniciar sessão.
test('login demonstra credenciais de teste', async () => {
  const response = await request(app).post('/api/auth/login').send({
    email: 'cliente@artcoimbra.pt',
    password: 'Cliente2026!',
    role: 'buyer',
  });
  assert.equal(response.status, 200);
  assert.ok(response.body.token);
  assert.equal(response.body.user.role, 'buyer');
});

// Confirma que o perfil escolhido tem de coincidir com a conta real.
test('login rejeita perfil diferente das credenciais', async () => {
  const response = await request(app).post('/api/auth/login').send({
    email: 'cliente@artcoimbra.pt',
    password: 'Cliente2026!',
    role: 'seller',
  });
  assert.equal(response.status, 403);
  assert.equal(response.body.error, 'As credenciais não correspondem ao perfil escolhido.');
});
