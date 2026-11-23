"""Headless web actions with Playwright: read pages and run small routines without any visible window.

Security boundary (this is what keeps "browse the web" from becoming "poke your own PC"):
* http/https only - no file://, chrome://, ftp:// ...
* Every request the page makes (not just the first URL) is checked: hosts that are, or resolve to,
  loopback / private-network / link-local / reserved addresses are blocked, so a web page cannot reach
  this app's own 127.0.0.1 server, your router, or other devices on your network.
* A fresh, cookie-less browser context per call; downloads and service workers are off; images, video
  and fonts are not loaded (faster, lighter).
* Playwright's sync API is bound to one thread, so a single worker thread owns the browser. The
  browser is closed after two idle minutes to free RAM.
"""

from __future__ import annotations

import concurrent.futures
import importlib.util
import ipaddress
import queue
import socket
import threading
import time
import urllib.parse
from typing import Any, Callable

NAV_TIMEOUT_MS = 20_000
MAX_STEPS = 15
IDLE_CLOSE_SECONDS = 120
BLOCKED_RESOURCES = {"image", "media", "font"}
BLOCKED_SUFFIXES = (".local", ".internal", ".lan", ".home", ".localdomain")

Resolver = Callable[[str], list[str]]


def _default_resolver(host: str) -> list[str]:
    return sorted({info[4][0] for info in socket.getaddrinfo(host, None)})


def url_is_public(url: str, resolver: Resolver = _default_resolver) -> tuple[bool, str]:
    """(ok, reason). ok only for http(s) URLs whose host is a public internet address."""
    try:
        parts = urllib.parse.urlparse(url)
    except ValueError:
        return False, "Not a valid address."
    if parts.scheme not in {"http", "https"}:
        return False, "Only http and https addresses are allowed."
    host = (parts.hostname or "").strip("[]").lower()
    if not host:
        return False, "The address has no host."
    if host == "localhost" or host.endswith(BLOCKED_SUFFIXES) or "." not in host and ":" not in host:
        return False, f"{host} is a local name, not a public website."
    try:
        addresses = [host] if _is_ip(host) else resolver(host)
    except OSError:
        return False, f"Could not look up {host}."
    if not addresses:
        return False, f"Could not look up {host}."
    for raw in addresses:
        ip = ipaddress.ip_address(raw.split("%")[0])
        if ip.is_loopback or ip.is_private or ip.is_link_local or ip.is_reserved or ip.is_multicast or ip.is_unspecified:
            return False, f"{host} points to a private or local address, which is blocked."
        if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped and (ip.ipv4_mapped.is_private or ip.ipv4_mapped.is_loopback):
            return False, f"{host} points to a private or local address, which is blocked."
    return True, ""


def _is_ip(host: str) -> bool:
    try:
        ipaddress.ip_address(host)
        return True
    except ValueError:
        return False


class HeadlessError(RuntimeError):
    pass


class HeadlessBrowser:
    def __init__(self, resolver: Resolver = _default_resolver) -> None:
        self._resolver = resolver
        self._jobs: "queue.Queue[tuple[Callable[[], Any], concurrent.futures.Future] | None]" = queue.Queue()
        self._thread: threading.Thread | None = None
        self._start_lock = threading.Lock()
        self._pw: Any = None
        self._browser: Any = None
        self._last_used = 0.0

    @property
    def available(self) -> bool:
        return importlib.util.find_spec("playwright") is not None

    def status(self) -> dict[str, Any]:
        hint = "" if self.available else "Install with: pip install playwright   (then it uses your installed Microsoft Edge - no extra download)."
        return {"available": self.available, "running": self._browser is not None, "hint": hint}

    # -- worker thread -------------------------------------------------------- #

    def _ensure_thread(self) -> None:
        with self._start_lock:
            if self._thread is None or not self._thread.is_alive():
                self._thread = threading.Thread(target=self._worker, daemon=True, name="hanzla-headless")
                self._thread.start()

    def _worker(self) -> None:
        while True:
            try:
                job = self._jobs.get(timeout=15)
            except queue.Empty:
                if self._browser is not None and time.monotonic() - self._last_used > IDLE_CLOSE_SECONDS:
                    self._close_browser()
                continue
            if job is None:
                self._close_browser()
                return
            fn, future = job
            if not future.set_running_or_notify_cancel():
                continue
            try:
                future.set_result(fn())
            except BaseException as exc:  # relay everything to the caller
                future.set_exception(exc)
            self._last_used = time.monotonic()

    def _submit(self, fn: Callable[[], Any], timeout: float = 60.0) -> Any:
        if not self.available:
            raise HeadlessError("Headless web actions need Playwright: pip install playwright")
        self._ensure_thread()
        future: concurrent.futures.Future = concurrent.futures.Future()
        self._jobs.put((fn, future))
        try:
            return future.result(timeout=timeout)
        except concurrent.futures.TimeoutError as exc:
            raise HeadlessError("The page took too long to respond.") from exc

    def _launch(self) -> Any:
        if self._browser is not None:
            return self._browser
        from playwright.sync_api import sync_playwright

        self._pw = sync_playwright().start()
        args = ["--disable-extensions", "--disable-background-networking", "--no-first-run", "--mute-audio"]
        errors: list[str] = []
        for channel in ("msedge", None):  # Edge ships with Windows 10/11, so no browser download is needed
            try:
                kwargs: dict[str, Any] = {"headless": True, "args": args}
                if channel:
                    kwargs["channel"] = channel
                self._browser = self._pw.chromium.launch(**kwargs)
                return self._browser
            except Exception as exc:
                errors.append(str(exc).splitlines()[0])
        self._close_browser()
        raise HeadlessError("Could not start a headless browser. Run: python -m playwright install chromium  (" + "; ".join(errors) + ")")

    def _close_browser(self) -> None:
        for closer in (lambda: self._browser and self._browser.close(), lambda: self._pw and self._pw.stop()):
            try:
                closer()
            except Exception:
                pass
        self._browser = self._pw = None

    def shutdown(self) -> None:
        if self._thread is not None and self._thread.is_alive():
            self._jobs.put(None)

    # -- one isolated page ------------------------------------------------------ #

    def _new_context(self) -> Any:
        browser = self._launch()
        context = browser.new_context(
            accept_downloads=False, service_workers="block", java_script_enabled=True,
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) HanzlaAI-Headless",
        )
        context.set_default_timeout(NAV_TIMEOUT_MS)

        def guard(route: Any) -> None:
            request = route.request
            if request.resource_type in BLOCKED_RESOURCES:
                route.abort()
                return
            ok, _why = url_is_public(request.url, self._resolver)
            route.abort() if not ok else route.continue_()

        context.route("**/*", guard)
        return context

    # -- public actions ------------------------------------------------------------- #

    def fetch_text(self, url: str, selector: str = "", max_chars: int = 6000) -> dict[str, str]:
        ok, why = url_is_public(url, self._resolver)
        if not ok:
            raise HeadlessError(why)
        selector = selector.strip()[:200]

        def job() -> dict[str, str]:
            context = self._new_context()
            try:
                page = context.new_page()
                page.goto(url, wait_until="domcontentloaded", timeout=NAV_TIMEOUT_MS)
                if selector:
                    parts = [t.strip() for t in page.locator(selector).all_inner_texts()[:20] if t.strip()]
                    text = "\n".join(parts)
                else:
                    text = page.evaluate("() => document.body ? document.body.innerText : ''")
                return {"url": page.url, "title": page.title()[:200], "text": " ".join(str(text).split())[:max_chars]}
            finally:
                context.close()

        return self._submit(job)

    def run_routine(self, steps: list[dict[str, Any]]) -> list[str]:
        """Small scripted routine. Allowed actions: goto, click, fill, press, wait, extract."""
        if not isinstance(steps, list) or not 1 <= len(steps) <= MAX_STEPS:
            raise HeadlessError(f"A routine needs 1-{MAX_STEPS} steps.")
        for step in steps:
            if not isinstance(step, dict) or step.get("action") not in {"goto", "click", "fill", "press", "wait", "extract"}:
                raise HeadlessError("Unknown routine step.")
            if step["action"] == "goto":
                ok, why = url_is_public(str(step.get("url", "")), self._resolver)
                if not ok:
                    raise HeadlessError(why)
        if steps[0].get("action") != "goto":
            raise HeadlessError("A routine must start with a 'goto' step.")

        def job() -> list[str]:
            context = self._new_context()
            out: list[str] = []
            try:
                page = context.new_page()
                for step in steps:
                    action = step["action"]
                    selector = str(step.get("selector", ""))[:200]
                    if action == "goto":
                        page.goto(str(step["url"]), wait_until="domcontentloaded", timeout=NAV_TIMEOUT_MS)
                    elif action == "click":
                        page.click(selector, timeout=10_000)
                    elif action == "fill":
                        page.fill(selector, str(step.get("value", ""))[:500], timeout=10_000)
                    elif action == "press":
                        page.keyboard.press(str(step.get("key", "Enter"))[:20])
                    elif action == "wait":
                        page.wait_for_timeout(min(10_000, int(float(step.get("seconds", 1)) * 1000)))
                    elif action == "extract":
                        text = page.locator(selector or "body").first.inner_text(timeout=10_000)
                        out.append(" ".join(text.split())[:3000])
                return out
            finally:
                context.close()

        return self._submit(job, timeout=90)
