import { Suspense } from "react";
import { Catalog } from "@/components/catalog";
import { IconAward, IconCal, IconCard, IconCart, IconLock, IconPin, IconWhatsApp } from "@/components/icons";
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
      <section className="relative -mx-4 overflow-hidden border-b border-[var(--hair)]">
        {biz.brand.cover && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={biz.brand.cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="shade absolute inset-0" />
          </>
        )}
        <div className={`relative space-y-4 px-5 pb-7 ${biz.brand.cover ? "pt-40" : "mesh pt-10"}`}>
          {biz.brand.logo && !biz.brand.cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={biz.brand.logo} alt="" className="h-14 object-contain" />
          )}
          <p className="eyebrow">{services ? "Turnos online" : "Tienda online"}</p>
          <h1 className="title-grad text-[2.6rem] leading-[1.02]">{biz.brand.headline || biz.name}</h1>
          {biz.brand.welcome && <p className="max-w-md text-[15px] leading-relaxed text-[var(--soft)]">{biz.brand.welcome}</p>}
          <div className="flex gap-2.5 pt-1">
            {services > 0 && (
              <a href="#servicios" className="btn btn-primary flex-1">
                <IconCal size={18} /> Reservar turno
              </a>
            )}
            <a href="#servicios" className="btn btn-outline flex-1 !min-h-12">
              Ver {services ? "servicios" : "productos"}
            </a>
          </div>
        </div>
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
        <a href={maps} target="_blank" rel="noopener" className="card flex items-center gap-2.5 px-4 py-3 text-sm">
          <IconPin size={18} className="brand shrink-0" />
          <b className="font-semibold">Cómo llegar</b>
          <span className="muted truncate">{c.address}</span>
        </a>
      )}
      {services > 0 && (
        <div className="card flex items-center gap-3 px-4 py-4">
          <b className="font-display flex-1 text-[22px] font-semibold leading-tight">¿Lista para tu próximo turno?</b>
          <a href="#servicios" className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--pk)] px-3.5 text-[13px] font-semibold text-[#0b0b0c]">
            <IconCal size={16} /> Reservar turno
          </a>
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
