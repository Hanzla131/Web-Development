"""Launch-key / cookie / host protections of the local server, against a real 127.0.0.1 socket."""

from __future__ import annotations

import http.client
import json
import re
import threading
from http.server import ThreadingHTTPServer

import pytest

from jarvis import web


@pytest.fixture()
def server():
    handler = web.JarvisWebHandler
    srv = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = srv.server_port
    old = (handler.allowed_hosts, handler.require_cookie)
    handler.allowed_hosts, handler.require_cookie = {f"127.0.0.1:{port}"}, True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield port
    srv.shutdown()
    srv.server_close()
    handler.allowed_hosts, handler.require_cookie = old


def _get(port: int, path: str, headers: dict[str, str] | None = None):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    conn.request("GET", path, headers=headers or {})
    resp = conn.getresponse()
    body = resp.read()
    return resp.status, body, resp


def test_page_needs_one_time_launch_key(server: int) -> None:
    assert _get(server, "/")[0] == 403
    nonce = web.new_launch_nonce()
    status, body, resp = _get(server, f"/?launch={nonce}")
    assert status == 200 and b"__HANZLA_TOKEN__" not in body
    cookie = resp.getheader("Set-Cookie") or ""
    assert "HttpOnly" in cookie and "SameSite=Strict" in cookie
    assert _get(server, f"/?launch={nonce}")[0] == 403  # single use


def test_api_requires_token_cookie_and_local_host(server: int) -> None:
    status, body, resp = _get(server, f"/?launch={web.new_launch_nonce()}")
    token = re.search(rb'hanzla-token" content="([^"]+)"', body).group(1).decode()
    cookie = resp.getheader("Set-Cookie").split(";")[0]
    good = {"X-Hanzla-Token": token, "Cookie": cookie}
    assert _get(server, "/api/voice/level", good)[0] == 200
    assert _get(server, "/api/voice/level", {"X-Hanzla-Token": token})[0] == 403          # token alone is not enough
    assert _get(server, "/api/voice/level", {"Cookie": cookie})[0] == 403                 # cookie alone is not enough
    assert _get(server, "/api/voice/level", {**good, "Host": "attacker.example"})[0] == 403  # DNS rebinding
    assert _get(server, "/api/voice/level", {**good, "Origin": "https://attacker.example"})[0] == 403


def test_security_headers_and_fonts(server: int) -> None:
    status, _body, resp = _get(server, "/fonts/plus-jakarta-sans-latin-400-normal.woff2")
    assert status == 200 and resp.getheader("Content-Type") == "font/woff2"
    csp = resp.getheader("Content-Security-Policy") or ""
    assert "default-src 'self'" in csp and "object-src 'none'" in csp and "frame-ancestors 'none'" in csp
    assert "http://" not in csp.replace("https://i.scdn.co", "")
