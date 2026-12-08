import { PasswordForm } from "./password-form";

export const metadata = { title: "Mi cuenta" };

export default function Page() {
  return (
    <section className="max-w-xl space-y-4">
      <h1 className="title-grad text-3xl">Mi cuenta</h1>
      <p className="muted text-sm">
        Cambiá la contraseña con la que entrás al panel.
      </p>
      <PasswordForm />
    </section>
  );
}
