import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { BillList } from "@/components/bills";
import { Pagination } from "@/components/pagination";
import { buttonClass, Empty, inputClass, PageTitle, Select } from "@/components/ui";
import { plural } from "@/lib/format";
import * as params from "@/lib/params";
import { billFilterOptions, findBills } from "@/lib/queries";

export const metadata: Metadata = { title: "Proyectos" };

export default async function BillsPage({ searchParams }: PageProps<"/proyectos">) {
  const search = await searchParams;
  const query = {
    q: params.text(search, "q"),
    estado: params.text(search, "estado"),
    camara: params.text(search, "camara"),
    tema: params.text(search, "tema"),
    partido: params.text(search, "partido"),
  };
  const page = params.page(search);
  const [{ bills, total }, options] = await Promise.all([
    findBills(
      {
        q: query.q,
        status: params.id(query.estado),
        chamber: params.chamber(query.camara),
        topic: query.tema,
        party: params.id(query.partido),
      },
      page,
    ),
    billFilterOptions(),
  ]);
  const filtered = Object.values(query).some(Boolean);
  return (
    <>
      <PageTitle>Proyectos</PageTitle>
      <Form action="/proyectos" className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block sm:col-span-2 lg:col-span-4">
          <span className="mb-1 block text-sm font-semibold">Buscar</span>
          <input
            key={query.q}
            name="q"
            type="search"
            defaultValue={query.q}
            placeholder="Tema, título o número (118/26)"
            className={inputClass}
          />
        </label>
        <Select label="Estado" name="estado" value={query.estado} all="Todos" options={options.statuses} />
        <Select
          label="Cámara de origen"
          name="camara"
          value={query.camara}
          all="Ambas"
          options={[
            { value: "camara", label: "Cámara de Representantes" },
            { value: "senado", label: "Senado" },
          ]}
        />
        <Select label="Tema" name="tema" value={query.tema} all="Todos" options={options.topics} />
        <Select
          label="Partido de algún autor"
          name="partido"
          value={query.partido}
          all="Todos"
          options={options.parties}
        />
        <div className="flex items-center gap-4 sm:col-span-2 lg:col-span-4">
          <button className={buttonClass}>Buscar</button>
          {filtered && (
            <Link href="/proyectos" className="text-link underline">
              Quitar filtros
            </Link>
          )}
        </div>
      </Form>
      <h2 className="mb-3 font-semibold">{plural(total, "proyecto", "proyectos")}</h2>
      {bills.length ? (
        <BillList bills={bills} />
      ) : (
        <Empty>
          {total ? "Esta página no existe." : "No encontramos proyectos. Prueba con menos filtros."}
        </Empty>
      )}
      <Pagination path="/proyectos" query={query} page={page} total={total} />
    </>
  );
}
