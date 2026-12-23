import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BillNumbers } from "@/components/bills";
import { Photo, StatusBadge, VotesNotice } from "@/components/ui";
import { chamberName, formatDate, formatDateTime, uploadUrl } from "@/lib/format";
import * as params from "@/lib/params";
import { getBill } from "@/lib/queries";

async function load(props: PageProps<"/proyectos/[id]">) {
  const id = params.id((await props.params).id);
  return (id && (await getBill(id))) || notFound();
}

export async function generateMetadata(props: PageProps<"/proyectos/[id]">): Promise<Metadata> {
  const { bill } = await load(props);
  return { title: bill.alias ?? bill.title, description: bill.summaryText?.slice(0, 200) };
}

export default async function BillPage(props: PageProps<"/proyectos/[id]">) {
  const { bill, authors, events } = await load(props);
  const facts = [
    ["Tipo", bill.type],
    ["Iniciativa", bill.initiative],
    ["Cámara de origen", bill.originChamber && chamberName[bill.originChamber]],
    ["Radicado", bill.filedOn && formatDate(bill.filedOn)],
    ["Temas", [bill.topic, bill.secondaryTopic].filter(Boolean).join(", ")],
  ].filter(([, value]) => value);
  return (
    <article>
      <p className="font-semibold text-muted tabular-nums">
        {bill.lawNumber && <span className="text-law">{bill.lawNumber} · </span>}
        <BillNumbers bill={bill} />
      </p>
      <h1 className="mt-2 max-w-4xl text-3xl font-extrabold tracking-tight sm:text-4xl">
        {bill.alias ?? bill.title}
      </h1>
      {bill.alias && <p className="mt-3 max-w-3xl text-lg text-muted">{bill.title}</p>}
      <p className="mt-4 flex flex-wrap items-center gap-3">
        <StatusBadge status={bill.status} />
        {bill.statusOn && <span className="text-muted">{formatDate(bill.statusOn)}</span>}
      </p>
      {bill.mergedInto && (
        <p className="mt-4">
          Acumulado con{" "}
          <Link href={`/proyectos/${bill.mergedInto.id}`} className="text-link underline">
            {bill.mergedInto.title}
          </Link>
        </p>
      )}

      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-12">
          <section>
            <h2 className="mb-3 text-2xl font-bold">De qué trata</h2>
            {bill.summaryHtml ? (
              // Cleaned to a few plain tags by the ingester (models.clean_html).
              <div
                className="prose max-w-prose leading-relaxed"
                dangerouslySetInnerHTML={{ __html: bill.summaryHtml }}
              />
            ) : (
              <p className="text-muted">La fuente no tiene un resumen de este proyecto.</p>
            )}
          </section>
          <section>
            <h2 className="mb-4 text-2xl font-bold">Trámite</h2>
            {events.length ? (
              <ol className="ml-1.5 border-l-2 border-line">
                {events.map((event, index) => (
                  <li key={event.id} className="relative pb-7 pl-6 last:pb-0">
                    <span
                      aria-hidden
                      className={`absolute top-1.5 -left-[7px] size-3 rounded-full border-2 border-link ${index ? "bg-paper" : "bg-link"}`}
                    />
                    <p className="text-sm text-muted">
                      {event.occurredOn ? formatDate(event.occurredOn) : "Sin fecha"}
                      {event.chamber && ` · ${chamberName[event.chamber]}`}
                    </p>
                    <h3 className="font-semibold">{event.status}</h3>
                    {event.note && <p className="break-words">{event.note}</p>}
                    {event.gazette &&
                      (event.gazettePath ? (
                        <a
                          href={uploadUrl(event.gazettePath)}
                          className="text-link underline"
                          rel="noreferrer"
                        >
                          Gaceta {event.gazette} (PDF)
                        </a>
                      ) : (
                        <p>Gaceta {event.gazette}</p>
                      ))}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-muted">La fuente no registra movimientos.</p>
            )}
          </section>
          <section>
            <h2 className="mb-3 text-2xl font-bold">Votaciones</h2>
            <VotesNotice />
          </section>
        </div>
        <aside className="space-y-10">
          <section>
            <h2 className="mb-3 text-xl font-bold">Autores ({authors.length})</h2>
            {authors.length ? (
              <ul className="space-y-3">
                {authors.map((author, index) => (
                  <li key={index} className="flex items-center gap-3">
                    <Photo path={author.photoPath} size={44} />
                    <div className="min-w-0">
                      {author.legislatorId ? (
                        <Link
                          href={`/congresistas/${author.legislatorId}`}
                          className="font-semibold hover:underline"
                        >
                          {author.name}
                        </Link>
                      ) : (
                        <span className="font-semibold">{author.name}</span>
                      )}
                      <p className="text-sm text-muted">
                        {author.legislatorId ? author.party : "Autor externo al Congreso"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">La fuente no registra autores.</p>
            )}
          </section>
          <section>
            <h2 className="mb-3 text-xl font-bold">Ficha</h2>
            <dl className="space-y-3">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-sm text-muted">
              <a href={bill.sourceUrl} className="text-link underline">
                Ver en Congreso Visible
              </a>
              <br />
              Consultado el {formatDateTime(bill.fetchedAt)}
            </p>
          </section>
        </aside>
      </div>
    </article>
  );
}
