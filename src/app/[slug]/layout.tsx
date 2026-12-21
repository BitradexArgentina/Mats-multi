import { Suspense } from "react";
import { CartProvider } from "@/components/cart";
import { StoreHeader } from "@/components/store-header";
import { academiaOn } from "@/lib/academia";
import { MatsFooter } from "@/components/mats-footer";
import { FooterGate } from "@/components/footer-gate";
import { StoreMain } from "@/components/store-main";
import { brandStyle, getBusiness, storeOg, listItems } from "@/lib/business";
import { hasFeature } from "@/lib/features";

/** Ícono de la pestaña del navegador: el que eligió la tienda (o su logo). */
export async function generateMetadata({ params }: LayoutProps<"/[slug]">) {
  const { slug } = await params;
  try {
    const biz = await getBusiness(slug);
    const icon = (hasFeature(biz, "diseno") && biz.brand.icon) || biz.brand.logo;
    return { ...storeOg(biz), ...(icon ? { icons: { icon, apple: icon } } : {}) };
  } catch {
    return {};
  }
}

export default function StoreLayout({ children, params }: LayoutProps<"/[slug]">) {
  return (
    <Suspense fallback={<div className="store min-h-full flex-1 p-6 text-sm opacity-60">Cargando…</div>}>
      <StoreShell params={params}>{children}</StoreShell>
    </Suspense>
  );
}

async function StoreShell({ children, params }: { children: React.ReactNode; params: LayoutProps<"/[slug]">["params"] }) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  const light = biz.brand.theme === "light";
  const items = await listItems(biz.id);
  const cats = [...new Set(items.map((i) => i.category).filter(Boolean))];

  return (
    <CartProvider slug={biz.slug} tz={biz.tz}>
      <div style={brandStyle(biz)} className={`store flex min-h-full flex-1 flex-col ${light ? "light" : ""}`}>
        {biz.brand.bgImg && hasFeature(biz, "diseno") && (
          <div
            aria-hidden
            className="store-bgimg"
            style={{ backgroundImage: `url("${biz.brand.bgImg.replace(/"/g, "")}")`, ["--dim" as string]: String(Math.min(95, Math.max(30, biz.brand.bgDim ?? 72)) / 100) }}
          />
        )}
        <StoreHeader slug={biz.slug} name={biz.name} logo={biz.brand.logo} tag={biz.brand.texts?.tc_tag} cats={cats} contact={biz.contact} aca={academiaOn(biz)} gift={hasFeature(biz, "giftcards")} />
        <StoreMain slug={biz.slug}>{children}</StoreMain>
        <FooterGate slug={biz.slug}>
          <MatsFooter slug={biz.slug} name={biz.name} gratis={biz.plan === "gratis"} />
        </FooterGate>
      </div>
    </CartProvider>
  );
}
