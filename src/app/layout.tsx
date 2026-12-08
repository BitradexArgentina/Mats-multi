import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans, Poppins } from "next/font/google";
import "./globals.css";

// Identidad Élite Dark: serif elegante para títulos, sans profesionales para texto.
const display = Cormorant_Garamond({ subsets: ["latin"], weight: ["600", "700"], style: ["normal", "italic"], variable: "--font-display" });
const head = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-head" });
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: { default: "Mats", template: "%s · Mats" },
  description: "Tienda, turnos y pagos para tu negocio, en un solo link.",
  openGraph: { images: [{ url: "/brand/mats-banner.webp", width: 2172, height: 724, alt: "Mats" }] },
  manifest: "/manifest.webmanifest",
  icons: { apple: "/brand/icon-192.png" },
};

export const viewport: Viewport = { themeColor: "#0b0b0c" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${display.variable} ${head.variable} ${sans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
