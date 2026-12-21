-- Ronda 16 · correr AL PUBLICAR.
-- Carrusel «Nuestros trabajos» como Luciana: va primero (justo debajo de la portada) en todas las tiendas
-- que ya guardaron un orden propio, y la prueba gratis también lo trae.
update public.businesses
   set brand = jsonb_set(brand, '{layout,order}',
         '["trabajos"]'::jsonb || coalesce((select jsonb_agg(x) from jsonb_array_elements(brand -> 'layout' -> 'order') x where x <> '"trabajos"'::jsonb), '[]'::jsonb))
 where jsonb_typeof(brand -> 'layout' -> 'order') = 'array';
update public.platform_cfg
   set plans = jsonb_set(plans, '{free}', (plans -> 'free') || '["trabajos"]'::jsonb)
 where id = 1 and not (plans -> 'free') ? 'trabajos';
