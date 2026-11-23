# Security Policy

## Supported Versions

Security fixes are applied to the latest code on the `main` branch. There are no tagged releases; always use the most recent commit of `main`.

## Reporting a Vulnerability

Please do **not** open a public GitHub issue for an exploitable vulnerability.

Report it privately using GitHub's vulnerability reporting for this repository:

1. Open the repository on GitHub → **Security** tab → **Report a vulnerability**.
2. Include a description, reproduction steps, and the potential impact.

If the private reporting form is not available on this repository, open a normal issue asking to establish a private channel first, without including exploit details.

> Note: this project does not have a dedicated security email. GitHub's private vulnerability reporting is the supported channel.

## Scope

Jervis is a **local personal assistant** — there is no hosted service.

**In scope**

- The local web server (`jarvis/web.py`): request handling, path traversal, binding beyond `127.0.0.1`
- Command handling (`jarvis/tools.py`, `jarvis/system_tasks.py`): injection via commands such as `open app` or `search web`
- Handling of `OPENAI_API_KEY` and other environment configuration (`jarvis/config.py`)
- SQLite data safety in `jarvis/memory.py`
- Secrets or credentials committed to the repository

**Out of scope**

- Vulnerabilities in third-party dependencies (report upstream)
- The upstream OpenAI, Ollama, and Google Web Speech APIs
- Physical access attacks on the machine Jervis runs on

## Security Practices for Contributors

- Never commit `.env` or real API keys — only placeholders in `.env.example`.
- Keep the web server bound to `127.0.0.1`; do not add network exposure without authentication.
- System task handlers must keep using fixed argument lists with `subprocess.run` — never build shell strings from user input.
- User input must not be passed unsanitized to shell or file-system operations.

## Hanzla's AI additions
- Localhost-only server; Host/Origin checks; per-run API token; strict CSP and no HTML injection from model output.
- Consequential actions (delete, overwrite, organise, send email, close app, power) are registered by fixed name and run only after a Confirm click.
- Full PC access is opt-in; secrets and system folders stay protected. Delete moves files to `.jarvis_data/trash`.
- Keep `.env` and `.jarvis_data` private; do not zip or share them.


## v5 additions

* **Launch key + cookie.** The desktop window / launcher opens the page with a one-time key; the server then sets an
  `HttpOnly; SameSite=Strict` cookie. API calls need the per-run token *and* that cookie *and* a localhost `Host`, so a
  random local process or website cannot scrape the token from `/`.
* **Window bridge.** The page can call only `minimize`, `toggle_maximize`, `close`, `hide_spotlight` and `open_external`
  (http/https only). CSP is `default-src 'self'` with `object-src 'none'`, so nothing remote can load into the window.
* **Agent tools** are a fixed list with JSON-schema validation. Web/screen/file output is marked untrusted; after that,
  network tools need confirmation for new hosts. Destructive tools (Game Mode, Smart Tidy) only register a confirmation.
* **Headless browser** allows only public http(s) hosts, re-checked on every sub-request, so pages cannot reach
  `127.0.0.1`, LAN devices or cloud metadata addresses. Fresh cookie-less context per call; downloads disabled.
* **Game Mode** closes only an explicit safe-list (plus names you add), never Windows/shell/security/audio/Ollama/this app
  or the window you are using, and only your own processes.
* **Triggers** can only run whitelisted actions (no shell). Rules that close apps unattended need your approval at save time,
  and have a cool-down and a daily cap.
* **Privacy.** Wake word and screen captures are processed in memory only. `JARVIS_OFFLINE_ONLY=1` (default) disables OpenAI and
  Google speech even if configured.
