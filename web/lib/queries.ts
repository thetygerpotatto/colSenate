import "server-only";
import type postgres from "postgres";
import { cache } from "react";
import { cached } from "./cached";
import { db } from "./db";
import type { Chamber } from "./params";

export const PAGE_SIZE = 20;

export type BillRow = {
  id: number;
  title: string;
  alias: string | null;
  numberCamara: string | null;
  numberSenado: string | null;
  filedOn: string | null;
  topic: string | null;
  status: string | null;
  statusOn: string | null;
  lawNumber: string | null;
  enactedOn: string | null;
};

export type BillFilters = {
  q?: string;
  status?: number;
  chamber?: Chamber;
  topic?: string;
  party?: number;
  author?: number;
  enacted?: boolean;
};

const billColumns = () => db()`
  b.id, b.title, b.alias, b.number_camara AS "numberCamara", b.number_senado AS "numberSenado",
  b.filed_on::text AS "filedOn", b.topic, b.current_status AS status,
  b.current_status_on::text AS "statusOn", b.law_number AS "lawNumber",
  b.enacted_on::text AS "enactedOn"`;

/** A timestamp as ISO 8601 text. */
const isoTime = (value: postgres.Fragment) => db()`to_json(${value}) #>> '{}'`;

/** Counts a law as enacted even if the source later adds another status to it. */
const isLaw = () => db()`EXISTS (
  SELECT FROM bill_status_events e WHERE e.bill_id = b.id AND e.status_id = 40)`;

export const findBills = cached(
  "findBills",
  async (filters: BillFilters, page: number, pageSize: number = PAGE_SIZE) => {
    const sql = db();
    const { q, status, chamber, topic, party, author, enacted } = filters;
    // "4/26" and "04/26" are the same bill number.
    const number = q?.match(/^0*(\d+)\s*\/\s*(\d{2}|\d{4})$/);
    const wanted = number ? `${number[1]}/${number[2].slice(-2)}` : null;

    const where = sql`
    WHERE true
    ${
      wanted
        ? sql`AND ${wanted} IN (ltrim(b.number_camara, '0'), ltrim(b.number_senado, '0'))`
        : q
          ? sql`AND b.search @@ websearch_to_tsquery('public.es', ${q})`
          : sql``
    }
    ${status ? sql`AND b.current_status_id = ${status}` : sql``}
    ${chamber ? sql`AND b.origin_chamber = ${chamber}` : sql``}
    ${topic ? sql`AND ${topic} IN (b.topic, b.secondary_topic)` : sql``}
    ${party ? sql`AND EXISTS (SELECT FROM bill_authors a WHERE a.bill_id = b.id AND a.party_id = ${party})` : sql``}
    ${author ? sql`AND EXISTS (SELECT FROM bill_authors a WHERE a.bill_id = b.id AND a.legislator_id = ${author})` : sql``}
    ${enacted ? sql`AND ${isLaw()}` : sql``}`;
    const order = enacted
      ? sql`b.enacted_on DESC NULLS LAST, b.id DESC`
      : q && !wanted
        ? sql`ts_rank(b.search, websearch_to_tsquery('public.es', ${q})) DESC, b.filed_on DESC NULLS LAST, b.id DESC`
        : sql`b.filed_on DESC NULLS LAST, b.id DESC`;

    const [bills, [{ total }]] = await Promise.all([
      sql<BillRow[]>`SELECT ${billColumns()} FROM bills b ${where}
      ORDER BY ${order} LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
      sql<{ total: number }[]>`SELECT count(*)::int AS total FROM bills b ${where}`,
    ]);
    return { bills: [...bills], total };
  },
);

export const recentActivity = cached("recentActivity", async (limit: number) => {
  return db()<BillRow[]>`SELECT ${billColumns()} FROM bills b
    WHERE b.current_status_on <= (now() AT TIME ZONE 'America/Bogota')::date
    ORDER BY b.current_status_on DESC, b.id DESC LIMIT ${limit}`;
});

export type Option = { value: string; label: string; count: number };

export const billFilterOptions = cached("billFilterOptions", async () => {
  const sql = db();
  const [statuses, topics, parties] = await Promise.all([
    sql<Option[]>`SELECT current_status_id::text AS value, min(current_status) AS label,
      count(*)::int AS count FROM bills WHERE current_status_id IS NOT NULL GROUP BY 1 ORDER BY 2`,
    sql<Option[]>`SELECT t AS value, t AS label, count(DISTINCT id)::int AS count
      FROM bills, unnest(ARRAY[topic, secondary_topic]) t WHERE t IS NOT NULL
      GROUP BY t ORDER BY public.unaccent(t)`,
    sql<
      Option[]
    >`SELECT p.id::text AS value, p.name AS label, count(DISTINCT a.bill_id)::int AS count
      FROM parties p JOIN bill_authors a ON a.party_id = p.id
      GROUP BY p.id ORDER BY public.unaccent(p.name)`,
  ]);
  return { statuses, topics, parties };
});

export type Bill = BillRow & {
  originChamber: Chamber | null;
  summaryHtml: string | null;
  summaryText: string | null;
  type: string | null;
  initiative: string | null;
  secondaryTopic: string | null;
  mergedInto: { id: number; title: string } | null;
  sourceUrl: string;
  fetchedAt: string;
};
export type Author = {
  legislatorId: number | null;
  name: string;
  party: string | null;
  photoPath: string | null;
};
export type StatusEvent = {
  id: number;
  occurredOn: string | null;
  status: string;
  chamber: Chamber | null;
  note: string | null;
  gazette: string | null;
  gazettePath: string | null;
};

export const getBill = cache(
  cached("getBill", async (id: number) => {
    const sql = db();
    const [[bill], authors, events] = await Promise.all([
      sql<Bill[]>`SELECT ${billColumns()}, b.origin_chamber AS "originChamber",
        b.summary_html AS "summaryHtml", b.summary_text AS "summaryText", b.bill_type AS type,
        b.initiative, b.secondary_topic AS "secondaryTopic", b.source_url AS "sourceUrl",
        ${isoTime(sql`b.fetched_at`)} AS "fetchedAt",
        CASE WHEN m.id IS NOT NULL
          THEN json_build_object('id', m.id, 'title', coalesce(m.alias, m.title)) END AS "mergedInto"
      FROM bills b LEFT JOIN bills m ON m.id = b.merged_into_id WHERE b.id = ${id}`,
      sql<Author[]>`SELECT a.legislator_id AS "legislatorId",
        coalesce(l.first_names || ' ' || l.last_names, a.person_name) AS name,
        p.name AS party, l.photo_path AS "photoPath"
      FROM bill_authors a LEFT JOIN legislators l ON l.id = a.legislator_id
      LEFT JOIN parties p ON p.id = a.party_id WHERE a.bill_id = ${id} ORDER BY a.position`,
      sql<
        StatusEvent[]
      >`SELECT id, occurred_on::text AS "occurredOn", status, chamber, note, gazette,
        gazette_path AS "gazettePath"
      FROM bill_status_events WHERE bill_id = ${id} ORDER BY position`,
    ]);
    return bill ? { bill, authors, events } : null;
  }),
);

export type LegislatorRow = {
  id: number;
  name: string;
  photoPath: string | null;
  chamber: Chamber;
  party: string | null;
  constituency: string | null;
  bills: number;
};

export const findLegislators = cached(
  "findLegislators",
  async (filters: { q?: string; chamber?: Chamber; party?: number }) => {
    const sql = db();
    const words = (filters.q ?? "").split(/\s+/).filter(Boolean).slice(0, 8);
    return sql<LegislatorRow[]>`
    SELECT l.id, l.first_names || ' ' || l.last_names AS name, l.photo_path AS "photoPath",
      m.chamber, p.name AS party, m.constituency,
      (SELECT count(*)::int FROM bill_authors a WHERE a.legislator_id = l.id) AS bills
    FROM memberships m JOIN legislators l ON l.id = m.legislator_id
    LEFT JOIN parties p ON p.id = m.party_id
    WHERE m.term_id = (SELECT max(term_id) FROM memberships)
      ${filters.chamber ? sql`AND m.chamber = ${filters.chamber}` : sql``}
      ${filters.party ? sql`AND m.party_id = ${filters.party}` : sql``}
      ${
        // postgres.js cannot splice an empty list of fragments.
        words.length
          ? words.map(
              (word) => sql`AND strpos(
                lower(public.unaccent(l.first_names || ' ' || l.last_names)),
                lower(public.unaccent(${word}))) > 0`,
            )
          : sql``
      }
    ORDER BY public.unaccent(l.last_names), public.unaccent(l.first_names)`;
  },
);

export const currentParties = cached("currentParties", async () => {
  return db()<Option[]>`SELECT p.id::text AS value, p.name AS label, count(*)::int AS count
    FROM memberships m JOIN parties p ON p.id = m.party_id
    WHERE m.term_id = (SELECT max(term_id) FROM memberships)
    GROUP BY p.id ORDER BY public.unaccent(p.name)`;
});

export type Legislator = {
  id: number;
  name: string;
  photoPath: string | null;
  sourceUrl: string;
  fetchedAt: string;
};
export type Membership = {
  term: string;
  chamber: Chamber;
  party: string | null;
  constituency: string | null;
};

export const getLegislator = cache(
  cached("getLegislator", async (id: number) => {
    const sql = db();
    const [[legislator], memberships] = await Promise.all([
      sql<Legislator[]>`SELECT id, first_names || ' ' || last_names AS name,
      photo_path AS "photoPath", source_url AS "sourceUrl", ${isoTime(sql`fetched_at`)} AS "fetchedAt"
      FROM legislators WHERE id = ${id}`,
      sql<Membership[]>`SELECT t.name AS term, m.chamber, p.name AS party, m.constituency
      FROM memberships m JOIN terms t ON t.id = m.term_id LEFT JOIN parties p ON p.id = m.party_id
      WHERE m.legislator_id = ${id} ORDER BY t.start_year DESC`,
    ]);
    return legislator ? { legislator, memberships } : null;
  }),
);

export const siteStats = cached("siteStats", async () => {
  const [stats] = await db()<
    { bills: number; laws: number; legislators: number; updatedAt: string | null }[]
  >`SELECT (SELECT count(*)::int FROM bills) AS bills,
      (SELECT count(*)::int FROM bills b WHERE ${isLaw()}) AS laws,
      (SELECT count(DISTINCT legislator_id)::int FROM memberships
        WHERE term_id = (SELECT max(term_id) FROM memberships)) AS legislators,
      (SELECT ${isoTime(db()`max(finished_at)`)} FROM ingest_runs WHERE kind = 'bills') AS "updatedAt"`;
  return stats;
});
