import { Suspense } from "react";
import { getBusiness } from "@/lib/business";
import { buildRecs } from "@/lib/recs";
import { hasFeature } from "@/lib/features";
import { Checkout } from "./checkout";

export const metadata = { title: "Finalizar reserva" };

const DEFAULT_POLICY = `La seña abonada no es reembolsable una vez confirmado el turno.`;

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
  const { recs, booking } = await buildRecs(biz);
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
      gift={hasFeature(biz, "giftcards")}
      coupons={hasFeature(biz, "cupones")}
      recs={recs}
      tz={biz.tz}
      booking={biz.booking}
      bookingOn={booking}
      whatsapp={biz.contact.whatsapp}
    />
  );
}
