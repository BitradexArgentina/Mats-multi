// Gift cards: mismas reglas y textos que Luciana Moyano Studio.
import type { Business, GiftCard, GiftCfg, GiftUse } from "@/types/db";

export const GC_DEFAULT: GiftCfg = {
  montos: [15000, 25000, 40000],
  svc: true,
  libre: true,
  min: 10000,
  dias: 180,
  fis: true,
  fisCost: 2000,
  fistxt: "La retirás en el local en un sobre de regalo.",
};
export const GCMAX = { para: 22, de: 22, msg: 60 };

export const gcCfg = (biz: Pick<Business, "booking">): GiftCfg => ({ ...GC_DEFAULT, ...(biz.booking.gc ?? {}) });

/** Hay datos para cobrar (transferencia o Mercado Pago). */
export const gcPayOk = (biz: Pick<Business, "payments">) => {
  const p = biz.payments;
  return Boolean(p.alias || p.cbu || p.cvu || p.mplink || p.mpauto);
};

/** Iniciales del negocio (como "LM" en Luciana). */
export function gcPrefix(name: string) {
  const w = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z ]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  return w.length >= 2 ? w[0][0] + w[1][0] : w.length === 1 ? (w[0] + "X").slice(0, 2) : "GC";
}

/** "LMAB12CD34" → "LM-AB12-CD34" */
export const gcFmt = (code: string) => {
  const c = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return c.length === 10 ? `${c.slice(0, 2)}-${c.slice(2, 6)}-${c.slice(6)}` : c;
};
export const gcClean = (code: string) => String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

export type GcState = "pendiente" | "activa" | "usada" | "vencida" | "anulada";
export const gcState = (g: Pick<GiftCard, "status" | "expires_at" | "balance">): GcState =>
  g.status === "activa" && g.expires_at && Date.parse(g.expires_at) < Date.now()
    ? "vencida"
    : g.status === "activa" && !(Number(g.balance) > 0)
      ? "usada"
      : g.status;

export const GCS: Record<GcState, [string, "w" | "ok" | "x"]> = {
  pendiente: ["⏳ Falta confirmar el pago", "w"],
  activa: ["✅ Activa", "ok"],
  usada: ["Usada", "x"],
  vencida: ["Vencida", "x"],
  anulada: ["Anulada", "x"],
};

export const gcFD = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" }) : "";
export const gcFDT = (d?: string | null) =>
  d
    ? new Date(d).toLocaleString("es-AR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" })
    : "";

/** Vista pública que devuelve gc_view. */
export type GcView = {
  code: string;
  kind: "monto" | "servicio";
  svc: string;
  item: string | null;
  amount: number;
  balance: number;
  de: string;
  para: string;
  msg: string;
  fmt: "digital" | "fisica";
  expires_at: string | null;
  charge: number | null;
  status: GcState;
  uses: (GiftUse & { who: string })[];
};

export const gcLink = (site: string, slug: string, code: string) => `${site}/${slug}/regalo/${gcFmt(code)}`;

/** Mensaje "Enviar" del panel (idéntico al de Luciana). */
export function gcMsgSend(
  g: { de: string; para: string; code: string; fmt: string; kind: string; svc: string; expires_at: string | null },
  site: string,
  slug: string,
  address?: string,
  biz?: string,
) {
  const thanks = biz ? `\n\n¡Gracias por elegir *${biz}*! ✨` : "";
  const first = String(g.de || "").split(" ")[0];
  const gift = g.kind === "servicio" && g.svc;
  if (g.fmt === "fisica")
    return [
      `¡Hola ${first}! 💜 Recibimos tu pago, ¡muchas gracias!`,
      `La gift card para ${g.para} ya está lista 🎁 Podés pasar a retirarla por el local: te la entregamos impresa en su sobre de regalo.`,
      "",
      `✨ *Cómo la usa ${g.para}:*`,
      `1️⃣ Entra a la página: ${site}/${slug}`,
      `2️⃣ Elige ${gift ? "su servicio, el día y el horario" : "el servicio que quiera, el día y el horario"}.`,
      `3️⃣ Al pagar, en «¿Tenés una gift card?» escribe el código *${gcFmt(g.code)}* y se descuenta solo.`,
      ...(g.expires_at ? [`📅 Vence el ${gcFD(g.expires_at)}.`] : []),
      "",
      "Cuando pases a retirarla te explicamos todo con detalle en el local 😊",
      ...(address ? [`📍 ${address}`] : []),
    ].join("\n") + thanks;
  return `¡Hola ${first}! 💜 La gift card para ${g.para} ya está activa 🎁\n\nReenviale este link para que la vea y reserve:\n${gcLink(site, slug, g.code)}\n\nCódigo: ${gcFmt(g.code)}${g.expires_at ? `\nVence el ${gcFD(g.expires_at)}.` : ""}${thanks}`;
}
