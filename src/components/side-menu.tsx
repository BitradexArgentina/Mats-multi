"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "@/components/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FRASES_CLIENTES } from "@/lib/frases";

export type MenuItem = { icon: React.ReactNode; label: string; href: string; external?: boolean };
export type MenuSection = { title: string; items: MenuItem[]; group?: { icon: React.ReactNode; open?: boolean }; plain?: boolean };

const Arrow = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 6l6 6-6 6" />
  </svg>
);

/** Frase motivacional que cambia sola cada 8 s (como la «frase del día» de Luciana). */
function Frase({ list }: { list: string[] }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * list.length));
  const [out, setOut] = useState(false);
  const next = () => {
    setOut(true);
    setTimeout(() => {
      setI((x) => (x + 1 + Math.floor(Math.random() * 4)) % list.length);
      setOut(false);
    }, 380);
  };
  useEffect(() => {
    const t = setInterval(next, 8000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="mnx-q">
      <span className="mnx-qi">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 7H6a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h2.5c0 2-1 3-3 3.5M20 7h-4a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h2.5c0 2-1 3-3 3.5" />
        </svg>
      </span>
      <div className="mnx-qb">
        <small>FRASE DEL DÍA</small>
        <p className={out ? "out" : ""}>{list[i]}</p>
      </div>
      <button type="button" className="mnx-qr" aria-label="Otra frase" onClick={next}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 11a8 8 0 0 0-14.5-4.2L3 9.5M3 4v5.5h5.5M4 13a8 8 0 0 0 14.5 4.2L21 14.5M21 20v-5.5h-5.5" />
        </svg>
      </button>
    </div>
  );
}

function Row({ it, onGo }: { it: MenuItem; onGo: () => void }) {
  const inner = (
    <>
      <span className="mnx-ic">{it.icon}</span>
      <span className="mnx-l">{it.label}</span>
      <i className="mnx-ar">
        <Arrow />
      </i>
    </>
  );
  return it.external ? (
    <a className="mnx-i" href={it.href} target="_blank" rel="noopener" onClick={onGo}>
      {inner}
    </a>
  ) : (
    <Link className="mnx-i" href={it.href} onClick={onGo}>
      {inner}
    </Link>
  );
}

/**
 * Menú ☰ unificado de Multi Mats: logo y bajada arriba, secciones con títulos, grupos desplegables
 * y al pie la frase del día con el logo de la tienda. Mismo diseño que el menú de Luciana Moyano Studio.
 */
export function SideMenu({
  logo,
  name,
  tag,
  sections,
  frases = FRASES_CLIENTES,
  buttonClass = "",
}: {
  logo?: string;
  name: string;
  tag?: string;
  sections: MenuSection[];
  frases?: string[];
  buttonClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const [vars, setVars] = useState<React.CSSProperties>({});
  const btn = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);
  // El menú se abre sobre toda la pantalla: lleva consigo el color y las letras de la tienda.
  const show = () => {
    if (btn.current) {
      const cs = getComputedStyle(btn.current);
      const v: Record<string, string> = {};
      for (const k of ["--pk", "--font-head", "--font-body", "--font-display"]) {
        const x = cs.getPropertyValue(k).trim();
        if (x) v[k] = x;
      }
      setVars(v as React.CSSProperties);
    }
    setOpen(true);
  };
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", k);
    const o = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", k);
      document.body.style.overflow = o;
    };
  }, [open]);
  const head = logo ? <img src={logo} alt={name} /> : <b className="font-display">{name}</b>;
  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={show}
        aria-label="Abrir menú"
        aria-expanded={open}
        className={`grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl border border-[var(--gold-line)] bg-[#0c0b09] text-[var(--pk)] ${buttonClass}`}
      >
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
      {open &&
        createPortal(
          <div className="mnx-ov" style={vars} role="dialog" aria-modal="true" aria-label="Menú">
            <button type="button" aria-label="Cerrar menú" className="mnx-bg" onClick={close} />
            <nav className="mnx">
              <button type="button" className="mnx-x" aria-label="Cerrar menú" onClick={close}>
                ✕
              </button>
              <div className="mnx-h">
                {head}
                {tag && <div className="mnx-tag">{tag}</div>}
              </div>
              {sections
                .filter((s) => s.items.length)
                .map((s) =>
                  s.group ? (
                    <details key={s.title} className="mnx-g" open={s.group.open}>
                      <summary>
                        <span className="mnx-ic">{s.group.icon}</span>
                        <span className="mnx-l">{s.title}</span>
                        <i className="mnx-ch">▾</i>
                      </summary>
                      <div className="mnx-gb">
                        {s.items.map((it) =>
                          s.plain ? (
                            <Link key={it.href} className="mnx-c" href={it.href} onClick={close}>
                              <i className="mnx-dot" />
                              {it.label}
                            </Link>
                          ) : (
                            <Row key={it.href + it.label} it={it} onGo={close} />
                          ),
                        )}
                      </div>
                    </details>
                  ) : (
                    <div key={s.title}>
                      <div className="mnx-s">{s.title}</div>
                      {s.items.map((it) => (
                        <Row key={it.href + it.label} it={it} onGo={close} />
                      ))}
                    </div>
                  ),
                )}
              <div className="mnx-ft">
                <Frase list={frases} />
                <div className="mnx-lg">{logo ? <img src={logo} alt="" aria-hidden="true" /> : <b className="font-display">{name}</b>}</div>
              </div>
            </nav>
          </div>,
          document.body,
        )}
    </>
  );
}
