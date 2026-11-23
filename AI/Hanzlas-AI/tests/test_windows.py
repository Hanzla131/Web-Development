"""Windows behaviour, exercised on any OS by mocking the platform and Windows-only APIs."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import patch

from jarvis import system_tasks
from jarvis.system_tasks import list_apps, open_app, open_folder


WINDOWS = patch("jarvis.system_tasks.platform.system", return_value="Windows")


class TestOpenAppWindows:
    def test_alias_launches_exe(self) -> None:
        with WINDOWS, patch("jarvis.system_tasks.os.startfile", create=True) as startfile:
            result = open_app("Calculator")
        startfile.assert_called_once_with("calc.exe")
        assert result == "Opened Calculator."

    def test_settings_uri(self) -> None:
        with WINDOWS, patch("jarvis.system_tasks.os.startfile", create=True) as startfile:
            open_app("settings")
        startfile.assert_called_once_with("ms-settings:")

    def test_start_menu_lookup_uses_appsfolder(self) -> None:
        apps = {"WhatsApp": "5319275A.WhatsAppDesktop_cv1g1gvanyjgm!App"}
        with WINDOWS, patch(
            "jarvis.system_tasks._windows_apps", return_value=apps
        ), patch("jarvis.system_tasks.subprocess.Popen") as popen:
            result = open_app("whatsapp")
        assert result == "Opened WhatsApp."
        argv = popen.call_args[0][0]
        assert argv[0] == "explorer.exe"
        assert argv[1] == "shell:AppsFolder\\5319275A.WhatsAppDesktop_cv1g1gvanyjgm!App"

    def test_partial_name_match(self) -> None:
        apps = {"Spotify": "SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify"}
        with WINDOWS, patch("jarvis.system_tasks._windows_apps", return_value=apps), patch(
            "jarvis.system_tasks.subprocess.Popen"
        ):
            assert open_app("spot") == "Opened Spotify."

    def test_unknown_app_reports_clearly(self) -> None:
        with WINDOWS, patch("jarvis.system_tasks._windows_apps", return_value={}), patch(
            "jarvis.system_tasks.os.startfile", create=True, side_effect=OSError("nope")
        ):
            result = open_app("definitely-not-installed")
        assert "could not find" in result

    def test_missing_alias_falls_back_to_start_menu(self) -> None:
        apps = {"Word": r"C:\ProgramData\Start Menu\Word.lnk"}
        calls: list[str] = []

        def fake_startfile(target: str) -> None:
            calls.append(target)
            if target == "winword":
                raise OSError("not installed")

        with WINDOWS, patch("jarvis.system_tasks._windows_apps", return_value=apps), patch(
            "jarvis.system_tasks.os.startfile", create=True, side_effect=fake_startfile
        ):
            result = open_app("word")
        assert calls == ["winword", r"C:\ProgramData\Start Menu\Word.lnk"]
        assert result == "Opened Word."


class TestListAppsWindows:
    def test_lists_sorted_names(self) -> None:
        apps = {"Zoom": "z", "Calculator": "c", "Notepad": "n"}
        with WINDOWS, patch("jarvis.system_tasks._windows_apps", return_value=apps):
            result = list_apps()
        lines = result.splitlines()
        assert lines[0] == "Installed apps:"
        assert [line.strip() for line in lines[1:]] == ["Calculator", "Notepad", "Zoom"]

    def test_limit_suffix(self) -> None:
        apps = {f"App{i:03d}": str(i) for i in range(5)}
        with WINDOWS, patch("jarvis.system_tasks._windows_apps", return_value=apps):
            assert "and 3 more" in list_apps(limit=2)


class TestStartApps:
    def test_parses_powershell_json(self) -> None:
        stdout = '[{"Name":"Calculator","AppID":"calc!App"},{"Name":"Notepad","AppID":"np"}]'
        fake = type("R", (), {"stdout": stdout, "returncode": 0})()
        with WINDOWS, patch("jarvis.system_tasks.subprocess.run", return_value=fake):
            assert system_tasks._windows_start_apps() == {"Calculator": "calc!App", "Notepad": "np"}

    def test_single_object_json(self) -> None:
        fake = type("R", (), {"stdout": '{"Name":"Only","AppID":"x"}', "returncode": 0})()
        with WINDOWS, patch("jarvis.system_tasks.subprocess.run", return_value=fake):
            assert system_tasks._windows_start_apps() == {"Only": "x"}

    def test_bad_output_returns_empty(self) -> None:
        fake = type("R", (), {"stdout": "not json", "returncode": 0})()
        with WINDOWS, patch("jarvis.system_tasks.subprocess.run", return_value=fake):
            assert system_tasks._windows_start_apps() == {}


class TestOpenFolderWindows:
    def test_uses_startfile(self, tmp_path: Path) -> None:
        with WINDOWS, patch("jarvis.system_tasks.os.startfile", create=True) as startfile:
            result = open_folder(str(tmp_path))
        startfile.assert_called_once_with(str(tmp_path.resolve()))
        assert "Opened folder" in result

    def test_known_folder_names(self) -> None:
        assert system_tasks._resolve_folder("downloads") == (Path.home() / "Downloads").resolve()
        assert system_tasks._resolve_folder("Desktop") == (Path.home() / "Desktop").resolve()

    def test_quoted_path(self, tmp_path: Path) -> None:
        assert system_tasks._resolve_folder(f'"{tmp_path}"') == tmp_path.resolve()


class TestBatteryWindows:
    def test_dispatches_to_windows_reader(self) -> None:
        with WINDOWS, patch("jarvis.system_tasks._battery_windows", return_value="Battery is 80%"):
            assert system_tasks.battery_status() == "Battery is 80%"
