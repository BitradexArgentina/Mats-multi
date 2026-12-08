/**
 * Composición visual para servicios sin foto: fondo negro satinado, ondas de oro metálico
 * y un motivo dibujado del rubro (pestañas, cejas, uñas, sérum, etc.). No usa letras ni íconos genéricos.
 * Si el servicio tiene foto real, se usa la foto y solo se suma la onda dorada (ver PhotoWaves).
 */

type Motif = "lashes" | "brows" | "nails" | "serum" | "hair" | "spa" | "lips" | "skin";

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function motifFor(name: string, category = ""): Motif {
  const s = norm(`${category} ${name}`);
  const n = norm(name);
  // El nombre manda sobre la categoría (un "Sérum para pestañas" es un frasco, no pestañas).
  if (/serum|aceite|crema|locion|frasco|gotero|ampolla/.test(n)) return "serum";
  if (/esmalt|\bunas?\b|manicur|pedicur|kapping|gel|acril|nail/.test(n)) return "nails";
  if (/ceja|brow|laminad|henna|microblad/.test(n)) return "brows";
  if (/pestan|lash|lifting/.test(n)) return "lashes";
  if (/pestan|lash/.test(s) || /extension/.test(n)) return "lashes";
  if (/ceja|brow/.test(s)) return "brows";
  if (/esmalt|unas|nail/.test(s)) return "nails";
  if (/labio|lip|maquill|makeup/.test(n)) return "lips";
  if (/corte|pelo|cabell|peluq|alisad|keratin|tintur|mechas|brushing|peinad/.test(n)) return "hair";
  if (/masaj|spa|piedra|relaj|drenaj/.test(n)) return "spa";
  if (/producto/.test(s)) return "serum";
    if (/maquill|labio/.test(s)) return "lips";
  if (/pelo|peluq|cabell/.test(s)) return "hair";
  if (/masaj|spa/.test(s)) return "spa";
  return "skin";
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n: number) => Math.round(n * 10) / 10;

/** Cinta de onda (dos curvas senoidales cerradas) para el relleno metálico. */
function ribbon(base: number, amp: number, k: number, ph: number, thick: number, w = 400) {
  const top: string[] = [];
  const bot: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const x = (w / 40) * i;
    const y = base + amp * Math.sin((x / w) * Math.PI * k + ph);
    const t = thick * (0.35 + 0.65 * Math.sin((i / 40) * Math.PI));
    top.push(`${f(x)} ${f(y)}`);
    bot.unshift(`${f(x)} ${f(y + t)}`);
  }
  return `M${top.join(" L")} L${bot.join(" L")} Z`;
}
function wave(base: number, amp: number, k: number, ph: number, w = 400) {
  const pts: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const x = (w / 40) * i;
    pts.push(`${f(x)} ${f(base + amp * Math.sin((x / w) * Math.PI * k + ph))}`);
  }
  return `M${pts.join(" L")}`;
}

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={`${id}bg`} cx="52%" cy="40%" r="78%">
        <stop offset="0" stopColor="#2b1f0e" />
        <stop offset=".42" stopColor="#120c06" />
        <stop offset="1" stopColor="#040404" />
      </radialGradient>
      <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff0c2" />
        <stop offset=".25" stopColor="#e6c06e" />
        <stop offset=".52" stopColor="#a87a2c" />
        <stop offset=".76" stopColor="#f3d68e" />
        <stop offset="1" stopColor="#7d5519" />
      </linearGradient>
      <linearGradient id={`${id}gh`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#6e4a16" stopOpacity=".2" />
        <stop offset=".3" stopColor="#d9ae5a" />
        <stop offset=".55" stopColor="#fff2c8" />
        <stop offset=".8" stopColor="#c08f3a" />
        <stop offset="1" stopColor="#5a3c12" stopOpacity=".3" />
      </linearGradient>
      <linearGradient id={`${id}rib`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f6dc98" />
        <stop offset=".35" stopColor="#b88a36" />
        <stop offset=".7" stopColor="#5b3d12" />
        <stop offset="1" stopColor="#1a1107" />
      </linearGradient>
      <linearGradient id={`${id}glass`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#1b140b" />
        <stop offset=".22" stopColor="#3a2b16" />
        <stop offset=".5" stopColor="#0d0a06" />
        <stop offset="1" stopColor="#24190c" />
      </linearGradient>
      <radialGradient id={`${id}fl`} cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor="#fff1c6" stopOpacity=".75" />
        <stop offset=".25" stopColor="#e8bf6a" stopOpacity=".28" />
        <stop offset="1" stopColor="#e8bf6a" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}key`} cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor="#f0c878" stopOpacity=".34" />
        <stop offset=".45" stopColor="#c9963f" stopOpacity=".1" />
        <stop offset="1" stopColor="#c9963f" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}pool`} cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor="#ffe3a3" stopOpacity=".45" />
        <stop offset=".5" stopColor="#d8a650" stopOpacity=".12" />
        <stop offset="1" stopColor="#d8a650" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}pearl`} cx="38%" cy="32%" r="70%">
        <stop offset="0" stopColor="#fff6d8" />
        <stop offset=".3" stopColor="#e7c374" />
        <stop offset=".75" stopColor="#8f6420" />
        <stop offset="1" stopColor="#3b270b" />
      </radialGradient>
    </defs>
  );
}

function Waves({ id, seed, light = false }: { id: string; seed: number; light?: boolean }) {
  const r = rng(seed);
  const ph = r() * Math.PI * 2;
  const ph2 = r() * Math.PI * 2;
  const k1 = 1.6 + r() * 1.1, k2 = 1.3 + r() * 0.9;
  const a1 = 11 + r() * 9, a2 = 8 + r() * 7;
  const b1 = 240 + r() * 12, b2 = 254 + r() * 8;
  const left = r() < 0.5;
  const sw = (x0: number, y1: number) => (left ? `M${400 - x0} -4 C ${400 - x0 - 30} ${y1 * 0.7}, ${30} ${y1}, -4 ${y1}` : `M${x0} -4 C ${x0 + 30} ${y1 * 0.7}, ${370} ${y1}, 404 ${y1}`);
  return (
    <g>
      {!light && <path d={ribbon(b1, a1, k1, ph, 30 + r() * 10)} fill={`url(#${id}rib)`} opacity=".5" />}
      <path d={ribbon(b2, a2, k2, ph2, 13 + r() * 6)} fill={`url(#${id}g)`} opacity={light ? 0.5 : 0.82} />
      <path d={wave(b1 + 8, a1 * 0.9, k1, ph + 0.4)} fill="none" stroke={`url(#${id}gh)`} strokeWidth="1.3" opacity=".85" />
      <path d={wave(b2 + 20, a2, k2, ph2 + 1)} fill="none" stroke={`url(#${id}gh)`} strokeWidth=".8" opacity=".5" />
      {!light && r() < 0.7 && (
        <>
          <path d={sw(300 + r() * 30, 50 + r() * 16)} fill="none" stroke={`url(#${id}gh)`} strokeWidth="1" opacity=".55" />
          <path d={sw(336, 30 + r() * 8)} fill="none" stroke={`url(#${id}gh)`} strokeWidth=".6" opacity=".35" />
        </>
      )}
    </g>
  );
}

function Lashes({ id, seed }: { id: string; seed: number }) {
  const r = rng(seed);
  const P0 = [112, 132], C = [200, 186], P1 = [292, 126];
  const n = 24 + Math.floor(r() * 6);
  const lashes: string[] = [];
  for (let i = 0; i < n; i++) {
    const t = 0.04 + (0.94 * i) / (n - 1);
    const x = (1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * C[0] + t * t * P1[0];
    const y = (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * C[1] + t * t * P1[1];
    let tx = 2 * (1 - t) * (C[0] - P0[0]) + 2 * t * (P1[0] - C[0]);
    let ty = 2 * (1 - t) * (C[1] - P0[1]) + 2 * t * (P1[1] - C[1]);
    const m = Math.hypot(tx, ty);
    tx /= m; ty /= m;
    let nx = -ty, ny = tx;
    if (ny < 0) { nx = -nx; ny = -ny; }
    const L = (16 + 30 * t ** 1.3) * (0.85 + r() * 0.3);
    const ex = x + nx * L + tx * L * 0.55, ey = y + ny * L * 0.8 + tx * 2;
    const cx = x + nx * L * 0.75, cy = y + ny * L * 0.75;
    lashes.push(`M${f(x)} ${f(y)} Q${f(cx)} ${f(cy)} ${f(ex)} ${f(ey)}`);
  }
  return (
    <g strokeLinecap="round" fill="none">
      <path d={`M${P0} Q${C} ${P1}`} stroke={`url(#${id}g)`} strokeWidth="3.6" />
      <path d={`M${P0[0] + 6} ${P0[1] - 3} Q200 150 ${P1[0] - 6} ${P1[1] - 6}`} stroke={`url(#${id}gh)`} strokeWidth="1" opacity=".55" />
      {lashes.map((d, i) => (
        <path key={i} d={d} stroke={`url(#${id}g)`} strokeWidth={1.25 + (i % 3) * 0.25} />
      ))}
    </g>
  );
}

function Brows({ id, seed }: { id: string; seed: number }) {
  const r = rng(seed);
  const hairs: string[] = [];
  const n = 70;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    // arco inferior de la ceja (cuadrática), con el pico hacia el 70%
    const P0 = [104, 168], C = [226, 96], P1 = [300, 150];
    const x = (1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * C[0] + t * t * P1[0];
    const y = (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * C[1] + t * t * P1[1] + 6;
    const thick = t < 0.12 ? 18 + t * 30 : 22 * (1 - t) ** 0.8 + 3;
    const ang = (t < 0.15 ? -68 + t * 60 : -40 + t * 25 + (r() - 0.5) * 14) * (Math.PI / 180);
    const L = thick * (0.8 + r() * 0.45);
    const ex = x + Math.cos(ang) * L, ey = y + Math.sin(ang) * L;
    hairs.push(`M${f(x)} ${f(y)} Q${f(x + Math.cos(ang) * L * 0.5 + 2)} ${f(y + Math.sin(ang) * L * 0.5)} ${f(ex)} ${f(ey)}`);
  }
  return (
    <g strokeLinecap="round" fill="none">
      <path d="M104 172 Q150 140 226 104 Q270 96 302 150 Q262 124 226 124 Q168 136 108 182 Z" fill={`url(#${id}rib)`} opacity=".45" />
      {hairs.map((d, i) => (
        <path key={i} d={d} stroke={`url(#${id}g)`} strokeWidth={1.4 + (i % 4) * 0.3} opacity={0.75 + (i % 3) * 0.12} />
      ))}
      <path d="M128 214 Q200 236 276 206" stroke={`url(#${id}gh)`} strokeWidth="1" opacity=".45" />
    </g>
  );
}

function Nails({ id }: { id: string }) {
  return (
    <g>
      <rect x="178" y="56" width="44" height="72" rx="7" fill={`url(#${id}g)`} />
      <path d="M186 62 V120" stroke="#fff5d6" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" />
      <rect x="184" y="126" width="32" height="14" rx="2" fill="#7b5418" />
      <path d="M156 152 Q156 140 170 140 H230 Q244 140 244 152 V206 Q244 222 228 222 H172 Q156 222 156 206 Z" fill={`url(#${id}glass)`} stroke={`url(#${id}g)`} strokeWidth="2" />
      <path d="M160 180 Q200 172 240 180 V206 Q240 218 228 218 H172 Q160 218 160 206 Z" fill={`url(#${id}rib)`} opacity=".85" />
      <path d="M166 150 V196" stroke="#fff1c8" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
      {/* pincelada */}
      <path d="M78 214 C 104 190, 132 196, 146 182" stroke={`url(#${id}g)`} strokeWidth="7" strokeLinecap="round" fill="none" opacity=".9" />
      <path d="M268 120 q-10 16 0 22 q10 -6 0 -22z" fill={`url(#${id}g)`} />
    </g>
  );
}

function Serum({ id }: { id: string }) {
  return (
    <g>
      <path d="M186 44 Q186 28 200 28 Q214 28 214 44 V96 H186 Z" fill={`url(#${id}g)`} />
      <path d="M192 36 V90" stroke="#fff4d2" strokeOpacity=".5" strokeWidth="2" strokeLinecap="round" />
      <rect x="178" y="96" width="44" height="26" rx="4" fill={`url(#${id}g)`} />
      <path d="M180 110 H220" stroke="#4d3410" strokeWidth="1" opacity=".6" />
      <path d="M164 136 Q164 122 178 122 H222 Q236 122 236 136 V210 Q236 226 220 226 H180 Q164 226 164 210 Z" fill={`url(#${id}glass)`} stroke={`url(#${id}g)`} strokeWidth="2" />
      <path d="M168 168 Q200 160 232 168 V210 Q232 222 220 222 H180 Q168 222 168 210 Z" fill={`url(#${id}rib)`} opacity=".8" />
      <path d="M197 122 V196 Q200 204 203 196 V122" fill="#e8c574" opacity=".35" />
      <path d="M174 132 V200" stroke="#fff1c8" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
      <rect x="180" y="146" width="40" height="14" rx="2" fill="none" stroke={`url(#${id}gh)`} strokeWidth=".8" opacity=".7" />
      <path d="M272 96 q-12 20 0 28 q12 -8 0 -28z" fill={`url(#${id}g)`} />
      <circle cx="268" cy="114" r="2" fill="#fff6dc" opacity=".8" />
    </g>
  );
}

function Hair({ id, seed }: { id: string; seed: number }) {
  const r = rng(seed);
  const lines = [];
  for (let i = 0; i < 14; i++) {
    const o = i * 7 + r() * 3;
    lines.push(`M${110 + o * 0.3} ${40 + o} C ${170 + o} ${70 + o}, ${150 + o * 0.4} ${150 + o}, ${230 + o * 0.6} ${150 + o * 0.7} S ${300} ${190 + o * 0.4}, ${310 - o * 0.2} ${226 + o * 0.2}`);
  }
  return (
    <g fill="none" strokeLinecap="round">
      {lines.map((d, i) => (
        <path key={i} d={d} stroke={`url(#${id}g)`} strokeWidth={i % 3 === 0 ? 2.2 : 1.2} opacity={0.6 + (i % 4) * 0.1} />
      ))}
    </g>
  );
}

function Spa({ id }: { id: string }) {
  return (
    <g>
      <ellipse cx="200" cy="208" rx="74" ry="20" fill={`url(#${id}g)`} />
      <ellipse cx="200" cy="176" rx="58" ry="17" fill={`url(#${id}pearl)`} />
      <ellipse cx="200" cy="148" rx="42" ry="14" fill={`url(#${id}g)`} />
      <ellipse cx="200" cy="124" rx="28" ry="11" fill={`url(#${id}pearl)`} />
      <path d="M232 92 q-22 -30 2 -54 q22 28 -2 54z" fill={`url(#${id}g)`} opacity=".9" />
      <path d="M233 88 Q232 64 234 44" stroke="#4f3510" strokeWidth="1" fill="none" />
    </g>
  );
}

function Lips({ id }: { id: string }) {
  return (
    <g>
      <rect x="170" y="150" width="60" height="76" rx="5" fill={`url(#${id}glass)`} stroke={`url(#${id}g)`} strokeWidth="2" />
      <rect x="174" y="118" width="52" height="34" rx="3" fill={`url(#${id}g)`} />
      <path d="M182 118 V70 L218 52 V118 Z" fill={`url(#${id}rib)`} />
      <path d="M186 114 V74" stroke="#fff1c8" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round" />
      <path d="M180 124 V146" stroke="#fff4d2" strokeOpacity=".5" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

function Skin({ id }: { id: string }) {
  return (
    <g>
      <circle cx="200" cy="138" r="46" fill={`url(#${id}pearl)`} />
      <ellipse cx="184" cy="120" rx="12" ry="7" fill="#fff8e2" opacity=".55" />
      <path d="M118 176 C 160 120, 250 214, 292 128" fill="none" stroke={`url(#${id}gh)`} strokeWidth="2" />
      <path d="M112 196 C 168 140, 244 230, 300 150" fill="none" stroke={`url(#${id}gh)`} strokeWidth="1" opacity=".6" />
    </g>
  );
}

const MOTIF_T: Record<Motif, string> = {
  lashes: "translate(200 150) scale(1.32) translate(-200 -156)",
  brows: "translate(200 146) scale(1.3) translate(-200 -150)",
  nails: "translate(200 140) scale(1.12) translate(-200 -140)",
  serum: "translate(200 136) scale(1.1) translate(-200 -128)",
  hair: "translate(0 -6)",
  spa: "translate(0 -6)",
  lips: "translate(200 140) scale(1.1) translate(-200 -140)",
  skin: "translate(0 -4)",
};

export function ServiceArt({
  name,
  category = "",
  seed,
  className = "",
  compact = false,
}: {
  name: string;
  category?: string;
  seed?: string;
  className?: string;
  /** Miniatura (carrito/resumen): acerca la cámara al motivo. */
  compact?: boolean;
}) {
  const motif = motifFor(name, category);
  const h = hash(`${seed ?? ""}${name}`);
  const id = `sa${h.toString(36)}`;
  const r = rng(h);
  // Luz principal desde un costado distinto en cada servicio, más luz de fondo detrás del motivo.
  const key = { x: r() < 0.5 ? 40 + r() * 90 : 270 + r() * 90, y: 10 + r() * 50, rx: 170 + r() * 60 };
  const dust = Array.from({ length: 5 + Math.floor(r() * 5) }, () => ({ x: 30 + r() * 340, y: 18 + r() * 170, r: 0.5 + r() * 0.9, o: 0.15 + r() * 0.4 }));
  return (
    <svg viewBox={compact ? "70 30 260 250" : "0 0 400 300"} preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label={name}>
      <Defs id={id} />
      <rect width="400" height="300" fill={`url(#${id}bg)`} />
      <ellipse cx={key.x} cy={key.y} rx={key.rx} ry={key.rx * 0.62} fill={`url(#${id}key)`} />
      <ellipse cx="200" cy="140" rx="150" ry="96" fill={`url(#${id}key)`} opacity=".7" />
      <Waves id={id} seed={h + 3} />
      <ellipse cx="200" cy="232" rx="110" ry="16" fill={`url(#${id}pool)`} />
      <g transform={MOTIF_T[motif]}>
        {motif === "lashes" && <Lashes id={id} seed={h + 7} />}
        {motif === "brows" && <Brows id={id} seed={h + 7} />}
        {motif === "nails" && <Nails id={id} />}
        {motif === "serum" && <Serum id={id} />}
        {motif === "hair" && <Hair id={id} seed={h + 7} />}
        {motif === "spa" && <Spa id={id} />}
        {motif === "lips" && <Lips id={id} />}
        {motif === "skin" && <Skin id={id} />}
      </g>
      {dust.map((d, i) => (
        <circle key={i} cx={f(d.x)} cy={f(d.y)} r={f(d.r)} fill="#ffe8b0" opacity={f(d.o)} />
      ))}
    </svg>
  );
}

/** Onda dorada sobre una foto real (la foto se conserva). */
export function PhotoWaves({ seed = "", className = "" }: { seed?: string; className?: string }) {
  const h = hash(`pw${seed}`);
  const id = `pw${h.toString(36)}`;
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="none" className={`pointer-events-none ${className}`} aria-hidden>
      <Defs id={id} />
      <Waves id={id} seed={h + 3} light />
    </svg>
  );
}
