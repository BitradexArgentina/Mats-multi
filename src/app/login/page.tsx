import { Suspense } from "react";
import { MatsBrand } from "@/components/mats-brand";
import { LoginForm } from "./login-form";

export const metadata = { title: "Ingresar" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-6">
      <MatsBrand link className="mx-auto w-44" />
      <h1 className="title-grad text-4xl">Ingresar al panel</h1>
      <p className="text-sm text-[var(--soft)]">Te enviamos un link a tu email para entrar sin contraseña.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
