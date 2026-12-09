"use server";

import { revalidatePath } from "next/cache";
import { refreshStore } from "@/lib/business";
import { requireMember } from "@/lib/admin";
import { hasFeature } from "@/lib/features";
import { GC_DEFAULT } from "@/lib/giftcard";
import type { GiftCfg } from "@/types/db";

async function team(slug: string) {
  const r = await requireMember(slug);
  if (!r.member || !r.can("promos") || !hasFeature(r.biz, "giftcards")) throw new Error("NO_AUTORIZADO");
  return r;
}
const err = (m?: string) => ({ error: m ?? "" });

export async function gcSetAction(slug: string, id: string, status: "activa" | "anulada") {
  const { supabase } = await team(slug);
  const { error } = await supabase.rpc("gc_set", { p_id: id, p_status: status });
  revalidatePath(`/${slug}/admin/giftcards`);
  return err(error?.message);
}

export async function gcUseAction(slug: string, code: string, amount: number, note: string) {
  const { supabase, biz } = await team(slug);
  const { data, error } = await supabase.rpc("gc_use", { p_business: biz.id, p_code: code, p_amount: amount, p_note: note });
  revalidatePath(`/${slug}/admin/giftcards`);
  return { error: error?.message ?? "", balance: Number((data as { balance?: number } | null)?.balance ?? 0) };
}

export async function gcExpiryAction(slug: string, id: string, days: number) {
  const { supabase, biz } = await team(slug);
  const until = days > 0 ? new Date(Date.now() + days * 864e5).toLocaleDateString("en-CA", { timeZone: biz.tz }) : null;
  const { error } = await supabase.rpc("gc_expiry", { p_id: id, p_until: until });
  revalidatePath(`/${slug}/admin/giftcards`);
  return err(error?.message);
}

export async function gcNewAction(
  slug: string,
  g: { kind: "monto" | "servicio"; item: string | null; amount: number; de: string; para: string; msg: string; tel: string; fmt: "digital" | "fisica"; days: number },
) {
  const { supabase, biz } = await team(slug);
  const { data, error } = await supabase.rpc("gc_admin_new", {
    p_business: biz.id,
    p_kind: g.kind,
    p_item: g.item,
    p_amount: g.amount,
    p_de: g.de,
    p_para: g.para,
    p_msg: g.msg,
    p_tel: g.tel,
    p_fmt: g.fmt,
    p_days: g.days,
  });
  revalidatePath(`/${slug}/admin/giftcards`);
  return { error: error?.message ?? "", data: data as { code: string; amount: number; expires_at: string | null; svc: string } | null };
}

export async function gcCfgAction(slug: string, c: GiftCfg) {
  const { supabase, biz, owner } = await team(slug);
  if (!owner) return err("NO_AUTORIZADO");
  const clean: GiftCfg = {
    montos: (Array.isArray(c.montos) ? c.montos : []).map((x) => Math.round(Number(x))).filter((x) => x > 0 && x < 5e6).slice(0, 8),
    svc: Boolean(c.svc),
    libre: Boolean(c.libre),
    min: Math.max(0, Math.round(Number(c.min) || 0)),
    dias: Math.max(0, Math.min(3650, Math.round(Number(c.dias) || 0))),
    fis: Boolean(c.fis),
    fisCost: Math.max(0, Math.round(Number(c.fisCost) || 0)),
    fistxt: String(c.fistxt ?? GC_DEFAULT.fistxt).slice(0, 120),
  };
  const { error } = await supabase.from("businesses").update({ booking: { ...biz.booking, gc: clean } }).eq("id", biz.id);
  revalidatePath(`/${slug}/admin/giftcards`);
  refreshStore(slug, biz.id);
  return err(error?.message);
}
