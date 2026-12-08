import { notFound } from "next/navigation";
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
} from "@/components/icons";
import { AddProduct, Turnero } from "@/components/turnero";
import { getBusiness, getItem } from "@/lib/business";
import { formatDuration, formatPrice } from "@/lib/format";
import { splitSections } from "@/lib/sections";
import { deposit } from "@/lib/slots";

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

  const pct = item.deposit_pct ?? biz.booking.dep ?? 30;
  const image = item.media.find((m) => m.type === "image")?.url;
  const isService = item.kind === "service" && item.duration_min;
  const price = Number(item.price);
  const { intro, sections } = splitSections(item.descr);
  const $ = (n: number) => formatPrice(n, biz.currency);

  return (
    <article className="card mt-4 space-y-5 p-4 sm:p-6">
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="aspect-square w-full rounded-3xl object-cover sm:aspect-[4/3]" />
      )}
      <div className="space-y-3">
        <h1 className="text-3xl font-extrabold leading-tight">{item.name}</h1>
        {item.category && (
          <span className="chip inline-flex items-center gap-2 !py-1.5 !font-medium">
            <IconTag size={18} /> {item.category}
          </span>
        )}
        {isService && (
          <p className="flex items-center gap-2 font-semibold text-[color-mix(in_srgb,var(--brand)_55%,#fff)]">
            <IconClock size={20} /> Duración: {formatDuration(item.duration_min!)}
          </p>
        )}
        {intro && <p className="whitespace-pre-line text-lg leading-relaxed text-white/85">{intro}</p>}
      </div>

      <div className="card glow grid grid-cols-[1fr_auto] items-center gap-4 p-5">
        <div className="border-r border-white/10 pr-4">
          <b className="block text-4xl text-white/70">{$(price)}</b>
          {item.old_price > price && <s className="muted">{$(Number(item.old_price))}</s>}
          {isService && pct > 0 && price > 0 && <p className="text-sm">Reservás con {$(deposit(price, pct))} de seña</p>}
        </div>
        <ul className="space-y-2 text-sm">
          <li className="flex items-center gap-2">
            <IconAward size={20} className="muted" /> Técnica profesional
          </li>
          {isService && (
            <li className="flex items-center gap-2">
              <IconCal size={20} className="muted" /> Turno online
            </li>
          )}
          <li className="flex items-center gap-2">
            <IconCard size={20} className="muted" /> {isService && pct > 0 ? "Seña o pago total" : "Pago online"}
          </li>
        </ul>
      </div>

      {sections.map((s, i) => (
        <details key={s.title} open={i === 0} className="card-soft !rounded-3xl px-5 py-4">
          <summary className="flex items-center gap-3 text-lg font-extrabold">
            {sectionIcon(s.title)}
            <span className="flex-1">{s.title}</span>
            <IconChevron size={18} className="chev muted transition" />
          </summary>
          <div className="mt-3 whitespace-pre-line leading-relaxed text-white/85">{s.body}</div>
        </details>
      ))}

      {isService ? (
        <Turnero
          slug={biz.slug}
          tz={biz.tz}
          config={biz.booking}
          whatsapp={biz.contact.whatsapp}
          item={{ id: item.id, name: item.name, price, duration: item.duration_min!, depositPct: item.deposit_pct, image }}
        />
      ) : (
        <AddProduct slug={biz.slug} item={{ id: item.id, name: item.name, price, image }} />
      )}
    </article>
  );
}
