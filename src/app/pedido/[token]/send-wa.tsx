"use client";

import { IconArrow, IconWhatsApp } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";

/** «Enviar comprobante por WhatsApp» (como Luciana): al tocarlo se avisa a la tienda que entró la reserva. */
export function SendWa({ token, href, label }: { token: string; href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="btn btn-primary"
      onClick={() => {
        try {
          window.dispatchEvent(new Event("mats-wa-sent"));
          createClient().rpc("order_wa", { p_token: token }).then(
            () => {},
            () => {},
          );
        } catch {}
      }}
    >
      <IconWhatsApp /> <span className="flex-1">{label}</span> <IconArrow />
    </a>
  );
}
