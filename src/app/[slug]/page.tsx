import { Suspense } from "react";
import { Catalog } from "@/components/catalog";
import { BrandLogo } from "@/components/brand-logo";
import { PhotoWaves } from "@/components/service-art";
import { IconArrow, IconAward, IconCal, IconCard, IconCart, IconLock, IconPin, IconWhatsApp } from "@/components/icons";
import { getBusiness, listItems } from "@/lib/business";

export default function StorePage({ params }: PageProps<"/[slug]">) {
  return (
    <Suspense fallback={<p className="muted py-6 text-sm">Cargando servicios…</p>}>
      <Store params={params} />
    </Suspense>
  );
}

const isRecent = (iso: string) => Date.now() - Date.parse(iso) < 14 * 864e5;

async function Store({ params }: Pick<PageProps<"/[slug]">, "params">) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  const items = await listItems(biz.id);
  const c = biz.contact;

  const services = items.filter((i) => i.kind === "service").length;
  const maps = c.maps || (c.address ? `https://www.google.com/maps/search/${encodeURIComponent(c.address)}` : null);
  const perks = [
    services ? { i: <IconCal size={20} />, t: "Turnos online", s: "Rápido y fácil" } : { i: <IconCart size={20} />, t: "Comprá online", s: "Rápido y fácil" },
    { i: <IconCard size={20} />, t: biz.payments.mp ? "Mercado Pago" : "Transferencia", s: biz.payments.mp && biz.payments.transfer ? "o transferencia" : "Pago seguro" },
    { i: <IconAward size={20} />, t: "Atención profesional", s: "Personalizada" },
    c.whatsapp ? { i: <IconWhatsApp size={20} />, t: "WhatsApp", s: "Te respondemos" } : { i: <IconLock size={20} />, t: "Compra segura", s: "Datos protegidos" },
  ];

  return (
    <div className="space-y-6 pb-6">
      {biz.brand.cover && (
        // Banner que sube el negocio: se respeta su diseño y se funde con el fondo en los 4 bordes.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={biz.brand.cover} alt={biz.name} className="feather -mx-4 block aspect-[3/1] w-[calc(100%+2rem)] max-w-none object-cover sm:mx-0 sm:mt-2 sm:w-full" />
      )}
      <section className={`relative -mx-4 overflow-hidden border-b border-[var(--gold-soft)] sm:mx-0 ${biz.brand.cover ? "!mt-0" : "sm:mt-4 sm:rounded-2xl sm:border"}`}>
        <div className={`relative space-y-4 px-5 pb-7 ${biz.brand.cover ? "pt-3" : "mesh pt-10"}`}>
          {biz.brand.logo && !biz.brand.cover && <BrandLogo src={biz.brand.logo} alt="" className="h-16 max-w-[70%]" />}
          <p className="eyebrow">{services ? "Turnos online" : "Tienda online"}</p>
          <h1 className="title-grad text-[2.6rem] leading-[1.02]">{biz.brand.headline || biz.name}</h1>
          {biz.brand.welcome && <p className="max-w-md text-[15px] leading-relaxed text-[var(--soft)]">{biz.brand.welcome}</p>}
          <div className="flex gap-2.5 pt-1">
            {services > 0 && (
              <a href="#servicios" className="btn btn-primary flex-1 whitespace-nowrap !px-3">
                <IconCal size={18} /> Reservar turno
              </a>
            )}
            <a href="#servicios" className="btn btn-outline flex-1 !min-h-12 whitespace-nowrap !px-3">
              Ver {services ? "servicios" : "productos"}
            </a>
          </div>
        </div>
        <PhotoWaves seed={biz.slug} className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full opacity-60" />
      </section>

      <ul className="card grid grid-cols-2 gap-x-4 gap-y-4 px-4 py-4">
        {perks.map((x) => (
          <li key={x.t} className="flex items-center gap-2.5">
            <span className="icn h-9 w-9 shrink-0">{x.i}</span>
            <span className="min-w-0 leading-tight">
              <b className="block text-[13px] font-semibold">{x.t}</b>
              <small className="text-[11.5px] text-[var(--soft)]">{x.s}</small>
            </span>
          </li>
        ))}
      </ul>
      <div className="rule" />
      <Suspense>
        <Catalog
          slug={biz.slug}
          currency={biz.currency}
          items={items.map((i) => ({
            id: i.id,
            kind: i.kind,
            name: i.name,
            category: i.category,
            price: Number(i.price),
            oldPrice: Number(i.old_price),
            duration: i.duration_min,
            depositPct: i.deposit_pct,
            image: i.media.find((m) => m.type === "image")?.url,
            isNew: isRecent(i.created_at),
            sort: i.sort,
          }))}
        />
      </Suspense>

      {maps && (
        <a href={maps} target="_blank" rel="noopener" className="card flex items-center gap-3 px-3.5 py-3 text-sm">
          <span className="icn h-10 w-10 shrink-0">
            <IconPin size={19} />
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <b className="block text-[14px] font-semibold">Cómo llegar</b>
            <span className="muted block truncate text-[12.5px]">{c.address || "Ver ubicación en el mapa"}</span>
          </span>
          <IconArrow size={18} className="brand shrink-0" />
        </a>
      )}
      {services > 0 && (
        <div className="card relative overflow-hidden px-4 pb-6 pt-5">
          <PhotoWaves seed={`${biz.slug}cta`} className="absolute inset-x-0 bottom-0 h-20 w-full opacity-80" />
          <div className="relative flex items-center gap-3">
            <span className="min-w-0 flex-1">
              <small className="eyebrow block">Agenda abierta</small>
              <b className="font-display mt-1 block text-[24px] font-semibold leading-[1.1]">¿Lista para tu próximo turno?</b>
            </span>
            <a href="#servicios" className="btn btn-primary !min-h-11 !w-auto shrink-0 !px-4 !text-[13px]">
              <IconCal size={16} /> Reservar
            </a>
          </div>
        </div>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {c.whatsapp && (
          <a className="chip gap-2" href={`https://wa.me/${c.whatsapp}`} target="_blank" rel="noopener">
            <IconWhatsApp size={18} /> WhatsApp
          </a>
        )}
        {c.instagram && (
          <a className="chip" href={`https://instagram.com/${c.instagram}`} target="_blank" rel="noopener">
            Instagram
          </a>
        )}
      </div>
    </div>
  );
}
