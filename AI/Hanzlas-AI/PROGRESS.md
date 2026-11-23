# Progress log

## v4.0 — Obsidian + live system status
- monitor.py: per-core CPU, frequency, swap, all drives, network speed, optional NVIDIA GPU, per-process CPU %, health score + alerts.
- New endpoints: `/api/pc/end_task` (confirm-gated), `/api/pc/tool` (fixed whitelist of Windows tools). `/api/system?sort=cpu|memory`.
- Full PC access defaults to ON (explicit off still respected). 154 tests pass.

## v3.0 — current
- Midnight-aurora redesign: animated starfield + drifting glow, glass cards with gradient edges, page/card/message transitions,
  hero image from `web/assets`, command palette (Ctrl+K), light theme, 6 accent colours, collapsible sidebar.
- "Open anything": `open <name>` resolves website → app → file/folder anywhere (Full PC access) with ranked matches;
  follow-ups (`explain it`, `read it aloud`); Windows Settings pages; screenshot; close app (confirmed); lock/shutdown/restart (confirmed).
- Voice or text: Auto / Text / Voice switch, per-message Speak/Copy, file buttons (Summarise · text / voice, Read aloud).
- Markdown-lite rendering (bold, code, lists, copy-able code blocks) built with DOM nodes only (no HTML injection).

## v2.0
- Ollama streaming chat with discovery/model switch and honest offline errors; SQLite memory (notes, instructions, reminders,
  conversations, activity, drafts, workflows, preferences); file manager with permitted folders, trash, organise, duplicates;
  Spotify (media keys + optional PKCE Web API); email drafts + confirmed send (mail app or Gmail app-password);
  Automation Center; System Monitor; confirmation gate; localhost token security.

## Test status
151 automated tests (120 from the original project + 31 new). UI smoke-tested in headless Chromium with a stub Ollama.
Not testable off-Windows (verify on your PC): real microphone, SAPI speech, Start-menu app launch, Spotify desktop/media keys, screenshots.
