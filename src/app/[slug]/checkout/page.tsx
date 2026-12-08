import { Suspense } from "react";
import { getBusiness } from "@/lib/business";
import { Checkout } from "./checkout";

export const metadata = { title: "Finalizar reserva" };

export default function CheckoutPage({ params }: PageProps<"/[slug]/checkout">) {
  return (
    <Suspense fallback={<p className="text-sm opacity-60">Cargando…</p>}>
      <CheckoutLoader params={params} />
    </Suspense>
  );
}

async function CheckoutLoader({ params }: Pick<PageProps<"/[slug]/checkout">, "params">) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  return (
    <Checkout
      slug={biz.slug}
      currency={biz.currency}
      depositPct={Number(biz.booking.dep ?? 30)}
      address={biz.contact.address ?? ""}
      transfer={biz.payments.transfer !== false}
      mp={Boolean(biz.payments.mp)}
    />
  );
}
