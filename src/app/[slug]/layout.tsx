import Link from "next/link";
import { Suspense } from "react";
import { CartProvider } from "@/components/cart";
import { StoreHeader } from "@/components/store-header";
import { brandStyle, getBusiness } from "@/lib/business";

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

  return (
    <CartProvider slug={biz.slug} tz={biz.tz}>
      <div style={brandStyle(biz)} className={`store flex min-h-full flex-1 flex-col ${light ? "light" : ""}`}>
        <StoreHeader slug={biz.slug} name={biz.name} logo={biz.brand.logo} />
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16">{children}</main>
        <footer className="muted py-6 text-center text-xs">
          {biz.name} · Hecho con <Link href="/" className="underline">Mats</Link>
        </footer>
      </div>
    </CartProvider>
  );
}
