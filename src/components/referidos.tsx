"use client";

import { useState } from "react";

/**
 * Invitá a otro negocio: cuando contrata Esencial o un plan superior, a vos se te suma 1 mes gratis.
 * Con Academia o Studio Total, el invitado tiene que contratar ese mismo plan o uno superior (regla de abono_paid).
 */
export function Referidos({ slug, name, count, plan }: { slug: string; name: string; count: number; plan?: { key: string; label: string } }) {
  const high = plan && (plan.key === "academia" || plan.key === "total");
  const [ok, setOk] = useState(false);
  const link = `https://mats-multi.multimats.workers.dev/empezar?ref=${slug}`;
  const msg = `¡Hola! Yo uso Multi Mats para ${name}: mis clientes reservan y pagan la seña solas, online. Probalo gratis con mi link:\n${link}`;
  return (
    <div className="card space-y-2.5 p-3.5">
      <div className="flex items-center gap-3">
        <span className="text-3xl">🎁</span>
        <p className="text-[13.5px] leading-snug">
          <b className="block text-[15px]">Invitá y ganá 1 mes gratis</b>
          {high ? `Por cada negocio que se sume con tu link y contrate el plan ${plan.label} o uno superior, te regalamos un mes.` : "Por cada negocio que se sume con tu link y contrate el plan Esencial o uno superior, te regalamos un mes."}
          {count > 0 && (
            <span className="brand block font-semibold">
              Ya trajiste {count} {count === 1 ? "negocio" : "negocios"} 🙌
            </span>
          )}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener" className="btn btn-primary !h-9 !min-h-0 !py-0 whitespace-nowrap !text-[12.5px]">
          Mandar por WhatsApp
        </a>
        <button
          type="button"
          className="btn btn-outline !h-9 !min-h-0 !py-0 whitespace-nowrap !text-[12.5px]"
          onClick={async () => {
            await navigator.clipboard?.writeText(link).catch(() => {});
            setOk(true);
          }}
        >
          {ok ? "✓ Link copiado" : "Copiar mi link"}
        </button>
      </div>
    </div>
  );
}
