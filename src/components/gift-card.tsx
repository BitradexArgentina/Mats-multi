/* eslint-disable @next/next/no-img-element */
import { formatPrice } from "@/lib/format";
import { gcFD, gcFmt } from "@/lib/giftcard";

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

const fit = (t: string, w: number, cap: number, k: number) => Math.min(cap, w / (k * Math.max(1, t.length))).toFixed(2);

/**
 * Tarjeta de regalo: mismo diseño que la de Luciana (logo arriba, «GIFT CARD», caja PARA,
 * dedicatoria a la derecha, valor abajo a la izquierda y código con vencimiento abajo a la derecha),
 * en el estilo negro y oro de Multi Mats con el logo de cada tienda.
 */
export function GiftCardView({ g, logo, name, currency = "ARS", className = "" }: { g: GiftCardLook; logo?: string; name: string; currency?: string; className?: string }) {
  const gift = g.kind === "servicio" && g.svc;
  const nm = String(g.para || "Su nombre");
  const val = gift ? String(g.svc) : g.amount == null ? "$ ••••" : formatPrice(Number(g.amount) || 0, currency);
  const vs = gift ? (val.length > 18 ? fit(val, 56, 3, 0.55) : fit(val, 29, 3.4, 0.55)) : fit(val, 30, 5.6, 0.62);
  return (
    <div className={`gcv ${className}`} role="img" aria-label={`Gift card para ${nm}`}>
      <div className="gcv-in">
        <div className="gcv-top">
          {logo ? <img src={logo} alt="" className="gcv-logo logo-blend" /> : <b className="gcv-name">{name}</b>}
          <span className="gcv-pill">GIFT CARD</span>
        </div>
        <div className="gcv-para">
          <small>PARA</small>
          <span style={{ fontSize: `${fit(nm, 34, 6.4, 0.42)}cqw` }}>{nm}</span>
          <i>♡</i>
        </div>
        {(g.msg || g.de) && (
          <div className="gcv-msg">
            {g.msg && <p>“{g.msg}”</p>}
            {g.de && (
              <b>
                {g.msg ? "" : "De "}
                {g.de}
              </b>
            )}
          </div>
        )}
        <div className="gcv-val">
          <small>{gift ? "SERVICIO" : "MONTO"}</small>
          <b style={{ fontSize: `${vs}cqw` }}>{val}</b>
        </div>
        <div className="gcv-code">
          <b>{g.code ? gcFmt(g.code) : "XX-XXXX-XXXX"}</b>
          <small>{g.expires_at ? `Vence el ${gcFD(g.expires_at)}` : "Válida al activarse"}</small>
        </div>
      </div>
    </div>
  );
}
