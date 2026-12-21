import { SPLASH_JS } from "@/lib/splash";
import { ACADEMIA_HTML } from "@/lib/academia-html";
import { memo } from "@/lib/memo";
import { createPublicClient } from "@/lib/supabase/public";
import { brandColor } from "@/lib/business";
import { hasFeature, isLive } from "@/lib/features";
import { betaOn } from "@/lib/beta";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { paletteOf, isHex } from "@/lib/themes";
import type { Business, Item } from "@/types/db";

/** Partes de la academia que Mats puede apagar por tienda (si no las apaga, vienen prendidas). */
export const ACA_PARTS = { cuotas: "aca_cuotas", examen: "aca_examen", live: "aca_vivo", comu: "aca_comu", ref: "aca_ref", kit: "aca_kit", mentoria: "aca_mentoria" } as const;

/** ¿La tienda tiene academia abierta al público? */
export function academiaOn(biz: Business) {
  return hasFeature(biz, "academia") && isLive(biz);
}

const hex2rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** Mezcla un color con blanco (para el tono claro de los títulos). */
function lighten(h: string, t: number) {
  return "#" + hex2rgb(h).map((c) => Math.round(c + (255 - c) * t).toString(16).padStart(2, "0")).join("");
}
/** Texto seguro para meterlo dentro de cadenas JS y HTML ya escritas en la academia. */
const plain = (s: string) => s.replace(/["'`\\<>&]/g, "").trim();

/** Arma la academia de una tienda: la de Luciana con el nombre, logo, colores, WhatsApp y cobro de la tienda. */
export function academiaHtml(biz: Business, items: Item[], origin: string, staff = false, plan: unknown = null) {
  const br = biz.brand ?? {};
  const free = hasFeature(biz, "diseno");
  const pal = br.palette && (free || !isHex(br.palette)) ? paletteOf(br.palette).c : brandColor(br.primary);
  const c = isHex(pal) ? pal : "#d4aa55";
  const c2 = lighten(c, 0.35);
  const abs = (u?: string) => (u ? (u.startsWith("http") ? u : origin + u) : "");
  const logo = abs(br.logo || "/brand/mats-logo.png");
  const cover = abs(br.cover || "/brand/mats-banner.webp");
  const photos = items.flatMap((i) => (i.media ?? []).flatMap((m) => (m.url ? [abs(m.url)] : [])).slice(0, 1));
  const keys = ["clasicas", "hibridas", "volumen", "wispy", "clienta", "trabajo", "aca", "pest", "cejas", "lifting", "trad", "gift"];
  const imgs = Object.fromEntries(keys.map((k, i) => [k, k === "aca" || k === "pest" ? cover : photos[i % (photos.length || 1)] || cover]));
  const handle = (u?: string, base?: string) => (!u ? "" : /^https?:/.test(u) ? u : base ? base + u.replace(/^@/, "") : "");
  const ct = biz.contact ?? {};
  const pay = biz.payments ?? {};
  const allow = Object.fromEntries(Object.entries(ACA_PARTS).map(([k, f]) => [k, hasFeature(biz, f)]));
  const name = plain(biz.name) || "Academia";
  const acaTitle = /academ/i.test(name) ? name : `Academia ${name}`;
  const mats = {
    id: biz.id,
    slug: biz.slug,
    // Dueño con sesión del panel: usa esa sesión. Alumnos: sesión propia de esta academia.
    staff,
    plan,
    name,
    title: acaTitle,
    home: `/${biz.slug}`,
    admin: `/${biz.slug}/admin`,
    logo,
    imgs,
    sb: { url: supabaseUrl, key: supabaseKey },
    c,
    c2,
    rgb: hex2rgb(c).join(","),
    rgb2: hex2rgb(c2).join(","),
    wa: String(ct.whatsapp ?? "").replace(/\D/g, ""),
    ig: handle(ct.instagram, "https://www.instagram.com/"),
    fb: handle(ct.facebook),
    tt: handle(ct.tiktok, "https://www.tiktok.com/@"),
    grev: /^https:\/\//.test(String(ct.google ?? "")) ? String(ct.google) : "",
    addr: plain(ct.address ?? ""),
    pay: pay.transfer === false ? { mplink: pay.mp ? pay.mplink ?? "" : "" } : { alias: pay.alias ?? "", cbu: pay.cbu || pay.cvu || "", titular: pay.titular ?? "", banco: pay.banco ?? "", mplink: pay.mp ? pay.mplink ?? "" : "" },
    gift: hasFeature(biz, "giftcards"),
    shop: hasFeature(biz, "turnero"),
    mpauto: hasFeature(biz, "mp_auto") && Boolean(pay.mpauto),
    allow,
    max: biz.max_courses ?? null,
    /** Funciones en prueba (solo tiendas BETA): banner entero y «Armá tu academia en minutos». */
    beta: betaOn(biz.slug),
    works: (br.works ?? []).slice(0, 12),
    svcs: items.slice(0, 6).map((i) => `${plain(i.name)}|${plain(i.short || i.descr || "").slice(0, 60)}`).join("\n"),
  };
  const json = JSON.stringify(mats).replace(/</g, "\\u003c").replace(/[\u2028\u2029]/g, "");
  const up = name.toUpperCase();
  const val: Record<string, string> = {
    __MATS__: json,
    __SPLASH__: SPLASH_JS,
    __OGIMG__: cover,
    __ICON__: abs(br.icon || br.logo || "/brand/icon-192.png"),
    // Si el nombre ya dice «Academia», no se repite.
    "Luciana Moyano Academy": acaTitle,
    "LUCIANA MOYANO ACADEMY": acaTitle.toUpperCase(),
    "Luciana Moyano Studio": name,
    "Luciana Moyano": name,
    "LUCIANA MOYANO": up,
    Luciana: name,
  };
  // La plantilla (300 KB) se parte UNA sola vez; en cada visita solo se pegan los pedazos (poco CPU).
  return parts().map((x, i) => (i % 2 ? val[x] : x)).join("");
}

const TOKENS = /(__MATS__|__SPLASH__|__OGIMG__|__ICON__|Luciana Moyano Academy|LUCIANA MOYANO ACADEMY|Luciana Moyano Studio|Luciana Moyano|LUCIANA MOYANO|Luciana)/;
let _parts: string[] | null = null;
function parts() {
  if (!_parts) _parts = ACADEMIA_HTML.split(TOKENS);
  return _parts;
}

export type AcaCourse = { id: string; t: string; sub: string; price: number; img: string; tipo: string };
/** Cursos visibles de la academia (para la sección Formación de la tienda). */
export function academiaCourses(businessId: string): Promise<AcaCourse[]> {
  return memo(`aca-${businessId}`, 30_000, async () => {
    const { data } = await createPublicClient().from("academia_cfg").select("val").eq("business_id", businessId).eq("key", "state").maybeSingle();
    const list = ((data?.val as { courses?: Record<string, unknown>[] } | null)?.courses ?? []) as Record<string, unknown>[];
    return list
      .filter((c) => c.act !== false && !c.soon)
      .map((c) => ({ id: String(c.id), t: String(c.t ?? ""), sub: String(c.sub ?? ""), price: Number(c.price) || 0, img: String(c.img ?? ""), tipo: String(c.tipo ?? "online") }));
  });
}
