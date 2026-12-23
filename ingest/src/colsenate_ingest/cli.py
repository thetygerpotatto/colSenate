import argparse
import datetime as dt
import os
import sys
from collections.abc import Callable, Iterable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import psycopg
from pydantic import ValidationError

from . import load
from .models import CHAMBERS, BillList, BillPage, LegislatorList, LegislatorPage
from .sources.congreso_visible import (
    MAX_CONCURRENT,
    Client,
    SourceError,
    bill_url,
    legislator_url,
)

DEFAULT_DATABASE = "postgresql://colsenate:colsenate@localhost:5433/colsenate"
PROJECT = Path(__file__).resolve().parents[3]
LIST_ROWS = 100


def fetch_and_load[T](
    ids: Iterable[int], fetch: Callable[[int], T], save: Callable[[T], None]
) -> tuple[int, int]:
    """Fetch in parallel and save in order. A bad record is reported, not hidden."""
    ids = list(ids)

    def attempt(item: int) -> T | Exception:
        try:
            return fetch(item)
        except (SourceError, ValidationError) as error:
            return error

    loaded = failed = 0
    with ThreadPoolExecutor(MAX_CONCURRENT) as pool:
        for item, result in zip(ids, pool.map(attempt, ids), strict=True):
            if isinstance(result, Exception):
                failed += 1
                print(f"FAILED {item}: {result}", file=sys.stderr)
                continue
            save(result)
            loaded += 1
            if loaded % 100 == 0:
                print(f"  {loaded}/{len(ids)}", flush=True)
    return loaded, failed


def ingest_legislators(client: Client, conn: load.Connection, term: int) -> bool:
    ids: set[int] = set()
    total = 0
    for chamber_id in CHAMBERS:
        listing = LegislatorList.model_validate(client.legislator_list(term, chamber_id))
        if len(listing.items) != listing.total:
            raise SourceError(f"listed {len(listing.items)} of {listing.total} legislators")
        total += listing.total
        ids.update(item.persona_id for item in listing.items)
    loaded, failed = fetch_and_load(
        sorted(ids),
        lambda i: (
            LegislatorPage.model_validate(client.legislator(i)).data,
            client.fetched_at(legislator_url(i)),
        ),
        lambda result: load.load_legislator(conn, *result),
    )
    load.record_run(conn, "legislators", term, total, loaded, failed)
    print(f"legislators: source {total} seats, {len(ids)} people, loaded {loaded}, failed {failed}")
    return failed == 0


def ingest_bills(client: Client, conn: load.Connection, term: int, since: dt.date | None) -> bool:
    found: dict[int, dt.date | None] = {}
    page, total = 1, 0
    while True:
        listing = BillList.model_validate(client.bill_list(term, page, LIST_ROWS))
        total = listing.total
        found.update((item.id, item.fecha_radicacion) for item in listing.items)
        if not listing.items or page * LIST_ROWS >= total:
            break
        page += 1
    complete = len(found) == total
    if not complete:
        print(f"WARNING: listed {len(found)} of {total} bills", file=sys.stderr)
    ids = [i for i, filed in found.items() if since is None or (filed and filed >= since)]
    loaded, failed = fetch_and_load(
        ids,
        lambda i: (BillPage.model_validate(client.bill(i)).data, client.fetched_at(bill_url(i))),
        lambda result: load.load_bill(conn, *result),
    )
    load.record_run(conn, "bills" if since is None else "bills_since", term, total, loaded, failed)
    print(f"bills: source {total}, selected {len(ids)}, loaded {loaded}, failed {failed}")
    return complete and failed == 0


def main() -> int:
    parser = argparse.ArgumentParser(prog="ingest")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("migrate", help="create or update the database tables")
    for name in ("legislators", "bills"):
        command = commands.add_parser(name)
        command.add_argument("--term", type=int, default=10, help="source term ID (10 = 2026-2030)")
        command.add_argument(
            "--max-age-hours", type=float, default=12, help="reuse cached pages up to this age"
        )
        if name == "bills":
            command.add_argument(
                "--since",
                type=dt.date.fromisoformat,
                help="only bills filed on or after this date; skips status changes on older bills",
            )
    args = parser.parse_args()

    with psycopg.connect(os.environ.get("DATABASE_URL", DEFAULT_DATABASE), autocommit=True) as conn:
        if args.command == "migrate":
            print("applied:", load.migrate(conn, PROJECT / "db" / "migrations") or "nothing new")
            return 0
        client = Client(PROJECT / "ingest" / ".cache", args.max_age_hours)
        try:
            if args.command == "legislators":
                ok = ingest_legislators(client, conn, args.term)
            else:
                ok = ingest_bills(client, conn, args.term, args.since)
        except (SourceError, ValidationError) as error:
            print(f"ERROR: {error}", file=sys.stderr)
            return 1
        finally:
            client.close()
        return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
