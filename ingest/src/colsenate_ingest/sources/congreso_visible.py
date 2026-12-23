"""Reads the public pages of Congreso Visible (Universidad de los Andes).

The site embeds each page's data as JSON in a __NEXT_DATA__ script tag.
"""

import datetime as dt
import hashlib
import json
import re
import threading
import time
from pathlib import Path
from typing import Any

import httpx

SOURCE = "congreso_visible"
BASE = "https://congresovisible.uniandes.edu.co"
MAX_CONCURRENT = 2
USER_AGENT = "legislative-data-research/0.1"

_NEXT_DATA = re.compile(
    r'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>', re.DOTALL
)


class SourceError(RuntimeError):
    """The source could not be read or no longer has the expected shape."""


def extract_page_props(html: str) -> dict[str, Any]:
    match = _NEXT_DATA.search(html)
    if not match:
        raise SourceError("page has no __NEXT_DATA__ block")
    try:
        props = json.loads(match[1])["props"]["pageProps"]
    except (ValueError, KeyError, TypeError) as error:
        raise SourceError(f"unreadable __NEXT_DATA__ block: {error}") from error
    if not isinstance(props, dict):
        raise SourceError("pageProps is not an object")
    return props


def bill_url(bill_id: int) -> str:
    return f"{BASE}/proyectos-de-ley/p/{bill_id}"


def legislator_url(person_id: int) -> str:
    return f"{BASE}/congresistas/perfil/p/{person_id}"


class Client:
    def __init__(
        self,
        cache_dir: Path,
        max_age_hours: float,
        transport: httpx.BaseTransport | None = None,
        backoff: float = 2.0,
    ) -> None:
        self._cache_dir = cache_dir
        self._max_age = max_age_hours * 3600
        self._backoff = backoff
        self._slots = threading.Semaphore(MAX_CONCURRENT)
        self._http = httpx.Client(
            timeout=45,
            follow_redirects=True,
            headers={"User-Agent": USER_AGENT},
            transport=transport,
        )

    def close(self) -> None:
        self._http.close()

    def page(self, url: str, params: dict[str, int] | None = None) -> dict[str, Any]:
        full = str(httpx.URL(url, params=params) if params else httpx.URL(url))
        cached = self._cache_path(full)
        if cached.exists() and time.time() - cached.stat().st_mtime < self._max_age:
            data: dict[str, Any] = json.loads(cached.read_text("utf-8"))
            return data
        props = extract_page_props(self._get(full))
        self._cache_dir.mkdir(parents=True, exist_ok=True)
        partial = cached.with_suffix(".tmp")
        partial.write_text(json.dumps(props, ensure_ascii=False), "utf-8")
        partial.replace(cached)
        return props

    def _cache_path(self, full_url: str) -> Path:
        return self._cache_dir / f"{hashlib.sha256(full_url.encode()).hexdigest()}.json"

    def fetched_at(self, url: str) -> dt.datetime:
        """When the cached copy of a page was downloaded."""
        modified = self._cache_path(str(httpx.URL(url))).stat().st_mtime
        return dt.datetime.fromtimestamp(modified, dt.UTC)

    def _get(self, url: str, attempts: int = 4) -> str:
        problem = ""
        for attempt in range(attempts):
            if attempt:
                time.sleep(self._backoff * 2 ** (attempt - 1))
            try:
                with self._slots:
                    response = self._http.get(url)
            except httpx.TransportError as error:
                problem = repr(error)
                continue
            if response.status_code == 200:
                return response.text
            problem = f"HTTP {response.status_code}"
            if response.status_code != 429 and response.status_code < 500:
                break
        raise SourceError(f"{url}: {problem}")

    def bill_list(self, term: int, page: int, rows: int) -> dict[str, Any]:
        return self.page(
            f"{BASE}/proyectos-de-ley", {"cuatrienio": term, "page": page, "rows": rows}
        )

    def bill(self, bill_id: int) -> dict[str, Any]:
        return self.page(bill_url(bill_id))

    def legislator_list(self, term: int, chamber_id: int) -> dict[str, Any]:
        return self.page(
            f"{BASE}/congresistas",
            {"corporacion": chamber_id, "cuatrienio": term, "page": 1, "rows": 1000},
        )

    def legislator(self, person_id: int) -> dict[str, Any]:
        return self.page(legislator_url(person_id))
