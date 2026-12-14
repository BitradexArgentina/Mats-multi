import Link from "@/components/link";
import { MatsBrand } from "@/components/mats-brand";

export default function NotFound() {
  return (
    <main className="store flex min-h-full flex-1 flex-col items-center justify-center gap-5 px-6 py-20 text-center">
      <MatsBrand className="w-32" />
      <h1 className="title-grad text-3xl">No disponible por el momento</h1>
      <p className="muted max-w-sm text-sm">
        Esta tienda no está disponible ahora o el link no es correcto. Volvé a
        intentar más tarde.
      </p>
      <Link href="/" className="chip">
        Ir al inicio
      </Link>
    </main>
  );
}
