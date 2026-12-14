import Loading from "@/app/[slug]/admin/loading";
import { Suspense } from "react";
import { NotInPlan } from "@/components/mats-wa";
import { NoAccess } from "@/components/form";
import { requireMember } from "@/lib/admin";
import { hasFeature } from "@/lib/features";

export const metadata = { title: "Copia de seguridad" };

export default function Page({ params }: PageProps<"/[slug]/admin/backup">) {
  return (
    <Suspense fallback={<Loading />}>
      <Backup params={params} />
    </Suspense>
  );
}

/** Copias de seguridad ordenadas y claras, con el formato de Luciana Moyano Studio. */
async function Backup({ params }: Pick<PageProps<"/[slug]/admin/backup">, "params">) {
  const { slug } = await params;
  const { biz, owner } = await requireMember(slug);
  if (!owner) return <NoAccess owner />;
  if (!hasFeature(biz, "backups")) return <NotInPlan what="La copia de seguridad" biz={biz} />;
  const base = `/${slug}/admin/backup/archivo`;
  const parts = ["Datos del negocio y de cobro", "Servicios y productos", "Próximos turnos", "Pedidos y pagos", "Fichas de clientes", "Historial de turnos", "Equipo", "Gift cards y cupones", "Lista de espera", "Reseñas"];
  return (
    <section className="max-w-xl space-y-4">
      <div>
        <h1 className="title-grad text-3xl">Copia de seguridad</h1>
        <p className="muted text-sm">Guardá todo lo de {biz.name} en tu celular o computadora. Te recomendamos hacerla una vez por semana.</p>
      </div>

      <div className="card space-y-3 p-4">
        <div className="flex items-start gap-3">
          <span className="text-3xl">📄</span>
          <span>
            <b className="block text-[16px]">Copia para leer e imprimir</b>
            <small className="muted block text-[13px] leading-snug">
              Un documento ordenado por secciones que se abre en cualquier celular o computadora. Desde ahí lo podés imprimir o guardar como PDF.
            </small>
          </span>
        </div>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-[12.5px] text-[var(--soft)]">
          {parts.map((p) => (
            <li key={p}>✓ {p}</li>
          ))}
        </ul>
        <a href={`${base}?f=html`} className="btn btn-primary">
          Descargar copia de seguridad
        </a>
      </div>

      <div className="card space-y-2 p-4">
        <div className="flex items-start gap-3">
          <span className="text-3xl">🗂️</span>
          <span>
            <b className="block text-[15px]">Copia técnica completa</b>
            <small className="muted block text-[13px] leading-snug">
              El mismo contenido en un archivo para sistemas (.json). Sirve para restaurar o pasar tus datos a otro lado. No hace falta abrirlo: guardalo junto a la otra.
            </small>
          </span>
        </div>
        <a href={`${base}?f=json`} className="btn btn-outline">
          Descargar copia técnica
        </a>
      </div>

      <p className="muted text-center text-[12.5px]">🔒 Solo vos, como dueño, podés descargarla. Tiene datos de tus clientes: guardala en un lugar seguro.</p>
    </section>
  );
}
