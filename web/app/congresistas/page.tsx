import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { buttonClass, Empty, inputClass, PageTitle, Photo, Select } from "@/components/ui";
import { chamberName, plural } from "@/lib/format";
import * as params from "@/lib/params";
import { currentParties, findLegislators } from "@/lib/queries";

export const metadata: Metadata = { title: "Congresistas" };

export default async function LegislatorsPage({ searchParams }: PageProps<"/congresistas">) {
  const search = await searchParams;
  const q = params.text(search, "q");
  const camara = params.text(search, "camara");
  const partido = params.text(search, "partido");
  const [people, parties] = await Promise.all([
    findLegislators({ q, chamber: params.chamber(camara), party: params.id(partido) }),
    currentParties(),
  ]);
  return (
    <>
      <PageTitle>Congresistas</PageTitle>
      <Form action="/congresistas" className="mb-8 grid items-end gap-4 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Nombre</span>
          <input key={q} name="q" type="search" defaultValue={q} className={inputClass} />
        </label>
        <Select
          label="Cámara"
          name="camara"
          value={camara}
          all="Ambas"
          options={[
            { value: "camara", label: "Cámara de Representantes" },
            { value: "senado", label: "Senado" },
          ]}
        />
        <Select label="Partido" name="partido" value={partido} all="Todos" options={parties} />
        <div className="flex items-center gap-4 sm:col-span-3">
          <button className={buttonClass}>Buscar</button>
          {(q || camara || partido) && (
            <Link href="/congresistas" className="text-link underline">
              Quitar filtros
            </Link>
          )}
        </div>
      </Form>
      <h2 className="mb-3 font-semibold">{plural(people.length, "congresista", "congresistas")}</h2>
      {people.length ? (
        <ul className="grid gap-x-8 border-t border-line sm:grid-cols-2">
          {people.map((person) => (
            <li
              key={`${person.id}-${person.chamber}`}
              className="flex items-center gap-4 border-b border-line py-4"
            >
              <Photo path={person.photoPath} size={56} />
              <div className="min-w-0">
                <h3 className="font-semibold">
                  <Link href={`/congresistas/${person.id}`} className="hover:underline">
                    {person.name}
                  </Link>
                </h3>
                <p className="text-sm text-muted">
                  {[chamberName[person.chamber], person.party].filter(Boolean).join(" · ")}
                </p>
                <p className="text-sm text-muted">
                  Autoría en {plural(person.bills, "proyecto", "proyectos")}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No encontramos congresistas con esos filtros.</Empty>
      )}
    </>
  );
}
