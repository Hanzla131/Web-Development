"""Native desktop HUD: a frameless pywebview window (Edge WebView2 on Windows 10/11) pointed at the
local 127.0.0.1 server - no address bar, tabs or browser frame - plus the Alt+Space Spotlight overlay
and the Ctrl+Shift+S screen-ask hotkey.

Only a tiny, fixed set of window actions is exposed to the page (``WindowApi``). The page can only come
from our own localhost server (CSP: default-src 'self'), so nothing remote ever gets that bridge.
"""

from __future__ import annotations

import os
import platform
import urllib.parse
import webbrowser
from typing import Any, Callable

from jarvis import vision
from jarvis.hotkeys import MOD_ALT, MOD_CONTROL, MOD_SHIFT, HotkeyService

VK_SPACE, VK_S = 0x20, 0x53
MAIN_SIZE = (1360, 880)
SPOT_SIZE = (720, 460)


def available() -> bool:
    try:
        import webview  # noqa: F401
    except Exception:
        return False
    return True


def _make_dpi_aware() -> None:
    if platform.system() != "Windows":
        return
    try:
        import ctypes

        ctypes.windll.shcore.SetProcessDpiAwareness(2)  # type: ignore[attr-defined]
    except Exception:
        pass


class WindowApi:
    """The only Python methods the page can call."""

    def __init__(self, hide_spotlight: Callable[[], None]) -> None:
        self._windows: dict[str, Any] = {}
        self._hide_spotlight = hide_spotlight

    def attach(self, name: str, window: Any) -> None:
        self._windows[name] = window

    def minimize(self) -> None:
        self._windows["main"].minimize()

    def toggle_maximize(self) -> None:
        window = self._windows["main"]
        window.toggle_fullscreen() if os.environ.get("HANZLA_FULLSCREEN") else (window.restore() if getattr(self, "_max", False) else window.maximize())
        self._max = not getattr(self, "_max", False)

    def close(self) -> None:
        self._windows["main"].destroy()

    def hide_spotlight(self) -> None:
        self._hide_spotlight()

    def open_external(self, url: str) -> None:
        parts = urllib.parse.urlparse(str(url))
        if parts.scheme in {"http", "https"} and parts.hostname:
            webbrowser.open(url)


def run_desktop(url_for: Callable[[str], str], services: Any, voice: Any, data_dir: Any) -> bool:
    """Open the HUD. Blocks until the main window closes. Returns False if pywebview is missing."""
    try:
        import webview
    except Exception:
        return False
    _make_dpi_aware()
    state = {"spot_visible": False}
    spotlight: Any = None

    def hide_spotlight() -> None:
        if spotlight is not None and state["spot_visible"]:
            state["spot_visible"] = False
            spotlight.hide()

    api = WindowApi(hide_spotlight)
    native = bool(os.environ.get("HANZLA_NATIVE_FRAME"))
    main = webview.create_window(
        "Hanzla's AI", url_for("/"), width=MAIN_SIZE[0], height=MAIN_SIZE[1], min_size=(980, 640),
        frameless=not native, easy_drag=False, background_color="#090A0F", js_api=api, text_select=True,
    )
    spotlight = webview.create_window(
        "Hanzla Spotlight", url_for("/spotlight.html"), width=SPOT_SIZE[0], height=SPOT_SIZE[1], frameless=True,
        easy_drag=False, on_top=True, hidden=True, resizable=False, shadow=True, background_color="#0B0E14",
        js_api=api,
    )
    api.attach("main", main)
    api.attach("spotlight", spotlight)

    def show_spotlight(capture: bool = False) -> None:
        try:
            screen = webview.screens[0]
            spotlight.move(int(screen.x + (screen.width - SPOT_SIZE[0]) / 2), int(screen.y + screen.height * 0.18))
        except Exception:
            pass
        spotlight.show()
        state["spot_visible"] = True
        spotlight.evaluate_js(f"window.spotlightOpen && window.spotlightOpen({str(capture).lower()})")

    def toggle_spotlight() -> None:
        if state["spot_visible"]:
            hide_spotlight()
        else:
            show_spotlight()

    def capture_and_ask() -> None:
        try:
            image, _size = vision.capture_screen(active_window=True)  # grab BEFORE the overlay covers anything
            services.captures.store(image)
            show_spotlight(capture=True)
        except Exception as exc:
            services.events.publish("notify", text=f"Screen capture failed: {exc}")

    hotkeys = HotkeyService()
    hotkeys.add(MOD_ALT, VK_SPACE, toggle_spotlight)
    hotkeys.add(MOD_CONTROL | MOD_SHIFT, VK_S, capture_and_ask)

    def on_start() -> None:
        if hotkeys.start() and hotkeys.failed:
            services.events.publish("notify", text="A shortcut is already used by another app: " + "; ".join(hotkeys.failed))

    main.events.closed += lambda: (hotkeys.stop(), spotlight.destroy())
    kwargs: dict[str, Any] = {"private_mode": False, "storage_path": str(data_dir / "webview")}
    if platform.system() == "Windows":
        kwargs["gui"] = "edgechromium"
    (data_dir / "webview").mkdir(parents=True, exist_ok=True)
    webview.start(on_start, **kwargs)
    return True
