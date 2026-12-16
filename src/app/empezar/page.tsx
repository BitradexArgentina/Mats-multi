import { MatsBrand } from "@/components/mats-brand";
import { SignupForm } from "./signup-form";

export const metadata = { title: "Probá Multi Mats gratis" };

export default function Page() {
  return (
    <main className="store mx-auto w-full max-w-md flex-1 space-y-5 px-5 pb-16 pt-8">
      <MatsBrand link className="w-28" />
      <div className="space-y-1">
        <p className="eyebrow">Prueba gratis</p>
        <h1 className="title-grad text-[34px] leading-tight">Creá tu cuenta gratis</h1>
        <p className="text-[14.5px] text-[var(--soft)]">Completá estos datos y en un minuto te llega por mail tu usuario y tu clave. Sin esperar aprobación.</p>
      </div>
      <SignupForm />
    </main>
  );
}
