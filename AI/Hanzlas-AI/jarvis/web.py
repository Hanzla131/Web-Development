from __future__ import annotations

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import html
import json
import os
from pathlib import Path
import secrets
import urllib.parse
import webbrowser

from jarvis.api import Api, ApiError
from jarvis.assistant import build_assistant
from jarvis.config import configure_console
from jarvis.voice import NO_SPEECH, Listener, configure_speech, speak_text


ROOT = Path(__file__).resolve().parent.parent
WEB_ROOT = ROOT / "web"
DEFAULT_PORT = 8765
TOKEN_HEADER = "X-Hanzla-Token"
TOKEN_PLACEHOLDER = "__HANZLA_TOKEN__"

# Per-run secrets. The page gets the token from the server; other websites in your browser never can.
SESSION_TOKEN = secrets.token_urlsafe(24)
SESSION_COOKIE = "hanzla_session"
COOKIE_VALUE = secrets.token_urlsafe(24)
_LAUNCH_NONCES: set[str] = set()
_NONCE_LOCK = __import__("threading").Lock()


def new_launch_nonce() -> str:
    """One-time key for the first page load. Without it (desktop/browser launch modes) / and the token stay private."""
    nonce = secrets.token_urlsafe(18)
    with _NONCE_LOCK:
        _LAUNCH_NONCES.add(nonce)
    return nonce


def _consume_nonce(nonce: str) -> bool:
    with _NONCE_LOCK:
        if nonce in _LAUNCH_NONCES:
            _LAUNCH_NONCES.discard(nonce)
            return True
    return False


class JarvisWebHandler(SimpleHTTPRequestHandler):
    assistant = build_assistant()
    listener = Listener(
        transcriber=assistant.services.transcriber,  # type: ignore[union-attr]
        allow_cloud=assistant.services.config.allow_cloud_stt,  # type: ignore[union-attr]
    )
    api = Api(assistant, listener)
    allowed_hosts: set[str] = set()
    require_cookie = False  # switched on by main(): pages then need a one-time launch key

    # Windows can have .css/.js registered as text/plain in the registry, which makes
    # browsers ignore the stylesheet. Pin the types so the UI always loads.
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".json": "application/json",
        ".svg": "image/svg+xml",
        ".woff2": "font/woff2",
    }

    def __init__(self, *args: object, **kwargs: object) -> None:
        super().__init__(*args, directory=str(WEB_ROOT), **kwargs)

    # ---------------------------------------------------------------- security -- #

    def _authorized(self) -> bool:
        """Localhost-only: reject foreign Host headers (DNS rebinding), bad Origins, bad tokens."""
        host = (self.headers.get("Host") or "").lower()
        if self.allowed_hosts and host not in self.allowed_hosts:
            return False
        origin = self.headers.get("Origin")
        if origin:
            origin_host = urllib.parse.urlparse(origin).netloc.lower()
            if self.allowed_hosts and origin_host not in self.allowed_hosts:
                return False
        if self.require_cookie and not self._has_cookie():
            return False
        supplied = self.headers.get(TOKEN_HEADER) or ""
        return secrets.compare_digest(supplied, SESSION_TOKEN)

    def _has_cookie(self) -> bool:
        for part in (self.headers.get("Cookie") or "").split(";"):
            name, _, value = part.strip().partition("=")
            if name == SESSION_COOKIE and secrets.compare_digest(value, COOKIE_VALUE):
                return True
        return False

    def _host_ok(self) -> bool:
        host = (self.headers.get("Host") or "").lower()
        return not self.allowed_hosts or host in self.allowed_hosts

    def end_headers(self) -> None:
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; img-src 'self' data: blob: https://i.scdn.co; style-src 'self' 'unsafe-inline'; "
            "font-src 'self'; media-src 'self' blob:; script-src 'self'; connect-src 'self'; "
            "object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
        )
        super().end_headers()

    # --------------------------------------------------------------------- GET -- #

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send_json(
                {
                    "ok": True,
                    "voice": self.listener.available,
                    "voice_error": self.listener.error,
                    "ai": self.assistant.context.llm.available,
                }
            )
            return
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith("/api/") and self._handle_api_get(parsed) is True:
            return
        if parsed.path in {"/", "/index.html", "/spotlight.html"}:
            if not self._host_ok():
                self.send_error(403)
                return
            set_cookie = False
            if self.require_cookie and not self._has_cookie():
                launch = urllib.parse.parse_qs(parsed.query).get("launch", [""])[0]
                if not _consume_nonce(launch):
                    self.send_error(403, "Open Hanzla's AI from its own window or launcher.")
                    return
                set_cookie = True
            name = "spotlight.html" if parsed.path == "/spotlight.html" else "index.html"
            page = (WEB_ROOT / name).read_text(encoding="utf-8").replace(TOKEN_PLACEHOLDER, SESSION_TOKEN)
            data = page.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            if set_cookie:
                self.send_header("Set-Cookie", f"{SESSION_COOKIE}={COOKIE_VALUE}; Path=/; HttpOnly; SameSite=Strict")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

    def _handle_api_get(self, parsed: urllib.parse.ParseResult) -> bool:
        query = {k: v[0] for k, v in urllib.parse.parse_qs(parsed.query).items()}
        if parsed.path == "/api/spotify/callback":  # browser redirect from Spotify; protected by `state`
            self._spotify_callback(query)
            return True
        if not self._authorized():
            self._send_json({"ok": False, "error": "Not authorised."}, status=403)
            return True
        try:
            self._send_json(self.api.get(parsed.path, query))
        except ApiError as exc:
            self._send_json({"ok": False, "error": str(exc)}, status=exc.status)
        except Exception as exc:  # never crash the server on a bad request
            self._send_json({"ok": False, "error": f"Internal error: {exc}"}, status=500)
        return True

    def _spotify_callback(self, query: dict[str, str]) -> None:
        if not self._host_ok():
            self.send_error(403)
            return
        try:
            if query.get("error"):
                raise RuntimeError(f"Spotify said: {query['error']}")
            self.api.s.spotify.finish_login(query.get("code", ""), query.get("state", ""))
            message = "Spotify connected. You can close this tab and return to Hanzla's AI."
        except Exception as exc:
            message = f"Spotify connection failed: {exc}"
        data = (
            "<!doctype html><meta charset='utf-8'><title>Spotify</title>"
            "<body style='font-family:Segoe UI,sans-serif;background:#0b1020;color:#fff;padding:3rem'>"
            f"<h2>{html.escape(message)}</h2></body>"
        ).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    # -------------------------------------------------------------------- POST -- #

    def do_POST(self) -> None:
        if self._authorized() is False:
            self._send_json({"ok": False, "error": "Not authorised."}, status=403)
            return
        if self.path == "/api/command":
            self._handle_command()
            return
        if self.path == "/api/listen":
            self._handle_listen()
            return
        if self.path == "/api/speak":
            self._handle_speak()
            return
        if self.path.startswith("/api/") and self._handle_api_post() is True:
            return
        self.send_error(404)

    def _handle_api_post(self) -> bool:
        body = self._read_json()
        if body is None:
            self._send_json({"ok": False, "error": "Invalid request."}, status=400)
            return True
        path = urllib.parse.urlparse(self.path).path
        if path == "/api/chat/stream":
            self._stream_chat(body)
            return True
        try:
            self._send_json(self.api.post(path, body))
        except ApiError as exc:
            self._send_json({"ok": False, "error": str(exc)}, status=exc.status)
        except Exception as exc:
            self._send_json({"ok": False, "error": f"Internal error: {exc}"}, status=500)
        return True

    def _stream_chat(self, body: dict[str, object]) -> None:
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        self.end_headers()
        try:
            for event in self.api.chat_stream(body):
                self.wfile.write((json.dumps(event) + "\n").encode("utf-8"))
                self.wfile.flush()
        except ApiError as exc:
            self._write_event({"type": "error", "text": str(exc)})
        except (BrokenPipeError, ConnectionResetError):
            return  # the user pressed Stop or closed the tab
        except Exception as exc:
            self._write_event({"type": "error", "text": f"Internal error: {exc}"})

    def _write_event(self, event: dict[str, object]) -> None:
        try:
            self.wfile.write((json.dumps(event) + "\n").encode("utf-8"))
            self.wfile.flush()
        except OSError:
            pass

    def _handle_command(self) -> None:
        body = self._read_json()
        if body is None:
            self._send_json({"ok": False, "response": "Invalid request."}, status=400)
            return

        command = str(body.get("command", "")).strip()
        response = self.assistant.handle(command)
        self._send_json({"ok": True, "command": command, "response": response})

    def _handle_listen(self) -> None:
        if not self.listener.available:
            self._send_json(
                {
                    "ok": False,
                    "error": self.listener.error or "Microphone input is unavailable.",
                },
                status=503,
            )
            return

        heard = self.listener.listen(timeout=6, phrase_time_limit=9)
        if heard.error == NO_SPEECH:
            self._send_json(
                {"ok": False, "error": "I did not hear anything. Check your microphone and try again."},
                status=422,
            )
            return
        if heard.error:
            self._send_json({"ok": False, "error": heard.error}, status=422)
            return

        command = heard.text.strip()
        if not command:
            self._send_json({"ok": False, "error": "I did not hear a command."}, status=422)
            return

        response = self.assistant.handle(command)
        self._send_json({"ok": True, "command": command, "response": response})

    def _handle_speak(self) -> None:
        body = self._read_json()
        if body is None:
            self._send_json({"ok": False, "error": "Invalid request."}, status=400)
            return

        text = str(body.get("text", "")).strip()
        if not text:
            self._send_json({"ok": False, "error": "No speech text provided."}, status=400)
            return

        if not speak_text(text):
            self._send_json({"ok": False, "error": "No system voice is available."}, status=503)
            return
        self._send_json({"ok": True})

    def _read_json(self) -> dict[str, object] | None:
        length = int(self.headers.get("Content-Length", "0"))
        if length > 2_000_000:
            return None
        payload = self.rfile.read(length)
        try:
            body = json.loads(payload.decode("utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return None
        if not isinstance(body, dict):
            return None
        return body

    def log_message(self, format: str, *args: object) -> None:
        return

    def _send_json(self, payload: dict[str, object], status: int = 200) -> None:
        data = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def _make_server() -> ThreadingHTTPServer:
    """Bind to localhost only. Prefers a fixed port (needed for the Spotify redirect)."""
    preferred = int(os.environ.get("HANZLA_PORT", DEFAULT_PORT))
    for port in (preferred, 0):
        try:
            return ThreadingHTTPServer(("127.0.0.1", port), JarvisWebHandler)
        except OSError:
            continue
    raise OSError("Could not open a local port.")


def main(argv: list[str] | None = None) -> None:
    import argparse
    import threading

    configure_console()
    parser = argparse.ArgumentParser(prog="jarvis.web", description="Hanzla's AI desktop HUD")
    parser.add_argument("--browser", action="store_true", help="open in your normal browser instead of the desktop window")
    parser.add_argument("--no-window", action="store_true", help="run the local server only")
    args = parser.parse_args(argv)
    handler = JarvisWebHandler
    services = handler.assistant.services  # type: ignore[union-attr]
    saved_mic = services.memory.get_preference("mic_index")
    if saved_mic and saved_mic.isdigit():
        handler.listener.set_device(int(saved_mic))
    # natural voice (Kokoro/Piper) when installed; otherwise the Windows voice
    configure_speech(services.speaker)
    from jarvis.session import VoiceSession

    voice = VoiceSession(services, handler.assistant, handler.listener)
    handler.api.attach_voice(voice)

    server = _make_server()
    port = server.server_port
    handler.allowed_hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}
    handler.require_cookie = True
    base = f"http://127.0.0.1:{port}"
    threading.Thread(target=server.serve_forever, daemon=True, name="hanzla-http").start()
    services.triggers.start()
    handler.api.apply_wake_word()
    print(f"Hanzla's AI is running at {base}  (local only - press Ctrl+C to stop)")

    def url_for(path: str) -> str:
        return f"{base}{path}?launch={new_launch_nonce()}"

    try:
        used_window = False
        if not args.browser and not args.no_window and not os.environ.get("HANZLA_NO_BROWSER"):
            from jarvis import desktop

            used_window = desktop.run_desktop(url_for, services, voice, services.config.data_dir)
            if not used_window:
                print("pywebview is not installed, so the desktop window is unavailable - opening your browser instead.")
        if not used_window and not args.no_window:
            if os.environ.get("HANZLA_NO_BROWSER"):
                print("Open this one-time link:", url_for("/"))
            else:
                webbrowser.open(url_for("/"))
            while True:
                threading.Event().wait(3600)
        elif args.no_window:
            print("One-time link:", url_for("/"))
            while True:
                threading.Event().wait(3600)
    except KeyboardInterrupt:
        print("\nStopping Hanzla's AI.")
    finally:
        services.triggers.stop()
        handler.api.stop_wake_word()
        services.headless.shutdown()
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
