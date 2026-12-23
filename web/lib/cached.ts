import "server-only";
import { unstable_cache } from "next/cache";

const HOURS = 6;

/**
 * Shares query results between requests so the database can sleep. Results must survive JSON,
 * so queries return dates as text.
 *
 * The time window is part of the key because Next.js serves an expired entry once more before
 * refreshing it, which would show old data on rarely visited pages. The commit is part of the key
 * because entries outlive a deployment and a query may have changed shape.
 */
export function cached<Args extends unknown[], Result>(
  name: string,
  query: (...args: Args) => Promise<Result>,
): (...args: Args) => Promise<Result> {
  if (process.env.NODE_ENV === "development") return query;
  const stored = unstable_cache(
    (_window: number, ...args: Args) => query(...args),
    [name, process.env.VERCEL_GIT_COMMIT_SHA ?? ""],
    { revalidate: HOURS * 3600 },
  );
  return (...args) => stored(Math.floor(Date.now() / (HOURS * 3_600_000)), ...args);
}
