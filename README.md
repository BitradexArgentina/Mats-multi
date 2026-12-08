# Mats-multi

Plataforma que combina **servicios, turnos, carrito, checkout y post compra**.

Stack: Next.js 16 (App Router, TypeScript, Tailwind) + Supabase (Postgres, Auth).

## Arrancar

```bash
npm install
cp .env.example .env.local   # completar URL y publishable key de Supabase
npm run dev
```

Sin `.env.local` la app arranca igual y muestra un aviso.

## Base de datos

El esquema está en `supabase/migrations/`. Para aplicarlo:

- Con la CLI: `npx supabase link --project-ref <id>` y `npx supabase db push`, o
- Pegando el SQL en el SQL Editor del dashboard.

Tablas:

| Área        | Tablas |
|-------------|--------|
| Usuarios    | `profiles` (rol `customer` / `admin`, se crea sola al registrarse) |
| Catálogo    | `services`, `staff`, `staff_services`, `availability_rules` |
| Turnos      | `bookings` (estados `held` → `confirmed` → `completed`; sin superposición por profesional) |
| Carrito     | `carts`, `cart_items` |
| Checkout    | `orders`, `order_items` (los crea el servidor, el cliente solo lee) |
| Post compra | `reviews` (solo sobre turnos `completed`) |

Todas las tablas tienen RLS activado.

## Estructura

```
src/
  app/                 páginas (/, /servicios/[id], /carrito)
  lib/supabase/        clientes de Supabase (browser, server, proxy)
  lib/                 consultas y helpers
  proxy.ts             refresca la sesión de Supabase en cada request
  types/db.ts          tipos de la base (a mano por ahora)
supabase/migrations/   esquema SQL
```

## Supuestos (revisar)

Marcados con `SUPUESTO:` en el SQL.

1. **Un solo negocio**, no un marketplace con varias tiendas.
2. Los turnos se toman **con un profesional** (`staff`).
3. Moneda **ARS**; el proveedor de pago queda abierto (probablemente Mercado Pago).
4. Carrito **solo para usuarios logueados**.
5. Un turno en el carrito queda **reservado 15 minutos** (`hold_expires_at`).
6. Post compra = **reseñas**; recordatorios y emails quedan para después.

## Pendiente

- Login / registro (Supabase Auth).
- Elegir horario y agregar al carrito.
- Checkout con pago real y webhook que confirme pedido y turnos.
- Tarea programada que cancele turnos `held` vencidos.
- Panel de administración.
