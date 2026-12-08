-- Negocio de demostración para probar la tienda: /demo
-- (datos inventados; no es ningún negocio real)
insert into public.businesses (slug, name, brand, contact, payments, booking)
values (
  'demo', 'Studio Demo',
  '{"primary": "#d4aa55", "accent": "#f5d0fe", "theme": "dark", "logo": "https://mats-multi.onrender.com/brand/mats-logo.png", "cover": "https://mats-multi.onrender.com/brand/mats-banner.webp", "welcome": "Cejas, pestañas y uñas. Reservá tu turno online."}',
  '{"whatsapp": "5491100000000", "address": "Av. Siempreviva 742, CABA"}',
  '{"transfer": true, "mp": true, "titular": "Studio Demo", "banco": "Banco Demo", "alias": "studio.demo.mp", "cbu": "0000003100000000000000", "mplink": "https://mpago.la/demo"}',
  '{"step": 30, "dep": 30, "hold": 24, "lead": 2, "ahead": 21,
    "days": {"1": {"on": true, "from": "10:00", "to": "19:00"},
             "2": {"on": true, "from": "10:00", "to": "19:00"},
             "3": {"on": true, "from": "10:00", "to": "19:00"},
             "4": {"on": true, "from": "10:00", "to": "19:00"},
             "5": {"on": true, "from": "10:00", "to": "19:00"},
             "6": {"on": true, "from": "10:00", "to": "14:00"}},
    "off": []}'
)
on conflict (slug) do nothing;

insert into public.items (business_id, kind, name, category, short, descr, price, old_price, duration_min, sort)
select b.id, x.kind, x.name, x.category, x.short, x.descr, x.price, x.old_price, x.duration_min, x.sort
from public.businesses b,
(values
  ('service', 'Lifting de pestañas', 'Pestañas', 'Curvatura natural por 6 semanas', 'Incluye tinte y nutrición.', 18000, 0, 60, 1),
  ('service', 'Perfilado de cejas', 'Cejas', 'Diseño según tu rostro', 'Perfilado con pinza y cera.', 9000, 11000, 30, 2),
  ('service', 'Esmaltado semipermanente', 'Uñas', 'Dura hasta 3 semanas', 'Incluye limado y cutículas.', 12000, 0, 90, 3),
  ('product', 'Sérum para pestañas', 'Productos', 'Fortalece y alarga', 'Frasco de 5 ml.', 15000, 0, null, 4)
) as x(kind, name, category, short, descr, price, old_price, duration_min, sort)
where b.slug = 'demo'
  and not exists (select 1 from public.items i where i.business_id = b.id);
