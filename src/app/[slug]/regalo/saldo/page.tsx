import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getBusiness } from "@/lib/business";
import { hasFeature } from "@/lib/features";
import { gcPrefix } from "@/lib/giftcard";
import { BalanceAsk } from "./ask";

export const metadata = { title: "Consultá tu gift card" };

export default function Page({ params }: PageProps<"/[slug]/regalo/saldo">) {
  return (
    <Suspense fallback={<p className="muted py-6 text-sm">Cargando…</p>}>
      <Loader params={params} />
    </Suspense>
  );
}

async function Loader({ params }: Pick<PageProps<"/[slug]/regalo/saldo">, "params">) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  if (!hasFeature(biz, "giftcards")) notFound();
  return <BalanceAsk slug={biz.slug} prefix={gcPrefix(biz.name)} />;
}
