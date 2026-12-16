"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { drawTurno } from "@/components/lu-cards";
import { waLink } from "@/lib/whatsapp";
import { Soc } from "./icons";

export type CouponInfo = { code: string; label: string; until?: string | null; max?: number | null };

/** Mini tarjeta del cupón: mismo diseño que la tarjeta de turno (Luciana), a la mitad de tamaño (836 × 470),
 *  con el logo y el color de la tienda. Se descarga con un toque o se manda por WhatsApp. */
async function drawCoupon(c: CouponInfo, biz: string, logo: string | null | undefined, color: string) {
  const until = c.until ? `Válido hasta el ${c.until.split("-").reverse().join("/")}` : "Para tu próxima visita";
  const big = await drawTurno({ biz, logo, name: `${c.label} OFF`, service: `Código ${c.code}`, phrase: until, tag: `Cupón de descuento · ${biz}`.slice(0, 40), color });
  const W = 836,
    H = 470,
    out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const x = out.getContext("2d")!;
  x.imageSmoothingQuality = "high";
  x.drawImage(big, 0, 0, W, H);
  return out;
}

export function CouponCard({ coupon, biz, logo, color, storeUrl }: { coupon: CouponInfo; biz: string; logo?: string | null; color: string; storeUrl: string }) {
  const [open, setOpen] = useState(false);
  const [img, setImg] = useState("");
  const [phone, setPhone] = useState("");
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    if (!open || img) return;
    let off = false;
    drawCoupon(coupon, biz, logo, color).then((cv) => !off && setImg(cv.toDataURL("image/png")));
    return () => {
      off = true;
    };
  }, [open, img, coupon, biz, logo, color]);
  const until = coupon.until ? ` Vale hasta el ${coupon.until.split("-").reverse().join("/")}.` : "";
  const msg = `¡Hola! Te regalamos ${coupon.label} de descuento en ${biz} 🎁\n\nTu código: ${coupon.code}\n\nReservá o comprá acá: ${storeUrl}\nAl pagar, escribí el código en «¿Tenés un cupón?» y el descuento se aplica solo.${until}`;
  const file = `cupon-${coupon.code.toLowerCase()}.png`;
  const download = () => {
    if (!img) return;
    const a = document.createElement("a");
    a.href = img;
    a.download = file;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  const share = async () => {
    if (!img) return;
    const blob = await (await fetch(img)).blob();
    try {
      await navigator.share({ files: [new File([blob], file, { type: "image/png" })], text: msg });
    } catch {}
  };
  const digits = phone.replace(/\D/g, "");
  return (
    <>
      <button type="button" onClick={() => {
          try {
            setCanShare(!!navigator.canShare?.({ files: [new File([""], "c.png", { type: "image/png" })] }));
          } catch {}
          setOpen(true);
        }} className="rounded-full border border-[var(--gold-line)] px-3 py-1 text-[12.5px] font-semibold">
        🎟️ Tarjeta
      </button>
      {open && (
        <div className="fixed inset-0 z-[120] grid place-items-center overflow-y-auto bg-black/80 p-4" onClick={() => setOpen(false)}>
          <div className="card w-full max-w-md space-y-3 !rounded-2xl p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-2">
              <b className="text-lg">Tarjeta del cupón {coupon.code}</b>
              <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar" className="grid h-9 w-9 place-items-center rounded-full border border-[var(--line)]">
                ✕
              </button>
            </div>
            {img ? <img src={img} alt={`Cupón ${coupon.code}`} className="w-full rounded-xl" /> : <div className="grid aspect-[836/470] w-full place-items-center rounded-xl bg-black/40 text-sm text-[var(--soft)]">Armando la tarjeta…</div>}
            <button type="button" onClick={download} disabled={!img} className="btn btn-primary w-full">
              ⬇️ Descargar tarjeta
            </button>
            {canShare && (
              <button type="button" onClick={share} disabled={!img} className="btn btn-outline w-full">
                📤 Compartir la imagen (WhatsApp, Instagram…)
              </button>
            )}
            <div className="space-y-2 rounded-xl border border-[var(--line)] p-3">
              <b className="block text-sm">Mandarlo por WhatsApp</b>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                inputMode="tel"
                placeholder="WhatsApp del cliente (ej: 11 2345 6789)"
                className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]"
              />
              <a
                href={digits.length >= 8 ? waLink(digits, msg) : undefined}
                target="_blank"
                rel="noopener"
                aria-disabled={digits.length < 8}
                className={`btn w-full ${digits.length >= 8 ? "btn-primary" : "pointer-events-none opacity-50"}`}
              >
                <Soc k="wa" size={22} /> Enviar el cupón por WhatsApp
              </a>
              <p className="muted text-[12px] leading-snug">Se abre WhatsApp con el mensaje ya escrito (código, link de tu tienda y cómo usarlo). Si querés mandar también la imagen, descargala y adjuntala en el chat.</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
