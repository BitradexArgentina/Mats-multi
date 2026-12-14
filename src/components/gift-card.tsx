"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { formatPrice } from "@/lib/format";
import { gcFD, gcFmt } from "@/lib/giftcard";
import { drawGiftLu } from "./lu-cards";

export type GiftCardLook = {
  para?: string;
  de?: string;
  msg?: string;
  kind?: "monto" | "servicio";
  svc?: string;
  amount?: number | null;
  code?: string;
  expires_at?: string | null;
};

/**
 * Tarjeta de regalo con el MISMO diseño de Luciana Moyano Studio (moño, marco de luz, recuadro PARA,
 * dedicatoria, valor y código), con el logo y el color de cada tienda. Se dibuja en el navegador.
 */
export function GiftCardView({ g, logo, name, currency = "ARS", className = "" }: { g: GiftCardLook; logo?: string; name: string; currency?: string; className?: string }) {
  const gift = g.kind === "servicio" && g.svc;
  const nm = String(g.para || "Su nombre");
  const key = JSON.stringify([g, logo, name, currency]);
  const [src, setSrc] = useState<{ k: string; u: string } | null>(null);
  useEffect(() => {
    let off = false;
    const t = setTimeout(async () => {
      const c = await drawGiftLu(
        {
          biz: name,
          logo,
          para: g.para || "",
          de: g.de,
          msg: g.msg,
          label: gift ? "SERVICIO" : "MONTO",
          value: gift ? String(g.svc) : g.amount == null ? "$ ••••" : formatPrice(Number(g.amount) || 0, currency),
          code: g.code ? gcFmt(g.code) : "XX-XXXX-XXXX",
          exp: g.expires_at ? `Vence el ${gcFD(g.expires_at)}` : g.code ? "" : "El código se genera al confirmar",
        },
        false,
        0.7,
      );
      if (!off) setSrc({ k: key, u: c.toDataURL("image/webp", 0.9) });
    }, 60);
    return () => {
      off = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const u = src?.u;
  return (
    <div className={`gcl ${className}`} role="img" aria-label={`Gift card para ${nm}`}>
      {u ? <img src={u} alt="" /> : <span className="gcl-wait" />}
    </div>
  );
}

/** Descarga la gift card completa (con monto y código) como imagen, en un solo clic. */
export async function downloadGift(g: GiftCardLook, logo: string | undefined, name: string, currency = "ARS") {
  const gift = g.kind === "servicio" && g.svc;
  const c = await drawGiftLu(
    {
      biz: name,
      logo,
      para: g.para || "",
      de: g.de,
      msg: g.msg,
      label: gift ? "SERVICIO" : "MONTO",
      value: gift ? String(g.svc) : formatPrice(Number(g.amount) || 0, currency),
      code: g.code ? gcFmt(g.code) : "",
      exp: g.expires_at ? `Vence el ${gcFD(g.expires_at)}` : "",
    },
    false,
  );
  const a = document.createElement("a");
  a.href = c.toDataURL("image/jpeg", 0.92);
  a.download = `Gift card ${g.para || ""} ${g.code ? gcFmt(g.code) : ""}`.replace(/[\\/:*?"<>|]/g, "").trim() + ".jpg";
  document.body.appendChild(a);
  a.click();
  a.remove();
}
