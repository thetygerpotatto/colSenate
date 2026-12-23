"""The parts of the source data that we keep.

Unknown fields are dropped, which is how staff emails, contact details and birth
data stay out of the database. A missing required field raises an error.
"""

import datetime as dt
import html
import re

import nh3
from pydantic import BaseModel, ConfigDict, Field

CHAMBERS = {1: "camara", 2: "senado"}
ENACTED_STATUS_ID = 40
_LAW = re.compile(r"\bLey\s+(\d[\d.]*)\s+de\s+(\d{4})", re.IGNORECASE)


class Model(BaseModel):
    model_config = ConfigDict(extra="ignore")


class Named(Model):
    id: int
    nombre: str


class Party(Named):
    color: str | None = None


class Term(Named):
    start_year: int = Field(alias="fechaInicio")
    end_year: int = Field(alias="fechaFin")


class Image(Model):
    imagen: str | None


class Seat(Model):
    corporacion_id: int
    cuatrienio_id: int
    partido: Party | None


class SeatWithPlace(Seat):
    cuatrienio: Term
    circunscripcion: Named | None


class Person(Model):
    id: int
    nombres: str
    apellidos: str
    imagenes: list[Image] = []

    @property
    def photo_path(self) -> str | None:
        # The source lists several sizes, smallest first.
        paths = [i.imagen for i in self.imagenes if i.imagen]
        return paths[-1] if paths else None


class LegislatorListItem(Model):
    persona_id: int


class LegislatorList(Model):
    items: list[LegislatorListItem] = Field(alias="ListaInicial")
    total: int = Field(alias="TotalInicial")


class Congressperson(Model):
    detalle: list[SeatWithPlace]


class Legislator(Person):
    congresista: Congressperson


class LegislatorPage(Model):
    data: Legislator


class BillListItem(Model):
    id: int
    fecha_radicacion: dt.date | None


class BillList(Model):
    items: list[BillListItem] = Field(alias="ListProyectos")
    total: int = Field(alias="TotalProyectos")


class AuthorCongressperson(Model):
    persona: Person = Field(alias="persona_autor_legislativo")
    seat: Seat | None = Field(alias="detalle_proyecto")


class LegislativeAuthor(Model):
    congresista: AuthorCongressperson = Field(alias="congresista_autor_legislativo")


class OutsideAuthor(Model):
    persona: Person


class StatusEvent(Model):
    id: int
    fecha: dt.date | None
    nota: str | None
    gaceta_texto: str | None
    gaceta_url: str | None
    corporacion_id: int | None
    tipo_estado: Named


class Bill(Model):
    id: int
    cuatrienio: Term
    corporacion_id: int | None
    titulo: str
    alias: str | None
    fecha_radicacion: dt.date | None
    numero_camara: str | None
    numero_senado: str | None
    sinopsis: str | None
    se_acumula_a_id: int | None
    tipo_proyecto_ley: Named | None
    iniciativa: Named | None
    tema_principal: Named | None
    tema_secundario: Named | None
    legislative_authors: list[LegislativeAuthor] = Field(
        alias="proyecto_ley_autor_legislativos_cliente"
    )
    outside_authors: list[OutsideAuthor] = Field(alias="proyecto_ley_autor_personas")
    events: list[StatusEvent] = Field(alias="proyecto_ley_estado")

    @property
    def official_title(self) -> str:
        """The source appends its own short name in brackets: "... [Reforma tributaria]"."""
        title, alias = self.titulo.strip(), (self.alias or "").strip()
        return title.removesuffix(f"[{alias}]").strip() or title

    @property
    def ordered_events(self) -> list[StatusEvent]:
        """Most recent first. Ties keep the source's order; undated events go last."""
        return sorted(self.events, key=lambda e: e.fecha or dt.date.min, reverse=True)

    @property
    def enactment(self) -> StatusEvent | None:
        return next((e for e in self.ordered_events if e.tipo_estado.id == ENACTED_STATUS_ID), None)

    @property
    def law_number(self) -> str | None:
        event = self.enactment
        match = _LAW.search(event.nota or "") if event else None
        return f"Ley {match[1].replace('.', '')} de {match[2]}" if match else None


class BillPage(Model):
    data: Bill


def clean_html(value: str | None) -> str | None:
    if not value:
        return None
    cleaned = nh3.clean(value, tags={"p", "br", "strong", "em", "ul", "ol", "li"}, attributes={})
    return cleaned.strip() if plain_text(cleaned) else None


def plain_text(value: str | None) -> str | None:
    if not value:
        return None
    spaced = re.sub(r"<(?:br|/p|/li)[^>]*>", " ", value)
    text = html.unescape(nh3.clean(spaced, tags=set()))
    return " ".join(text.split()) or None


def blank_to_none(value: str | None) -> str | None:
    return (value or "").strip() or None
