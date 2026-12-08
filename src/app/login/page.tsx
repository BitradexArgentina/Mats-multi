import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = { title: "Ingresar" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Ingresar al panel</h1>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
