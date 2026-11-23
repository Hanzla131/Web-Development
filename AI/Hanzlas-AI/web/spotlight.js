/* Alt+Space overlay: a compact command bar. Talks to the same local API as the main window. */
"use strict";
const TOKEN = document.querySelector('meta[name="hanzla-token"]').content;
const $ = (s) => document.querySelector(s);
const input = $("#spotInput"), out = $("#spotOut"), chip = $("#spotChip");
let capture = false, busy = false, convId = null;

async function post(path, body) {
  const res = await fetch(path, { method: "POST", headers: { "X-Hanzla-Token": TOKEN, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
function close() { window.pywebview && window.pywebview.api && window.pywebview.api.hide_spotlight(); }
window.spotlightOpen = (hasCapture) => {
  capture = !!hasCapture; chip.classList.toggle("on", capture);
  out.textContent = ""; input.value = ""; input.placeholder = capture ? "Analyze this broken code output on my screen" : input.placeholder;
  window.focus(); input.focus();
};
document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
window.addEventListener("blur", () => setTimeout(() => { if (!document.hasFocus()) close(); }, 150));

async function run(text) {
  if (busy) return; busy = true; out.textContent = capture ? "Looking at your screen…" : "…";
  try {
    if (capture) {
      const r = await post("/api/vision/ask", { question: text, use_capture: true });
      capture = false; chip.classList.remove("on"); out.textContent = r.answer; return;
    }
    const res = await fetch("/api/chat/stream", { method: "POST", headers: { "X-Hanzla-Token": TOKEN, "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, conversation_id: convId, reply_mode: "text" }) });
    if (!res.ok || !res.body) throw new Error(`Request failed (${res.status})`);
    const reader = res.body.getReader(), dec = new TextDecoder(); let buf = "", full = "", steps = [];
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let nl; while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1); if (!line) continue;
        const ev = JSON.parse(line);
        if (ev.type === "meta") convId = ev.conversation_id;
        else if (ev.type === "tool") steps.push((ev.ok ? "✓ " : "✗ ") + ev.name.replace(/_/g, " "));
        else if (ev.type === "token") full += ev.text;
        else if (ev.type === "final" || ev.type === "done") full = ev.text || full;
        else if (ev.type === "error") full = ev.text;
        out.textContent = (steps.length ? steps.join("   ") + "\n\n" : "") + full;
      }
    }
  } catch (err) { out.textContent = err.message; } finally { busy = false; }
}
$("#spotForm").addEventListener("submit", (e) => { e.preventDefault(); const t = input.value.trim(); if (t || capture) { input.value = ""; run(t); } });
$("#spotMic").addEventListener("click", async () => {
  if (busy) return; busy = true; out.textContent = "Listening…";
  try { const r = await post("/api/voice/turn", { speak: true }); out.textContent = `“${r.heard}”\n\n${r.reply}`; }
  catch (err) { out.textContent = err.message; } finally { busy = false; }
});
