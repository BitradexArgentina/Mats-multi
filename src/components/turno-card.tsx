"use client";

// Tarjeta «Turno confirmado» (como en Luciana Moyano Studio): la clienta la ve en «Tu turno»,
// la comparte en su historia (formato 1080×1920, copiando el @ del negocio) o la descarga.
// Se dibuja en el celular con canvas con el diseño de Luciana (lu-cards.ts), con el logo, los textos y el color de cada tienda.
import { useEffect, useRef, useState } from "react";
import { drawGiftLu, drawStoryLu, drawTurno } from "./lu-cards";

export type CardData = {
  biz: string;
  logo?: string | null;
  name?: string | null;
  service: string;
  phrase: string;
  tag: string;
  handle?: string;
};

type Socials = { ig?: string; fb?: string; tk?: string };

export async function drawCard(d: CardData) {
  return drawTurno(d);
}

export type StoryBase = { biz: string; logo?: string | null; handle?: string };

export async function drawStory(d: CardData) {
  return storyFrom(d, await drawCard(d));
}

/** Historia 1080×1920: logo arriba, la tarjeta en el medio, el @ del negocio y marca de agua. */
/** Historia 1080×1920 con el diseño de Luciana: logo arriba, la tarjeta en el medio, el @ y marca de agua. */
export async function storyFrom(d: StoryBase, card: HTMLCanvasElement) {
  return drawStoryLu(d, card, card.width === 1550);
}

const blobOf = (c: HTMLCanvasElement) => new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.92));

function handleOf(k: "ig" | "fb" | "tk", v?: string) {
  const s = String(v || "")
    .trim()
    .replace(/^https?:\/\/(www\.|m\.)?(instagram|facebook|tiktok)\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "");
  return s ? (k === "fb" ? s : "@" + s) : "";
}
function urlOf(k: "ig" | "fb" | "tk", v?: string) {
  const s = String(v || "").trim();
  if (!s) return "";
  if (/^https?:\/\//.test(s)) return s;
  const u = s.replace(/^@/, "");
  return k === "ig" ? `https://www.instagram.com/${u}` : k === "fb" ? `https://www.facebook.com/${u}` : `https://www.tiktok.com/@${u}`;
}

const NETS: ["ig" | "fb" | "tk", string][] = [
  ["ig", "Instagram"],
  ["fb", "Facebook"],
  ["tk", "TikTok"],
];

function NetIcon({ k }: { k: "ig" | "fb" | "tk" }) {
  if (k === "ig")
    return (
      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.3" cy="6.7" r="1" fill="currentColor" />
      </svg>
    );
  if (k === "fb")
    return (
      <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor">
        <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor">
      <path d="M16.6 3c.3 2.2 1.6 3.7 3.9 3.9v3c-1.4.1-2.7-.3-3.9-1v6.3c0 3.2-2.4 5.8-5.7 5.8S5.2 18.5 5.2 15.3s2.6-5.7 5.9-5.6v3.1c-1.5-.3-2.8.9-2.8 2.5 0 1.4 1.1 2.6 2.6 2.6 1.6 0 2.6-1.1 2.6-2.9V3h3.1z" />
    </svg>
  );
}

export function TurnoCard({ data, socials }: { data: Omit<CardData, "handle">; socials: Socials }) {
  const handle = pickHandle(socials);
  const d: CardData = { ...data, handle };
  return (
    <ShareKit
      key={JSON.stringify(d)}
      socials={socials}
      card={() => drawCard(d)}
      story={async () => storyFrom(d, await drawCard(d))}
      names={["Turno confirmado.jpg", "Turno confirmado historia.jpg", "Mi turno.jpg"]}
      alt="Turno confirmado"
      ratio="aspect-[1672/941]"
    />
  );
}

export function pickHandle(socials: Socials) {
  if (socials.ig) return handleOf("ig", socials.ig);
  const t = NETS.find(([k]) => socials[k]);
  return t ? handleOf(t[0], socials[t[0]]) : "";
}

/** Vista previa + «Compartir en mi historia» + Descargar · Horizontal + etiquetanos/seguinos (como Luciana). */
export function ShareKit({
  socials,
  card,
  story,
  names,
  alt,
  ratio,
  note,
  full,
  preview = true,
}: {
  socials: Socials;
  card: () => Promise<HTMLCanvasElement>;
  story: () => Promise<HTMLCanvasElement>;
  names: [string, string, string];
  alt: string;
  ratio: string;
  note?: string;
  full?: { label: string; sub: string; draw: () => Promise<HTMLCanvasElement>; name: string };
  preview?: boolean;
}) {
  const tag = NETS.find(([k]) => socials[k]);
  const handle = socials.ig ? handleOf("ig", socials.ig) : tag ? handleOf(tag[0], socials[tag[0]]) : "";
  const [img, setImg] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const storyFile = useRef<File | null>(null);
  const fns = useRef({ card, story, file: names[2] });

  useEffect(() => {
    let alive = true;
    (async () => {
      if (preview) {
        const c = await fns.current.card();
        if (!alive) return;
        try {
          setImg(c.toDataURL("image/jpeg", 0.9));
        } catch {
          setImg(null);
        }
      }
      try {
        const s = await fns.current.story();
        storyFile.current = new File([await blobOf(s)], fns.current.file, { type: "image/jpeg" });
      } catch {}
    })();
    return () => {
      alive = false;
    };
  }, [preview]);

  const say = (m: string) => {
    setHint(m);
    setTimeout(() => setHint(null), 6000);
  };

  async function copy() {
    if (!handle) return false;
    try {
      await navigator.clipboard.writeText(handle);
      return true;
    } catch {
      return false;
    }
  }

  async function saveCanvas(c: HTMLCanvasElement, n: string, done = "Descargada") {
    const b = await blobOf(c);
    try {
      const f = new File([b], n, { type: "image/jpeg" });
      if (/iPhone|iPad/i.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f] });
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    const u = URL.createObjectURL(b);
    const a = document.createElement("a");
    a.href = u;
    a.download = n;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
    say(done);
  }

  async function share() {
    const ok = await copy();
    let f = storyFile.current;
    if (!f) {
      say("Preparando tu imagen…");
      f = new File([await blobOf(await story())], names[2], { type: "image/jpeg" });
      storyFile.current = f;
    }
    const msg = handle ? (ok ? `Copiamos ${handle}. En la historia tocá «Aa» o el sticker de mención y pegalo.` : `Etiquetanos como ${handle}.`) : "¡Gracias por compartir!";
    try {
      if (navigator.canShare?.({ files: [f] })) {
        say(msg);
        await navigator.share({ files: [f] });
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    await saveCanvas(await story(), names[1]);
    say(msg);
  }

  const follow = NETS.map(([k, n]) => [k, n, urlOf(k, socials[k])] as const).filter((x) => x[2]);

  return (
    <div className="space-y-3">
      {preview && (
        <div className="overflow-hidden rounded-2xl border border-[var(--gold-line)] bg-[#070605] shadow-[0_20px_40px_-20px_rgba(0,0,0,.9)]">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img} alt={alt} className={`block w-full ${ratio}`} />
          ) : (
            <div className={`grid place-items-center text-sm text-[var(--soft)] ${ratio}`}>Preparando tu tarjeta…</div>
          )}
        </div>
      )}
      <button type="button" onClick={share} className="btn btn-primary !min-h-[52px] !rounded-2xl">
        Compartir en mi historia
      </button>
      <div className="flex items-center justify-center gap-1.5 text-[13px] text-[var(--soft)]">
        <button type="button" onClick={async () => saveCanvas(await story(), names[1])} className="px-1.5 py-1 underline underline-offset-2">
          Descargar
        </button>
        <i className="not-italic opacity-60">·</i>
        <button type="button" onClick={async () => saveCanvas(await card(), names[0])} className="px-1.5 py-1 underline underline-offset-2">
          Horizontal
        </button>
      </div>
      {note && <p className="text-center text-[12.5px] text-[var(--soft)]">{note}</p>}
      {full && (
        <button
          type="button"
          onClick={async () => saveCanvas(await full.draw(), full.name, "Descargada con monto y código. Guardala, no la compartas.")}
          className="flex w-full flex-col items-center rounded-2xl border border-dashed border-[var(--gold-line)] px-4 py-2.5 text-[14px] font-semibold"
        >
          {full.label}
          <small className="text-[12px] font-normal text-[var(--soft)]">{full.sub}</small>
        </button>
      )}
      {(handle || follow.length > 0) && (
        <div className="space-y-2.5 rounded-2xl border border-[var(--gold-soft)] bg-[linear-gradient(135deg,rgba(212,170,85,.10),rgba(212,170,85,.03))] p-3">
          {handle && (
            <>
              <p className="text-center text-[13.5px]">Etiquetanos y participá por beneficios</p>
              <button
                type="button"
                onClick={async () => say((await copy()) ? `Copiamos ${handle}` : `Mantené apretado para copiar ${handle}`)}
                className="flex h-10 w-full items-center justify-between gap-2 rounded-full border border-dashed border-[var(--gold-line)] bg-black/30 pl-4 pr-1.5 text-[14px] font-semibold"
              >
                <b className="truncate">{handle}</b>
                <span className="rounded-full px-3 py-1 text-[12px] text-[#17130b] [background:var(--metal)]">Copiar</span>
              </button>
            </>
          )}
          {follow.length > 0 && (
            <div className="flex items-center justify-center gap-2">
              <small className="mr-1 text-[12px] text-[var(--soft)]">Seguinos</small>
              {follow.map(([k, n, u]) => (
                <a key={k} href={u} target="_blank" rel="noopener" aria-label={n} className="grid h-9 w-9 place-items-center rounded-full border border-[var(--gold-line)] text-[var(--pk)]">
                  <NetIcon k={k} />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
      {hint && (
        <p role="status" className="fixed inset-x-4 bottom-6 z-50 mx-auto max-w-sm rounded-2xl border border-[var(--gold-line)] bg-[#0d0b08] px-4 py-3 text-center text-[13.5px] shadow-xl">
          {hint}
        </p>
      )}
    </div>
  );
}

/* ---------- Gift card (mismo diseño que GiftCardView, en canvas para descargar) ---------- */
export type GiftDraw = { biz: string; logo?: string | null; para: string; de?: string; msg?: string; label: string; value: string; code: string; exp: string; handle?: string };

export async function drawGift(g: GiftDraw, hidden: boolean) {
  return drawGiftLu(g, hidden);
}
