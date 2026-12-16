"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type Go = { t: string; k: string; h: string };

/** Buscador «¿Qué querés hacer?»: escribís lo que buscás (logo, horario, cupón) y te lleva directo a esa pantalla. */
export function PanelSearch({ slug, aca }: { slug: string; aca: boolean }) {
  const b = `/${slug}/admin`;
  const all: Go[] = useMemo(
    () => [
      { t: "Cambiar el logo, el banner o las fotos", k: "logo banner portada foto imagen marca", h: `${b}/marca` },
      { t: "Cambiar colores y letras", k: "color colores letra fuente diseño tema", h: `${b}/marca` },
      { t: "Cambiar los textos de la tienda", k: "texto titulo frase bienvenida descripcion", h: `${b}/marca` },
      { t: "WhatsApp, Instagram y dirección", k: "whatsapp instagram tiktok facebook direccion contacto redes mapa", h: `${b}/marca` },
      { t: "Carrusel de trabajos", k: "carrusel trabajos resultados galeria antes despues", h: `${b}/vidriera` },
      { t: "Promo que aparece al entrar", k: "promo promocion ventana emergente popup oferta", h: `${b}/vidriera` },
      { t: "Cargar o cambiar un servicio o producto", k: "servicio producto precio catalogo cargar agregar", h: `${b}/catalogo` },
      { t: "Profesionales, días y horarios", k: "horario horarios dias profesional profesionales equipo atiende agenda", h: `${b}/agenda?s=config` },
      { t: "Ver y confirmar turnos", k: "turno turnos reserva reservas confirmar agenda hoy", h: `${b}/agenda` },
      { t: "Bloquear un día o un horario", k: "bloquear feriado vacaciones cerrar dia", h: `${b}/agenda?v=bloquear` },
      { t: "Cargar un turno extra", k: "sobreturno turno extra manual cargar", h: `${b}/agenda?v=sobreturno` },
      { t: "Crear un cupón de descuento", k: "cupon cupones descuento codigo", h: `${b}/promos` },
      { t: "Tarjeta de fidelidad", k: "fidelidad puntos premio clientes frecuentes", h: `${b}/promos` },
      { t: "Gift cards", k: "gift card regalo tarjeta", h: `${b}/giftcards` },
      { t: "Alias, CBU y Mercado Pago", k: "alias cbu cvu mercado pago cobrar cobro pago transferencia seña", h: `${b}/cobros` },
      { t: "Fichas de clientes", k: "cliente clientes ficha cumpleaños historial", h: `${b}/clientas` },
      { t: "Sumar a alguien al equipo", k: "equipo invitar recepcionista permiso usuario", h: `${b}/cuenta` },
      { t: "Cambiar mi contraseña", k: "contraseña clave password", h: `${b}/cuenta` },
      { t: "QR y link para compartir", k: "qr link compartir instagram imprimir", h: `${b}/compartir` },
      { t: "Copia de seguridad", k: "backup copia seguridad descargar datos", h: `${b}/backup` },
      ...(aca ? [{ t: "Panel de la academia", k: "academia curso cursos estudiantes campus", h: `/${slug}/academia#/panel` }] : []),
    ],
    [b, slug, aca],
  );
  const [q, setQ] = useState("");
  const n = (x: string) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const words = n(q).split(/\s+/).filter((w) => w.length > 1);
  const hits = words.length ? all.filter((g) => words.every((w) => n(g.t + " " + g.k).includes(w))).slice(0, 5) : [];
  return (
    <div className="relative">
      <label className="flex h-12 items-center gap-2 rounded-2xl border border-[var(--gold-line)] bg-[var(--s1)] px-3.5 focus-within:border-[var(--pk)]">
        <span aria-hidden>🔎</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="¿Qué querés hacer? Ej.: logo, horario, cupón" aria-label="¿Qué querés hacer?" className="w-full bg-transparent text-[14.5px] outline-none" />
      </label>
      {words.length > 0 && (
        <ul className="mt-2 space-y-1.5 text-left">
          {hits.length ? (
            hits.map((g) => (
              <li key={g.t}>
                {g.h.includes("#") ? (
                  <a href={g.h} className="card flex items-center justify-between px-3.5 py-2.5 text-[14px]">
                    {g.t} <span className="brand">→</span>
                  </a>
                ) : (
                  <Link href={g.h} className="card flex items-center justify-between px-3.5 py-2.5 text-[14px]">
                    {g.t} <span className="brand">→</span>
                  </Link>
                )}
              </li>
            ))
          ) : (
            <li className="muted px-1 text-[13px]">No encontramos eso. Probá con otra palabra o entrá a «Más».</li>
          )}
        </ul>
      )}
    </div>
  );
}
