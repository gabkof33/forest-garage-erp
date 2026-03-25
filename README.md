# ERP Comércio (Node + Express + PostgreSQL + Vanilla JS)

Projeto simples de ERP para um comércio com autenticação JWT, gestão de produtos, clientes, vendas (PDV), relatórios e dashboard.

## Requisitos
- Node.js 18+
- PostgreSQL 13+

## Configuração
1) Copie `.env.example` para `.env` e ajuste `DATABASE_URL` e `JWT_SECRET`.
2) Instale dependências:
```bash
npm install
```
3) Execute:
```bash
npm run dev
```
O servidor sobe em `http://localhost:3000`. O front-end está em `public/`.

Usuário padrão criado automaticamente: `admin@erp.local` / `admin123`.

## Endpoints principais (prefixo `/api`)
- `POST /auth/login` — retorna `{ token, user }`.
- `POST /products` — criar produto (admin).
- `GET /products` — lista com busca e paginação.
- `POST /sales` — registra venda, baixa estoque.
- `GET /dashboard` — indicadores para o front.

Veja `src/routes/*.js` para detalhes de payloads.
