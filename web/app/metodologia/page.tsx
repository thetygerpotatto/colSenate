import type { Metadata } from "next";
import { PageTitle } from "@/components/ui";
import { formatDateTime, formatNumber } from "@/lib/format";
import { siteStats } from "@/lib/queries";

export const metadata: Metadata = { title: "Metodología" };
export const dynamic = "force-dynamic";

export default async function MethodologyPage() {
  const stats = await siteStats();
  const contact = process.env.CONTACT_URL;
  return (
    <div className="max-w-prose">
      <PageTitle>Metodología</PageTitle>
      <div className="space-y-8 leading-relaxed">
        <section>
          <h2 className="mb-2 text-xl font-bold">De dónde salen los datos</h2>
          <p>
            Los proyectos, sus autores, los trámites y los perfiles vienen de{" "}
            <a href="https://congresovisible.uniandes.edu.co/" className="text-link underline">
              Congreso Visible
            </a>
            , de la Universidad de los Andes. Cada ficha enlaza a su fuente y muestra cuándo la
            consultamos.
          </p>
          <p className="mt-3">
            {stats.updatedAt
              ? `Última actualización: ${formatDateTime(stats.updatedAt)}, con ${formatNumber(stats.bills)} proyectos.`
              : "Aún no se ha completado una carga de datos."}
          </p>
        </section>
        <section>
          <h2 className="mb-2 text-xl font-bold">Qué incluye</h2>
          <p>
            Por ahora, los proyectos registrados en el periodo 2026–2030. Una ley sancionada en estos
            años puede no aparecer si su proyecto se radicó en un periodo anterior.
          </p>
        </section>
        <section>
          <h2 className="mb-2 text-xl font-bold">Cómo leer la información</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>El estado es el movimiento más reciente que registra la fuente.</li>
            <li>
              Ser autor de un proyecto no indica cómo votó esa persona, ni tener más proyectos
              significa hacer mejor trabajo.
            </li>
            <li>El partido de cada autor es el que la fuente asocia con el proyecto.</li>
          </ul>
        </section>
        <section>
          <h2 className="mb-2 text-xl font-bold">Votos individuales</h2>
          <p>
            Todavía no los publicamos. Parte de los registros aparece como imagen escaneada en la
            Gaceta del Congreso, y queremos comprobar cada resultado antes de atribuirle un voto a
            alguien.
          </p>
        </section>
        <section>
          <h2 className="mb-2 text-xl font-bold">Si encuentras un error</h2>
          <p>
            Compara primero la ficha con su fuente.{" "}
            {contact ? (
              <a href={contact} className="text-link underline">
                Repórtanos el error
              </a>
            ) : (
              "El canal para reportar errores estará disponible antes del lanzamiento."
            )}
          </p>
        </section>
      </div>
    </div>
  );
}
