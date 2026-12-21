"use client";

import { useRouter } from "next/navigation";
import { IconArrow, IconShare } from "@/components/icons";
import { gcFmt } from "@/lib/giftcard";
import { ShareKit, drawGift, pickHandle, storyFrom, type GiftDraw } from "@/components/turno-card";

export const gcKey = (slug: string) => `mats-gc-${slug}`;

/** «Reservar mi turno»: deja la gift card cargada para el checkout (como Luciana). */
export function GiftUseBtn({ slug, code, item }: { slug: string; code: string; item: string | null }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn btn-primary"
      onClick={() => {
        try {
          localStorage.setItem(gcKey(slug), code);
        } catch {}
        router.push(item ? `/${slug}/s/${item}` : `/${slug}#servicios`);
      }}
    >
      Reservar mi turno <IconArrow />
    </button>
  );
}

export function GiftShare({ name, code }: { name: string; code: string }) {
  return (
    <button
      type="button"
      className="btn btn-outline"
      onClick={() => {
        const u = location.href.split("?")[0];
        const t = `🎁 Tu gift card de ${name}:\n${u}`;
        if (navigator.share) navigator.share({ title: "Gift card", text: t }).catch(() => {});
        else window.open(`https://wa.me/?text=${encodeURIComponent(t)}`, "_blank");
      }}
    >
      <IconShare size={20} /> Compartir · {gcFmt(code)}
    </button>
  );
}

/** Compartir en historia y descargar la gift card (como Luciana): para compartir, monto y código ocultos. */
export function GiftKit({ g, socials }: { g: GiftDraw; socials: { ig?: string; fb?: string; tk?: string } }) {
  const d = { ...g, handle: pickHandle(socials) };
  return (
    <ShareKit
      preview={false}
      socials={socials}
      card={() => drawGift(d, true)}
      story={async () => storyFrom(d, await drawGift(d, true))}
      names={["Mi gift card.jpg", "Mi gift card historia.jpg", "Mi gift card.jpg"]}
      alt="Gift card"
      ratio="aspect-[1550/1014]"
      note="Para compartir, el monto y el código salen ocultos"
      full={{ label: "Descargar con monto y código", sub: "para usarla en el local", draw: () => drawGift(d, false), name: "Mi gift card - con codigo.jpg" }}
    />
  );
}
