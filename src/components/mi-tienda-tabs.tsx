import Link from "next/link";

/** «Mi tienda» en un solo lugar: diseño y textos (Marca) y carrusel y promos (Vidriera), con un selector arriba. */
export function MiTiendaTabs({ slug, on, vitrina = true }: { slug: string; on: "marca" | "vidriera"; vitrina?: boolean }) {
  if (!vitrina) return null;
  const t = (k: "marca" | "vidriera", href: string, label: string) => (
    <Link href={href} aria-current={on === k ? "page" : undefined} className={`chip flex-1 justify-center !h-11 text-[14px] ${on === k ? "on" : ""}`}>
      {label}
    </Link>
  );
  return (
    <nav className="flex gap-2" aria-label="Secciones de Mi tienda">
      {t("marca", `/${slug}/admin/marca`, "🎨 Diseño y textos")}
      {t("vidriera", `/${slug}/admin/vidriera`, "🖼️ Carrusel y promos")}
    </nav>
  );
}
