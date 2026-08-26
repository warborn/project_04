# Intenso Café

Panel de ventas para un café de barrio. La primera pantalla es la **bitácora de órdenes** del prototipo Tablet 4A: revisar ingresos y el detalle de cada ticket, todavía no capturar ventas.

## Stack

- Frontend: React + TypeScript + Vite + Tailwind, en `frontend/`
- Backend: Node.js + Express + TypeScript, SQL directo con `pg`, en `backend/`
- Base de datos: PostgreSQL 17, esquema en `db/schema.sql`

## Arranque

Necesitas Postgres local escuchando en `:5432`.

```bash
# 1. Recrear la base, el esquema y el seed (menú + ~30 días de órdenes)
cd backend
cp .env.example .env   # si aún no existe
npm install
npm run db:reset

# 2. API
npm run dev
```

En otra terminal:

```bash
cd frontend
npm install
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:3001 (`/api/me`, `/api/orders`, `/api/sales/summary`)

El frontend hace proxy de `/api` hacia el puerto 3001. No hay login: el usuario fijo es **Karla · admin**.

## Recrear la base a mano

```bash
dropdb --if-exists coffeeshop_dev && createdb coffeeshop_dev
psql -d coffeeshop_dev -v ON_ERROR_STOP=1 -f db/schema.sql
cd backend && npx tsx src/seed.ts
```
