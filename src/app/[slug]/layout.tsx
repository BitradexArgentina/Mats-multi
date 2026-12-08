import Link from "next/link";
import { Suspense } from "react";
import { CartBadge, CartProvider } from "@/components/cart";
import { brandStyle, getBusiness } from "@/lib/business";

export default function StoreLayout({ children, params }: LayoutProps<"/[slug]">) {
  return (
    <Suspense fallback={<div className="p-6 text-sm opacity-60">Cargando…</div>}>
      <StoreShell params={params}>{children}</StoreShell>
    </Suspense>
  );
}

async function StoreShell({
  children,
  params,
}: {
  children: React.ReactNode;
  params: LayoutProps<"/[slug]">["params"];
}) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  const dark = (biz.brand.theme ?? "dark") === "dark";

  return (
    <CartProvider slug={biz.slug} tz={biz.tz}>
    <div
      style={brandStyle(biz)}
      className={`flex min-h-full flex-1 flex-col ${dark ? "bg-neutral-950 text-neutral-100" : "bg-white text-neutral-900"}`}
    >
      <header className="border-b border-current/10">
        <nav className="mx-auto flex max-w-4xl items-center justify-between gap-4 p-4">
          <Link href={`/${biz.slug}`} className="flex items-center gap-3 font-semibold">
            {biz.brand.logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={biz.brand.logo} alt="" className="h-9 w-9 rounded-full object-cover" />
            )}
            {biz.name}
          </Link>
          <CartBadge slug={biz.slug} />
        </nav>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 p-4">{children}</main>
    </div>
    </CartProvider>
  );
}
