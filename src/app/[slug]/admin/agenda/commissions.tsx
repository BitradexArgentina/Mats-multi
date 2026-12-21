import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/admin";

async function saveCommission(slug: string, form: FormData) {
  "use server";
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) return;
  const id = String(form.get("id") ?? "");
  const pct = Math.max(0, Math.min(100, Math.round(Number(form.get("pct")) || 0)));
  await supabase.from("staff").update({ commission: pct }).eq("id", id).eq("business_id", biz.id);
  revalidatePath(`/${slug}/admin/agenda`);
}

/** Comisiones: lo que facturó cada profesional en el período y cuánto le corresponde según su %. */
export function Commissions({
  slug,
  rows,
  fmt,
  owner,
}: {
  slug: string;
  rows: { id: string; name: string; total: number; pct: number }[];
  fmt: (n: number) => string;
  owner: boolean;
}) {
  if (!rows.length) return null;
  const sum = rows.reduce((a, r) => a + (r.total * r.pct) / 100, 0);
  return (
    <div className="card space-y-2.5 p-4">
      <p className="eyebrow">Comisiones del período</p>
      {rows.map((r) => (
        <div key={r.id} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 border-b border-[var(--hair)] pb-2.5 text-[13px] last:border-0 last:pb-0">
          <span className="truncate font-semibold">{r.name}</span>
          <b className="text-right text-[var(--pk)]">{fmt((r.total * r.pct) / 100)}</b>
          <span className="muted">Facturó {fmt(r.total)}</span>
          {owner ? (
            <form action={saveCommission.bind(null, slug)} className="flex items-center justify-end gap-1.5">
              <input type="hidden" name="id" value={r.id} />
              <input
                name="pct"
                type="number"
                min={0}
                max={100}
                defaultValue={r.pct}
                aria-label={`Comisión de ${r.name}`}
                className="w-16 rounded-lg border border-[var(--line)] bg-[var(--s1)] px-2 py-1 text-right"
              />
              <span className="muted">%</span>
              <button className="rounded-lg border border-[var(--gold-line)] px-2 py-1 text-[12px] font-semibold">Guardar</button>
            </form>
          ) : (
            <span className="muted text-right">{r.pct}%</span>
          )}
        </div>
      ))}
      <p className="flex justify-between border-t border-[var(--gold-line)] pt-2 text-[13.5px]">
        <span>Total a pagar en comisiones</span>
        <b>{fmt(sum)}</b>
      </p>
    </div>
  );
}
