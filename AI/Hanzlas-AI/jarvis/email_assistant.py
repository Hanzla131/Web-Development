"""Email assistant.

Free, no-cloud options only:

* Drafts are written by the local AI and stored in SQLite.
* "Send" hands the draft to your default mail app (``mailto:``) - no credentials needed - or,
  if you configure it, sends through Gmail SMTP with an *app password* held only in your
  environment (``GMAIL_ADDRESS`` / ``GMAIL_APP_PASSWORD``). Inbox search/summaries use IMAP
  with the same app password (read-only).

Honest limits: this uses Gmail app passwords, not Google OAuth (OAuth needs a Google Cloud
project and consent-screen setup; it is not built in). Google requires 2-Step Verification
for app passwords. Nothing is sent without an explicit confirmation click showing the
recipient, subject and message.
"""

from __future__ import annotations

import email
from email.header import decode_header, make_header
from email.message import EmailMessage
import imaplib
import os
import re
import smtplib
import urllib.parse
import webbrowser
from typing import Any

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def valid_address(value: str) -> bool:
    return bool(EMAIL_RE.match(value.strip()))


def gmail_configured() -> bool:
    return bool(os.environ.get("GMAIL_ADDRESS") and os.environ.get("GMAIL_APP_PASSWORD"))


def status() -> dict[str, Any]:
    return {
        "gmail_configured": gmail_configured(),
        "address": os.environ.get("GMAIL_ADDRESS", ""),
        "mailto_available": True,
        "note": (
            "Without Gmail settings, Send opens your default mail app with the draft filled in. "
            "For direct send and inbox search, set GMAIL_ADDRESS and GMAIL_APP_PASSWORD in .env."
        ),
    }


def open_in_mail_app(to_addr: str, subject: str, body: str) -> str:
    query = urllib.parse.urlencode({"subject": subject, "body": body}, quote_via=urllib.parse.quote)
    webbrowser.open(f"mailto:{urllib.parse.quote(to_addr)}?{query}")
    return "Opened your default mail app with the draft ready. Review it there and press Send."


def send_gmail(to_addr: str, subject: str, body: str) -> str:
    if not gmail_configured():
        raise RuntimeError("Gmail is not configured (GMAIL_ADDRESS / GMAIL_APP_PASSWORD).")
    if not valid_address(to_addr):
        raise ValueError(f"Not a valid email address: {to_addr}")
    message = EmailMessage()
    message["From"] = os.environ["GMAIL_ADDRESS"]
    message["To"] = to_addr.strip()
    message["Subject"] = subject
    message.set_content(body)
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=20) as smtp:
        smtp.login(os.environ["GMAIL_ADDRESS"], os.environ["GMAIL_APP_PASSWORD"])
        smtp.send_message(message)
    return f"Email sent to {to_addr.strip()}."


def _decode(value: str | None) -> str:
    if not value:
        return ""
    try:
        return str(make_header(decode_header(value)))
    except Exception:
        return value


def _plain_body(msg: email.message.Message, limit: int = 4000) -> str:
    if msg.is_multipart():
        for part in msg.walk():
            if part.get_content_type() == "text/plain" and not part.get_filename():
                payload = part.get_payload(decode=True) or b""
                return payload.decode(part.get_content_charset() or "utf-8", errors="replace")[:limit]
        return ""
    payload = msg.get_payload(decode=True) or b""
    return payload.decode(msg.get_content_charset() or "utf-8", errors="replace")[:limit]


def fetch_inbox(query: str = "", limit: int = 10) -> list[dict[str, Any]]:
    """Read-only look at the newest inbox messages, optionally filtered by a text search."""
    if not gmail_configured():
        raise RuntimeError("Inbox access needs GMAIL_ADDRESS and GMAIL_APP_PASSWORD in .env.")
    box = imaplib.IMAP4_SSL("imap.gmail.com", timeout=20)
    try:
        box.login(os.environ["GMAIL_ADDRESS"], os.environ["GMAIL_APP_PASSWORD"])
        box.select("INBOX", readonly=True)
        if query.strip():
            safe = query.replace('"', "")
            _, data = box.search(None, "TEXT", f'"{safe}"')
        else:
            _, data = box.search(None, "ALL")
        ids = (data[0] or b"").split()[-limit:][::-1]
        messages = []
        for mid in ids:
            _, parts = box.fetch(mid, "(BODY.PEEK[])")
            raw = next((p[1] for p in parts if isinstance(p, tuple)), b"")
            msg = email.message_from_bytes(raw)
            messages.append(
                {
                    "id": mid.decode(),
                    "from": _decode(msg.get("From")),
                    "subject": _decode(msg.get("Subject")),
                    "date": msg.get("Date", ""),
                    "body": _plain_body(msg),
                }
            )
        return messages
    finally:
        try:
            box.logout()
        except Exception:
            pass


def parse_ai_draft(text: str) -> tuple[str, str]:
    """Split model output into (subject, body)."""
    match = re.search(r"^\s*subject\s*:\s*(.+)$", text, flags=re.IGNORECASE | re.MULTILINE)
    if match:
        subject = match.group(1).strip().strip("*")
        body = (text[: match.start()] + text[match.end():]).strip()
        return subject, body
    return "", text.strip()
