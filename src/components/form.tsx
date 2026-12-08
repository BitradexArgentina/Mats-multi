// Campos de formulario simples para el panel (sin JavaScript del lado del cliente).

export function Field({
  label,
  name,
  defaultValue,
  type = "text",
  hint,
  ...rest
}: { label: string; name: string; defaultValue?: string | number | null; hint?: string } & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "defaultValue"
>) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="muted">{label}</span>
      <input
        name={name}
        type={type}
        defaultValue={defaultValue ?? ""}
        className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)] outline-none focus:border-[var(--pk)]"
        {...rest}
      />
      {hint && <small className="block muted">{hint}</small>}
    </label>
  );
}

export function Area({ label, name, defaultValue }: { label: string; name: string; defaultValue?: string | null }) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="muted">{label}</span>
      <textarea
        name={name}
        defaultValue={defaultValue ?? ""}
        rows={4}
        className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)] outline-none focus:border-[var(--pk)]"
      />
    </label>
  );
}

export function Check({ label, name, defaultChecked }: { label: string; name: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-4 w-4 accent-[var(--pk)]" />
      {label}
    </label>
  );
}

export function Save({ children = "Guardar cambios" }: { children?: React.ReactNode }) {
  return (
    <button className="btn btn-primary !w-auto px-6">
      {children}
    </button>
  );
}

export function NoAccess({ owner }: { owner?: boolean }) {
  return (
    <p className="text-sm muted">
      {owner ? "Solo el dueño del negocio puede cambiar esta sección." : "Tu cuenta no administra este negocio."}
    </p>
  );
}
