import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mats",
  description: "Reservá turnos y comprá servicios en un solo lugar.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <header className="border-b border-black/10 dark:border-white/10">
          <nav className="mx-auto flex max-w-4xl items-center justify-between p-4">
            <Link href="/" className="font-semibold">
              Mats
            </Link>
            <Link href="/carrito" className="text-sm">
              Carrito
            </Link>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-4xl flex-1 p-4">{children}</main>
      </body>
    </html>
  );
}
