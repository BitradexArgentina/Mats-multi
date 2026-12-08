// Extras del inicio del panel: frase del día, música y soporte de Mats (cada uno con su interruptor).
import { waLink } from "@/lib/whatsapp";

const FRASES = [
  "Cada clienta que sale feliz es tu mejor publicidad.",
  "Lo que hacés con amor se nota en cada detalle.",
  "Tu talento merece una agenda llena.",
  "Los grandes negocios empiezan con pequeños pasos constantes.",
  "Hoy es un gran día para superarte.",
  "La constancia vale más que la perfección.",
  "Cuidar a otras también es cuidar tu sueño.",
  "Tu trabajo transforma cómo se sienten las personas.",
  "Cobrar lo que valés también es profesionalismo.",
  "Un turno a la vez, se construye un imperio.",
  "Las mejores reseñas nacen de la atención personalizada.",
  "Invertí en vos: tu técnica es tu capital.",
  "La puntualidad es una forma de respeto.",
  "Sonreí: estás haciendo lo que te gusta.",
  "Celebrá cada logro, por chico que parezca.",
  "Tu energía es parte del servicio.",
  "Organizarte hoy es tener tiempo mañana.",
  "Lo simple, bien hecho, enamora.",
  "Confiá en tu proceso.",
  "Tus clientas vuelven por cómo las hacés sentir.",
  "Un día malo no es una mala semana.",
  "Aprendé algo nuevo este mes.",
  "Tu marca sos vos: cuidala.",
  "Agradecé a quien te eligió hoy.",
  "Los detalles hacen la diferencia.",
  "Descansar también es parte del trabajo.",
  "Tu mejor versión se construye todos los días.",
  "Pedí reseñas: tu trabajo merece ser contado.",
  "La calidad siempre encuentra su lugar.",
  "Hoy alguien va a salir más linda gracias a vos.",
  "Soñá en grande, trabajá en detalle.",
];

export function FraseDelDia({ dayKey }: { dayKey: string }) {
  const n = Number(dayKey.replace(/\D/g, "")) % FRASES.length;
  return (
    <div className="card flex items-center gap-3 px-4 py-3">
      <span className="text-2xl">✨</span>
      <span>
        <small className="eyebrow block">Frase del día</small>
        <i className="font-display text-[18px] leading-snug">{FRASES[n]}</i>
      </span>
    </div>
  );
}

function embedUrl(u: string) {
  try {
    const x = new URL(u);
    if (x.hostname === "open.spotify.com") return `https://open.spotify.com/embed${x.pathname.replace(/^\/intl-[a-z]+/, "")}`;
    const list = x.searchParams.get("list");
    if (list) return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(list)}`;
    const v = x.hostname === "youtu.be" ? x.pathname.slice(1) : x.searchParams.get("v");
    if (v) return `https://www.youtube.com/embed/${encodeURIComponent(v)}`;
  } catch {}
  return null;
}

export function Musica({ url, slug }: { url?: string; slug: string }) {
  const src = url ? embedUrl(url) : null;
  if (!src)
    return (
      <a href={`/${slug}/admin/cuenta`} className="card flex items-center gap-3 px-4 py-3 text-sm">
        <span className="text-2xl">🎵</span>
        <span className="muted">Poné música en tu local: pegá tu playlist de Spotify o YouTube en Mi cuenta →</span>
      </a>
    );
  return (
    <div className="card overflow-hidden !rounded-2xl">
      <iframe src={src} title="Música" className="h-[152px] w-full border-0" allow="autoplay; encrypted-media; clipboard-write" loading="lazy" />
    </div>
  );
}

export function Soporte({ phone, biz }: { phone: string; biz: string }) {
  if (!phone) return null;
  return (
    <a
      href={waLink(phone, `Hola Mats! Te escribo desde el panel de ${biz}. Necesito ayuda con:`)}
      target="_blank"
      rel="noopener"
      className="card flex items-center gap-3 border-emerald-400/40 px-4 py-3 text-sm"
    >
      <span className="text-2xl">🛟</span>
      <span>
        <b className="block">Soporte Mats</b>
        <span className="muted">¿Dudas o algo no anda? Escribinos por WhatsApp.</span>
      </span>
    </a>
  );
}
