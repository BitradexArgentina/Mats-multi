# Mats multi

Plataforma multi-negocio: cada negocio (estética, barbería, uñas, academia) tiene su
tienda con turnero, carrito, checkout y panel `/admin`, con sus datos separados de
los demás negocios. Basada en el sistema de Luciana Moyano Studio (repo `Estestica`),
llevado de "una base por tienda" a "una base para todas las tiendas".

Stack (todo en capas gratis): Next.js 16 (App Router, TypeScript, Tailwind) +
Supabase (Postgres, Auth, Storage). Publicación sugerida: Cloudflare Workers.

Luciana Moyano Studio sigue en su propio repo y su propio Supabase: este proyecto
solo copia sus ideas (sobre todo el turnero) y no toca nada de ese negocio.

## Rutas

| Ruta | Qué es |
|------|--------|
| `/` | Landing de Mats |
| `/[negocio]` | Tienda del negocio (catálogo con su marca) |
| `/[negocio]/s/[id]` | Detalle de un servicio o producto |
| `/[negocio]/admin` | Panel del negocio (solo dueño, invitados y plataforma) |
| `/login` | Ingreso con link por email |

## Arrancar

```bash
npm install
cp .env.example .env.local   # URL y publishable key de Supabase
npm run dev
```

## Base de datos

Esquema en `supabase/migrations/`. Aplicar con `npx supabase db push` o pegando el SQL
en el SQL Editor.

- `businesses`: un registro por negocio, con `slug` (identificador), marca, contacto,
  datos de cobro y configuración del turnero.
- `business_members`: quién administra cada negocio (`owner`, `guest`, `pro`).
- `platform_admins`: propietario de la plataforma, invisible para los negocios.
- `items` (servicios y productos), `staff`, `staff_items`, `orders`, `bookings`, `reviews`:
  todas con `business_id` y RLS por negocio.
- `business_secrets`: token de Mercado Pago, solo visible para el dueño.

El cliente final compra sin cuenta. Los pedidos se crean solo con la función
`place_order(slug, pago, modo, cliente, items)`, que valida precios, horarios y stock
en la base. El panel usa `order_approve`, `bk_set` y `bk_block`.

Para dar de alta un negocio (hasta que exista la pantalla de alta):

```sql
insert into businesses (slug, name) values ('lucianamoyano', 'Luciana Moyano Studio') returning id;
insert into business_members (business_id, user_id, role) values ('<id>', '<uuid del usuario>', 'owner');
```

## Supuestos (revisar)

Marcados con `SUPUESTO:` en el SQL. Ver también el documento de análisis.

1. Las tiendas viven en `dominio/negocio`; dominio propio más adelante.
2. Vos das de alta los negocios al principio.
3. Plan `free` y `pro`, límites a definir.
4. El cliente final no tiene cuenta (nombre y teléfono, como en Luciana).
5. Los productos se pagan completos aunque el turno vaya con seña.
6. Sin profesional elegido, el negocio funciona como una sola agenda.

## Hoja de ruta

1. Base multi-negocio (este commit).
2. Compra con turno igual a Luciana: turnero, carrito, checkout, transferencia, link de MP.
3. Panel /admin completo: marca, cobros, agenda, catálogo, pedidos, equipo.
4. Mercado Pago automático, emails, cupones, gift cards, lista de espera, VIP, academia, push.
5. Métricas, Google Calendar, conector para Claude, dominio propio, registro de negocios.
6. Landing de Mats, planes y primeros negocios nuevos.

## Versiones de prueba

Cada push a una rama que no es la de producción arma una versión de prueba en Cloudflare (comando de vista previa: `WRANGLER_CI_MATCH_TAG= npx opennextjs-cloudflare upload`). Usa la misma base que la real y no escribe la copia KV de la página de ventas.
Requiere «Builds para ramas de vista previa» y «URL de vista previa» (pestaña Dominios) activados en Cloudflare.
