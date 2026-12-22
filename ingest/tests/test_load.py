"""Runs against a throwaway schema-only database created on the development server."""

import datetime as dt
import os
import uuid

import psycopg
import pytest
from psycopg import sql

from colsenate_ingest.cli import DEFAULT_DATABASE, PROJECT
from colsenate_ingest.load import load_bill, load_legislator, migrate
from colsenate_ingest.models import BillPage, LegislatorPage

NOW = dt.datetime(2026, 12, 22, tzinfo=dt.UTC)
TABLES = ["bills", "bill_authors", "bill_status_events", "legislators", "memberships", "parties"]


@pytest.fixture
def conn():
    server = os.environ.get("DATABASE_URL", DEFAULT_DATABASE)
    name = f"colsenate_test_{uuid.uuid4().hex[:8]}"
    with psycopg.connect(server, autocommit=True) as admin:
        admin.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name)))
        try:
            with psycopg.connect(server, dbname=name, autocommit=True) as connection:
                migrate(connection, PROJECT / "db" / "migrations")
                yield connection
        finally:
            admin.execute(sql.SQL("DROP DATABASE {}").format(sql.Identifier(name)))


def snapshot(conn):
    return {t: conn.execute(f"SELECT * FROM {t} ORDER BY 1, 2").fetchall() for t in TABLES}


def test_loading_twice_changes_nothing(conn, fixture):
    def load_all():
        for name in ("bill_law", "bill_withdrawn"):
            load_bill(conn, BillPage.model_validate(fixture(name)).data, NOW)
        load_legislator(conn, LegislatorPage.model_validate(fixture("legislator")).data, NOW)

    load_all()
    first = snapshot(conn)
    assert len(first["bills"]) == 2 and len(first["memberships"]) == 1
    load_all()
    assert snapshot(conn) == first


def test_older_page_does_not_backdate_a_legislator(conn, fixture):
    bill = BillPage.model_validate(fixture("bill_withdrawn")).data
    load_bill(conn, bill, NOW)
    load_bill(conn, bill, NOW - dt.timedelta(hours=1))
    assert conn.execute("SELECT fetched_at FROM legislators").fetchone() == (NOW,)


def test_removed_events_disappear(conn, fixture):
    page = fixture("bill_withdrawn")
    load_bill(conn, BillPage.model_validate(page).data, NOW)
    del page["data"]["proyecto_ley_estado"][0]
    load_bill(conn, BillPage.model_validate(page).data, NOW)
    status, events = conn.execute(
        "SELECT current_status, (SELECT count(*) FROM bill_status_events) FROM bills"
    ).fetchone()
    assert status != "Retirado por el Autor" and events == 2


def test_search_ignores_accents(conn, fixture):
    load_bill(conn, BillPage.model_validate(fixture("bill_law")).data, NOW)
    query = "SELECT count(*) FROM bills WHERE search @@ websearch_to_tsquery('public.es', %s)"
    for text in ("reforma tributaria", "evasión", "evasion"):
        assert conn.execute(query, (text,)).fetchone() == (1,), text


def test_migrating_again_does_nothing(conn):
    assert migrate(conn, PROJECT / "db" / "migrations") == []
