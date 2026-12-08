import { refreshStore } from "@/lib/business";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { Check, Field, NoAccess, Save } from "@/components/form";
import { requireMember, txt, url } from "@/lib/admin";

export const metadata = { title: "Cobros" };

export default function Page({ params }: PageProps<"/[slug]/admin/cobros">) {
  return (
    <Suspense>
      <Cobros params={params} />
    </Suspense>
  );
}

async function save(slug: string, form: FormData) {
  "use server";
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) throw new Error("NO_AUTORIZADO");
  const mplink = url(form, "mplink");
  const { error } = await supabase
    .from("businesses")
    .update({
      payments: {
        transfer: form.get("transfer") === "on",
        mp: form.get("mp") === "on" && Boolean(mplink),
        titular: txt(form, "titular", 80),
        banco: txt(form, "banco", 80),
        alias: txt(form, "alias", 40),
        cbu: txt(form, "cbu", 22).replace(/\D/g, ""),
        cvu: txt(form, "cvu", 22).replace(/\D/g, ""),
        instrucciones: txt(form, "instrucciones", 300),
        mplink,
      },
    })
    .eq("id", biz.id);
  if (error) throw new Error(error.message);
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
}

async function Cobros({
  params,
}: Pick<PageProps<"/[slug]/admin/cobros">, "params">) {
  const { slug } = await params;
  const { biz, owner } = await requireMember(slug);
  if (!owner) return <NoAccess owner />;
  const p = biz.payments;

  return (
    <form action={save.bind(null, slug)} className="max-w-xl space-y-4">
      <h1 className="title-grad text-3xl">Cobros</h1>
      <h2 className="eyebrow">Transferencia</h2>
      <Check
        label="Aceptar transferencias"
        name="transfer"
        defaultChecked={p.transfer !== false}
      />
      <Field label="Titular" name="titular" defaultValue={p.titular} />
      <Field label="Banco" name="banco" defaultValue={p.banco} />
      <Field label="Alias" name="alias" defaultValue={p.alias} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="CBU"
          name="cbu"
          defaultValue={p.cbu}
          inputMode="numeric"
        />
        <Field
          label="CVU"
          name="cvu"
          defaultValue={p.cvu}
          inputMode="numeric"
        />
      </div>
      <Field
        label="Instrucciones (opcional)"
        name="instrucciones"
        defaultValue={p.instrucciones}
      />
      <h2 className="pt-2 font-semibold">Mercado Pago</h2>
      <Check label="Aceptar Mercado Pago" name="mp" defaultChecked={p.mp} />
      <Field
        label="Link de pago de Mercado Pago"
        name="mplink"
        defaultValue={p.mplink}
        placeholder="https://mpago.la/..."
        hint="Creá un link de pago en tu cuenta de Mercado Pago y pegalo acá. El cobro automático llega en la fase 4."
      />
      <Save />
    </form>
  );
}
