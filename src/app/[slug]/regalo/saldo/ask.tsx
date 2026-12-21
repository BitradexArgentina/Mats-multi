"use client";

import Link from "@/components/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconArrow } from "@/components/icons";
import { gcFmt } from "@/lib/giftcard";
import { createClient } from "@/lib/supabase/client";

export function BalanceAsk({ slug, prefix }: { slug: string; prefix: string }) {
  const router = useRouter();
  const [v, setV] = useState("");
  const [e, setE] = useState("");
  const fmt = (raw: string) => {
    let x = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (x.length > 8 && x.startsWith(prefix)) x = x.slice(prefix.length);
    x = x.slice(0, 8);
    return x.slice(0, 4) + (x.length > 4 ? `-${x.slice(4)}` : "");
  };
  async function go() {
    const c = `${prefix}${v.replace(/-/g, "")}`;
    if (!/^[A-Z]{2}[A-Z0-9]{8}$/.test(c)) return setE(`Revisá el código: son 8 letras y números, como ${prefix}-AB12-CD34.`);
    setE("Buscando…");
    const { data } = await createClient().rpc("gc_view", { p_slug: slug, p_code: c });
    if (!data) return setE("No encontramos una gift card con ese código. Revisalo y probá de nuevo.");
    router.push(`/${slug}/regalo/${gcFmt(c)}`);
  }
  return (
    <section className="space-y-4 py-6">
      <h1 className="title-grad text-[28px] leading-tight">🔎 Consultá tu gift card</h1>
      <p className="text-[14.5px] text-[var(--soft)]">Escribí el código que figura en tu gift card y mirá cuánto saldo te queda y todos sus movimientos.</p>
      <label className="field !text-lg">
        <b className="font-mono tracking-wider text-[var(--pk)]">{prefix}-</b>
        <input
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={14}
          placeholder="XXXX-XXXX"
          value={v}
          onChange={(x) => {
            setV(fmt(x.target.value));
            setE("");
          }}
          onKeyDown={(x) => x.key === "Enter" && go()}
          className="font-mono tracking-wider"
        />
      </label>
      {e && <p className="text-sm text-[var(--soft)]">{e}</p>}
      <button type="button" onClick={go} className="btn btn-primary">
        Consultar <IconArrow size={20} />
      </button>
      <Link href={`/${slug}`} className="btn btn-outline">
        Cerrar
      </Link>
    </section>
  );
}
