# HANZLA'S AI

**Your Personal AI. Your PC. Your Control.**

A free, 100% local Windows assistant: its own frameless desktop window, offline voice, a tool-calling local model, screen awareness
and PC automation. Built for Windows 10/11 on a laptop with no GPU (tested design target: Core i7 11th gen, 16 GB RAM).

> Based on **Jervis** by **Adib Sunasra** (MIT licence, kept in `LICENSE`). Built and customised by Hanzla.

## What's new in v5

| Area | What you get |
|---|---|
| Desktop HUD | `run_web.bat` opens a frameless native window (pywebview + Edge WebView2) - no address bar, tabs or browser frame. `run_browser.bat` keeps the old browser mode. |
| Spotlight | **Alt+Space** anywhere: a compact overlay command bar (type or speak). **Ctrl+Shift+S**: captures your screen and asks a local vision model about it. |
| Voice | faster-whisper (INT8, `base.en`/`small.en`) for speech-to-text, Kokoro/Piper for natural speech, optional wake word. All offline. Run `download_models.bat` once. |
| Agent | The local model (Llama 3.2 / Qwen 2.5 via Ollama tools) turns "mute Spotify, open my project folder and explain this code" into ordered tool calls. Every argument is validated; risky actions ask you first. |
| Screen Vision | Local screenshot -> `moondream` or `llama3.2-vision` (`ollama pull moondream`). Never saved or uploaded. |
| Automation | Triggers (cron schedules and "battery below 20%" style conditions), Smart Tidy (undoable file grouping), Game Mode (frees RAM from a safe-list), headless web reads (Playwright, private networks blocked). |
| UI | OLED charcoal, frosted-glass cards, Plus Jakarta Sans + JetBrains Mono (bundled, works offline), Lucide icons at 1.75 px, a Web-Audio voice orb, live accent colours. |

Keyboard: **Alt+Space** Spotlight - **Ctrl+Shift+S** ask about the screen - **Ctrl+K** command palette.

## Quick start (Windows 10/11)

1. Install [Ollama](https://ollama.com), then: `ollama pull llama3.2` (and `ollama pull moondream` for Screen Vision).
2. Double-click **`setup_windows.bat`**.
3. Double-click **`download_models.bat`** once (about 250 MB: Whisper + the Kokoro voice). Add `--wake` for wake-word models.
4. Double-click **`run_web.bat`**.

Everything optional degrades gracefully: without a model the app tells you exactly which command to run.
See `docs/WAKE_WORD.md` for how "Hey Hanzla" works and why a custom model is recommended.

---

## Talk to your PC

Type in AI Chat, press the mic, or press **Ctrl+K** anywhere:

| Say / type | What happens |
|---|---|
| `open my resume` / `open file budget` | Finds the best match for that name and **opens it** (see Full PC access below) |
| `open folder projects` / `open downloads folder` | Opens the folder in Explorer |
| `explain this file` / `summarize it` / `read it aloud` | Works on the file you just opened |
| `open Spotify` / `open VS Code` / `open Chrome` | Launches the app |
| `open wifi settings` (also bluetooth, display, sound, update, privacy…) | Opens that Windows Settings page |
| `play relaxing music` / `pause` / `next song` / `volume up` | Spotify (see Spotify notes) |
| `find my python project` / `find report` | Searches your files |
| `how much RAM am I using` / `cpu usage` / `disk space` / `system status` | Live system info |
| `write an email to my teacher asking for an extension` | AI writes a draft (never sent automatically) |
| `take a screenshot` | Saves a PNG to Pictures\Screenshots |
| `close notepad` · `lock my pc` · `shut down` · `delete old.txt` | **Always asks you to confirm first** |
| `remember …` / `notes` / `remind me to … at …` | Local memory |

### Answer in voice or text — you choose
The **Auto / Text / Voice** switch in the top bar (also in Voice Assistant settings) controls every reply:
* **Auto** (default): speaks only when you asked with the microphone.
* **Text**: never speaks.  **Voice**: speaks every answer, kept short and plain.

Every answer also has **🔊 Speak** and **Copy** buttons. When you open a file, the reply shows
**Summarise · text**, **Summarise · voice** and **Read aloud** buttons.

### Full PC access
*Settings → PC file access → Full PC access* lets "open …", search and read work on every drive.
It is **ON by default** in v4 (switch it off there if you want only your permitted folders). Even when on:
secrets (`.env`, keys, password files) are never read; Windows/Program Files folders are never changed;
deleting (moved to a recoverable trash folder), overwriting, organising, closing apps, power actions and sending email
always require your explicit Confirm click.

## What's new in v4 (Obsidian dark UI + live system status)

* **System Monitor rebuilt**: health score (0-100) with plain-language alerts, live CPU / RAM / network / GPU charts (2 s refresh),
  per-core bars, every drive, searchable process list sorted by CPU or memory, **End task** (asks to confirm; Windows core processes protected).
* **Home → System status** shows the same health ring, alerts and mini charts; the sidebar shows live PC health.
* **PC Control → Windows tools**: Task Manager, CMD, PowerShell, Control Panel, Device Manager, Disk Manager, Services, Event Viewer and more in one click.
* **Full PC access is ON by default** (top-bar chip; click it to change). Secrets stay unreadable and destructive actions still need one Confirm click.
* Darker look: deeper black, faint tech grid, cursor spotlight on cards, click ripples, Alt+1…0 page shortcuts, Ctrl+K palette.

## What is inside

Home dashboard · AI Chat (streaming, history, model switcher, markdown, code copy) · Voice Assistant (animated waveform,
mic picker, stop speaking) · PC Control · File Manager (search, read, summarise, rename, organise, duplicates, trash) ·
Spotify · Email Assistant · Browser shortcuts · Memory (inspect/edit/delete) · Automation Center (multi-step workflows,
cancel, confirm steps) · System Monitor · Settings (name, theme, 6 accents, models, folders) · About.

## What needs an outside account, internet, or has limits (nothing is faked)

* **Ollama models**: free; one download needed. If Ollama is off the app says so — it never pretends an AI is connected.
* **Speech recognition**: uses Google's free web speech service (needs internet). Reading answers aloud is offline (Windows voices).
  An always-listening wake word is **not** included (heavy on CPU/privacy).
* **Spotify**: launching, searching and play/pause/next/previous/volume work with no account via Windows media keys.
  Picking and playing a specific song/playlist and "now playing" need your own free Spotify developer app
  (`SPOTIFY_CLIENT_ID`) and a **Premium** account for playback commands. The desktop route can't auto-press play on a chosen song.
* **Gmail**: uses an App Password (needs 2-Step Verification), **not Google OAuth**. Without it, *Send* opens your mail app with the draft filled in.
* **Browser automation**: opens sites/searches only. Clicking inside pages needs Playwright (not bundled).
* **PDF reading** needs `pypdf` (installed by setup). Scanned PDFs without text can't be read.

## Safety model

* Server listens on **127.0.0.1 only**, rejects foreign Host/Origin headers, and every API call needs a per-run secret token.
* No "run any command" feature exists. Workflows can only use the fixed step types in the Automation Center.
* Passwords/keys are refused by memory; secrets live only in `.env` and are never sent to the AI.
* Details in `SECURITY.md`. **Never share your `.env` file or `.jarvis_data` folder** (they hold your keys and memory).

## Files

`jarvis/` Python package (api, files, intents, spotify, email_assistant, automation, permissions, monitor, pc_actions,
memory, llm, voice, web) · `web/` dashboard · `tests/` · `docs/` design reference and the original project prompt ·
`PROGRESS.md` build log.

## Tests
`.venv\Scripts\python -m pip install -r requirements-dev.txt` then `.venv\Scripts\python -m pytest`.

## Troubleshooting
* *"Ollama offline"*: start the Ollama app, then `ollama list`. Re-scan in Settings.
* *Mic not working*: Windows Settings → Privacy & security → Microphone (allow desktop apps), then run `check_mic.bat`, or choose "Browser microphone" on the Voice page.
* *Open file picks the wrong file*: say more of the name, or `open file <name>`; other matches are listed in the reply.
