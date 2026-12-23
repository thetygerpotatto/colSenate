import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BillList } from "@/components/bills";
import { Pagination } from "@/components/pagination";
import { Empty, Photo, VotesNotice } from "@/components/ui";
import { chamberName, formatDateTime, plural } from "@/lib/format";
import * as params from "@/lib/params";
import { findBills, getLegislator } from "@/lib/queries";

async function load(props: PageProps<"/congresistas/[id]">) {
  const id = params.id((await props.params).id);
  return (id && (await getLegislator(id))) || notFound();
}

export async function generateMetadata(props: PageProps<"/congresistas/[id]">): Promise<Metadata> {
  return { title: (await load(props)).legislator.name };
}

export default async function LegislatorPage(props: PageProps<"/congresistas/[id]">) {
  const { legislator, memberships } = await load(props);
  const page = params.page(await props.searchParams);
  const { bills, total } = await findBills({ author: legislator.id }, page);
  return (
    <>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <Photo path={legislator.photoPath} size={112} />
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{legislator.name}</h1>
          <ul className="mt-2 text-muted">
            {memberships.map((m) => (
              <li key={m.term + m.chamber}>
                {[m.term, chamberName[m.chamber], m.party, m.constituency]
                  .filter(Boolean)
                  .join(" · ")}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-muted">
            <a href={legislator.sourceUrl} className="text-link underline">
              Ver en Congreso Visible
            </a>
            . Consultado el {formatDateTime(legislator.fetchedAt)}
          </p>
        </div>
      </div>
      <section className="mt-10">
        <h2 className="mb-3 text-2xl font-bold">Votaciones</h2>
        <VotesNotice />
      </section>
      <section className="mt-10">
        <h2 className="mb-4 text-2xl font-bold">
          Autoría en {plural(total, "proyecto", "proyectos")}
        </h2>
        {bills.length ? (
          <BillList bills={bills} />
        ) : (
          <Empty>{total ? "Esta página no existe." : "No hay proyectos registrados."}</Empty>
        )}
        <Pagination
          path={`/congresistas/${legislator.id}`}
          query={{}}
          page={page}
          total={total}
        />
      </section>
    </>
  );
}
