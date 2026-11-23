"""Spotify control.

Two layers, so basic features work with no account setup:

1. Desktop layer (no API, no login): launch Spotify, open a search with the ``spotify:`` URI
   scheme, and send the Windows media keys (play/pause, next, previous, volume).
   Limits: it cannot start a *specific* song automatically and cannot read what is playing.
2. Web API layer (optional, needs your own free Spotify developer app): search, start
   playback, read the current track, volume. Playback control through the API requires a
   Spotify Premium account. Uses OAuth with PKCE (no client secret is stored).
"""

from __future__ import annotations

import base64
import hashlib
import json
import os
from pathlib import Path
import platform
import secrets
import subprocess
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from typing import Any

AUTH_URL = "https://accounts.spotify.com/authorize"
TOKEN_URL = "https://accounts.spotify.com/api/token"
API = "https://api.spotify.com/v1"
SCOPES = "user-read-playback-state user-modify-playback-state user-read-currently-playing"

# Windows virtual-key codes for media keys.
VK = {"play_pause": 0xB3, "next": 0xB0, "previous": 0xB1, "volume_up": 0xAF, "volume_down": 0xAE, "mute": 0xAD}


def _send_media_key(name: str, repeat: int = 1) -> bool:
    if platform.system() != "Windows":
        return False
    import ctypes

    code = VK[name]
    for _ in range(repeat):
        ctypes.windll.user32.keybd_event(code, 0, 0, 0)  # type: ignore[attr-defined]
        ctypes.windll.user32.keybd_event(code, 0, 2, 0)  # type: ignore[attr-defined]
        time.sleep(0.02)
    return True


class SpotifyError(Exception):
    pass


class Spotify:
    def __init__(self, token_file: Path) -> None:
        self.token_file = token_file
        self._tokens: dict[str, Any] | None = None
        self._verifier: str | None = None
        self._state: str | None = None
        self._lock = threading.Lock()

    # -- configuration ------------------------------------------------------ #

    @property
    def client_id(self) -> str | None:
        return os.environ.get("SPOTIFY_CLIENT_ID") or None

    @property
    def redirect_uri(self) -> str:
        return os.environ.get("SPOTIFY_REDIRECT_URI", "http://127.0.0.1:8765/api/spotify/callback")

    def status(self) -> dict[str, Any]:
        return {
            "desktop_controls": platform.system() == "Windows",
            "api_configured": bool(self.client_id),
            "api_connected": self._load_tokens() is not None,
            "note": (
                "Spotify Web API control needs your own SPOTIFY_CLIENT_ID (free developer app) and a "
                "Premium account for playback commands. Desktop launch and media keys work without either."
            ),
        }

    # -- desktop layer ------------------------------------------------------ #

    def launch(self) -> str:
        try:
            if platform.system() == "Windows":
                os.startfile("spotify:")  # type: ignore[attr-defined]
            else:
                webbrowser.open("https://open.spotify.com")
        except OSError:
            webbrowser.open("https://open.spotify.com")
            return "The Spotify app was not found, so I opened the web player instead."
        return "Opening Spotify."

    def open_search(self, query: str) -> str:
        encoded = urllib.parse.quote(query.strip())
        try:
            if platform.system() == "Windows":
                os.startfile(f"spotify:search:{encoded}")  # type: ignore[attr-defined]
                return f"Opened Spotify search for “{query}”. Press play on the result you want."
        except OSError:
            pass
        webbrowser.open(f"https://open.spotify.com/search/{encoded}")
        return f"Opened the Spotify web player search for “{query}”."

    def media_key(self, action: str) -> str:
        names = {
            "play": "play_pause", "pause": "play_pause", "toggle": "play_pause",
            "next": "next", "skip": "next", "previous": "previous", "back": "previous",
            "volume_up": "volume_up", "volume_down": "volume_down", "mute": "mute",
        }
        key = names.get(action)
        if key is None:
            raise SpotifyError(f"Unknown control: {action}")
        if not _send_media_key(key, repeat=5 if key.startswith("volume") else 1):
            raise SpotifyError("Media keys are only available on Windows.")
        return "Done."

    # -- web API layer ------------------------------------------------------ #

    def begin_login(self) -> str:
        if not self.client_id:
            raise SpotifyError(
                "Set SPOTIFY_CLIENT_ID in your .env first (create a free app at developer.spotify.com/dashboard)."
            )
        self._verifier = secrets.token_urlsafe(64)
        self._state = secrets.token_urlsafe(16)
        challenge = base64.urlsafe_b64encode(hashlib.sha256(self._verifier.encode()).digest()).rstrip(b"=").decode()
        query = urllib.parse.urlencode(
            {
                "client_id": self.client_id,
                "response_type": "code",
                "redirect_uri": self.redirect_uri,
                "scope": SCOPES,
                "code_challenge_method": "S256",
                "code_challenge": challenge,
                "state": self._state,
            }
        )
        return f"{AUTH_URL}?{query}"

    def finish_login(self, code: str, state: str) -> None:
        if not self._verifier or state != self._state:
            raise SpotifyError("Login state did not match. Start the connection again.")
        self._token_request(
            {
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": self.redirect_uri,
                "client_id": self.client_id or "",
                "code_verifier": self._verifier,
            }
        )
        self._verifier = None

    def disconnect(self) -> None:
        self._tokens = None
        try:
            self.token_file.unlink()
        except OSError:
            pass

    def _token_request(self, data: dict[str, str]) -> None:
        request = urllib.request.Request(
            TOKEN_URL,
            data=urllib.parse.urlencode(data).encode(),
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=15) as response:
                payload = json.loads(response.read().decode())
        except (OSError, urllib.error.URLError, ValueError) as exc:
            raise SpotifyError(f"Spotify login failed: {exc}") from exc
        previous = self._tokens or {}
        payload["refresh_token"] = payload.get("refresh_token") or previous.get("refresh_token")
        payload["expires_at"] = time.time() + int(payload.get("expires_in", 3600)) - 30
        self._tokens = payload
        self.token_file.parent.mkdir(parents=True, exist_ok=True)
        self.token_file.write_text(json.dumps(payload), encoding="utf-8")

    def _load_tokens(self) -> dict[str, Any] | None:
        if self._tokens is None and self.token_file.is_file():
            try:
                self._tokens = json.loads(self.token_file.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                self._tokens = None
        return self._tokens

    def _access_token(self) -> str:
        with self._lock:
            tokens = self._load_tokens()
            if not tokens:
                raise SpotifyError("Spotify is not connected. Use Connect Spotify first.")
            if time.time() >= float(tokens.get("expires_at", 0)):
                if not tokens.get("refresh_token"):
                    raise SpotifyError("Spotify session expired. Connect again.")
                self._token_request(
                    {
                        "grant_type": "refresh_token",
                        "refresh_token": tokens["refresh_token"],
                        "client_id": self.client_id or "",
                    }
                )
                tokens = self._tokens or {}
            return str(tokens["access_token"])

    def _api(self, method: str, path: str, params: dict[str, Any] | None = None, body: Any = None) -> Any:
        url = f"{API}{path}"
        if params:
            url += "?" + urllib.parse.urlencode(params)
        data = json.dumps(body).encode() if body is not None else None
        request = urllib.request.Request(
            url,
            data=data,
            method=method,
            headers={"Authorization": f"Bearer {self._access_token()}", "Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(request, timeout=15) as response:
                raw = response.read().decode()
                return json.loads(raw) if raw else {}
        except urllib.error.HTTPError as exc:
            if exc.code == 403:
                raise SpotifyError("Spotify refused this command. Playback control needs a Premium account.") from exc
            if exc.code == 404:
                raise SpotifyError("No active Spotify device. Open Spotify and start any song once, then retry.") from exc
            raise SpotifyError(f"Spotify error {exc.code}.") from exc
        except (OSError, urllib.error.URLError) as exc:
            raise SpotifyError(f"Could not reach Spotify: {exc}") from exc

    def now_playing(self) -> dict[str, Any] | None:
        data = self._api("GET", "/me/player/currently-playing")
        item = data.get("item") if isinstance(data, dict) else None
        if not item:
            return None
        return {
            "track": item.get("name"),
            "artists": ", ".join(a.get("name", "") for a in item.get("artists", [])),
            "album": (item.get("album") or {}).get("name"),
            "image": ((item.get("album") or {}).get("images") or [{}])[0].get("url"),
            "playing": bool(data.get("is_playing")),
            "progress_ms": data.get("progress_ms"),
            "duration_ms": item.get("duration_ms"),
        }

    def search(self, query: str, kind: str = "track", limit: int = 8) -> list[dict[str, Any]]:
        if kind not in {"track", "artist", "playlist", "album"}:
            kind = "track"
        data = self._api("GET", "/search", {"q": query, "type": kind, "limit": limit})
        items = (data.get(f"{kind}s") or {}).get("items") or []
        results = []
        for item in items:
            if not item:
                continue
            results.append(
                {
                    "name": item.get("name"),
                    "uri": item.get("uri"),
                    "kind": kind,
                    "detail": ", ".join(a.get("name", "") for a in item.get("artists", []))
                    if kind in {"track", "album"}
                    else (item.get("owner") or {}).get("display_name", ""),
                }
            )
        return results

    def play(self, uri: str | None = None) -> None:
        body: dict[str, Any] | None = None
        if uri:
            body = {"uris": [uri]} if uri.startswith("spotify:track:") else {"context_uri": uri}
        self._api("PUT", "/me/player/play", body=body or {})

    def command(self, action: str, volume: int | None = None) -> None:
        if action == "pause":
            self._api("PUT", "/me/player/pause")
        elif action in {"play", "resume"}:
            self._api("PUT", "/me/player/play", body={})
        elif action == "next":
            self._api("POST", "/me/player/next")
        elif action == "previous":
            self._api("POST", "/me/player/previous")
        elif action == "volume" and volume is not None:
            self._api("PUT", "/me/player/volume", {"volume_percent": max(0, min(100, int(volume)))})
        else:
            raise SpotifyError(f"Unknown command: {action}")

    # -- friendly helpers used by chat/voice -------------------------------- #

    def play_query(self, query: str) -> str:
        """'play relaxing music': use the API when connected, else open Spotify search."""
        if self._load_tokens():
            try:
                results = self.search(query, "playlist" if "music" in query.lower() else "track", 1)
                if not results:
                    results = self.search(query, "track", 1)
                if results:
                    self.play(results[0]["uri"])
                    return f"Playing {results[0]['name']} on Spotify."
            except SpotifyError as exc:
                return f"{exc} Falling back to Spotify search: " + self.open_search(query)
        return self.open_search(query)
