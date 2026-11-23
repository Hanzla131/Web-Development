/* HANZLA'S AI dashboard. Plain JavaScript, no external libraries, no inline handlers (CSP-safe). */
"use strict";

const TOKEN = document.querySelector('meta[name="hanzla-token"]').content;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
const icon = (name) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("class", "i"); const u = document.createElementNS("http://www.w3.org/2000/svg", "use"); u.setAttribute("href", "#i-" + name); s.append(u); return s; };

async function api(path, body) {
  const opts = { headers: { "X-Hanzla-Token": TOKEN } };
  if (body !== undefined) { opts.method = "POST"; opts.headers["Content-Type"] = "application/json"; opts.body = JSON.stringify(body); }
  let res;
  try { res = await fetch(path, opts); } catch { throw new Error("Cannot reach the Hanzla's AI server. Is it still running?"); }
  let data = {};
  try { data = await res.json(); } catch { /* ignore */ }
  if (!res.ok || data.ok === false) throw new Error(data.error || data.message || `Request failed (${res.status})`);
  if (data.needs_confirmation) showConfirm(data);
  return data;
}

function toast(message, kind = "") {
  const t = h("div", { class: "toast " + kind, text: message });
  $("#toasts").append(t);
  setTimeout(() => t.remove(), kind === "bad" ? 7000 : 4000);
}
const fail = (e) => toast(e.message || String(e), "bad");
const fmtBytes = (n) => { if (!n) return "0 B"; const u = ["B", "KB", "MB", "GB", "TB"]; let i = 0; while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; } return `${n.toFixed(i ? 1 : 0)} ${u[i]}`; };
const ago = (iso) => { const s = (Date.now() - new Date(iso).getTime()) / 1000; if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + "m ago"; if (s < 86400) return Math.floor(s / 3600) + "h ago"; return Math.floor(s / 86400) + "d ago"; };
const empty = (text) => h("li", { class: "muted", text });

/* ---------------------------------------------------------------- state --- */
const state = { page: "home", status: null, prefs: {}, dirs: [], convId: null, voiceConvId: null, streaming: null, speakNext: false,
  listening: false, speaking: false, working: false, cwd: null, selFile: null, draftId: null, spPlaying: false, wf: { name: "", steps: [] }, stepTypes: {}, memTab: "notes", shownConfirm: null };
const ACCENTS = { blue: "#5b9dff", purple: "#9b6bff", cyan: "#22d3ee", green: "#19e6a0", pink: "#ff5fb0", orange: "#ff8a3d" };
const ACCENTS2 = { blue: "#a78bfa", purple: "#ff5fb0", cyan: "#8b5cf6", green: "#19b8f0", pink: "#ff8a3d", orange: "#ffd23d" };
function mixHex(hex, other, t) { const n = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); const a = n(hex), b = n(other); return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join(""); }

async function savePref(key, value) {
  state.prefs[key] = String(value);
  try { localStorage.setItem("hanzla_" + key, String(value)); } catch { /* storage may be blocked */ }
  try { await api("/api/settings", { [key]: String(value) }); } catch (e) { fail(e); }
}
function applyAppearance() {
  const root = document.documentElement;
  root.dataset.theme = state.prefs.theme || "dark";
  root.dataset.accent = state.prefs.accent || "blue";
  const custom = /^#[0-9a-f]{6}$/i.test(state.prefs.accent || "") ? state.prefs.accent : null; // a colour picked with the custom bubble
  const a1 = custom || ACCENTS[state.prefs.accent || "blue"] || ACCENTS.blue;
  root.style.setProperty("--accent", a1); root.style.setProperty("--accent2", custom ? mixHex(custom, "#8b5cf6", 0.55) : ACCENTS2[state.prefs.accent || "blue"] || ACCENTS2.blue);
  $("#app").classList.toggle("collapsed", state.prefs.sidebar_collapsed === "1");
  $("#themeBtn use").setAttribute("href", root.dataset.theme === "dark" ? "#i-sun" : "#i-moon");
}
(function earlyApply() { // avoid a flash before the server preferences arrive
  try { for (const k of ["theme", "accent", "sidebar_collapsed"]) { const v = localStorage.getItem("hanzla_" + k); if (v) state.prefs[k] = v; } } catch { /* ignore */ }
  applyAppearance();
})();

/* ----------------------------------------------------------- navigation --- */
const TITLES = { home: "Home", chat: "AI Chat", voice: "Voice Assistant", pc: "PC Control", files: "File Manager", spotify: "Spotify Control", email: "Email Assistant", browser: "Browser Automation", gamemode: "Game Mode", vision: "Screen Vision", memory: "Memory", automation: "Automation Center", monitor: "System Monitor", settings: "Settings", about: "About" };
function go(page) {
  if (!TITLES[page]) page = "home";
  state.page = page;
  $$(".page").forEach((p) => p.classList.toggle("active", p.id === "page-" + page));
  $$(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.page === page));
  $("#pageTitle").textContent = TITLES[page];
  history.replaceState(null, "", "#" + page);
  (ENTER[page] || (() => {}))();
  tick();
}
const ENTER = {
  home: () => refreshHome(), chat: () => { loadConvs(); renderModelSelect(); }, voice: () => initVoicePage(), pc: () => { renderTools(); loadProcs(); },
  files: () => initFiles(), spotify: () => refreshSpotify(), email: () => loadDrafts(), memory: () => renderMemory(),
  automation: () => initAutomation(), monitor: () => refreshMonitor(), settings: () => renderSettings(), about: () => renderAbout(),
};
$("#nav").addEventListener("click", (e) => { const b = e.target.closest(".nav-item"); if (b) go(b.dataset.page); });
document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-go]"); if (g) go(g.dataset.go);
  const c = e.target.closest("[data-cmd]"); if (c) quickCommand(c.dataset.cmd);
});
$("#collapseBtn").addEventListener("click", () => { const on = !$("#app").classList.contains("collapsed"); savePref("sidebar_collapsed", on ? "1" : "0"); applyAppearance(); });
$("#themeBtn").addEventListener("click", () => { savePref("theme", (state.prefs.theme || "dark") === "dark" ? "light" : "dark"); applyAppearance(); });

/* ---------------------------------------------------------- confirmation --- */
function showConfirm(item) {
  if (state.shownConfirm === item.confirmation_id) return;
  state.shownConfirm = item.confirmation_id;
  $("#confirmTitle").textContent = "Please confirm";
  $("#confirmText").textContent = item.summary;
  $("#confirmModal").classList.remove("hidden");
  $("#confirmYes").dataset.id = item.confirmation_id;
  $("#confirmNo").dataset.id = item.confirmation_id;
  $("#confirmYes").focus();
}
async function answerConfirm(approve) {
  const id = $("#confirmYes").dataset.id;
  $("#confirmModal").classList.add("hidden");
  state.shownConfirm = null;
  try {
    const r = await api("/api/confirm", { id, approve });
    toast(r.message || (approve ? "Done." : "Cancelled."), approve ? "ok" : "");
  } catch (e) { fail(e); }
  if (state.page === "files") listCwd(); if (state.page === "email") loadDrafts();
}
$("#confirmYes").addEventListener("click", () => answerConfirm(true));
$("#confirmNo").addEventListener("click", () => answerConfirm(false));
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#confirmModal").classList.contains("hidden")) answerConfirm(false); });
async function pollConfirmations() {
  try { const r = await api("/api/confirmations"); const first = r.items[0]; if (first && !state.shownConfirm) showConfirm({ confirmation_id: first.id, summary: first.summary }); } catch { /* ignore */ }
}

/* ----------------------------------------------------------- status/tick --- */
function setPill(id, cls, text) { const p = $(id); p.className = "pill " + cls; p.lastChild.textContent = text; }
function gauge(label, pct, text) {
  const C = 2 * Math.PI * 34; const v = Math.max(0, Math.min(100, pct || 0));
  return h("div", { class: "gauge" },
    (() => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 84 84");
      s.innerHTML = `<circle class="track" cx="42" cy="42" r="34"/><circle class="val" cx="42" cy="42" r="34" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - v / 100)}"/>`; return s; })(),
    h("div", { class: "num", text }), h("div", { class: "lbl", text: label }));
}
async function refreshStatus() {
  try {
    const s = await api("/api/status"); state.status = s;
    const ai = s.ai;
    setPill("#pillOllama", ai.ollama ? "ok" : "bad", ai.ollama ? "Ollama online" : "Ollama offline");
    setPill("#pillModel", ai.model ? "ok" : "warn", ai.model || "No model");
    setPill("#pillVoice", s.voice.available ? "ok" : "warn", s.voice.available ? "Voice ready" : "Voice: browser");
    setPill("#pillAccess", s.full_access ? "ok" : "warn", s.full_access ? "Full access" : "Limited access");
    const hl = s.system.health; $("#sbDot").className = "dot " + (hl ? healthClass(hl.score) : "ok");
    $("#sbStatus").textContent = hl ? `Online · PC health ${hl.score}%` : "Server connected";
    if (state.page !== "monitor") ingest(s.system);
    if (state.page === "home") renderHome();
    if (state.page === "chat") renderModelSelect();
  } catch (e) {
    setPill("#pillOllama", "bad", "Server offline"); $("#sbDot").className = "dot bad"; $("#sbStatus").textContent = "Server offline";
  }
}
let tickBusy = false;
async function tick() {
  if (document.hidden || tickBusy) return; tickBusy = true;
  try {
    await refreshStatus(); await pollConfirmations();
    if (state.page === "spotify") await refreshSpotify(true);
    if (state.page === "pc") await loadProcs();
    if (state.page === "automation" || state.page === "home") await pollRuns();
  } finally { tickBusy = false; }
}
setInterval(tick, 4000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
setInterval(() => { if (state.page === "home") updateClock(); }, 1000);
setInterval(() => { if (state.page === "automation" && activeRun) pollRuns(); }, 1000);

/* ----------------------------------------------------------------- home --- */
function updateClock() {
  const d = new Date();
  $("#clock").textContent = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  $("#dateLine").textContent = d.toLocaleDateString([], { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const hr = d.getHours(); const part = hr < 5 ? "Good night" : hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
  const name = state.prefs.user_name || "Hanzla";
  const g = $("#greeting"); g.textContent = part + ", "; g.append(h("span", { text: name + "!" }));
}
function renderHome() {
  updateClock(); const s = state.status; if (!s) return;
  $("#osLine").textContent = s.system.os;
  const g = $("#homeGauges"); g.replaceChildren(
    gauge("RAM", s.system.memory.percent, Math.round(s.system.memory.percent) + "%"),
    gauge("CPU", s.system.cpu.percent, Math.round(s.system.cpu.percent) + "%"),
    s.system.battery.present ? gauge("Battery", s.system.battery.percent, Math.round(s.system.battery.percent) + "%") : gauge("Battery", 0, "AC"),
    gauge("Storage", s.system.disk.percent, Math.round(s.system.disk.percent) + "%"));
  if (s.system.health) { healthRing($("#homeHealth"), s.system.health); renderAlerts($("#homeAlerts"), s.system.health.alerts.slice(0, 3)); }
  drawSpark($("#spCpuHome"), hist.cpu, 100); drawSpark($("#spRamHome"), hist.ram, 100); drawSpark($("#spNetHome"), hist.down, null);
  const kv = (a, b) => h("li", {}, h("span", { text: a }), h("span", { text: b }));
  $("#connList").replaceChildren(
    kv("Ollama", s.ai.ollama ? "Connected" : "Not running"), kv("Model", s.ai.model || "none"),
    kv("Voice (Python mic)", s.voice.available ? "Ready" : "Not available"), kv("Internet", s.system.network.online ? "Online" : "Offline"),
    kv("Spotify API", s.spotify.api_connected ? "Connected" : "Not connected (optional)"), kv("Gmail", s.email.gmail_configured ? "Configured" : "Mail-app mode"));
}
async function refreshHome() {
  renderHome();
  const tiles = $("#quickTiles"); if (!tiles.children.length) {
    const defs = [["Files", "folder", () => go("files")], ["Calculator", "pc", () => openApp("Calculator")], ["Notepad", "file", () => openApp("Notepad")],
      ["Browser", "globe", () => go("browser")], ["Settings", "gear", () => openApp("Settings")], ["Spotify", "music", () => go("spotify")]];
    tiles.replaceChildren(...defs.map(([t, i, fn]) => h("button", { class: "tile", onclick: fn }, icon(i), t)));
  }
  try { const a = await api("/api/activity?limit=6"); $("#homeActivity").replaceChildren(...(a.items.length ? a.items.map((x) => h("li", {}, h("span", { class: "grow", text: `${x.category}: ${x.summary}` }), h("small", { text: ago(x.created_at) }))) : [empty("Nothing yet — try a quick action.")])); } catch { /* ignore */ }
  try { const c = await api("/api/conversations"); $("#homeConvs").replaceChildren(...(c.items.length ? c.items.slice(0, 5).map((x) => h("li", { onclick: () => { go("chat"); openConv(x.id); } }, h("span", { class: "grow", text: x.title }), h("small", { text: ago(x.updated_at) }))) : [empty("No conversations yet.")])); } catch { /* ignore */ }
  pollRuns();
}
$("#homeAsk").addEventListener("submit", (e) => { e.preventDefault(); const t = $("#homeInput").value.trim(); if (!t) return; $("#homeInput").value = ""; go("chat"); newChatIfNeeded(); sendChat(t); });
$("#homeMic").addEventListener("click", () => { go("voice"); toggleListen(); });
async function quickCommand(cmd) { go("chat"); newChatIfNeeded(); sendChat(cmd); }
async function openApp(name) { try { const r = await api("/api/pc/open_app", { name }); toast(r.message); } catch (e) { fail(e); } }

/* ----------------------------------------------------------------- chat --- */
function inline(parent, text) {
  // **bold**, `code`, plain text — built with DOM nodes only (never innerHTML), so model output cannot inject markup.
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g; let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) parent.append(document.createTextNode(text.slice(last, m.index)));
    const tok = m[0]; parent.append(tok.startsWith("**") ? h("strong", { text: tok.slice(2, -2) }) : h("code", { text: tok.slice(1, -1) }));
    last = m.index + tok.length;
  }
  if (last < text.length) parent.append(document.createTextNode(text.slice(last)));
}
function renderRich(el, text) {
  el.replaceChildren(); el.classList.add("md");
  text.split("```").forEach((chunk, i) => {
    if (i % 2) {
      const code = chunk.replace(/^\w*\n/, "").replace(/\n$/, "");
      el.append(h("div", { class: "codeblock" }, h("pre", { text: code }), h("button", { class: "btn sm", text: "Copy", onclick: (e) => { navigator.clipboard.writeText(code).then(() => { e.target.textContent = "Copied"; setTimeout(() => (e.target.textContent = "Copy"), 1200); }); } })));
      return;
    }
    let list = null, ordered = false;
    const flush = () => { list = null; };
    chunk.split("\n").forEach((line) => {
      const li = line.match(/^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/);
      if (li) {
        const isOrdered = Boolean(li[1]);
        if (!list || ordered !== isOrdered) { ordered = isOrdered; list = h(isOrdered ? "ol" : "ul"); el.append(list); }
        const item = h("li"); inline(item, li[2]); list.append(item); return;
      }
      flush();
      if (!line.trim()) return;
      const hd = line.match(/^#{1,4}\s+(.*)$/);
      const block = h(hd ? "h4" : "p"); inline(block, hd ? hd[1] : line); el.append(block);
    });
  });
}
function plain(text) { return text.replace(/```[\s\S]*?```/g, " code block ").replace(/[`*#]/g, "").slice(0, 1200); }
function addMsg(box, role, text, extra = "") {
  const m = h("div", { class: `msg ${role} ${extra}` });
  if (role === "user") m.textContent = text;
  else {
    const body = h("div", { class: "body" }); renderRich(body, text); m.append(body);
    if (text && !extra.includes("error")) m.append(msgTools(m, () => body.innerText || text));
  }
  box.append(m); box.scrollTop = box.scrollHeight; return m;
}
function msgTools(msg, getText, file) {
  const tools = h("div", { class: "msg-tools" },
    h("button", { class: "btn sm", text: "🔊 Speak", onclick: () => speak(getText()) }),
    h("button", { class: "btn sm", text: "Copy", onclick: (e) => { navigator.clipboard.writeText(getText()); e.target.textContent = "Copied"; setTimeout(() => (e.target.textContent = "Copy"), 1200); } }));
  if (file) {
    tools.classList.add("show");
    tools.prepend(
      h("button", { class: "btn sm primary", text: "Summarise · text", onclick: () => fileAnswer(msg, file, false) }),
      h("button", { class: "btn sm primary", text: "Summarise · voice", onclick: () => fileAnswer(msg, file, true) }),
      h("button", { class: "btn sm", text: "Read aloud", onclick: () => readFileAloud(file) }));
  }
  return tools;
}
async function fileAnswer(afterMsg, file, voice) {
  const box = afterMsg.parentElement; const wait = addMsg(box, "assistant", "Reading " + file.name + "…", "typing");
  try {
    const r = await api("/api/files/summarize", { path: file.path });
    wait.remove(); addMsg(box, "assistant", `**${file.name}**\n\n${r.text}`);
    if (voice) speak(r.text);
  } catch (e) { wait.remove(); addMsg(box, "assistant", e.message, "error"); }
}
async function readFileAloud(file) {
  try { const r = await api("/api/files/read", { path: file.path }); speak(r.text.slice(0, 1500)); } catch (e) { fail(e); }
}
function chatEmpty() { $("#chatMessages").replaceChildren(h("div", { class: "empty" }, h("h3", { text: "Ask me anything" }), h("p", { text: "Chat with your local model, or command your PC: “open my resume”, “open downloads folder”, “find my python project”, “play relaxing music”. Press Ctrl+K anywhere." }))); }
function newChatIfNeeded() { if (state.page === "chat" && !$("#chatMessages").children.length) chatEmpty(); }
async function loadConvs() {
  try {
    const c = await api("/api/conversations");
    $("#convList").replaceChildren(...c.items.map((x) => h("li", { class: x.id === state.convId ? "active" : "", onclick: () => openConv(x.id) },
      h("span", { class: "t", text: x.title }),
      h("button", { title: "Delete", "aria-label": "Delete conversation", onclick: async (ev) => { ev.stopPropagation(); await api("/api/conversation/delete", { id: x.id }); if (state.convId === x.id) { state.convId = null; chatEmpty(); } loadConvs(); } }, icon("trash")))));
    if (!$("#chatMessages").children.length) chatEmpty();
  } catch (e) { fail(e); }
}
async function openConv(id) {
  state.convId = id; const box = $("#chatMessages"); box.replaceChildren();
  try { const r = await api("/api/conversation?id=" + id); r.messages.forEach((m) => addMsg(box, m.role === "user" ? "user" : "assistant", m.content)); } catch (e) { fail(e); }
  loadConvs();
}
$("#newChat").addEventListener("click", () => { state.convId = null; chatEmpty(); loadConvs(); $("#chatInput").focus(); });
function renderModelSelect() {
  const sel = $("#modelSelect"); const ai = state.status && state.status.ai; if (!ai) return;
  const cur = [...sel.options].map((o) => o.value).join("|");
  if (cur !== ai.models.join("|")) { sel.replaceChildren(...(ai.models.length ? ai.models : ["(none)"]).map((m) => h("option", { value: m, text: m }))); }
  if (ai.model) sel.value = ai.model;
  $("#modelNote").textContent = ai.error || "";
  sel.disabled = !ai.models.length;
}
$("#modelSelect").addEventListener("change", async (e) => { try { await api("/api/model", { model: e.target.value }); toast("Model switched to " + e.target.value, "ok"); refreshStatus(); } catch (er) { fail(er); } });
let abortCtl = null;
const replyMode = () => state.prefs.reply_mode || "auto";
async function streamTo(box, text, convKey, viaMic) {
  const wrap = h("div", { class: "msg assistant thinking" }, h("div", { class: "body" }, h("i"), h("i"), h("i"))); box.append(wrap); box.scrollTop = box.scrollHeight;
  const body = wrap.querySelector(".body");
  abortCtl = new AbortController(); let full = ""; let finalText = ""; let file = null;
  setBusy(true);
  try {
    const res = await fetch("/api/chat/stream", { method: "POST", signal: abortCtl.signal, headers: { "Content-Type": "application/json", "X-Hanzla-Token": TOKEN },
      body: JSON.stringify({ message: text, conversation_id: state[convKey], reply_mode: replyMode() === "voice" || (replyMode() === "auto" && viaMic) ? "voice" : "text" }) });
    if (!res.ok || !res.body) { let msg = "Request failed."; try { msg = (await res.json()).error || msg; } catch { /* */ } throw new Error(msg); }
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = "";
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true }); let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1); if (!line) continue;
        const ev = JSON.parse(line);
        if (ev.type === "meta") state[convKey] = ev.conversation_id;
        else if (ev.type === "token") { if (wrap.classList.contains("thinking")) { wrap.classList.remove("thinking"); wrap.classList.add("typing"); body.replaceChildren(); body.classList.remove("md"); } full += ev.text; body.textContent = full; box.scrollTop = box.scrollHeight; }
        else if (ev.type === "tool") { addToolChip(wrap, ev); }
        else if (ev.type === "final" || ev.type === "done") { finalText = ev.text; file = ev.file || null; wrap.classList.remove("thinking", "typing"); renderRich(body, finalText); }
        else if (ev.type === "error") { wrap.classList.remove("thinking", "typing"); wrap.classList.add("error"); body.classList.remove("md"); body.textContent = ev.text; finalText = ""; }
      }
    }
  } catch (e) {
    wrap.classList.remove("thinking", "typing");
    if (e.name === "AbortError") { body.classList.remove("md"); body.textContent = (full || "") + (full ? "\n" : "") + "(stopped)"; finalText = ""; }
    else { wrap.classList.add("error"); body.classList.remove("md"); body.textContent = e.message; }
  } finally { wrap.classList.remove("typing", "thinking"); setBusy(false); abortCtl = null; }
  if (finalText) { renderRich(body, finalText); wrap.append(msgTools(wrap, () => finalText, file)); }
  box.scrollTop = box.scrollHeight;
  pollConfirmations();
  // Voice answers: "Voice" always speaks, "Auto" speaks only when the question was asked with the microphone, "Text" never.
  const mode = replyMode();
  if (finalText && (mode === "voice" || (mode === "auto" && viaMic))) speak(finalText);
  return finalText;
}
function setBusy(on) { state.working = on; $("#chatStop").classList.toggle("hidden", !on); $("#chatSend").classList.toggle("hidden", on); }
async function sendChat(text, viaMic = false) {
  const box = $("#chatMessages"); if (box.querySelector(".empty")) box.replaceChildren();
  addMsg(box, "user", text); await streamTo(box, text, "convId", viaMic); loadConvs();
}
$("#chatForm").addEventListener("submit", (e) => { e.preventDefault(); const t = $("#chatInput").value.trim(); if (!t || state.working) return; $("#chatInput").value = ""; $("#chatInput").style.height = ""; sendChat(t); });
$("#chatInput").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#chatForm").requestSubmit(); } });
$("#chatInput").addEventListener("input", (e) => { e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 160) + "px"; });
$("#chatStop").addEventListener("click", () => abortCtl && abortCtl.abort());
$("#chatMic").addEventListener("click", async () => { const t = await captureSpeech(); if (t) sendChat(t, true); });

function addToolChip(wrap, ev) {
  let box = wrap.querySelector(".tool-steps");
  if (!box) { box = h("div", { class: "tool-steps" }); wrap.insertBefore(box, wrap.firstChild); }
  if (wrap.classList.contains("thinking")) { wrap.classList.remove("thinking"); wrap.classList.add("typing"); }
  const label = ev.name.replace(/_/g, " ");
  box.append(h("span", { class: "step-chip" + (ev.ok ? "" : " bad"), title: ev.text || "" }, icon(ev.ok ? "check" : "x"), label));
}

/* ---------------------------------------------------------------- voice --- */
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
function setVoiceState(name, hint) { window.dispatchEvent(new CustomEvent("voicestate", { detail: name })); state.voiceName = name; $("#voiceState").textContent = name; if (hint) $("#voiceHint").textContent = hint; $("#voiceMic").classList.toggle("live", name === "Listening"); }
async function captureSpeech() {
  if (state.listening) return null; state.listening = true; stopSpeaking(); setVoiceState("Listening", "Speak now…");
  try {
    const engine = state.prefs.voice_engine || (state.status && state.status.voice.available ? "server" : "browser");
    if (engine === "server" && state.status && state.status.voice.available) { const r = await api("/api/transcribe", {}); return r.text || null; }
    if (!Recognition) throw new Error("No microphone engine is available. Install the requirements (sounddevice) or use Chrome/Edge.");
    return await new Promise((resolve, reject) => {
      const r = new Recognition(); r.lang = navigator.language || "en-US"; r.interimResults = false;
      r.onresult = (ev) => resolve(ev.results[0][0].transcript);
      r.onerror = (ev) => reject(new Error({ "not-allowed": "Microphone blocked — allow it in the browser and in Windows Privacy settings.", "no-speech": "I did not hear anything.", network: "Speech service unreachable (needs internet)." }[ev.error] || "Speech error: " + ev.error));
      r.onend = () => reject(new Error("I did not hear anything."));
      r.start();
    });
  } catch (e) { toast(e.message, "bad"); return null; }
  finally { state.listening = false; setVoiceState("Ready", "Press the microphone and speak one command."); }
}
async function toggleListen() {
  if (state.listening) return;
  const text = await captureSpeech(); if (!text) return;
  voiceTurn(text, true);
}
async function voiceTurn(text, viaMic) {
  const log = $("#voiceLog"); addMsg(log, "user", text); setVoiceState("Thinking", "Working on it…");
  await streamTo(log, text, "voiceConvId", viaMic); setVoiceState("Ready", "Press the microphone and speak one command.");
}
$("#voiceMic").addEventListener("click", toggleListen);
$("#voiceForm").addEventListener("submit", (e) => { e.preventDefault(); const t = $("#voiceInput").value.trim(); if (t) { $("#voiceInput").value = ""; voiceTurn(t, false); } });
async function speak(text) {
  if (!text) return; state.speaking = true; setVoiceState("Speaking");
  try { await api("/api/speak", { text: plain(text) }); }
  catch { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(text.slice(0, 1200)); u.onend = () => { state.speaking = false; }; speechSynthesis.cancel(); speechSynthesis.speak(u); } }
  setTimeout(() => { state.speaking = false; if (state.voiceName === "Speaking") setVoiceState("Ready"); }, Math.min(30000, 1500 + text.length * 60));
}
async function stopSpeaking() { state.speaking = false; try { await api("/api/speak/stop", {}); } catch { /* ignore */ } if (window.speechSynthesis) speechSynthesis.cancel(); if (state.voiceName === "Speaking") setVoiceState("Ready"); }
$("#voiceStopSpeak").addEventListener("click", stopSpeaking);
async function initVoicePage() {
  $("#voiceMode").value = replyMode();
  const s = state.status; const eng = state.prefs.voice_engine || (s && s.voice.available ? "server" : "browser"); $("#voiceEngine").value = eng;
  $("#voiceNote").textContent = s && !s.voice.available ? "Windows microphone unavailable: " + (s.voice.error || "unknown") + (Recognition ? " — using the browser microphone instead." : "") : "Speech recognition uses Google's web service, so listening needs internet. Spoken replies work offline.";
  try {
    const m = await api("/api/mics"); const sel = $("#micSelect");
    sel.replaceChildren(h("option", { value: "default", text: "System default" }), ...m.items.map((l) => { const mm = l.match(/^\[(\d+)\]\s*(.*)$/); return mm ? h("option", { value: mm[1], text: mm[2] }) : null; }));
    sel.value = state.prefs.mic_index || "default";
  } catch { /* ignore */ }
}
$("#voiceMode").addEventListener("change", (e) => setReplyMode(e.target.value));
$("#voiceEngine").addEventListener("change", (e) => savePref("voice_engine", e.target.value));
$("#micSelect").addEventListener("change", async (e) => { try { await api("/api/mic", { index: e.target.value }); state.prefs.mic_index = e.target.value === "default" ? "" : e.target.value; toast("Microphone changed.", "ok"); } catch (er) { fail(er); } });
/* The voice visual is the interactive orb in orb.js. */

/* ------------------------------------------------------------ PC control --- */
const APPS = [["Calculator", "pc"], ["Notepad", "file"], ["VS Code", "pc"], ["Settings", "gear"], ["File Explorer", "folder"], ["Task Manager", "activity"], ["Terminal", "pc"], ["Paint", "pc"], ["Chrome", "globe"]];
$("#appTiles").replaceChildren(...APPS.map(([n, i]) => h("button", { class: "tile", onclick: () => openApp(n) }, icon(i), n)));
$("#folderTiles").replaceChildren(...["Downloads", "Documents", "Desktop", "Pictures", "Music", "Videos"].map((n) => h("button", { class: "tile", onclick: async () => { try { toast((await api("/api/pc/open_folder", { path: n })).message); } catch (e) { fail(e); } } }, icon("folder"), n)));
$("#appForm").addEventListener("submit", (e) => { e.preventDefault(); const v = $("#appName").value.trim(); if (v) { openApp(v); $("#appName").value = ""; } });
$("#listAppsBtn").addEventListener("click", async () => { const o = $("#appsOut"); o.classList.toggle("hidden"); if (!o.classList.contains("hidden")) { o.textContent = "Loading…"; try { o.textContent = (await api("/api/apps")).text; } catch (e) { o.textContent = e.message; } } });
$$("[data-power]").forEach((b) => b.addEventListener("click", () => api("/api/pc/power", { action: b.dataset.power }).catch(fail)));
async function loadProcs() {
  try { const s = await api("/api/system?processes=1"); const rows = (s.processes || []);
    $("#procTable tbody").replaceChildren(...(rows.length ? rows.map((p) => h("tr", {}, h("td", { text: p.name }), h("td", { text: p.pid }), h("td", { text: fmtBytes(p.memory) }))) : [h("tr", {}, h("td", { colspan: 3, class: "muted", text: s.psutil ? "No data." : "Install psutil (pip install psutil) to list running applications." }))]));
  } catch { /* ignore */ }
}
$("#reloadProcs").addEventListener("click", loadProcs);

/* ---------------------------------------------------------------- files --- */
async function initFiles() { try { const d = await api("/api/files/dirs"); state.dirs = d.dirs; } catch (e) { fail(e); } if (!state.cwd) listRoots(); else listCwd(); }
function listRoots() { state.cwd = null; $("#crumbs").textContent = state.dirs.length ? "Permitted folders" : "No permitted folders — add one in Settings."; $("#fileList").replaceChildren(...state.dirs.map((d) => fileRow({ name: d, path: d, folder: true, size: 0 }))); }
async function listCwd() {
  if (!state.cwd) return listRoots();
  try { const r = await api("/api/files/list?path=" + encodeURIComponent(state.cwd)); renderFiles(r.items); } catch (e) { fail(e); listRoots(); }
}
function renderFiles(items) {
  $("#crumbs").replaceChildren(h("button", { class: "link", text: "← Folders", onclick: listRoots }), " ", state.cwd || "");
  const up = state.cwd && !state.dirs.includes(state.cwd) ? [h("li", { onclick: () => { state.cwd = state.cwd.replace(/[\\/][^\\/]+$/, ""); listCwd(); } }, icon("up"), h("span", { class: "grow", text: ".." }))] : [];
  $("#fileList").replaceChildren(...up, ...(items.length ? items.map(fileRow) : [empty("This folder is empty.")]));
}
function fileRow(f) { return h("li", { onclick: () => selectFile(f) }, icon(f.folder ? "folder" : "file"), h("span", { class: "grow", text: f.name }), h("small", { text: f.folder ? "" : fmtBytes(f.size) })); }
function selectFile(f) {
  if (f.folder) { state.cwd = f.path; state.selFile = null; listCwd(); return; }
  state.selFile = f; $("#previewTitle").textContent = f.name; $("#filePreview").textContent = f.path;
  const act = (label, fn, cls = "") => h("button", { class: "btn " + cls, onclick: fn, text: label });
  $("#previewActions").replaceChildren(
    act("Read", async () => { $("#filePreview").textContent = "Reading…"; try { $("#filePreview").textContent = (await api("/api/files/read", { path: f.path })).text; } catch (e) { $("#filePreview").textContent = e.message; } }),
    act("Summarise with AI", async () => { $("#filePreview").textContent = "Summarising (local AI)…"; try { $("#filePreview").textContent = (await api("/api/files/summarize", { path: f.path })).text; } catch (e) { $("#filePreview").textContent = e.message; } }, "primary"),
    act("Open", () => api("/api/files/open", { path: f.path }).catch(fail)),
    act("Rename", async () => { const n = prompt("New name", f.name); if (n) { try { await api("/api/files/rename", { path: f.path, name: n }); toast("Renamed.", "ok"); listCwd(); } catch (e) { fail(e); } } }),
    act("Delete", () => api("/api/files/delete", { path: f.path }).catch(fail), "danger"));
}
$("#fileSearchForm").addEventListener("submit", async (e) => {
  e.preventDefault(); const q = $("#fileSearch").value.trim(); if (!q) return;
  try { const r = await api("/api/files/search?q=" + encodeURIComponent(q)); $("#crumbs").textContent = `${r.items.length} result(s) for “${q}”`; $("#fileList").replaceChildren(...(r.items.length ? r.items.map((f) => h("li", { onclick: () => selectFile(f) }, icon(f.folder ? "folder" : "file"), h("span", { class: "grow", text: f.path }), h("small", { text: f.folder ? "" : fmtBytes(f.size) }))) : [empty("No matches in your permitted folders.")])); } catch (er) { fail(er); }
});
$("#newFolderBtn").addEventListener("click", async () => { if (!state.cwd) return toast("Open a permitted folder first."); const n = prompt("Folder name"); if (n) { try { await api("/api/files/create_folder", { path: state.cwd + "\\" + n }); listCwd(); } catch (e) { fail(e); } } });
$("#newFileBtn").addEventListener("click", async () => { if (!state.cwd) return toast("Open a permitted folder first."); const n = prompt("File name (e.g. notes.txt)"); if (!n) return; const c = prompt("Text to put in the file (optional)") || ""; try { const r = await api("/api/files/create", { path: state.cwd + "\\" + n, content: c }); if (!r.needs_confirmation) { toast("Created.", "ok"); listCwd(); } } catch (e) { fail(e); } });
$("#organizeBtn").addEventListener("click", async () => { if (!state.cwd) return toast("Open a folder first."); try { const r = await api("/api/files/organize", { path: state.cwd }); if (r.message) toast(r.message); } catch (e) { fail(e); } });
$("#dupBtn").addEventListener("click", async () => { if (!state.cwd) return toast("Open a folder first."); $("#filePreview").textContent = "Scanning for duplicates…"; try { const r = await api("/api/files/duplicates", { path: state.cwd }); $("#previewTitle").textContent = "Duplicates"; $("#previewActions").replaceChildren(); $("#filePreview").textContent = r.groups.length ? r.groups.map((g, i) => `Group ${i + 1}:\n  ` + g.join("\n  ")).join("\n\n") : "No duplicate files found."; } catch (e) { $("#filePreview").textContent = e.message; } });

/* -------------------------------------------------------------- spotify --- */
async function refreshSpotify(quiet) {
  const s = state.status ? state.status.spotify : null; if (!s) return;
  $("#spStatus").replaceChildren(...[["Desktop media keys", s.desktop_controls ? "Available (Windows)" : "Windows only"], ["Spotify API", s.api_configured ? (s.api_connected ? "Connected" : "Configured — not connected") : "Not configured (optional)"]].map(([a, b]) => h("li", {}, h("span", { text: a }), h("span", { text: b }))));
  if (s.api_connected) {
    try { const r = await api("/api/spotify/now"); const np = $("#nowPlaying");
      if (r.now) { state.spPlaying = r.now.playing; np.replaceChildren(r.now.image ? h("img", { src: r.now.image, alt: "Album art" }) : "", h("div", {}, h("h4", { text: r.now.track }), h("div", { class: "muted", text: r.now.artists }), h("div", { class: "muted small", text: r.now.album || "" }))); }
      else np.replaceChildren(h("div", { class: "muted", text: r.error || "Nothing is playing." }));
    } catch (e) { if (!quiet) fail(e); }
  }
}
$("#spLaunch").addEventListener("click", () => api("/api/spotify/launch", {}).then((r) => toast(r.message)).catch(fail));
$$("[data-sp]").forEach((b) => b.addEventListener("click", async () => {
  let a = b.dataset.sp; if (a === "play" && state.spPlaying) a = "pause";
  try { await api("/api/spotify/control", { action: a }); if (a === "pause") state.spPlaying = false; else if (a === "play") state.spPlaying = true; setTimeout(() => refreshSpotify(true), 800); } catch (e) { fail(e); }
}));
$("#spForm").addEventListener("submit", async (e) => {
  e.preventDefault(); const q = $("#spQuery").value.trim(); if (!q) return;
  if (!(state.status && state.status.spotify.api_connected)) { try { toast((await api("/api/spotify/search_desktop", { query: q })).message); } catch (er) { fail(er); } return; }
  try { const r = await api(`/api/spotify/search?q=${encodeURIComponent(q)}&kind=${$("#spKind").value}`);
    $("#spResults").replaceChildren(...(r.items.length ? r.items.map((it) => h("li", {}, h("span", { class: "grow", text: it.name + (it.detail ? " — " + it.detail : "") }), h("button", { class: "btn", onclick: () => api("/api/spotify/play", { uri: it.uri }).then(() => toast("Playing.", "ok")).catch(fail) }, icon("play"), "Play"))) : [empty("No results.")]));
  } catch (er) { fail(er); }
});
$("#spConnect").addEventListener("click", async () => { try { const r = await api("/api/spotify/login", {}); window.open(r.url, "_blank", "noopener"); toast("Approve access in the new tab, then come back."); } catch (e) { fail(e); } });
$("#spDisconnect").addEventListener("click", () => api("/api/spotify/disconnect", {}).then(() => { toast("Spotify disconnected."); refreshStatus(); }).catch(fail));

/* ---------------------------------------------------------------- email --- */
async function loadDrafts() {
  try { const r = await api("/api/email/drafts"); $("#draftList").replaceChildren(...(r.items.length ? r.items.map((d) => h("li", { onclick: () => editDraft(d) }, icon("mail"), h("span", { class: "grow", text: `${d.subject || "(no subject)"} — ${d.to_addr || "no recipient"}` }), h("small", { text: d.status }),
      h("button", { class: "mini", title: "Delete", onclick: async (ev) => { ev.stopPropagation(); await api("/api/email/draft/delete", { id: d.id }); loadDrafts(); } }, icon("trash")))) : [empty("No drafts yet.")]));
  } catch (e) { fail(e); }
  const em = state.status && state.status.email; $("#emailNote").textContent = em ? em.note : "";
}
function editDraft(d) { state.draftId = d.id; $("#dTo").value = d.to_addr; $("#dSubject").value = d.subject; $("#dBody").value = d.body; }
async function saveDraft() {
  const payload = { to: $("#dTo").value, subject: $("#dSubject").value, body: $("#dBody").value };
  if (state.draftId) await api("/api/email/draft/update", { id: state.draftId, to_addr: payload.to, subject: payload.subject, body: payload.body });
  else state.draftId = (await api("/api/email/draft", payload)).id;
  loadDrafts();
}
$("#dSave").addEventListener("click", () => saveDraft().then(() => toast("Draft saved.", "ok")).catch(fail));
$("#dSend").addEventListener("click", async () => { try { await saveDraft(); await api("/api/email/send", { id: state.draftId }); } catch (e) { fail(e); } });
$("#emailAiForm").addEventListener("submit", async (e) => {
  e.preventDefault(); const q = $("#emailAiReq").value.trim(); if (!q) return; const btn = e.submitter; btn.disabled = true; btn.textContent = "Writing…";
  try { const r = await api("/api/email/compose", { request: q }); const d = r.drafts[0]; if (d && /^I saved draft/.test(r.message)) { editDraft(d); toast("Draft ready — review it before sending.", "ok"); } else toast(r.message, "bad"); loadDrafts(); } catch (er) { fail(er); }
  btn.disabled = false; btn.textContent = "Write draft";
});
$("#mailSum").addEventListener("click", async () => { const t = $("#mailPaste").value.trim(); if (!t) return; const o = $("#mailOut"); o.classList.remove("hidden"); o.textContent = "Summarising…"; try { o.textContent = (await api("/api/email/summarize", { text: t })).text; } catch (e) { o.textContent = e.message; } });
$("#mailReply").addEventListener("click", async () => { const t = $("#mailPaste").value.trim(); if (!t) return; const o = $("#mailOut"); o.classList.remove("hidden"); o.textContent = "Writing reply…"; try { const r = await api("/api/email/reply", { original: t, instruction: $("#replyHow").value, to: $("#dTo").value }); o.textContent = `Saved as draft #${r.id}\n\nSubject: ${r.subject}\n\n${r.body}`; loadDrafts(); } catch (e) { o.textContent = e.message; } });
$("#inboxForm").addEventListener("submit", async (e) => {
  e.preventDefault(); const l = $("#inboxList"); l.replaceChildren(empty("Loading…"));
  try { const r = await api("/api/email/inbox?q=" + encodeURIComponent($("#inboxQ").value)); l.replaceChildren(...(r.items.length ? r.items.map((m) => h("li", { onclick: () => { $("#mailPaste").value = `From: ${m.from}\nSubject: ${m.subject}\n\n${m.body}`; toast("Loaded into the summarise box."); } }, icon("mail"), h("span", { class: "grow", text: `${m.subject} — ${m.from}` }))) : [empty("No messages.")])); }
  catch (er) { l.replaceChildren(empty(er.message)); }
});

/* -------------------------------------------------------------- browser --- */
$("#urlForm").addEventListener("submit", async (e) => { e.preventDefault(); const v = $("#urlInput").value.trim(); if (v) try { toast((await api("/api/pc/open_url", { url: v })).message); } catch (er) { fail(er); } });
$("#webForm").addEventListener("submit", async (e) => { e.preventDefault(); const v = $("#webInput").value.trim(); if (v) try { toast((await api("/api/pc/search_web", { query: v })).message); } catch (er) { fail(er); } });
$("#siteTiles").replaceChildren(...[["YouTube", "youtube"], ["Google", "google"], ["Gmail", "gmail"], ["GitHub", "github"], ["WhatsApp Web", "whatsapp"], ["LinkedIn", "linkedin"]].map(([n, k]) => h("button", { class: "tile", onclick: () => api("/api/pc/open_url", { url: k }).then((r) => toast(r.message)).catch(fail) }, icon("globe"), n)));

/* --------------------------------------------------------------- memory --- */
$("#memTabs").addEventListener("click", (e) => { const b = e.target.closest(".tab"); if (!b) return; state.memTab = b.dataset.tab; $$("#memTabs .tab").forEach((t) => t.classList.toggle("active", t === b)); renderMemory(); });
async function renderMemory() {
  const body = $("#memBody"); let m; try { m = await api("/api/memory"); } catch (e) { return fail(e); }
  const tab = state.memTab;
  if (tab === "notes") {
    const input = h("input", { placeholder: "Add a note or standing instruction…", id: "noteNew" });
    const kind = h("select", {}, h("option", { value: "note", text: "Note" }), h("option", { value: "instruction", text: "Important instruction" }));
    body.replaceChildren(h("div", { class: "inline-form" }, input, kind, h("button", { class: "btn primary", text: "Add", onclick: async () => { if (!input.value.trim()) return; try { await api("/api/memory/note", { body: input.value, kind: kind.value }); renderMemory(); } catch (e) { fail(e); } } })),
      h("ul", { class: "feed" }, ...(m.notes.length ? m.notes.map((n) => h("li", {}, h("small", { text: n.kind === "instruction" ? "★" : "•" }), h("span", { class: "grow", text: n.body }), h("small", { text: ago(n.created_at) }),
        h("button", { class: "mini", title: "Edit", onclick: async () => { const v = prompt("Edit", n.body); if (v) { try { await api("/api/memory/note/update", { id: n.id, body: v }); renderMemory(); } catch (e) { fail(e); } } } }, "✎"),
        h("button", { class: "mini", title: "Delete", onclick: async () => { await api("/api/memory/note/delete", { id: n.id }); renderMemory(); } }, icon("trash")))) : [empty("No notes yet. Say “remember …” in chat, or add one here.")])));
  } else if (tab === "reminders") {
    body.replaceChildren(h("ul", { class: "feed" }, ...(m.reminders.length ? m.reminders.map((r) => h("li", {}, h("span", { class: "grow", text: `${r.body} — ${r.remind_at}` }), h("small", { text: r.done ? "done" : "active" }), r.done ? "" : h("button", { class: "btn", text: "Done", onclick: async () => { await api("/api/memory/reminder/done", { id: r.id }); renderMemory(); } }))) : [empty("No reminders. Say “remind me to … at …”.")])));
  } else if (tab === "convs") {
    body.replaceChildren(h("ul", { class: "feed" }, ...(m.conversations.length ? m.conversations.map((c) => h("li", {}, h("span", { class: "grow", text: c.title }), h("small", { text: ago(c.updated_at) }),
      h("button", { class: "btn", text: "Open", onclick: () => { go("chat"); openConv(c.id); } }), h("button", { class: "mini", onclick: async () => { await api("/api/conversation/delete", { id: c.id }); renderMemory(); } }, icon("trash")))) : [empty("No conversations stored.")])));
  } else if (tab === "activity") {
    body.replaceChildren(h("div", { class: "btn-row" }, h("button", { class: "btn", text: "Clear history", onclick: async () => { await api("/api/memory/activity/clear", {}); renderMemory(); } })),
      h("ul", { class: "feed" }, ...(m.activity.length ? m.activity.map((a) => h("li", { class: "stat-" + a.status }, h("small", { class: "st", text: a.category }), h("span", { class: "grow", text: a.summary }), h("small", { text: ago(a.created_at) }))) : [empty("No activity yet.")])));
  } else {
    const entries = Object.entries(m.preferences);
    body.replaceChildren(h("ul", { class: "feed" }, ...(entries.length ? entries.map(([k, v]) => h("li", {}, h("b", { text: k }), h("span", { class: "grow muted", text: v }), h("button", { class: "mini", onclick: async () => { await api("/api/memory/pref/delete", { key: k }); renderMemory(); } }, icon("trash")))) : [empty("No saved preferences.")])));
  }
}
$("#wipeBtn").addEventListener("click", async () => { try { await api("/api/memory/wipe", { confirm: $("#wipeInput").value }); toast("All memory deleted.", "ok"); $("#wipeInput").value = ""; renderMemory(); } catch (e) { fail(e); } });

/* ----------------------------------------------------------- automation --- */
let activeRun = false;
async function initAutomation() {
  try { const t = await api("/api/automation/steps"); state.stepTypes = t.types; $("#wfAddType").replaceChildren(...Object.entries(t.types).map(([k, v]) => h("option", { value: k, text: v.label }))); } catch (e) { fail(e); }
  renderSteps(); loadWorkflows(); pollRuns();
}
function renderSteps() {
  $("#wfName").value = state.wf.name;
  $("#wfSteps").replaceChildren(...state.wf.steps.map((st, i) => {
    const def = state.stepTypes[st.type] || { label: st.type, fields: [] };
    const fields = h("div", { class: "fields" }, h("b", { text: def.label }), ...def.fields.map((f) => h("input", { placeholder: f, value: st[f] || "", "aria-label": f, oninput: (e) => { st[f] = e.target.value; } })));
    return h("li", {}, fields, h("span"), h("div", {}, h("button", { class: "mini", title: "Up", onclick: () => { if (i) { [state.wf.steps[i - 1], state.wf.steps[i]] = [state.wf.steps[i], state.wf.steps[i - 1]]; renderSteps(); } } }, icon("up")),
      h("button", { class: "mini", title: "Down", onclick: () => { if (i < state.wf.steps.length - 1) { [state.wf.steps[i + 1], state.wf.steps[i]] = [state.wf.steps[i], state.wf.steps[i + 1]]; renderSteps(); } } }, icon("down")),
      h("button", { class: "mini", title: "Remove", onclick: () => { state.wf.steps.splice(i, 1); renderSteps(); } }, icon("x"))));
  }));
}
$("#wfName").addEventListener("input", (e) => { state.wf.name = e.target.value; });
$("#wfAdd").addEventListener("click", () => { state.wf.steps.push({ type: $("#wfAddType").value }); renderSteps(); });
$("#wfClear").addEventListener("click", () => { state.wf = { name: "", steps: [] }; renderSteps(); });
$("#wfSave").addEventListener("click", async () => { try { await api("/api/automation/save", { name: state.wf.name, steps: state.wf.steps }); toast("Workflow saved.", "ok"); loadWorkflows(); } catch (e) { fail(e); } });
$("#wfRun").addEventListener("click", () => runWorkflow({ name: state.wf.name || "Ad-hoc workflow", steps: state.wf.steps }));
async function runWorkflow(payload) { try { await api("/api/automation/run", payload); activeRun = true; pollRuns(); } catch (e) { fail(e); } }
async function loadWorkflows() {
  try { const r = await api("/api/automation/workflows");
    const load = (w) => { state.wf = { name: w.name, steps: JSON.parse(JSON.stringify(w.steps)) }; renderSteps(); };
    const row = (w, saved) => h("li", {}, icon("bolt"), h("span", { class: "grow", text: `${w.name} (${w.steps.length} steps)` }), h("button", { class: "btn", text: "Edit", onclick: () => load(w) }), h("button", { class: "btn primary", text: "Run", onclick: () => runWorkflow(saved ? { id: w.id } : { name: w.name, steps: w.steps }) }),
      saved ? h("button", { class: "mini", onclick: async () => { await api("/api/automation/delete", { id: w.id }); loadWorkflows(); } }, icon("trash")) : "");
    $("#wfList").replaceChildren(...(r.items.length ? r.items.map((w) => row(w, true)) : [empty("No saved workflows yet.")]));
    $("#wfSamples").replaceChildren(...r.samples.map((w) => row(w, false)));
  } catch (e) { fail(e); }
}
async function pollRuns() {
  let r; try { r = await api("/api/automation/runs"); } catch { return; }
  activeRun = r.items.some((x) => x.status === "running" || x.status === "waiting");
  const home = $("#homeAutomation");
  const live = r.items.find((x) => x.status === "running" || x.status === "waiting");
  home.replaceChildren(live ? h("div", {}, h("b", { text: live.name }), ` — ${live.status}, step ${live.current + 1}/${live.steps.length}`) : h("span", { class: "muted", text: r.items[0] ? `Last run: ${r.items[0].name} (${r.items[0].status})` : "No workflow running." }));
  if (state.page !== "automation") return;
  $("#runs").replaceChildren(...(r.items.length ? r.items.slice(0, 6).map((run) => h("div", { class: "run" },
    h("h5", {}, `${run.name} — `, h("span", { class: "st-" + run.status, text: run.status })),
    h("ul", { class: "feed" }, ...run.steps.map((s) => h("li", {}, h("small", { class: "st-" + (s.state === "done" ? "done" : s.state === "failed" ? "failed" : s.state === "running" ? "running" : ""), text: s.state }), h("span", { class: "grow", text: (state.stepTypes[s.type] || { label: s.type }).label + (s.message ? " — " + s.message : "") })))),
    run.status === "waiting" ? h("div", { class: "btn-row" }, h("span", { text: run.steps[run.current].prompt || "Continue?" }), h("button", { class: "btn primary", text: "Continue", onclick: () => api("/api/automation/respond", { id: run.id, approve: true }).then(pollRuns) }), h("button", { class: "btn danger", text: "Stop here", onclick: () => api("/api/automation/respond", { id: run.id, approve: false }).then(pollRuns) })) : "",
    run.status === "running" || run.status === "waiting" ? h("div", { class: "btn-row" }, h("button", { class: "btn danger", text: "Cancel run", onclick: () => api("/api/automation/cancel", { id: run.id }).then(pollRuns) })) : "")) : [h("span", { class: "muted", text: "Nothing has run yet." })]));
}

/* -------------------------------------------------------------- monitor --- */
/* ---- v4 telemetry helpers ------------------------------------------------ */
const hist = { cpu: [], ram: [], down: [], up: [], fourth: [] }; const HIST_N = 90; let fourthKind = "";
const pushH = (arr, v) => { arr.push(v || 0); if (arr.length > HIST_N) arr.shift(); };
const healthClass = (score) => (score >= 75 ? "ok" : score >= 50 ? "warn" : "bad");
const fmtRate = (bps) => { const u = ["B/s", "KB/s", "MB/s", "GB/s"]; let i = 0, n = bps || 0; while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; } return `${n.toFixed(i ? 1 : 0)} ${u[i]}`; };
const fmtDur = (sec) => { if (sec == null) return "—"; const d = Math.floor(sec / 86400), hh = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60); return d ? `${d}d ${hh}h` : hh ? `${hh}h ${m}m` : `${m} min`; };
function ingest(sys) {
  pushH(hist.cpu, sys.cpu.percent); pushH(hist.ram, sys.memory.percent); pushH(hist.down, sys.network.down_bps); pushH(hist.up, sys.network.up_bps);
  const f = fourthMetric(sys); if (f.kind !== fourthKind) { fourthKind = f.kind; hist.fourth.length = 0; } pushH(hist.fourth, f.value);
}
function fourthMetric(sys) {
  if (sys.gpu) return { kind: "gpu", title: sys.gpu.name, value: sys.gpu.percent, text: Math.round(sys.gpu.percent) + "%", detail: `VRAM ${fmtBytes(sys.gpu.mem_used)} / ${fmtBytes(sys.gpu.mem_total)} · ${Math.round(sys.gpu.temp_c)}°C`, icon: "gpu" };
  if (sys.battery.present) return { kind: "bat", title: "Battery", value: sys.battery.percent, text: Math.round(sys.battery.percent) + "%", detail: sys.battery.charging ? "Charging" : "On battery", icon: "bolt" };
  return { kind: "disk", title: "Storage " + sys.disk.path, value: sys.disk.percent, text: Math.round(sys.disk.percent) + "%", detail: `${fmtBytes(sys.disk.free)} free of ${fmtBytes(sys.disk.total)}`, icon: "disk" };
}
function healthRing(el, hl) {
  const C = 2 * Math.PI * 44, cls = healthClass(hl.score);
  el.className = el.className.replace(/\b(ok|warn|bad)\b/g, "").trim() + " " + cls;
  el.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="44"/><circle class="val" cx="50" cy="50" r="44" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - hl.score / 100)}"/></svg>`;
  el.append(h("div", { class: "hr-num" }, h("b", { text: String(hl.score) }), h("small", { text: hl.label })));
  el.setAttribute("role", "img"); el.setAttribute("aria-label", `PC health ${hl.score} percent, ${hl.label}`);
}
function renderAlerts(ul, alerts) { ul.replaceChildren(...alerts.map((a) => h("li", { class: "al " + a.level }, h("span", { class: "dot " + (a.level === "ok" ? "ok" : a.level) }), h("span", { text: a.text })))); }
function drawSpark(cv, data, max, opts = {}) {
  if (!cv || !cv.clientWidth) return;
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight || +cv.getAttribute("height");
  if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
  const x = cv.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
  const css = getComputedStyle(document.documentElement), col = opts.color || css.getPropertyValue("--accent").trim() || "#4f8cff";
  const top = max || Math.max(1024, ...data) * 1.15, n = HIST_N, step = W / (n - 1), pts = data.map((v, i) => [W - (data.length - 1 - i) * step, H - 3 - Math.min(1, v / top) * (H - 8)]);
  x.strokeStyle = "rgba(130,150,255,.10)"; x.lineWidth = 1; for (let g = 1; g < 4; g++) { x.beginPath(); x.moveTo(0, H * g / 4); x.lineTo(W, H * g / 4); x.stroke(); }
  if (pts.length < 2) return;
  const grad = x.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, col + "66"); grad.addColorStop(1, col + "00");
  x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.lineTo(pts.at(-1)[0], H); x.lineTo(pts[0][0], H); x.closePath(); x.fillStyle = grad; x.fill();
  x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.strokeStyle = col; x.lineWidth = 2; x.lineJoin = "round"; x.shadowColor = col; x.shadowBlur = 8; x.stroke(); x.shadowBlur = 0;
  const [lx, ly] = pts.at(-1); x.beginPath(); x.arc(lx - 2, ly, 3.2, 0, 6.283); x.fillStyle = col; x.fill();
}
const PROTECTED = new Set(["system", "system idle process", "registry", "smss.exe", "csrss.exe", "wininit.exe", "winlogon.exe", "services.exe", "lsass.exe", "svchost.exe", "dwm.exe", "fontdrvhost.exe", "python.exe", "pythonw.exe", "py.exe", "explorer.exe"]);
const monUI = { sort: "cpu", filter: "" };
let monBusy = false, lastMon = null;
async function refreshMonitor() {
  if (monBusy) return; monBusy = true;
  try { lastMon = await api("/api/system?processes=1&sort=" + monUI.sort); renderMonitor(lastMon); } catch { /* server offline: status pill already says so */ } finally { monBusy = false; }
}
function renderMonitor(s) {
  ingest(s);
  const hl = s.health; healthRing($("#monHealth"), hl);
  $("#monVerdict").textContent = hl.score >= 90 ? "Your PC is running great" : hl.score >= 75 ? "Your PC is in good shape" : hl.score >= 50 ? "Your PC needs a little attention" : "Your PC needs help right now";
  $("#monSub").textContent = `Health score ${hl.score}/100 · refreshed ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
  renderAlerts($("#monAlerts"), hl.alerts);
  $("#monFacts").replaceChildren(...[["Up for", fmtDur(s.system_uptime_seconds)], ["Processes", s.process_count ?? "—"], ["Temp", s.temp_c ? Math.round(s.temp_c) + "°C" : "n/a"], ["Computer", s.host]].map(([k, v]) => h("div", { class: "fact" }, h("small", { text: k }), h("b", { text: String(v) }))));
  const m = s.memory, d = s.disk;
  $("#vCpu").textContent = Math.round(s.cpu.percent) + "%"; $("#dCpu").textContent = `${s.cpu.physical || s.cpu.cores} core${(s.cpu.physical || s.cpu.cores) === 1 ? "" : "s"} · ${s.cpu.cores} thread${s.cpu.cores === 1 ? "" : "s"}` + (s.cpu.freq_mhz ? ` · ${(s.cpu.freq_mhz / 1000).toFixed(2)} GHz` : "");
  $("#vRam").textContent = Math.round(m.percent) + "%"; $("#dRam").textContent = `${fmtBytes(m.used)} of ${fmtBytes(m.total)}` + (m.swap_total ? ` · swap ${Math.round(m.swap_percent)}%` : "");
  $("#vNet").textContent = "↓ " + fmtRate(s.network.down_bps); $("#dNet").textContent = `↑ ${fmtRate(s.network.up_bps)} · ${s.network.online ? "online" : "offline"}`;
  const f = fourthMetric(s); $("#gpuTitle").textContent = f.title; $("#vGpu").textContent = f.text; $("#dGpu").textContent = f.detail;
  $("#monLive .live[data-k=gpu] header h4 svg use").setAttribute("href", "#i-" + f.icon);
  drawSpark($("#chCpu"), hist.cpu, 100); drawSpark($("#chRam"), hist.ram, 100, { color: "#a259ff" }); drawSpark($("#chNet"), hist.down, null, { color: "#19d3f0" }); drawSpark($("#chGpu"), hist.fourth, 100, { color: "#2ee59d" });
  $$("#monLive .live").forEach((c) => c.classList.toggle("hot", (c.dataset.k === "cpu" && s.cpu.percent >= 85) || (c.dataset.k === "ram" && m.percent >= 85)));
  const cores = s.cpu.per_core || [];
  $("#coreNote").textContent = cores.length ? `${cores.length} logical core${cores.length === 1 ? "" : "s"}` : "per-core data needs psutil";
  $("#monCores").replaceChildren(...cores.map((v, i) => h("div", { class: "core " + (v >= 85 ? "bad" : v >= 60 ? "warn" : ""), title: `Core ${i}: ${Math.round(v)}%` }, h("i", { style: `height:${Math.max(3, v)}%` }), h("small", { text: String(i) }))));
  $("#monDrives").replaceChildren(...(s.disks.length ? s.disks : [{ ...d, fs: "" }]).map((x) => h("div", { class: "drive" }, h("div", { class: "drive-top" }, icon("disk"), h("b", { text: x.path }), h("small", { text: x.fs || "" }), h("span", { class: "grow" }), h("b", { class: healthClass(100 - x.percent + 10), text: Math.round(x.percent) + "%" })),
    h("div", { class: "bar " + (x.percent >= 90 ? "bad" : x.percent >= 75 ? "warn" : "") }, h("i", { style: `width:${x.percent}%` })), h("small", { class: "muted", text: `${fmtBytes(x.free)} free of ${fmtBytes(x.total)}` }))));
  renderProcs(s);
  const kv = (a, v) => h("li", {}, h("span", { text: a }), h("span", { text: String(v) }));
  $("#monDetails").replaceChildren(kv("Operating system", s.os), kv("Computer", s.host), kv("Python", s.python), kv("Assistant running", fmtDur(s.uptime_seconds)), kv("PC running", fmtDur(s.system_uptime_seconds)),
    kv("Network", s.network.online ? "Online" : "Offline"), kv("Total downloaded", fmtBytes(s.network.received || 0)), kv("Total uploaded", fmtBytes(s.network.sent || 0)), kv("Data source", s.psutil ? "psutil (full detail)" : "built-in fallback — run setup_windows.bat to install psutil"));
}
function renderProcs(s) {
  const q = monUI.filter.toLowerCase(), total = s.memory.total || 1;
  const rows = (s.processes || []).filter((p) => !q || p.name.toLowerCase().includes(q));
  $("#monProcs tbody").replaceChildren(...(rows.length ? rows.map((p) => h("tr", {}, h("td", { class: "pname", text: p.name }), h("td", { class: "muted", text: p.pid }),
    h("td", {}, h("span", { class: "cpuv " + (p.cpu >= 25 ? "bad" : p.cpu >= 8 ? "warn" : ""), text: p.cpu.toFixed(1) + "%" })),
    h("td", {}, h("div", { class: "membar" }, h("i", { style: `width:${Math.min(100, p.memory / total * 400)}%` }), h("span", { text: fmtBytes(p.memory) }))),
    h("td", { class: "end" }, PROTECTED.has(p.name.toLowerCase()) ? h("span", { class: "muted small", text: "protected" }) : h("button", { class: "mini danger", title: "End task (asks to confirm)", onclick: () => api("/api/pc/end_task", { pid: p.pid, name: p.name }).catch(fail) }, icon("x")))))
    : [h("tr", {}, h("td", { colspan: 5, class: "muted", text: s.psutil ? "No matching process." : "Install psutil to see processes." }))]));
}
$("#procSearch").addEventListener("input", (e) => { monUI.filter = e.target.value.trim(); if (lastMon) renderProcs(lastMon); });
$("#procSort").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; monUI.sort = b.dataset.sort; $$("#procSort button").forEach((x) => x.classList.toggle("on", x === b)); refreshMonitor(); });
setInterval(() => { if (state.page === "monitor" && !document.hidden) refreshMonitor(); }, 2000);
addEventListener("resize", () => { if (state.page === "monitor" && lastMon) renderMonitor(lastMon); });

/* ---- Windows tools (fixed whitelist on the server) ------------------------ */
const TOOLS = [["taskmgr", "Task Manager", "activity"], ["cmd", "Command Prompt", "terminal"], ["powershell", "PowerShell", "terminal"], ["control", "Control Panel", "gear"], ["devmgmt", "Device Manager", "cpu"], ["diskmgmt", "Disk Manager", "disk"],
  ["services", "Services", "bolt"], ["eventvwr", "Event Viewer", "file"], ["resmon", "Resource Monitor", "activity"], ["msinfo", "System Info", "info"], ["cleanmgr", "Disk Clean-up", "trash"], ["netconn", "Network", "wifi"]];
function renderTools() {
  const box = $("#toolTiles"); if (box.children.length) return;
  box.replaceChildren(...TOOLS.map(([k, label, ic]) => h("button", { class: "tile", onclick: () => api("/api/pc/tool", { tool: k }).then((r) => toast(r.message, "ok")).catch(fail) }, icon(ic), label)));
}

/* ---- interactivity: card spotlight, ripples, Alt+number page shortcuts ---- */
document.addEventListener("pointermove", (e) => {
  const c = e.target.closest && e.target.closest(".card, .tile, .drive"); if (!c) return;
  const r = c.getBoundingClientRect(); c.style.setProperty("--mx", (e.clientX - r.left) + "px"); c.style.setProperty("--my", (e.clientY - r.top) + "px");
}, { passive: true });
document.addEventListener("pointerdown", (e) => {
  const b = e.target.closest && e.target.closest(".btn, .round-btn, .tile, .chip, .nav-item"); if (!b) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2, rp = h("span", { class: "ripple", style: `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px` });
  b.append(rp); setTimeout(() => rp.remove(), 650);
});
document.addEventListener("keydown", (e) => {
  if (!e.altKey || e.ctrlKey || e.metaKey) return;
  const pages = Object.keys(TITLES), n = e.key === "0" ? 10 : parseInt(e.key, 10);
  if (n >= 1 && n <= pages.length) { e.preventDefault(); go(pages[n - 1]); }
});
$("#pillAccess").addEventListener("click", () => go("settings"));

/* ------------------------------------------------------------- settings --- */
async function renderSettings() {
  $("#setName").value = state.prefs.user_name || ""; $("#setTheme").value = state.prefs.theme || "dark";
  $("#swatches").replaceChildren(...Object.entries(ACCENTS).map(([k, c]) => h("button", { class: "sw" + ((state.prefs.accent || "blue") === k ? " sel" : ""), style: `background:${c};color:${c}`, title: k, "aria-label": k + " accent", onclick: () => { savePref("accent", k); applyAppearance(); renderSettings(); } })), h("input", { type: "color", class: "sw-custom", title: "Custom colour", "aria-label": "Custom accent colour", value: /^#[0-9a-f]{6}$/i.test(state.prefs.accent || "") ? state.prefs.accent : "#22d3ee", oninput: (e) => { state.prefs.accent = e.target.value; applyAppearance(); }, onchange: (e) => savePref("accent", e.target.value) }));
  $("#setFull").checked = state.prefs.full_access !== "0";
  const ai = state.status && state.status.ai;
  if (ai) { $("#setOllama").textContent = ai.ollama ? (ai.error || `Ollama is running with ${ai.models.length} model(s).`) : ai.error; const sel = $("#setModel"); sel.replaceChildren(...(ai.models.length ? ai.models : ["(none)"]).map((m) => h("option", { value: m, text: m }))); if (ai.model) sel.value = ai.model; sel.disabled = !ai.models.length; }
  try { const s = await api("/api/settings"); state.dirs = s.permitted_dirs; $("#dirList").replaceChildren(...(s.permitted_dirs.length ? s.permitted_dirs.map((d) => h("li", {}, icon("folder"), h("span", { class: "grow", text: d }), h("button", { class: "mini", onclick: () => saveDirs(s.permitted_dirs.filter((x) => x !== d)) }, icon("trash")))) : [empty("No folders permitted — file features are off.")])); } catch (e) { fail(e); }
  const st = state.status; if (st) $("#setAccounts").replaceChildren(...[["Spotify API", st.spotify.api_configured ? (st.spotify.api_connected ? "Connected" : "Configured") : "Not configured"], ["Gmail", st.email.gmail_configured ? st.email.address : "Not configured"], ["OpenAI (optional)", st.ai.openai ? "Key present" : "Not used"]].map(([a, b]) => h("li", {}, h("span", { text: a }), h("span", { text: b }))));
}
async function saveDirs(dirs) { try { await api("/api/settings", { permitted_dirs: dirs }); renderSettings(); } catch (e) { fail(e); } }
$("#dirForm").addEventListener("submit", (e) => { e.preventDefault(); const v = $("#dirInput").value.trim(); if (!v) return; $("#dirInput").value = ""; saveDirs([...state.dirs, v]); });
$("#setName").addEventListener("change", (e) => { savePref("user_name", e.target.value.trim()); updateClock(); });
$("#setTheme").addEventListener("change", (e) => { savePref("theme", e.target.value); applyAppearance(); });
$("#setModel").addEventListener("change", (e) => api("/api/model", { model: e.target.value }).then(() => { toast("Model switched.", "ok"); refreshStatus(); }).catch(fail));
$("#refreshModels").addEventListener("click", async () => { await refreshStatus(); renderSettings(); toast("Models re-scanned."); });
function renderAbout() {
  const s = state.status; const kv = (a, b) => h("li", {}, h("span", { text: a }), h("span", { text: b }));
  $("#aboutList").replaceChildren(kv("Server", "127.0.0.1 only (not reachable from other devices)"), kv("AI engine", s && s.ai.ollama ? `Ollama · ${s.ai.model || "no model"}` : "Ollama not running"), kv("System", s ? s.system.os : "—"), kv("Python", s ? s.system.python : "—"), kv("Licence", "MIT (original Jervis © Adib Sunasra)"));
}


/* ---------------------------------------------------- reply mode switch --- */
function setReplyMode(mode) {
  savePref("reply_mode", mode);
  $$("#replySeg button").forEach((b) => b.classList.toggle("on", b.dataset.mode === mode));
  const vm = $("#voiceMode"); if (vm) vm.value = mode;
  if (mode === "text") stopSpeaking();
}
$("#replySeg").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { setReplyMode(b.dataset.mode); toast({ auto: "Auto: I speak only when you ask by microphone.", text: "Text only: I will not speak.", voice: "Voice: I will speak every answer." }[b.dataset.mode]); } });

/* ------------------------------------------------------ command palette --- */
const PAL_COMMANDS = ["open my resume", "open downloads folder", "open spotify", "play relaxing music", "how much ram am i using", "take a screenshot", "open wifi settings", "find my python project", "what time is it", "write an email to my teacher", "lock my pc"];
let palSel = 0;
function openPalette() { $("#palette").classList.remove("hidden"); $("#palInput").value = ""; renderPalette(); $("#palInput").focus(); }
function closePalette() { $("#palette").classList.add("hidden"); }
function paletteItems() {
  const q = $("#palInput").value.trim().toLowerCase();
  const pages = Object.entries(TITLES).filter(([k, t]) => !q || t.toLowerCase().includes(q) || k.includes(q)).map(([k, t]) => ({ label: t, hint: "Go to page", run: () => go(k), icon: "home" }));
  const cmds = PAL_COMMANDS.filter((c) => !q || c.includes(q)).map((c) => ({ label: c, hint: "Run command", run: () => { go("chat"); newChatIfNeeded(); sendChat(c); }, icon: "bolt" }));
  const items = [...pages, ...cmds];
  if (q) items.unshift({ label: q, hint: "Ask / run this", run: () => { go("chat"); newChatIfNeeded(); sendChat($("#palInput").dataset.raw || q); }, icon: "chat" });
  return items.slice(0, 12);
}
function renderPalette() {
  const items = paletteItems(); palSel = Math.min(palSel, items.length - 1);
  $("#palList").replaceChildren(...items.map((it, i) => h("li", { class: i === palSel ? "sel" : "", onclick: () => { closePalette(); it.run(); } }, icon(it.icon), it.label, h("small", { text: it.hint }))));
}
$("#palInput").addEventListener("input", (e) => { e.target.dataset.raw = e.target.value.trim(); palSel = 0; renderPalette(); });
$("#palInput").addEventListener("keydown", (e) => {
  const n = $("#palList").children.length;
  if (e.key === "ArrowDown") { palSel = (palSel + 1) % n; renderPalette(); e.preventDefault(); }
  else if (e.key === "ArrowUp") { palSel = (palSel - 1 + n) % n; renderPalette(); e.preventDefault(); }
  else if (e.key === "Enter") { const it = paletteItems()[palSel]; closePalette(); if (it) it.run(); }
  else if (e.key === "Escape") closePalette();
});
$("#palette").addEventListener("mousedown", (e) => { if (e.target.id === "palette") closePalette(); });
$("#paletteBtn").addEventListener("click", openPalette);
document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPalette(); } });

/* -------------------------------------------------------------- starfield --- */
(function stars() {
  const cv = $("#stars"), cx = cv.getContext("2d"); let w = 0, h2 = 0, pts = [];
  function resize() { w = cv.width = innerWidth; h2 = cv.height = innerHeight; pts = Array.from({ length: Math.min(110, Math.floor(w * h2 / 16000)) }, () => ({ x: Math.random() * w, y: Math.random() * h2, r: Math.random() * 1.3 + .2, s: Math.random() * .25 + .05, t: Math.random() * 6 })); }
  addEventListener("resize", resize); resize();
  let last = 0;
  (function frame(ts) {
    if (!document.hidden && ts - last > 40) { // ~25 fps keeps CPU use negligible
      last = ts; cx.clearRect(0, 0, w, h2);
      for (const p of pts) { p.y -= p.s; p.t += .03; if (p.y < -2) { p.y = h2 + 2; p.x = Math.random() * w; } cx.globalAlpha = .35 + Math.sin(p.t) * .3; cx.fillStyle = "#cfd8ff"; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.283); cx.fill(); }
    }
    requestAnimationFrame(frame);
  })(0);
})();

/* ---------------------------------------------------- full-access setting --- */
$("#setFull").addEventListener("change", async (e) => {
  try { await api("/api/settings", { full_access: e.target.checked ? "1" : "0" }); state.prefs.full_access = e.target.checked ? "1" : "0"; refreshStatus(); toast(e.target.checked ? "Full PC access ON — I can open and search every drive." : "Full PC access off — limited to permitted folders.", "ok"); }
  catch (er) { fail(er); e.target.checked = !e.target.checked; }
});

/* ----------------------------------------------------------------- boot --- */
(async function boot() {
  try { const s = await api("/api/settings"); Object.assign(state.prefs, s.preferences); state.dirs = s.permitted_dirs; applyAppearance(); setReplyMode(state.prefs.reply_mode || "auto"); } catch (e) { toast(e.message, "bad"); }
  await refreshStatus();
  go((location.hash || "#home").slice(1));
})();
