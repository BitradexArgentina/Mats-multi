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
    <div className="space-y-4 pb-4">
      <section className="-mx-4">
        {biz.brand.cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={biz.brand.cover} alt={biz.name} className="aspect-[8/3] w-full object-cover" />
        ) : (
          <div className="mesh grid aspect-[8/3] w-full place-items-center px-6 text-center">
            {biz.brand.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={biz.brand.logo} alt={biz.name} className="max-h-24 object-contain" />
            ) : (
              <span className="title-grad text-[2.6rem] leading-none">{biz.name}</span>
            )}
          </div>
        )}
        <div className="-mt-1 flex gap-2.5 px-3.5 pt-3">
          <a href="#servicios" className="btn btn-ghost !min-h-11 flex-1 !font-sans !text-base">
            Ver {services ? "servicios" : "productos"}
          </a>
          {services > 0 && (
            <a href="#servicios" className="btn btn-ghost !min-h-11 flex-1 !font-sans !text-base">
              <IconCal size={18} /> Reservar turno
            </a>
          )}
        </div>
      </section>

      <section className="-mx-4 space-y-3 bg-[linear-gradient(180deg,transparent,rgba(43,15,61,.55))] px-4 pb-5 pt-2 text-center">
        <h1 className="font-head text-[27px] font-bold leading-tight">{biz.brand.headline || biz.name}</h1>
        {biz.brand.welcome && <p className="text-[15px] leading-snug text-white/85">{biz.brand.welcome}</p>}
        <ul className="grid grid-cols-2 gap-2 text-left">
          {perks.map((x) => (
            <li key={x.t} className="card flex items-center gap-2 !rounded-[14px] px-2 py-1.5">
              <span className="icn h-[34px] w-[34px] shrink-0">{x.i}</span>
              <span className="min-w-0 leading-tight">
                <b className="font-head block text-[13px] font-semibold">{x.t}</b>
                <small className="text-[11px] text-[#e2cbf3]">{x.s}</small>
              </span>
            </li>
          ))}
        </ul>
      </section>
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
        <a href={maps} target="_blank" rel="noopener" className="card flex items-center gap-2 !rounded-[18px] px-3 py-2 text-sm">
          <IconPin size={18} className="brand shrink-0" />
          <b className="font-head font-semibold">Cómo llegar</b>
          <span className="muted truncate">{c.address}</span>
        </a>
      )}
      {services > 0 && (
        <div className="card flex items-center gap-2.5 !rounded-[18px] py-2 pl-3.5 pr-2.5">
          <b className="font-display flex-1 text-[21px] leading-tight">¿Lista para tu próximo turno?</b>
          <a href="#servicios" className="font-head flex h-[34px] items-center gap-1.5 rounded-full bg-[linear-gradient(135deg,var(--pk),var(--pk-d))] px-3 text-[12.5px] font-bold shadow-[0_7px_24px_color-mix(in_srgb,var(--pk)_44%,transparent)]">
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
