import { connection } from "next/server";
import { Fragment } from "react";
import { sectionPlan, type SectionKey } from "@/lib/store-layout";
import { Suspense } from "react";
import { Catalog } from "@/components/catalog";
import { BrandLogo } from "@/components/brand-logo";
import { PhotoWaves } from "@/components/service-art";
import {
  IconArrow,
  IconAward,
  IconCal,
  IconCard,
  IconCart,
  IconLock,
  IconPin,
  IconWhatsApp,
} from "@/components/icons";
import { PromoPopup } from "@/components/promo-popup";
import { getBusiness, listItems } from "@/lib/business";
import { hasFeature } from "@/lib/features";
import { dayKey, nowMs } from "@/lib/slots";
import Link from "next/link";
import { GiftCardView } from "@/components/gift-card";
import { gcCfg, gcPayOk } from "@/lib/giftcard";
import { HEADLINE_MAX, WELCOME_MAX, storeText } from "@/lib/texts";

export default function StorePage({ params }: PageProps<"/[slug]">) {
  return (
    <Suspense
      fallback={<p className="muted py-6 text-sm">Cargando servicios…</p>}
    >
      <Store params={params} />
    </Suspense>
  );
}

const isRecent = (iso: string) => Date.now() - Date.parse(iso) < 14 * 864e5;

async function Store({ params }: Pick<PageProps<"/[slug]">, "params">) {
  const { slug } = await params;
  await connection(); // se arma en cada visita (usa la fecha), pero con los datos de la memoria
  const biz = await getBusiness(slug);
  const items = await listItems(biz.id);
  const c = biz.contact;

  const services = items.filter((i) => i.kind === "service").length;
  const maps =
    c.maps ||
    (c.address
      ? `https://www.google.com/maps/search/${encodeURIComponent(c.address)}`
      : null);
  const t = (k: string) => storeText(biz, k, services > 0);
  const p = biz.brand.promo;
  const promo =
    hasFeature(biz, "promo") &&
    p?.on &&
    (p.title || p.text) &&
    (!p.until || p.until >= dayKey(nowMs(), biz.tz))
      ? p
      : null;
  const perks = [
    {
      i: services ? <IconCal size={16} /> : <IconCart size={16} />,
      t: t("perk1_t"),
      s: t("perk1_s"),
    },
    { i: <IconCard size={16} />, t: t("perk2_t"), s: t("perk2_s") },
    { i: <IconAward size={16} />, t: t("perk3_t"), s: t("perk3_s") },
    {
      i: c.whatsapp ? <IconWhatsApp size={16} /> : <IconLock size={16} />,
      t: t("perk4_t"),
      s: t("perk4_s"),
    },
  ];

  const gc = gcCfg(biz);
  const gcOn =
    hasFeature(biz, "giftcards") &&
    gcPayOk(biz) &&
    (gc.montos.length > 0 ||
      gc.libre ||
      (gc.svc &&
        items.some((i) => i.kind === "service" && Number(i.price) > 0)));
  const gcEx =
    gc.montos.filter((x) => x > 0)[Math.min(1, gc.montos.length - 1)] ?? 0;

  const plan = sectionPlan(hasFeature(biz, "diseno") ? biz.brand.layout : null);
  const blocks: Record<SectionKey, React.ReactNode> = {
    perks: (
      <>
        <ul className="card grid grid-cols-2 gap-x-3 gap-y-2.5 px-3 py-2.5">
          {perks.map((x, n) => (
            <li key={n} className="flex items-center gap-2">
              <span className="icn h-7 w-7 shrink-0">{x.i}</span>
              <span className="min-w-0 leading-[1.15]">
                <b className="block text-[11.5px] font-semibold">{x.t}</b>
                <small className="text-[10.5px] text-[var(--soft)]">
                  {x.s}
                </small>
              </span>
            </li>
          ))}
        </ul>
        <div className="rule" />
      </>
    ),
    servicios: (
      <>
        <Suspense>
          <Catalog
            slug={biz.slug}
            currency={biz.currency}
            eyebrow={t("cat_eyebrow")}
            title={t("cat_title")}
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
      </>
    ),
    trabajos: (
      <>
        {hasFeature(biz, "trabajos") && (biz.brand.works ?? []).length > 0 && (
          <section className="space-y-2.5">
            <div>
              <small className="eyebrow block">Nuestros trabajos</small>
              <b className="font-display block text-[26px] leading-tight">
                Resultados reales
              </b>
            </div>
            <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1">
              {(biz.brand.works ?? []).map((w, i) => (
                <figure
                  key={i}
                  className="card w-[68%] max-w-[260px] shrink-0 snap-center overflow-hidden !rounded-2xl"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={w.url}
                    alt={w.caption || `Trabajo ${i + 1}`}
                    loading="lazy"
                    className="aspect-[4/5] w-full object-cover"
                  />
                  {w.caption && (
                    <figcaption className="px-3 py-2 text-[13px] text-[var(--soft)]">
                      {w.caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </section>
        )}
      </>
    ),
    giftcards: (
      <>
        {gcOn && (
          <section
            id="giftcards"
            className="card relative space-y-3 overflow-hidden px-4 pb-4 pt-5"
          >
            <div className="space-y-1.5">
              <small className="eyebrow block">🎁 GIFT CARDS</small>
              <b className="font-display block text-[26px] leading-tight">
                Regalá una experiencia
              </b>
              <p className="text-[14px] text-[var(--soft)]">
                Elegí un servicio o un monto.{" "}
                {gc.fis
                  ? "Digital para mandar por WhatsApp o impresa para entregar en mano."
                  : "Llega digital, lista para mandar por WhatsApp."}
              </p>
            </div>
            <Link href={`/${biz.slug}/regalo`} className="block">
              <GiftCardView
                g={{ para: "Alguien especial", amount: gcEx }}
                logo={biz.brand.logo}
                name={biz.name}
                currency={biz.currency}
              />
            </Link>
            <Link
              href={`/${biz.slug}/regalo/saldo`}
              className="btn btn-outline !min-h-11 text-[13.5px]"
            >
              🔎 Consultar saldo de mi gift card
            </Link>
            <Link href={`/${biz.slug}/regalo`} className="btn btn-primary">
              Regalar una gift card <IconArrow size={20} />
            </Link>
          </section>
        )}
      </>
    ),
    mapa: (
      <>
        {maps && (
          <a
            href={maps}
            target="_blank"
            rel="noopener"
            className="card flex items-center gap-3 px-3.5 py-3 text-sm"
          >
            <span className="icn h-10 w-10 shrink-0">
              <IconPin size={19} />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <b className="block text-[14px] font-semibold">
                {t("map_title")}
              </b>
              <span className="muted block truncate text-[12.5px]">
                {c.address || "Ver ubicación en el mapa"}
              </span>
            </span>
            <IconArrow size={18} className="brand shrink-0" />
          </a>
        )}
      </>
    ),
    cartel: (
      <>
        {services > 0 && (
          <div className="card relative overflow-hidden px-4 pb-6 pt-5">
            <PhotoWaves
              seed={`${biz.slug}cta`}
              className="absolute inset-x-0 bottom-0 h-20 w-full opacity-80"
            />
            <div className="relative flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <small className="eyebrow block">{t("cta_eyebrow")}</small>
                <b className="font-display mt-1 block text-[24px] font-semibold leading-[1.1]">
                  {t("cta_title")}
                </b>
              </span>
              <a
                href="#servicios"
                className="btn btn-primary !min-h-11 !w-auto shrink-0 !px-4 !text-[13px]"
              >
                <IconCal size={16} /> {t("cta_btn")}
              </a>
            </div>
          </div>
        )}
      </>
    ),
    redes: (
      <>
        <div className="flex flex-wrap justify-center gap-2">
          {hasFeature(biz, "studio") && (
            <Link className="chip" href={`/${biz.slug}/studio`}>
              🏛️ Conocé el studio
            </Link>
          )}
          {c.whatsapp && (
            <a
              className="chip gap-2"
              href={`https://wa.me/${c.whatsapp}`}
              target="_blank"
              rel="noopener"
            >
              <IconWhatsApp size={18} /> WhatsApp
            </a>
          )}
          {c.instagram && (
            <a
              className="chip"
              href={`https://instagram.com/${c.instagram}`}
              target="_blank"
              rel="noopener"
            >
              Instagram
            </a>
          )}
          {c.tiktok && (
            <a
              className="chip"
              href={`https://www.tiktok.com/@${c.tiktok}`}
              target="_blank"
              rel="noopener"
            >
              TikTok
            </a>
          )}
          {c.facebook && (
            <a
              className="chip"
              href={
                /^https:\/\//.test(c.facebook)
                  ? c.facebook
                  : `https://facebook.com/${c.facebook}`
              }
              target="_blank"
              rel="noopener"
            >
              Facebook
            </a>
          )}
        </div>
      </>
    ),
  };

  return (
    <div className="space-y-6 pb-6">
      {biz.brand.cover && (
        // Portada: el banner del negocio se ve ENTERO (sin recortar su diseño), a todo el ancho,
        // fundido solo abajo con la página; el logo va en un sello redondo sobre el borde.
        <div className="relative -mx-4 sm:mx-0 sm:mt-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={biz.brand.cover} alt={biz.name} className="cover-fade block h-auto max-h-[min(66vw,470px)] w-full object-cover object-center sm:rounded-t-2xl" />
          {biz.brand.logo && (
            <span className="cover-seal absolute -bottom-[44px] left-5 z-[2] grid h-[60px] w-[60px] place-items-center overflow-hidden rounded-full">
              <BrandLogo src={biz.brand.logo} alt="" className="seal-logo h-[86%] w-[86%]" />
            </span>
          )}
        </div>
      )}
      <section
        className={`relative -mx-4 overflow-hidden border-b border-[var(--gold-soft)] sm:mx-0 ${biz.brand.cover ? "!mt-0" : "sm:mt-4 sm:rounded-2xl sm:border"}`}
      >
        <div
          className={`relative space-y-4 px-5 pb-7 ${biz.brand.cover ? (biz.brand.logo ? "pt-[50px]" : "pt-4") : "mesh pt-10"}`}
        >
          {biz.brand.logo && !biz.brand.cover && (
            <BrandLogo
              src={biz.brand.logo}
              alt=""
              className="h-16 max-w-[70%]"
            />
          )}
          <p className="eyebrow">{t("hero_eyebrow")}</p>
          <h1 className="title-grad text-[2.6rem] leading-[1.02]">
            {(biz.brand.headline || biz.name).slice(0, HEADLINE_MAX)}
          </h1>
          {biz.brand.welcome && (
            <p className="max-w-md text-[15px] leading-relaxed text-[var(--soft)]">
              {biz.brand.welcome.slice(0, WELCOME_MAX)}
            </p>
          )}
          <div className="flex gap-2.5 pt-1">
            {services > 0 && (
              <a
                href="#servicios"
                className="btn btn-primary flex-1 whitespace-nowrap !px-3"
              >
                <IconCal size={18} /> {t("btn_book")}
              </a>
            )}
            <a
              href="#servicios"
              className="btn btn-outline flex-1 !min-h-12 whitespace-nowrap !px-3"
            >
              {t("btn_view")}
            </a>
          </div>
        </div>
        <PhotoWaves
          seed={biz.slug}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full opacity-60"
        />
      </section>

      {plan.map(({ key, show }) =>
        show ? <Fragment key={key}>{blocks[key]}</Fragment> : null,
      )}
      {promo && (
        <PromoPopup
          id={`${biz.slug}:${promo.title}:${promo.until}`}
          title={promo.title ?? ""}
          text={promo.text ?? ""}
          img={promo.img}
          cta={promo.cta}
        />
      )}
    </div>
  );
}
