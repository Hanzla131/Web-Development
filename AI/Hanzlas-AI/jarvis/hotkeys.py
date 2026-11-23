"""Global hotkeys without polling: Windows ``RegisterHotKey`` + a blocking message loop.

The thread sleeps inside ``GetMessageW`` until the OS delivers a hot-key, so it uses no CPU while idle.
Defaults: Alt+Space = Spotlight launcher, Ctrl+Shift+S = capture screen and ask about it.
"""

from __future__ import annotations

import platform
import threading
from typing import Callable

MOD_ALT, MOD_CONTROL, MOD_SHIFT, MOD_NOREPEAT = 0x1, 0x2, 0x4, 0x4000
WM_HOTKEY, WM_QUIT = 0x0312, 0x0012


class HotkeyService:
    def __init__(self) -> None:
        self._bindings: dict[int, Callable[[], None]] = {}
        self._specs: list[tuple[int, int, int]] = []
        self._thread: threading.Thread | None = None
        self._thread_id = 0
        self.failed: list[str] = []
        self.supported = platform.system() == "Windows"

    def add(self, modifiers: int, vk: int, callback: Callable[[], None]) -> None:
        hotkey_id = len(self._specs) + 1
        self._specs.append((hotkey_id, modifiers | MOD_NOREPEAT, vk))
        self._bindings[hotkey_id] = callback

    def start(self) -> bool:
        if not self.supported or self._thread is not None:
            return False
        ready = threading.Event()
        self._thread = threading.Thread(target=self._loop, args=(ready,), daemon=True, name="hanzla-hotkeys")
        self._thread.start()
        ready.wait(3)
        return True

    def _loop(self, ready: threading.Event) -> None:
        import ctypes
        from ctypes import wintypes

        user32, kernel32 = ctypes.windll.user32, ctypes.windll.kernel32  # type: ignore[attr-defined]
        self._thread_id = kernel32.GetCurrentThreadId()
        for hotkey_id, mods, vk in self._specs:
            if not user32.RegisterHotKey(None, hotkey_id, mods, vk):
                self.failed.append(f"id {hotkey_id} (another app already owns this shortcut)")
        ready.set()
        msg = wintypes.MSG()
        while user32.GetMessageW(ctypes.byref(msg), None, 0, 0) > 0:
            if msg.message == WM_HOTKEY and msg.wParam in self._bindings:
                threading.Thread(target=self._safe, args=(self._bindings[msg.wParam],), daemon=True).start()
        for hotkey_id, _m, _v in self._specs:
            user32.UnregisterHotKey(None, hotkey_id)

    @staticmethod
    def _safe(callback: Callable[[], None]) -> None:
        try:
            callback()
        except Exception:
            pass

    def stop(self) -> None:
        if self.supported and self._thread_id:
            import ctypes

            ctypes.windll.user32.PostThreadMessageW(self._thread_id, WM_QUIT, 0, 0)  # type: ignore[attr-defined]
