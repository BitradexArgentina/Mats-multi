import Loading from "@/app/[slug]/admin/loading";
import { Suspense } from "react";
import { NoAccess } from "@/components/form";
import { requireMember } from "@/lib/admin";
import { listItems } from "@/lib/business";
import { hasFeature } from "@/lib/features";
import { gcCfg, gcPayOk } from "@/lib/giftcard";
import type { GiftCard } from "@/types/db";
import { GiftAdmin } from "./gift-admin";

export const metadata = { title: "Gift cards" };

export default function Page({ params }: PageProps<"/[slug]/admin/giftcards">) {
  return (
    <Suspense fallback={<Loading />}>
      <Gifts params={params} />
    </Suspense>
  );
}

async function Gifts({ params }: Pick<PageProps<"/[slug]/admin/giftcards">, "params">) {
  const { slug } = await params;
  const { biz, supabase, member, owner, can } = await requireMember(slug);
  if (!member || !can("promos")) return <NoAccess />;
  if (!hasFeature(biz, "giftcards")) return <p className="card p-4 text-sm">Las gift cards no están activas en tu plan. Escribile a Mats para sumarlas.</p>;
  const [{ data }, items] = await Promise.all([
    supabase.from("giftcards").select("*").eq("business_id", biz.id).order("created_at", { ascending: false }).limit(500),
    listItems(biz.id),
  ]);
  return (
    <GiftAdmin
      slug={biz.slug}
      name={biz.name}
      logo={biz.brand.logo}
      currency={biz.currency}
      address={biz.contact.address ?? ""}
      owner={owner}
      payOk={gcPayOk(biz)}
      cfg={gcCfg(biz)}
      list={(data ?? []) as GiftCard[]}
      services={items.filter((i) => i.kind === "service" && Number(i.price) > 0).map((i) => ({ id: i.id, name: i.name, price: Number(i.price) }))}
    />
  );
}
