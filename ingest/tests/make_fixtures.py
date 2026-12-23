"""Rebuild the fixtures from the local page cache: python tests/make_fixtures.py

Emails and contact accounts are replaced so that no personal data is committed.
"""

import json
import re
from pathlib import Path
from typing import Any

from colsenate_ingest.sources.congreso_visible import Client, bill_url, legislator_url

HERE = Path(__file__).parent
EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
PRIVATE = {"fechaNacimiento": "1900-01-01", "cuenta": "contact@example.com", "perfil_educativo": ""}


def scrub(value: Any) -> Any:
    if isinstance(value, dict):
        return {k: PRIVATE[k] if k in PRIVATE and v else scrub(v) for k, v in value.items()}
    if isinstance(value, list):
        return [scrub(v) for v in value]
    return EMAIL.sub("staff@example.com", value) if isinstance(value, str) else value


def main() -> None:
    client = Client(HERE.parent / ".cache", max_age_hours=24)
    pages = {
        "bill_law": bill_url(12558),
        "bill_withdrawn": bill_url(15374),
        "legislator": legislator_url(28491),
    }
    for name, url in pages.items():
        data = scrub({"data": client.page(url)["data"]})
        text = json.dumps(data, ensure_ascii=False, indent=1)
        (HERE / "fixtures" / f"{name}.json").write_text(text + "\n", "utf-8")
    client.close()


if __name__ == "__main__":
    main()
