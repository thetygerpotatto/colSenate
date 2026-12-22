import Form from "next/form";
import Link from "next/link";
import { BillList } from "@/components/bills";
import { buttonClass, Empty, inputClass, VotesNotice } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { findBills, recentActivity, siteStats } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [stats, recent, laws] = await Promise.all([
    siteStats(),
    recentActivity(6),
    findBills({ enacted: true }, 1, 4),
  ]);
  const totals = [
    ["/proyectos", stats.bills, "proyectos radicados"],
    ["/leyes", stats.laws, "convertidos en ley"],
    ["/congresistas", stats.legislators, "congresistas"],
  ] as const;
  return (
    <div className="space-y-14">
      <section>
        <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">
          Qué está haciendo tu Congreso
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">
          Busca un proyecto de ley, mira quién lo propuso y en qué va.
        </p>
        <Form action="/proyectos" className="mt-6 flex max-w-2xl gap-2" role="search">
          <input
            name="q"
            type="search"
            aria-label="Buscar proyectos"
            placeholder="Tema, título o número (118/26)"
            className={inputClass}
          />
          <button className={buttonClass}>Buscar</button>
        </Form>
        <ul className="mt-8 flex flex-wrap gap-x-10 gap-y-3">
          {totals.map(([href, count, label]) => (
            <li key={href}>
              <Link href={href} className="hover:underline">
                <strong className="text-xl tabular-nums">{formatNumber(count)}</strong> {label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-4 text-2xl font-bold">Últimos movimientos</h2>
        {recent.length ? <BillList bills={recent} /> : <Empty>Aún no hay proyectos cargados.</Empty>}
        <p className="mt-4">
          <Link href="/proyectos" className="text-link underline">
            Ver todos los proyectos
          </Link>
        </p>
      </section>
      <section>
        <h2 className="mb-4 text-2xl font-bold">Leyes más recientes</h2>
        {laws.total ? (
          <BillList bills={laws.bills} laws />
        ) : (
          <Empty>Ningún proyecto radicado en este periodo aparece todavía como ley.</Empty>
        )}
      </section>
      <VotesNotice />
    </div>
  );
}
