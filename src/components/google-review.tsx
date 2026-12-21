/**
 * «Dejanos tu reseña en Google» (como Luciana): lleva al perfil del negocio en Google para que el cliente
 * deje su opinión. Solo aparece si la tienda cargó su link en Marca → Contacto.
 */
export function GoogleReview({ url, className = "" }: { url?: string | null; className?: string }) {
  const u = String(url ?? "").trim();
  if (!/^https:\/\//.test(u)) return null;
  return (
    <a
      href={u}
      target="_blank"
      rel="noopener"
      className={`flex items-center justify-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--pk)_55%,transparent)] bg-[color-mix(in_srgb,var(--pk)_10%,transparent)] px-4 py-2.5 text-[14px] font-semibold text-[var(--ink)] ${className}`}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
        <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z" />
        <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.8-3.8H1.3v3.1A12 12 0 0 0 12 24z" />
        <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z" />
        <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z" />
      </svg>
      Dejanos tu reseña en Google <span className="text-amber-300">★★★★★</span>
    </a>
  );
}
