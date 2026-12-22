"""Writes validated records to PostgreSQL. Loading the same data twice changes nothing."""

import datetime as dt
from pathlib import Path
from typing import Any

import psycopg

from .models import (
    CHAMBERS,
    Bill,
    Legislator,
    Party,
    Person,
    Term,
    blank_to_none,
    clean_html,
    plain_text,
)
from .sources.congreso_visible import SOURCE, bill_url, legislator_url

Connection = psycopg.Connection[tuple[Any, ...]]


def migrate(conn: Connection, directory: Path) -> list[str]:
    files = sorted(directory.glob("*.sql"))
    if not files:
        raise FileNotFoundError(f"no migrations in {directory}")
    applied = []
    with conn.transaction():
        conn.execute("SELECT pg_advisory_xact_lock(7238461)")
        conn.execute("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)")
        done = {row[0] for row in conn.execute("SELECT name FROM schema_migrations")}
        for file in files:
            if file.name in done:
                continue
            conn.execute(file.read_bytes())
            conn.execute("INSERT INTO schema_migrations VALUES (%s)", (file.name,))
            applied.append(file.name)
    return applied


def _term(conn: Connection, term: Term) -> None:
    conn.execute(
        """INSERT INTO terms VALUES (%s, %s, %s, %s) ON CONFLICT (id) DO UPDATE
           SET name = excluded.name, start_year = excluded.start_year,
               end_year = excluded.end_year""",
        (term.id, term.nombre, term.start_year, term.end_year),
    )


def _party(conn: Connection, party: Party | None) -> int | None:
    if party is None:
        return None
    conn.execute(
        """INSERT INTO parties VALUES (%s, %s, %s) ON CONFLICT (id) DO UPDATE
           SET name = excluded.name, color = coalesce(excluded.color, parties.color)""",
        (party.id, party.nombre.strip(), party.color),
    )
    return party.id


def _person(conn: Connection, person: Person, fetched_at: dt.datetime) -> None:
    conn.execute(
        """INSERT INTO legislators VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
           ON CONFLICT (id) DO UPDATE
           SET first_names = excluded.first_names, last_names = excluded.last_names,
               photo_path = coalesce(excluded.photo_path, legislators.photo_path),
               fetched_at = greatest(excluded.fetched_at, legislators.fetched_at)""",
        (
            person.id,
            person.nombres.strip(),
            person.apellidos.strip(),
            person.photo_path,
            SOURCE,
            str(person.id),
            legislator_url(person.id),
            fetched_at,
        ),
    )


def load_legislator(conn: Connection, person: Legislator, fetched_at: dt.datetime) -> None:
    with conn.transaction():
        _person(conn, person, fetched_at)
        for seat in person.congresista.detalle:
            _term(conn, seat.cuatrienio)
            conn.execute(
                """INSERT INTO memberships VALUES (%s, %s, %s, %s, %s)
                   ON CONFLICT (legislator_id, term_id, chamber) DO UPDATE
                   SET party_id = excluded.party_id, constituency = excluded.constituency""",
                (
                    person.id,
                    seat.cuatrienio_id,
                    CHAMBERS[seat.corporacion_id],
                    _party(conn, seat.partido),
                    seat.circunscripcion.nombre.strip() if seat.circunscripcion else None,
                ),
            )


def load_bill(conn: Connection, bill: Bill, fetched_at: dt.datetime) -> None:
    events = bill.ordered_events
    current = events[0] if events else None
    enactment = bill.enactment
    summary = clean_html(bill.sinopsis)
    row = {
        "id": bill.id,
        "term_id": bill.cuatrienio.id,
        "origin_chamber": CHAMBERS[bill.corporacion_id] if bill.corporacion_id else None,
        "number_camara": blank_to_none(bill.numero_camara),
        "number_senado": blank_to_none(bill.numero_senado),
        "title": bill.official_title,
        "alias": blank_to_none(bill.alias),
        "summary_html": summary,
        "summary_text": plain_text(summary),
        "bill_type": bill.tipo_proyecto_ley.nombre if bill.tipo_proyecto_ley else None,
        "initiative": bill.iniciativa.nombre if bill.iniciativa else None,
        "topic": bill.tema_principal.nombre if bill.tema_principal else None,
        "secondary_topic": bill.tema_secundario.nombre if bill.tema_secundario else None,
        "filed_on": bill.fecha_radicacion,
        "merged_into_id": bill.se_acumula_a_id,
        "current_status_id": current.tipo_estado.id if current else None,
        "current_status": current.tipo_estado.nombre if current else None,
        "current_status_on": current.fecha if current else None,
        "law_number": bill.law_number,
        "enacted_on": enactment.fecha if enactment else None,
        "source": SOURCE,
        "source_id": str(bill.id),
        "source_url": bill_url(bill.id),
        "fetched_at": fetched_at,
    }
    columns = ", ".join(row)
    values = ", ".join(f"%({name})s" for name in row)
    updates = ", ".join(f"{name} = excluded.{name}" for name in row if name != "id")

    with conn.transaction():
        _term(conn, bill.cuatrienio)
        # Only the fixed column names above are interpolated; values are bound.
        conn.execute(
            f"INSERT INTO bills ({columns}) VALUES ({values}) "
            f"ON CONFLICT (id) DO UPDATE SET {updates}",
            row,
        )

        conn.execute("DELETE FROM bill_authors WHERE bill_id = %s", (bill.id,))
        authors: list[tuple[int | None, str | None, int | None]] = []
        seen: set[int] = set()
        for author in bill.legislative_authors:
            person, seat = author.congresista.persona, author.congresista.seat
            if person.id in seen:
                continue
            seen.add(person.id)
            _person(conn, person, fetched_at)
            authors.append((person.id, None, _party(conn, seat.partido) if seat else None))
        for outside in bill.outside_authors:
            name = f"{outside.persona.nombres.strip()} {outside.persona.apellidos.strip()}"
            authors.append((None, name.strip(), None))
        for position, (legislator_id, name_, party_id) in enumerate(authors):
            conn.execute(
                "INSERT INTO bill_authors VALUES (%s, %s, %s, %s, %s)",
                (bill.id, position, legislator_id, name_, party_id),
            )

        conn.execute("DELETE FROM bill_status_events WHERE bill_id = %s", (bill.id,))
        for position, event in enumerate(events):
            conn.execute(
                "INSERT INTO bill_status_events VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                (
                    event.id,
                    bill.id,
                    position,
                    event.fecha,
                    event.tipo_estado.id,
                    event.tipo_estado.nombre,
                    CHAMBERS[event.corporacion_id] if event.corporacion_id else None,
                    blank_to_none(event.nota),
                    blank_to_none(event.gaceta_texto),
                    blank_to_none(event.gaceta_url),
                ),
            )


def record_run(
    conn: Connection, kind: str, term: int, source_total: int, loaded: int, failed: int
) -> None:
    conn.execute(
        """INSERT INTO ingest_runs (kind, term_id, source_total, loaded, failed)
           VALUES (%s, %s, %s, %s, %s)""",
        (kind, term, source_total, loaded, failed),
    )
