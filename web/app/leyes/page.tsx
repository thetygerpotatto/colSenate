import type { Metadata } from "next";
import { BillList } from "@/components/bills";
import { Pagination } from "@/components/pagination";
import { Empty, PageTitle } from "@/components/ui";
import * as params from "@/lib/params";
import { findBills } from "@/lib/queries";

export const metadata: Metadata = { title: "Leyes" };

export default async function LawsPage({ searchParams }: PageProps<"/leyes">) {
  const page = params.page(await searchParams);
  const { bills, total } = await findBills({ enacted: true }, page);
  return (
    <>
      <PageTitle intro="Proyectos que terminaron su trámite y fueron sancionados como ley.">
        Leyes
      </PageTitle>
      {bills.length ? (
        <BillList bills={bills} laws />
      ) : (
        <Empty>
          {total
            ? "Esta página no existe."
            : "Ningún proyecto radicado en este periodo aparece todavía como ley."}
        </Empty>
      )}
      <Pagination path="/leyes" query={{}} page={page} total={total} />
    </>
  );
}
