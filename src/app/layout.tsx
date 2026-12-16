import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Cormorant_Garamond, Great_Vibes, Lora, Montserrat, Playfair_Display, Plus_Jakarta_Sans, Poppins } from "next/font/google";
import "./globals.css";
import { SwRegister } from "@/components/sw-register";
import { SPLASH_JS } from "@/lib/splash";

// Identidad Élite Dark: serif elegante para títulos, sans profesionales para texto.
const display = Cormorant_Garamond({ subsets: ["latin"], weight: ["600", "700"], style: ["normal", "italic"], variable: "--font-display" });
const head = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-head" });
// Letras que cada tienda puede elegir (se descargan solo si la tienda las usa).
const playfair = Playfair_Display({ subsets: ["latin"], weight: ["600", "700"], style: ["normal", "italic"], variable: "--font-playfair", preload: false });
// Letra de firma de las tarjetas (gift card y turno, como Luciana).
const script = Great_Vibes({ subsets: ["latin"], weight: "400", variable: "--font-script", preload: false });
const bodoni = Bodoni_Moda({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-bodoni", preload: false });
const lora = Lora({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-lora", preload: false });
const montserrat = Montserrat({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-montserrat", preload: false });
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-sans" });

export const metadata: Metadata = {
  metadataBase: new URL("https://mats-multi.multimats.workers.dev"),
  title: { default: "Mats", template: "%s · Mats" },
  description: "Tienda, turnos y pagos para tu negocio, en un solo link.",
  openGraph: { images: [{ url: "/brand/mats-banner.webp", width: 2172, height: 724, alt: "Mats" }] },
  manifest: "/manifest.webmanifest",
  icons: { apple: "/brand/icon-192.png" },
};

export const viewport: Viewport = { themeColor: "#0b0b0c" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${display.variable} ${head.variable} ${sans.variable} ${playfair.variable} ${script.variable} ${bodoni.variable} ${lora.variable} ${montserrat.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {/* Bienvenida animada: solo en la app instalada (nunca en la web). */}
        <script dangerouslySetInnerHTML={{ __html: SPLASH_JS }} />
        {children}
        <SwRegister />
      </body>
    </html>
  );
}
