# ArtCoimbra

<!--
Comentários didáticos em português:
Os ficheiros JavaScript, JSX, SQL, CSS, HTML e ficheiros de configuração foram
comentados para explicar cada parte importante da aplicação ao aluno.
-->

Loja online fullstack de arte e quadros inspirada em Coimbra. Projeto individual desenvolvido com React, Node.js/Express e SQLite.

## Tecnologias

- React 19 + Vite + React Router
- Node.js + Express
- SQLite com better-sqlite3
- JWT, bcryptjs, Zod, Helmet e CORS

## Instalação numa máquina limpa

Requisitos: Node.js 22.12 ou superior.

```bash
npm install
npm run dev
```

O frontend fica disponível em `http://localhost:5173` e a API em `http://localhost:3001`.

Para compilar e executar em produção local:

```bash
npm run build
npm start
```

Neste modo, abrir `http://localhost:3001`.

Na primeira execução é criado automaticamente `server/.env` e a base `server/data/artcoimbra.sqlite`. Os dados de exemplo são inseridos pelo seed.

## Variáveis de ambiente

Criar ou ajustar `server/.env` com base em `server/.env.example`:

```env
PORT=3001
DATABASE_FILE=./server/data/artcoimbra.sqlite
JWT_SECRET=troque-por-uma-chave-longa
```

## Credenciais de demonstração

- Vendedor: `vendedor@artcoimbra.pt` / `ArteCoimbra2026!`
- Comprador: `cliente@artcoimbra.pt` / `Cliente2026!`
- O registo permite escolher o perfil de comprador ou vendedor.

## Modelo da base de dados

```mermaid
erDiagram
  USERS ||--o{ PRODUCTS : vende
  CATEGORIES ||--o{ PRODUCTS : classifica
  USERS ||--o{ ORDERS : realiza
  ORDERS ||--|{ ORDER_ITEMS : contém
  PRODUCTS ||--o{ ORDER_ITEMS : aparece_em
  USERS ||--o{ FAVORITES : guarda
  PRODUCTS ||--o{ FAVORITES : é_guardado
  USERS ||--o{ REVIEWS : escreve
  PRODUCTS ||--o{ REVIEWS : recebe

  USERS { integer id PK string name string email string password_hash string role }
  CATEGORIES { integer id PK string name }
  PRODUCTS { integer id PK integer seller_id FK integer category_id FK string name real price integer stock }
  ORDERS { integer id PK integer buyer_id FK string address string city string postal_code real total string status }
  ORDER_ITEMS { integer id PK integer order_id FK integer product_id FK integer seller_id FK integer quantity real unit_price }
  FAVORITES { integer user_id PK_FK integer product_id PK_FK }
  REVIEWS { integer id PK integer buyer_id FK integer product_id FK integer rating string comment }
```

## Endpoints principais

| Método | Rota | Autorização | Descrição |
|---|---|---|---|
| POST | `/api/auth/register` | Pública | Criar conta |
| POST | `/api/auth/login` | Pública | Iniciar sessão |
| GET | `/api/me` | JWT | Consultar perfil |
| PUT | `/api/me` | JWT | Editar perfil |
| GET | `/api/categories` | Pública | Listar categorias |
| GET | `/api/products` | Pública | Pesquisar, filtrar, ordenar e paginar |
| GET | `/api/products/:id` | Pública | Detalhe e vendedor |
| POST | `/api/products` | Vendedor | Criar obra |
| PUT | `/api/products/:id` | Proprietário vendedor | Editar obra |
| DELETE | `/api/products/:id` | Proprietário vendedor | Remover obra |
| GET | `/api/favorites` | JWT | Listar favoritos |
| PUT | `/api/favorites/:productId` | JWT | Alternar favorito |
| POST | `/api/products/:id/reviews` | JWT comprador/vendedor | Adicionar avaliação |
| POST | `/api/orders` | JWT | Criar encomenda |
| GET | `/api/orders` | JWT | Histórico conforme perfil |
| PATCH | `/api/orders/:id/status` | Vendedor proprietário | Alterar estado |

## Funcionalidades implementadas

RF1–RF10:

1. Registo e login com hash bcrypt e JWT.
2. Perfis comprador e vendedor.
3. Proteção de rotas e propriedade dos recursos no servidor.
4. Perfil com consulta e edição.
5. CRUD completo de obras pelo vendedor.
6. Catálogo público com pesquisa, categorias, ordenação e paginação.
7. Detalhe da obra e identificação do vendedor.
8. Cesto persistente em `localStorage`.
9. Checkout com endereço, total no servidor e atualização de stock numa transação SQLite.
10. Histórico próprio do comprador e encomendas relacionadas do vendedor.

Funcionalidades avançadas:

- Favoritos.
- Avaliações e comentários com média.
- Estados da encomenda geridos pelo vendedor.
- Upload real de imagens de produtos com multer.

## Decisões técnicas

- React Context guarda o utilizador autenticado; `useState/useEffect` gerem dados locais e pedidos.
- Todas as chamadas são centralizadas em `client/src/services/api.js`.
- Zod valida dados recebidos pela API.
- better-sqlite3 usa SQL parametrizado, chaves estrangeiras, índices e transações.
- `helmet` adiciona cabeçalhos de segurança; JWT limita cada rota protegida.
- Os ficheiros `.env`, a base SQLite e a pasta `node_modules` estão excluídos do Git.

## Arquitetura backend

A API está separada em:

- `routes/`: definição dos recursos e métodos HTTP.
- `controllers/`: validação da entrada e respostas HTTP.
- `repositories/`: consultas SQL e operações sobre dados.
- `middleware/`: autenticação, autorização e erros centralizados.

## Testes

Executar os testes da API:

```bash
npm test
```
