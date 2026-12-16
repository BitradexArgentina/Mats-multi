"use client";

import { useSyncExternalStore, useState } from "react";

const noop = () => () => {};

/** Promo emergente de la tienda: aparece una vez por visita y se cierra con la X o tocando afuera. */
export function PromoPopup({ id, title, text, img, cta, href = "#servicios" }: { id: string; title: string; text: string; img?: string; cta?: string; href?: string }) {
  const seen = useSyncExternalStore(
    noop,
    () => sessionStorage.getItem(`promo:${id}`) === "1",
    () => true,
  );
  const [closed, setClosed] = useState(false);
  if (seen || closed) return null;
  const close = () => {
    sessionStorage.setItem(`promo:${id}`, "1");
    setClosed(true);
  };
  return (
    <div className="fixed inset-0 z-[120] grid place-items-center bg-black/70 p-5" onClick={close}>
      <div className="card relative w-full max-w-sm overflow-hidden !rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={close} aria-label="Cerrar" className="absolute right-2 top-2 z-10 grid h-9 w-9 place-items-center rounded-full bg-black/60 text-lg">
          ×
        </button>
        {img && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" className="aspect-[4/3] w-full object-cover" />
        )}
        <div className="space-y-2 p-5 text-center">
          {title && <b className="font-display block text-[26px] leading-tight text-[var(--pk)]">{title}</b>}
          {text && <p className="text-[15px] leading-relaxed text-[var(--soft)]">{text}</p>}
          <a
            href={href}
            onClick={close}
            {...(/^https?:/.test(href) ? { target: "_blank", rel: "noopener" } : {})}
            className="btn btn-primary mt-2"
          >
            {cta || "Ver servicios"}
          </a>
        </div>
      </div>
    </div>
  );
}
