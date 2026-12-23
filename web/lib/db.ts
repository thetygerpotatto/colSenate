import "server-only";
import postgres from "postgres";

const url =
  process.env.DATABASE_URL ??
  (process.env.NODE_ENV === "production"
    ? undefined
    : "postgresql://colsenate:colsenate@localhost:5433/colsenate");

const globalForDb = globalThis as unknown as { sql?: postgres.Sql };

function connect() {
  if (!url) throw new Error("DATABASE_URL is not set");
  // Unnamed statements work through a transaction pooler such as Neon's.
  return postgres(url, { max: 5, idle_timeout: 20, prepare: false });
}

/** One pool per process, kept across hot reloads and opened on first use. */
export function db(): postgres.Sql {
  return (globalForDb.sql ??= connect());
}
