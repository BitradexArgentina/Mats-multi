import { Suspense } from "react";
import { getBusiness } from "@/lib/business";
import { hasFeature } from "@/lib/features";
import { Checkout } from "./checkout";

export const metadata = { title: "Finalizar reserva" };

const DEFAULT_POLICY = `La seña abonada no es reembolsable una vez confirmado el turno.
Podés modificar tu reserva con un mínimo de 24 horas de anticipación.`;

export default function CheckoutPage({ params }: PageProps<"/[slug]/checkout">) {
  return (
    <Suspense fallback={<p className="muted py-6 text-sm">Cargando…</p>}>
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
      name={biz.name}
      logo={biz.brand.logo}
      currency={biz.currency}
      depositPct={Number(biz.booking.dep ?? 30)}
      address={biz.contact.address ?? ""}
      transfer={biz.payments.transfer !== false}
      mp={Boolean(biz.payments.mp)}
      policy={biz.booking.policy || DEFAULT_POLICY}
      askBirthday={hasFeature(biz, "cumple")}
      gift={hasFeature(biz, "giftcards")}
      coupons={hasFeature(biz, "cupones")}
    />
  );
}
