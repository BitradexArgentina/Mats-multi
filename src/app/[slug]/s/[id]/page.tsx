import type { StaffHours } from "@/types/db";
import { notFound } from "next/navigation";
import { ServiceArt } from "@/components/service-art";
import { Suspense } from "react";
import {
  IconAward,
  IconBan,
  IconCal,
  IconCard,
  IconCheck,
  IconChevron,
  IconClock,
  IconStar,
  IconTag,
  IconWhatsApp,
} from "@/components/icons";
import { ShareButton } from "@/components/copy-button";
import { AddProduct, Turnero } from "@/components/turnero";
import { getBusiness, getItem } from "@/lib/business";
import { hasFeature } from "@/lib/features";
import { createClient } from "@/lib/supabase/server";
import { formatDuration, formatPrice } from "@/lib/format";
import { splitSections } from "@/lib/sections";
import { deposit } from "@/lib/slots";
import { waPhone } from "@/lib/whatsapp";

export default function ItemPage({ params }: PageProps<"/[slug]/s/[id]">) {
  return (
    <Suspense fallback={<p className="muted py-6 text-sm">Cargando…</p>}>
      <ItemDetail params={params} />
    </Suspense>
  );
}

function sectionIcon(title: string) {
  const t = title.toLowerCase();
  if (t.includes("antes")) return <IconClock />;
  if (t.includes("cuidado") || t.includes("después")) return <IconStar />;
  if (t.includes("manten") || t.includes("retoque")) return <IconCal />;
  if (t.includes("no recom") || t.includes("contraind")) return <IconBan />;
  return <IconCheck className="brand" />;
}

async function ItemDetail({ params }: Pick<PageProps<"/[slug]/s/[id]">, "params">) {
  const { slug, id } = await params;
  const biz = await getBusiness(slug);
  const item = await getItem(biz.id, id);
  if (!item) notFound();

  // Profesional fijo del servicio (solo si está activo; si no, agenda general como en la base).
  // Con varios profesionales, el cliente elige con quién (solo los activos que hacen este servicio).
  const ids = [...new Set([item.staff_id, ...(item.staff_more ?? [])].filter(Boolean) as string[])];
  const team = ids.length
    ? (((await (await createClient()).from("staff").select("id, name, hours").in("id", ids).eq("active", true)).data ?? []) as { id: string; name: string; hours: StaffHours | null }[]).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
    : [];
  const { data: revData } = await (await createClient())
    .from("reviews")
    .select("id, name, rating, comment, created_at")
    .eq("item_id", item.id)
    .eq("visible", true)
    .order("created_at", { ascending: false })
    .limit(40);
  const revs = (revData ?? []) as { id: string; name: string; rating: number; comment: string | null; created_at: string }[];
  const avg = revs.length ? revs.reduce((a, r) => a + r.rating, 0) / revs.length : 0;
  const pro = team.find((x) => x.id === item.staff_id) ?? team[0] ?? null;
  const turnero = hasFeature(biz, "turnero") && !biz.booking.paused;
  const pct = item.deposit_pct ?? biz.booking.dep ?? 30;
  const photos = item.media.filter((m) => m.type === "image").map((m) => m.url).slice(0, Math.min(8, Math.max(1, biz.max_photos ?? 2)));
  const image = photos[0];
  const isService = item.kind === "service" && item.duration_min;
  const price = Number(item.price);
  const { intro, sections } = splitSections(item.descr);
  const $ = (n: number) => formatPrice(n, biz.currency);

  return (
    <article className="space-y-3 pb-4 pt-3.5">
      <div className="editorial card relative aspect-square w-full overflow-hidden">
        {photos.length > 1 ? (
          <>
            <div className="no-scrollbar flex h-full w-full snap-x snap-mandatory overflow-x-auto">
              {photos.map((u, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={u} src={u} alt={i ? "" : item.name} className="h-full w-full shrink-0 snap-center object-cover" />
              ))}
            </div>
            <span className="pointer-events-none absolute bottom-3 right-3 rounded-full border border-[var(--gold-line)] bg-black/60 px-2.5 py-1 text-[11.5px] font-semibold tracking-wide">
              {photos.length} fotos · deslizá
            </span>
          </>
        ) : image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="h-full w-full object-cover" />
        ) : (
          <ServiceArt name={item.name} category={item.category} seed={item.id} className="h-full w-full" />
        )}
      </div>
      <h1 className="title-grad text-[30px] leading-[1.1]">{item.name}</h1>
      {revs.length > 0 && (
        <a href="#opiniones" className="flex items-center gap-1.5 text-[14px] font-medium">
          <Stars n={avg} />
          <b>{avg.toFixed(1).replace(".", ",")}</b>
          <span className="muted">
            · {revs.length} {revs.length === 1 ? "opinión" : "opiniones"}
          </span>
        </a>
      )}
      {item.category && (
        <span className="tagc">
          <IconTag size={16} /> {item.category}
        </span>
      )}
      {isService && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-[var(--soft)]">
          <IconClock size={16} /> Duración: {formatDuration(item.duration_min!)}
        </p>
      )}
      {intro && <p className="whitespace-pre-line leading-snug text-[var(--ink)]">{intro}</p>}

      <div className="card grid grid-cols-[1fr_auto] items-center gap-x-3.5 !rounded-xl px-3.5 py-2.5">
        <div className="space-y-1">
          <b className="price block text-[30px] leading-none">{$(price)}</b>
          {item.old_price > price && (
            <div className="flex items-center gap-2">
              <s className="text-[var(--ink)]">{$(Number(item.old_price))}</s>
              <span className="badge-gold rounded-full px-2.5 py-0.5 text-[15px] font-semibold">
                -{Math.round((1 - price / Number(item.old_price)) * 100)}%
              </span>
            </div>
          )}
          {isService && pct > 0 && price > 0 && <small className="block text-[12.5px] text-[var(--ink)]">Reservás con {$(deposit(price, pct))} de seña</small>}
        </div>
        <ul className="space-y-1 border-l border-[var(--hair)] pl-3.5 text-[12.5px]">
          <li className="flex items-center gap-2">
            <IconAward size={16} className="brand" /> Atención profesional
          </li>
          {isService && (
            <li className="flex items-center gap-2">
              <IconCal size={16} className="brand" /> Turno online
            </li>
          )}
          <li className="flex items-center gap-2">
            <IconCard size={16} className="brand" /> {isService && pct > 0 ? "Seña o pago total" : "Pago online"}
          </li>
        </ul>
      </div>

      {sections.map((s, i) => (
        <details key={s.title} open={i === 0} className="card !rounded-xl px-3.5 py-3">
          <summary className="font-head flex items-center gap-3 text-[15px] font-semibold">
            {sectionIcon(s.title)}
            <span className="flex-1">{s.title}</span>
            <IconChevron size={18} className="chev muted transition" />
          </summary>
          <div className="mt-2 whitespace-pre-line text-[14.5px] leading-relaxed text-[var(--ink)]">{s.body}</div>
        </details>
      ))}

      {isService && pro && team.length < 2 && (
        <p className="muted text-sm">
          Te atiende: <b className="brand">{pro.name}</b>
        </p>
      )}
      {isService && !turnero ? (
        <p className="card p-4 text-center text-sm">
          Las reservas online están pausadas. Escribinos por WhatsApp para coordinar tu turno.
        </p>
      ) : isService ? (
        <Turnero
          slug={biz.slug}
          tz={biz.tz}
          config={biz.booking}
          whatsapp={biz.contact.whatsapp}
          waitlistForm={hasFeature(biz, "espera")}
          item={{ id: item.id, name: item.name, price, duration: item.duration_min!, depositPct: item.deposit_pct, image, staff: pro?.id ?? null, hours: (pro?.hours as StaffHours | null) ?? null, pros: team.length > 1 ? team : undefined }}
        />
      ) : (
        <AddProduct slug={biz.slug} item={{ id: item.id, name: item.name, price, image }} />
      )}
      <div className="grid grid-cols-2 gap-2">
        {biz.contact.whatsapp && (
          <a
            className="btn btn-dark !font-sans"
            target="_blank"
            rel="noopener"
            href={`https://wa.me/${waPhone(biz.contact.whatsapp)}?text=${encodeURIComponent(`Hola! Tengo una consulta sobre ${item.name}.`)}`}
          >
            <IconWhatsApp size={18} /> Hacer una consulta
          </a>
        )}
        <ShareButton title={item.name} className="btn btn-dark !font-sans" />
      </div>
      {revs.length > 0 && (
        <section id="opiniones" className="scroll-mt-20 space-y-2 pt-2">
          <h2 className="font-head text-[18px] font-bold">Opiniones de clientes</h2>
          {revs.slice(0, 6).map((r) => (
            <div key={r.id} className="card space-y-1 !rounded-xl px-3.5 py-3">
              <div className="flex items-center justify-between gap-2">
                <b className="text-[14px]">{r.name}</b>
                <Stars n={r.rating} />
              </div>
              {r.comment && <p className="whitespace-pre-line text-[14px] leading-snug text-[var(--ink)]">{r.comment}</p>}
            </div>
          ))}
        </section>
      )}
    </article>
  );
}

/** Estrellas con el color de la marca (redondea a la más cercana). */
function Stars({ n }: { n: number }) {
  const full = Math.round(n);
  return (
    <span className="text-[16px] leading-none tracking-[1px] text-[var(--pk)]" aria-label={`${n.toFixed(1)} de 5 estrellas`}>
      {"★".repeat(full)}
      <span className="opacity-25">{"★".repeat(5 - full)}</span>
    </span>
  );
}
