from __future__ import annotations

from pathlib import Path

from jarvis import config


def test_dotenv_loaded_without_overriding(tmp_path: Path, monkeypatch) -> None:
    (tmp_path / ".env").write_text(
        '# comment\nJARVIS_TEST_A=one\nexport JARVIS_TEST_B="two words"\nJARVIS_TEST_C=\nJARVIS_TEST_D=from_file\n',
        encoding="utf-8-sig",
    )
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(config, "PROJECT_ROOT", tmp_path / "elsewhere")
    monkeypatch.delenv("JARVIS_TEST_A", raising=False)
    monkeypatch.delenv("JARVIS_TEST_B", raising=False)
    monkeypatch.delenv("JARVIS_TEST_C", raising=False)
    monkeypatch.setenv("JARVIS_TEST_D", "from_env")

    config.load_dotenv()

    import os

    assert os.environ["JARVIS_TEST_A"] == "one"
    assert os.environ["JARVIS_TEST_B"] == "two words"
    assert "JARVIS_TEST_C" not in os.environ  # empty values ignored
    assert os.environ["JARVIS_TEST_D"] == "from_env"  # real env wins
    for key in ("JARVIS_TEST_A", "JARVIS_TEST_B"):
        monkeypatch.delenv(key, raising=False)


def test_empty_api_key_treated_as_unset(monkeypatch, tmp_path: Path) -> None:
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(config, "PROJECT_ROOT", tmp_path)
    monkeypatch.setenv("OPENAI_API_KEY", "")
    assert config.load_config().openai_api_key is None
