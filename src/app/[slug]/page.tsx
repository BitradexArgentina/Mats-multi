import { connection } from "next/server";
import { waLink, waPhone } from "@/lib/whatsapp";
import { redirect } from "next/navigation";
import { Fragment } from "react";
import { sectionPlan, type SectionKey } from "@/lib/store-layout";
import { Suspense } from "react";
import { Catalog } from "@/components/catalog";
import { BrandLogo } from "@/components/brand-logo";
import {
  IconArrow,
  IconCal,
  IconPin,
  IconWhatsApp,
  Soc,
} from "@/components/icons";
import { PromoPopup } from "@/components/promo-popup";
import { getBusiness, listItems } from "@/lib/business";
import { hasFeature } from "@/lib/features";
import { dayKey, nowMs } from "@/lib/slots";
import Link from "@/components/link";
import { GiftCardView } from "@/components/gift-card";
import { gcCfg, gcPayOk } from "@/lib/giftcard";
import { academiaCourses, academiaOn } from "@/lib/academia";
import { formatDuration, formatPrice } from "@/lib/format";
import { WorksCarousel } from "@/components/works-carousel";
import { GoogleReview } from "@/components/google-review";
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
  // Plan solo Academia: la tienda abre directo en la academia.
  if (!hasFeature(biz, "turnero") && academiaOn(biz)) redirect(`/${slug}/academia`);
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

  const aca = academiaOn(biz) ? await academiaCourses(biz.id) : null;
  const acaImg = (img: string) => (img && !img.startsWith("k:") ? img : biz.brand.cover);

  const plan = sectionPlan(hasFeature(biz, "diseno") ? biz.brand.layout : null);
  const blocks: Record<SectionKey, React.ReactNode> = {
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
        {hasFeature(biz, "trabajos") && !biz.brand.wkoff && (biz.brand.works ?? []).length > 0 && (
          <WorksCarousel
            slug={biz.slug}
            works={(biz.brand.works ?? []).slice(0, 16)}
            pro={biz.brand.wkpro ?? ""}
            svcs={items
              .filter((i) => (biz.brand.works ?? []).some((w) => w.svc === i.id))
              .map((i) => ({ id: i.id, name: i.name, price: formatPrice(Number(i.price), biz.currency), dur: i.duration_min ? formatDuration(i.duration_min) : undefined }))}
          />
        )}
      </>
    ),
    giftcards: (
      <>
        {gcOn && (
          <section
            id="giftcards"
            className="card relative space-y-3 overflow-hidden px-4 pb-4 pt-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:grid-rows-[1fr_auto_auto] lg:gap-x-10 lg:gap-y-3 lg:space-y-0 lg:p-8"
          >
            {/* PC: texto y botones a la izquierda, tarjeta a la derecha. Celular igual que siempre. */}
            <div className="space-y-1.5 lg:self-end">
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
            <Link href={`/${biz.slug}/regalo`} className="block lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-center">
              <GiftCardView
                g={{ para: "Alguien especial", amount: gcEx }}
                logo={biz.brand.logo}
                name={biz.name}
                currency={biz.currency}
              />
            </Link>
            <Link
              href={`/${biz.slug}/regalo/saldo`}
              className="btn btn-outline !min-h-11 text-[13.5px] lg:col-start-1 lg:row-start-3"
            >
              🔎 Consultar saldo de mi gift card
            </Link>
            <Link href={`/${biz.slug}/regalo`} className="btn btn-primary lg:col-start-1 lg:row-start-2">
              Regalar una gift card <IconArrow size={20} />
            </Link>
          </section>
        )}
      </>
    ),
    formacion: (
      <>
        {aca && (
          <section id="formacion" className="card relative space-y-3 overflow-hidden px-4 pb-4 pt-5 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 lg:p-8">
            {/* PC: los dos botones quedan uno al lado del otro. Celular igual que siempre. */}
            <div className="space-y-1.5 lg:col-span-2">
              <small className="eyebrow block">🎓 FORMACIÓN</small>
              <b className="font-display block text-[26px] leading-tight">Aprendé con {biz.name}</b>
              <p className="text-[14px] text-[var(--soft)]">
                Cursos online con campus propio, clases grabadas y certificado. Pagás y entrás desde el celular.
              </p>
            </div>
            {aca.length > 0 && (
              <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 lg:col-span-2 lg:mx-0 lg:px-0">
                {aca.slice(0, 6).map((c) => (
                  <a key={c.id} href={`/${biz.slug}/academia#/curso/${encodeURIComponent(c.id)}`} className="card w-[72%] max-w-[280px] shrink-0 snap-center overflow-hidden !rounded-2xl">
                    {acaImg(c.img) && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={acaImg(c.img)} alt="" loading="lazy" className="aspect-[16/10] w-full object-cover" />
                    )}
                    <span className="block space-y-0.5 px-3 py-2.5">
                      <b className="block text-[14.5px] leading-snug">{c.t}</b>
                      {c.price > 0 && <span className="brand block text-[13.5px] font-semibold">{formatPrice(c.price, biz.currency)}</span>}
                    </span>
                  </a>
                ))}
              </div>
            )}
            <a href={`/${biz.slug}/academia`} className="btn btn-primary">
              Ver cursos y formación <IconArrow size={20} />
            </a>
            <a href={`/${biz.slug}/academia#/ingresar`} className="btn btn-outline !min-h-11 text-[13.5px]">
              Ya soy estudiante · Entrar al campus
            </a>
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
        <GoogleReview url={c.google} className="mx-auto mb-3 max-w-sm" />
        <div className="flex flex-wrap justify-center gap-2">
          {hasFeature(biz, "studio") && (
            <Link className="chip" href={`/${biz.slug}/studio`}>
              🏛️ Conocé el studio
            </Link>
          )}
          {c.whatsapp && (
            <a
              className="chip gap-2"
              href={`https://wa.me/${waPhone(c.whatsapp)}`}
              target="_blank"
              rel="noopener"
            >
              <IconWhatsApp size={18} /> WhatsApp
            </a>
          )}
          {c.instagram && (
            <a
              className="chip gap-2"
              href={`https://instagram.com/${c.instagram}`}
              target="_blank"
              rel="noopener"
            >
              <Soc k="ig" size={18} /> Instagram
            </a>
          )}
          {c.tiktok && (
            <a
              className="chip gap-2"
              href={`https://www.tiktok.com/@${c.tiktok}`}
              target="_blank"
              rel="noopener"
            >
              <Soc k="tk" size={18} /> TikTok
            </a>
          )}
          {c.facebook && (
            <a
              className="chip gap-2"
              href={
                /^https:\/\//.test(c.facebook)
                  ? c.facebook
                  : `https://facebook.com/${c.facebook}`
              }
              target="_blank"
              rel="noopener"
            >
              <Soc k="fb" size={18} /> Facebook
            </a>
          )}
        </div>
      </>
    ),
  };

  return (
    <div className="space-y-6">
      <div className={`space-y-6 ${biz.brand.cover ? "lg:mt-6 lg:grid lg:grid-cols-[1.4fr_1fr] lg:items-center lg:gap-10 lg:space-y-0" : ""}`}>
      {biz.brand.cover && (
        // Portada: el banner del negocio se ve ENTERO (sin recortar su diseño), a todo el ancho,
        // fundido solo abajo con la página; el logo va en un sello redondo sobre el borde.
        <div className="relative -mx-4 sm:mx-0 sm:mt-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={biz.brand.cover} alt={biz.name} className="cover-fade block aspect-[16/9] w-full object-cover object-bottom sm:rounded-t-2xl lg:rounded-2xl" />
        </div>
      )}
      <section
        className={`hero-sec relative -mx-4 overflow-hidden border-b border-[var(--gold-soft)] sm:mx-0 ${biz.brand.cover ? "z-[1] !-mt-12 lg:!mt-0 lg:border-b-0" : "sm:mt-4 sm:rounded-2xl sm:border"}`}
      >
        <div
          className={`relative space-y-4 px-5 pb-7 ${biz.brand.cover ? "pt-0" : "mesh pt-10"}`}
        >
          {biz.brand.logo && !biz.brand.cover && (
            <BrandLogo
              src={biz.brand.logo}
              alt=""
              className="h-16 max-w-[70%]"
            />
          )}
          <p className="eyebrow">{t("hero_eyebrow")}</p>
          <h1 className="title-grad text-[2.6rem] leading-[1.02] lg:text-[3.4rem]">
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
      </section>
      </div>

      {plan.map(({ key, show }) =>
        show ? <Fragment key={key}>{blocks[key]}</Fragment> : null,
      )}
      {c.whatsapp && (
        // Botón flotante de WhatsApp, igual al de Luciana (logo, pulso y saltito) con el número de la tienda.
        <a className="wafab" aria-label="Escribinos por WhatsApp" href={waLink(c.whatsapp, `👋 ¡Hola ${biz.name}! Quisiera hacerles una consulta. ¡Gracias! 😊`)} target="_blank" rel="noopener">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/soc/wa.webp" width={60} height={60} alt="" aria-hidden="true" />
        </a>
      )}
      {promo && (
        <PromoPopup
          id={`${biz.slug}:${promo.title}:${promo.until}`}
          title={promo.title ?? ""}
          text={promo.text ?? ""}
          img={promo.img}
          cta={promo.cta}
          href={
            promo.link ||
            (promo.to === "wa"
              ? waLink(biz.contact?.whatsapp, `Hola ${biz.name}! Vi la promo «${promo.title ?? ""}» y quiero más info.`)
              : promo.to && (promo.to.startsWith("#") || promo.to.startsWith(`/${biz.slug}/`))
                ? promo.to
                : "#servicios")
          }
        />
      )}
    </div>
  );
}
