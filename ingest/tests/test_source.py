import httpx
import pytest

from colsenate_ingest.sources.congreso_visible import Client, SourceError, extract_page_props

PAGE = (
    '<script id="__NEXT_DATA__" type="application/json">'
    '{"props":{"pageProps":{"ok":true}}}</script>'
)


def make_client(tmp_path, handler):
    return Client(tmp_path, 1, transport=httpx.MockTransport(handler), backoff=0)


def test_reads_embedded_data():
    assert extract_page_props(PAGE) == {"ok": True}


@pytest.mark.parametrize("html", ["<html></html>", PAGE.replace("pageProps", "other")])
def test_changed_page_is_an_error(html):
    with pytest.raises(SourceError):
        extract_page_props(html)


def test_retries_server_errors_then_caches(tmp_path):
    replies = iter([httpx.Response(503), httpx.Response(200, text=PAGE)])
    client = make_client(tmp_path, lambda request: next(replies))
    assert client.page("https://example.com/a") == {"ok": True}
    assert client.page("https://example.com/a") == {"ok": True}  # no third reply needed
    assert client.fetched_at("https://example.com/a").tzinfo


def test_does_not_retry_missing_pages(tmp_path):
    calls = []

    def handler(request):
        calls.append(request)
        return httpx.Response(404)

    with pytest.raises(SourceError, match="404"):
        make_client(tmp_path, handler).page("https://example.com/a")
    assert len(calls) == 1
