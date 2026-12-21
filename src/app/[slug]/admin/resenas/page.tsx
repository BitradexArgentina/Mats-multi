import Loading from "@/app/[slug]/admin/loading";
import { Suspense } from "react";
import { revalidatePath } from "next/cache";
import { NoAccess } from "@/components/form";
import { requireMember } from "@/lib/admin";

export const metadata = { title: "Reseñas" };

type Rev = { id: string; name: string; rating: number; comment: string | null; visible: boolean; created_at: string; item: { name: string } | null };

async function toggle(slug: string, id: string, visible: boolean) {
  "use server";
  const { supabase, member } = await requireMember(slug);
  if (!member) return;
  await supabase.from("reviews").update({ visible }).eq("id", id);
  revalidatePath(`/${slug}/admin/resenas`);
}

export default function Page({ params }: PageProps<"/[slug]/admin/resenas">) {
  return (
    <Suspense fallback={<Loading />}>
      <Reviews params={params} />
    </Suspense>
  );
}

async function Reviews({ params }: Pick<PageProps<"/[slug]/admin/resenas">, "params">) {
  const { slug } = await params;
  const { biz, supabase, member } = await requireMember(slug);
  if (!member) return <NoAccess />;
  const { data } = await supabase
    .from("reviews")
    .select("id, name, rating, comment, visible, created_at, item:items(name)")
    .eq("business_id", biz.id)
    .order("created_at", { ascending: false })
    .limit(300);
  const revs = (data ?? []) as unknown as Rev[];
  const shown = revs.filter((r) => r.visible);
  const avg = shown.length ? shown.reduce((a, r) => a + r.rating, 0) / shown.length : 0;
  const date = (d: string) => new Intl.DateTimeFormat("es-AR", { timeZone: biz.tz, day: "numeric", month: "short" }).format(new Date(d));

  return (
    <div className="space-y-4 py-4">
      <div className="space-y-1">
        <p className="eyebrow">Tu tienda</p>
        <h1 className="title-grad text-[28px] leading-tight">Reseñas</h1>
        <p className="text-[14px] text-[var(--soft)]">
          Después de cada turno le llega al cliente un mail «¿Cómo te fue?». Las opiniones se ven en la página de cada servicio. Si una no te parece justa, podés ocultarla.
        </p>
      </div>
      {revs.length > 0 && (
        <div className="card grid grid-cols-2 gap-2 p-4 text-center">
          <div>
            <b className="block text-[28px] leading-none text-[var(--pk)]">{avg ? avg.toFixed(1).replace(".", ",") : "—"} ★</b>
            <span className="muted text-[12px]">Promedio</span>
          </div>
          <div>
            <b className="block text-[28px] leading-none">{shown.length}</b>
            <span className="muted text-[12px]">Publicadas</span>
          </div>
        </div>
      )}
      {revs.length === 0 && <p className="card p-4 text-center text-sm text-[var(--soft)]">Todavía no hay reseñas. Van a ir llegando solas después de cada turno.</p>}
      {revs.map((r) => (
        <div key={r.id} className={`card space-y-1.5 p-3.5 ${r.visible ? "" : "opacity-55"}`}>
          <div className="flex items-center justify-between gap-2">
            <b className="text-[14.5px]">{r.name}</b>
            <span className="text-[16px] leading-none text-[var(--pk)]">
              {"★".repeat(r.rating)}
              <span className="opacity-25">{"★".repeat(5 - r.rating)}</span>
            </span>
          </div>
          <p className="muted text-[12px]">
            {r.item?.name ?? "Servicio"} · {date(r.created_at)}
            {!r.visible && " · Oculta"}
          </p>
          {r.comment && <p className="whitespace-pre-line text-[14px] leading-snug">{r.comment}</p>}
          <form action={toggle.bind(null, slug, r.id, !r.visible)}>
            <button className="btn btn-dark !min-h-9 !px-3 text-[13px]">{r.visible ? "Ocultar" : "Volver a mostrar"}</button>
          </form>
        </div>
      ))}
    </div>
  );
}
