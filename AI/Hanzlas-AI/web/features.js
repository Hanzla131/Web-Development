/* HANZLA'S AI v5 features: native-window chrome, live server events, wake word, triggers, Smart Tidy,
   Game Mode, screen vision and headless web reads. Uses the helpers defined in app.js. */
"use strict";

/* --------------------------------------------------------- native window chrome --- */
(function windowChrome() {
  const apiReady = () => window.pywebview && window.pywebview.api;
  function enable() {
    document.body.classList.add("hud");
    $("#tbMin").onclick = () => apiReady() && window.pywebview.api.minimize();
    $("#tbMax").onclick = () => apiReady() && window.pywebview.api.toggle_maximize();
    $("#tbClose").onclick = () => apiReady() && window.pywebview.api.close();
  }
  if (window.pywebview) enable(); else window.addEventListener("pywebviewready", enable, { once: true });
  // links that would leave the app go to the real browser (the page itself never navigates away)
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href^='http']");
    if (a && apiReady()) { e.preventDefault(); window.pywebview.api.open_external(a.href); }
  });
})();

/* ----------------------------------------------------------- server event stream --- */
(function events() {
  let last = 0, backoff = 1000;
  async function loop() {
    try {
      const r = await api(`/api/events?since=${last}&wait=20`);
      backoff = 1000; last = r.last;
      for (const ev of r.events) handle(ev);
    } catch (_) { backoff = Math.min(15000, backoff * 2); }
    setTimeout(loop, backoff === 1000 ? 50 : backoff);
  }
  function handle(ev) {
    if (ev.type === "voice_state") {
      const name = { listening: "Listening", thinking: "Thinking", speaking: "Speaking", idle: "Ready" }[ev.state] || "Ready";
      setVoiceState(name, ev.error || (name === "Ready" ? "Click the orb or say “Hey Hanzla”." : ""));
    } else if (ev.type === "heard") { appendVoiceLine("user", ev.text); }
    else if (ev.type === "reply") { appendVoiceLine("assistant", ev.text); }
    else if (ev.type === "wake") { toast("Wake word heard"); }
    else if (ev.type === "notify" || ev.type === "trigger") { toast(ev.text); if (state.page === "automation") loadTriggers(); }
    else if (ev.type === "gamemode") { if (state.page === "gamemode") loadGameMode(); }
  }
  function appendVoiceLine(role, text) {
    const log = $("#voiceLog"); if (!log || !text) return;
    log.append(h("div", { class: "msg " + role }, h("div", { class: "bubble", text })));
    log.scrollTop = log.scrollHeight;
  }
  setTimeout(loop, 600);
})();

/* ------------------------------------------------------------------ voice stack --- */
async function refreshVoiceStack() {
  try {
    const v = await api("/api/voice/stack");
    const tts = v.tts || {};
    $("#stackTag").textContent = `${v.recognition === "whisper" ? "Whisper " + v.whisper_model + " · INT8" : "no offline STT"} · ${tts.natural ? tts.engine : "Windows voice"}`;
    $("#stackTag").className = "tag " + (v.recognition === "whisper" ? "ok" : "warn");
    const notes = [v.whisper_hint, tts.natural ? "" : tts.hint, tts.error].filter(Boolean);
    $("#stackNote").textContent = notes.join(" ");
    const wake = v.wake || {};
    $("#wakeToggle").checked = !!wake.running;
    $("#wakeNote").textContent = wake.error ? wake.error : wake.running ? `Listening for “${wake.phrase}” using ${wake.backend || "…"}.` : "Off. Listens on this PC only; nothing is recorded or sent anywhere.";
  } catch (e) { $("#stackTag").textContent = "voice status unavailable"; }
}
$("#wakeToggle").addEventListener("change", async (e) => {
  try { const r = await api("/api/wake", { enabled: e.target.checked }); await new Promise((ok) => setTimeout(ok, 700)); refreshVoiceStack(); if (r.wake && r.wake.error) toast(r.wake.error, "bad"); }
  catch (err) { e.target.checked = !e.target.checked; fail(err); }
});
const _initVoicePage = ENTER.voice;
ENTER.voice = () => { _initVoicePage(); refreshVoiceStack(); };

/* --------------------------------------------------------------- automation tabs --- */
$("#autoTabs").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-sub]"); if (!b) return;
  $$("#autoTabs button").forEach((x) => x.classList.toggle("on", x === b));
  $$("#page-automation .subpage").forEach((p) => p.classList.toggle("on", p.id === "sub-" + b.dataset.sub));
  if (b.dataset.sub === "triggers") loadTriggers();
  if (b.dataset.sub === "tidy") loadHeadless();
});

/* ----------------------------------------------------------------------- triggers --- */
let trMeta = null;
function trSync() {
  const kind = $("#trKind").value, metric = $("#trMetric").value;
  $("#trEvent").hidden = kind !== "event"; $("#trSched").hidden = kind !== "schedule";
  const proc = metric === "process_running";
  $("#trOpWrap").hidden = proc; $("#trPlugWrap").hidden = metric !== "battery";
  $("#trValWrap").querySelector("span").textContent = proc ? "App file name (e.g. game.exe)" : "Percent";
  const a = trMeta && trMeta.actions[$("#trAction").value];
  const field = a && a.fields[0];
  $("#trArgWrap").hidden = !field;
  if (field) $("#trArgLbl").textContent = { text: "Message", name: "App name", url: "Web address (https://…)", id: "Workflow number", path: "Folder path" }[field] || field;
}
async function loadTriggers() {
  try {
    const r = await api("/api/triggers"); trMeta = r;
    if (!$("#trMetric").children.length) {
      $("#trMetric").replaceChildren(...Object.entries(r.metrics).map(([k, v]) => h("option", { value: k, text: v })));
      $("#trAction").replaceChildren(...Object.entries(r.actions).map(([k, v]) => h("option", { value: k, text: v.label })));
      $("#trAction").value = "game_mode_on"; trSync();
    }
    $("#trList").replaceChildren(...(r.items.length ? r.items.map((t) => h("li", {},
      h("div", { class: "grow" }, h("strong", { text: t.name }), h("div", { class: "muted small", text: t.text }),
        h("div", { class: "muted small mono", text: `fired ${t.fire_count}×${t.last_fired ? " · last " + ago(t.last_fired) : ""}` })),
      h("button", { class: "mini", title: "Test now", onclick: () => trAct("/api/triggers/test", { id: t.id }, true) }, icon("play")),
      h("label", { class: "switch" }, h("input", { type: "checkbox", checked: !!t.enabled, onchange: (e) => trAct("/api/triggers/toggle", { id: t.id, enabled: e.target.checked }) }), h("i")),
      h("button", { class: "mini", title: "Delete", onclick: () => trAct("/api/triggers/delete", { id: t.id }) }, icon("trash")))) : [empty("No triggers yet. Try “battery below 20% → close background apps”.")]));
  } catch (e) { fail(e); }
}
async function trAct(path, body, announce) {
  try { const r = await api(path, body); if (announce && r.result) toast(r.result); loadTriggers(); } catch (e) { fail(e); }
}
["trKind", "trMetric", "trAction"].forEach((id) => $("#" + id).addEventListener("change", trSync));
$("#trSave").addEventListener("click", async () => {
  const kind = $("#trKind").value, metric = $("#trMetric").value, at = $("#trAction").value;
  const spec = kind === "schedule"
    ? ($("#trEvery").value ? { every_minutes: Number($("#trEvery").value) } : { cron: $("#trCron").value.trim() })
    : metric === "process_running" ? { metric, name: $("#trValue").value.trim(), for_seconds: Number($("#trFor").value) }
    : { metric, op: $("#trOp").value, value: Number($("#trValue").value), for_seconds: Number($("#trFor").value), unplugged_only: $("#trPlug").value === "1" };
  const action = { type: at }, field = trMeta.actions[at].fields[0];
  if (field) action[field] = $("#trArg").value.trim();
  try {
    await api("/api/triggers/save", { name: $("#trName").value.trim() || "My trigger", kind, spec, action, cooldown: Number($("#trCool").value) * 60 });
    toast("Trigger saved"); loadTriggers();
  } catch (e) { fail(e); }
});

/* ---------------------------------------------------------------------- Smart Tidy --- */
let tidyReady = false;
$("#tidyForm").addEventListener("submit", async (e) => {
  e.preventDefault(); tidyReady = false; $("#tidyApply").disabled = true;
  $("#tidyPreview").textContent = "Reading file names…";
  try {
    const r = await api("/api/tidy/plan", { path: $("#tidyPath").value.trim(), use_ai: $("#tidyAi").checked });
    $("#tidyPreview").replaceChildren(h("div", { text: r.summary }), ...(r.sample.length ? [h("ul", { class: "feed" }, ...r.sample.map(([n, f]) => h("li", { class: "mono small", text: `${n}  →  ${f}/` })))] : []));
    tidyReady = r.count > 0; $("#tidyApply").disabled = !tidyReady;
  } catch (err) { $("#tidyPreview").textContent = ""; fail(err); }
});
$("#tidyApply").addEventListener("click", async () => {
  if (!tidyReady) return; $("#tidyApply").disabled = true;
  try { const r = await api("/api/tidy/apply", { path: $("#tidyPath").value.trim(), use_ai: $("#tidyAi").checked }); toast(r.message); $("#tidyPreview").textContent = r.message; }
  catch (err) { fail(err); }
});
$("#tidyUndo").addEventListener("click", async () => { try { toast((await api("/api/tidy/undo", {})).message); } catch (e) { fail(e); } });

/* -------------------------------------------------------------- headless web read --- */
async function loadHeadless() { try { const r = await api("/api/headless/status"); $("#webReadNote").textContent = r.hint || (r.running ? "Hidden browser is running (closes itself when idle)." : "Ready."); } catch (_) {} }
$("#webReadForm").addEventListener("submit", async (e) => {
  e.preventDefault(); const out = $("#webReadOut"); out.hidden = false; out.textContent = "Reading in the background…";
  try { const r = await api("/api/web/read", { url: $("#webReadUrl").value.trim() }); out.textContent = `${r.title}\n${r.url}\n\n${r.text}`; }
  catch (err) { out.hidden = true; fail(err); }
});

/* ---------------------------------------------------------------------- Game Mode --- */
let gmBusy = false;
async function loadGameMode() {
  try {
    const r = await api("/api/gamemode");
    $("#gmFree").textContent = r.ram ? `${(r.ram.available_mb / 1024).toFixed(1)} GB` : "n/a";
    $("#gmToggle").checked = !!r.enabled; $("#gmExtra").value = (r.extra || []).join(", ");
    $("#gmBrowsers").checked = state.prefs.game_mode_browsers === "1";
    if (!r.supported) $("#gmNote").textContent = "Game Mode needs psutil. Run setup_windows.bat again.";
    const closed = r.closed || [];
    if (closed.length) $("#gmList").replaceChildren(...closed.map((c) => h("li", {}, icon("check"), h("span", { class: "grow", text: `${c.name} ×${c.count}` }), h("span", { class: "tag", text: c.memory_mb + " MB" }))));
    else gmScan();
  } catch (e) { fail(e); }
}
async function gmScan() {
  try {
    const r = await api(`/api/gamemode/scan?browsers=${$("#gmBrowsers").checked ? 1 : 0}`);
    $("#gmList").replaceChildren(...(r.items.length ? r.items.map((c) => h("li", {}, icon("power"), h("span", { class: "grow" }, c.name, h("span", { class: "muted small", text: `  ${c.category}` })), h("span", { class: "tag", text: `${c.memory_mb} MB` }))) : [empty("Nothing on the safe list is using much memory.")]));
    if (r.items.length) $("#gmList").append(h("li", { class: "muted small", text: `About ${r.total_mb} MB could be freed.` }));
  } catch (e) { fail(e); }
}
$("#gmScan").addEventListener("click", gmScan);
$("#gmBrowsers").addEventListener("change", (e) => { savePref("game_mode_browsers", e.target.checked ? "1" : "0"); gmScan(); });
$("#gmToggle").addEventListener("change", async (e) => {
  if (gmBusy) return; gmBusy = true;
  try {
    const r = await api(e.target.checked ? "/api/gamemode/enable" : "/api/gamemode/disable", { include_browsers: $("#gmBrowsers").checked, restore: false });
    toast(e.target.checked ? `Game Mode on - about ${r.freed_mb} MB freed` : "Game Mode off");
    loadGameMode();
  } catch (err) { e.target.checked = !e.target.checked; fail(err); } finally { gmBusy = false; }
});
$("#gmRestore").addEventListener("click", async () => { try { const r = await api("/api/gamemode/disable", { restore: true }); toast(`Restarted ${r.restored} app(s)`); loadGameMode(); } catch (e) { fail(e); } });
$("#gmSaveExtra").addEventListener("click", async () => { await savePref("game_mode_extra", $("#gmExtra").value.trim()); toast("Saved"); gmScan(); });
ENTER.gamemode = () => loadGameMode();
$("#homeAsk") && (() => { // quick-action tile on Home
  const iv = setInterval(() => {
    const tiles = $("#quickTiles"); if (!tiles || !tiles.children.length) return; clearInterval(iv);
    if (!tiles.querySelector("[data-gm]")) tiles.append(h("button", { class: "tile", "data-gm": "1", onclick: () => go("gamemode") }, icon("gamepad"), h("span", { text: "Game Mode" })));
  }, 600);
})();

/* -------------------------------------------------------------------- Screen Vision --- */
async function loadVision() {
  try {
    const r = await api("/api/vision/status");
    $("#visionInfo").replaceChildren(h("li", {}, h("span", { text: "Model" }), h("span", { text: r.model || "none installed" })), h("li", {}, h("span", { text: "Hotkey capture waiting" }), h("span", { text: r.captured ? "yes" : "no" })));
  } catch (_) {}
}
$("#visionForm").addEventListener("submit", async (e) => {
  e.preventDefault(); const out = $("#visionOut"); out.hidden = false; out.textContent = "Looking at your screen…";
  const hide = $("#visionHide").checked && window.pywebview && window.pywebview.api;
  try {
    if (hide) { await window.pywebview.api.minimize(); await new Promise((ok) => setTimeout(ok, 700)); }
    const r = await api("/api/vision/ask", { question: $("#visionQ").value.trim(), active_window: !!hide });
    out.textContent = r.answer;
  } catch (err) { out.hidden = true; fail(err); }
});
ENTER.vision = () => loadVision();

/* Live status pill for natural voice / whisper is handled in refreshVoiceStack; keep the nav icons crisp */
document.documentElement.style.setProperty("--icon-stroke", "1.75");
