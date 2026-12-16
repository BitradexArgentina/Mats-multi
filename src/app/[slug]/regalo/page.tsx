import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getBusiness, listItems } from "@/lib/business";
import { hasFeature } from "@/lib/features";
import { gcCfg, gcPayOk } from "@/lib/giftcard";
import { GiftBuy } from "./buy";

export const metadata = { title: "Regalá una gift card" };

export default function Page({ params }: PageProps<"/[slug]/regalo">) {
  return (
    <Suspense fallback={<p className="muted py-6 text-sm">Cargando…</p>}>
      <Loader params={params} />
    </Suspense>
  );
}

async function Loader({ params }: Pick<PageProps<"/[slug]/regalo">, "params">) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  if (!hasFeature(biz, "giftcards") || !gcPayOk(biz)) notFound();
  const items = await listItems(biz.id);
  const p = biz.payments;
  return (
    <GiftBuy
      slug={biz.slug}
      name={biz.name}
      logo={biz.brand.logo}
      currency={biz.currency}
      cfg={gcCfg(biz)}
      services={items.filter((i) => i.kind === "service" && Number(i.price) > 0).map((i) => ({ id: i.id, name: i.name, price: Number(i.price) }))}
      mp={Boolean(p.mp && (p.mpauto || p.mplink)) ? { auto: Boolean(p.mpauto), link: p.mplink ?? "" } : null}
      bank={(
        [
          ["Titular de la cuenta", p.titular],
          ["Banco", p.banco],
          ["CBU", p.cbu],
          ["CVU", p.cvu],
          ["Alias", p.alias],
        ] as [string, string | undefined][]
      ).filter((r): r is [string, string] => Boolean(r[1]))}
      whatsapp={biz.contact.whatsapp ?? ""}
    />
  );
}
