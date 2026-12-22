import datetime as dt

import pytest
from pydantic import ValidationError

from colsenate_ingest.models import BillPage, LegislatorPage, clean_html, plain_text


def test_enacted_bill(fixture):
    bill = BillPage.model_validate(fixture("bill_law")).data
    assert bill.numero_camara == "118/22"
    assert bill.official_title.endswith("y se dictan otras disposiciones.")
    assert bill.law_number == "Ley 2277 de 2022"
    assert bill.enactment.fecha == dt.date(2022, 12, 13)
    assert [a.persona.apellidos for a in bill.outside_authors] == ["Ocampo Gaviria"]


def test_withdrawn_bill(fixture):
    bill = BillPage.model_validate(fixture("bill_withdrawn")).data
    assert bill.ordered_events[0].tipo_estado.nombre == "Retirado por el Autor"
    assert bill.enactment is None and bill.law_number is None
    assert [a.congresista.persona.id for a in bill.legislative_authors] == [27912]


def test_same_day_events_keep_source_order(fixture):
    page = fixture("bill_withdrawn")
    events = page["data"]["proyecto_ley_estado"]
    for event in events:
        event["fecha"] = "2026-10-01"
    ordered = BillPage.model_validate(page).data.ordered_events
    assert [e.id for e in ordered] == [e["id"] for e in events]


@pytest.mark.parametrize("field", ["titulo", "proyecto_ley_estado", "cuatrienio"])
def test_missing_bill_field_fails(fixture, field):
    page = fixture("bill_law")
    del page["data"][field]
    with pytest.raises(ValidationError):
        BillPage.model_validate(page)


@pytest.mark.parametrize("name, page", [("bill_law", BillPage), ("legislator", LegislatorPage)])
def test_private_data_is_dropped(fixture, name, page):
    assert "@example.com" in str(fixture(name))
    kept = page.model_validate(fixture(name)).model_dump_json()
    assert "@" not in kept
    assert "1900-01-01" not in kept


def test_html_is_cleaned():
    dirty = '<p onclick="x()">Uno &amp; dos</p><script>alert(1)</script><p>tres</p>'
    assert clean_html(dirty) == "<p>Uno &amp; dos</p><p>tres</p>"
    assert plain_text(clean_html(dirty)) == "Uno & dos tres"
    assert clean_html("<p>&nbsp;</p>") is None
