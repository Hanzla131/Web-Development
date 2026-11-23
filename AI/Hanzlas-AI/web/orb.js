/* HANZLA'S AI - interactive voice orb.
   A fluid HTML5-canvas blob whose edge is pushed around by live microphone frequencies
   (Web Audio API AnalyserNode). The microphone is opened ONLY while the assistant is listening and is
   released straight afterwards. If the browser/webview refuses microphone access, the orb falls back to
   the loudness the Python side measures (/api/voice/level). No audio is recorded or uploaded by this file. */
"use strict";

(function () {
  const canvas = document.getElementById("orb");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const meterEl = document.getElementById("orbMeter");
  const POINTS = 120;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const S = { mode: "idle", level: 0, target: 0, bands: new Float32Array(8), t: 0, spin: 0, colors: ["#22d3ee", "#8b5cf6"], colorsAt: 0, last: 0 };
  let audio = null;      // { ctx, analyser, stream, data }
  let fallbackTimer = null;

  /* ------------------------------------------------------------ microphone --- */
  async function startMic() {
    if (audio || fallbackTimer) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const src = ac.createMediaStreamSource(stream);
      const analyser = ac.createAnalyser();
      analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.78;
      src.connect(analyser);                      // not connected to the speakers: no feedback
      audio = { ac, analyser, stream, data: new Uint8Array(analyser.frequencyBinCount) };
    } catch (_) {
      // Not allowed / no device: follow the level measured by the Python microphone reader instead.
      fallbackTimer = setInterval(async () => {
        try { const r = await api("/api/voice/level"); S.target = Math.min(1, (r.level || 0) * 1.4); } catch (_) { /* ignore */ }
      }, 90);
    }
  }
  function stopMic() {
    if (audio) { audio.stream.getTracks().forEach((t) => t.stop()); audio.ac.close().catch(() => {}); audio = null; }
    if (fallbackTimer) { clearInterval(fallbackTimer); fallbackTimer = null; }
    S.target = 0;
  }

  function sampleAudio() {
    if (!audio) return;
    audio.analyser.getByteFrequencyData(audio.data);
    const d = audio.data, per = Math.floor(d.length / 2 / S.bands.length) || 1; // voice lives in the low half of the spectrum
    let total = 0;
    for (let b = 0; b < S.bands.length; b++) {
      let sum = 0; for (let i = 0; i < per; i++) sum += d[b * per + i];
      const v = sum / per / 255; S.bands[b] += (v - S.bands[b]) * 0.35; total += v;
    }
    S.target = Math.min(1, (total / S.bands.length) * 2.4);
  }

  /* --------------------------------------------------------------- drawing --- */
  function pullColors(now) {
    if (now - S.colorsAt < 400) return; S.colorsAt = now;
    const cs = getComputedStyle(document.documentElement);
    S.colors = [cs.getPropertyValue("--accent").trim() || "#22d3ee", cs.getPropertyValue("--accent2").trim() || "#8b5cf6"];
  }
  const noise = (a, t) => Math.sin(a * 3 + t * 1.3) * 0.5 + Math.sin(a * 5 - t * 0.9) * 0.3 + Math.sin(a * 2 + t * 0.6) * 0.2;

  function frame(now) {
    requestAnimationFrame(frame);
    const visible = !document.hidden && state.page === "voice";
    if (!visible) return;
    const idle = S.mode === "idle" && S.level < 0.02;
    if (idle && now - S.last < 33) return;      // 30 fps while resting keeps CPU tiny
    const dt = Math.min(0.05, (now - S.last) / 1000 || 0.016); S.last = now; S.t += dt;
    pullColors(now);

    if (S.mode === "listening") sampleAudio();
    else if (S.mode === "speaking") S.target = 0.35 + 0.3 * Math.abs(Math.sin(S.t * 7.3) * Math.sin(S.t * 3.1 + 1));
    else if (S.mode === "thinking") S.target = 0.18;
    else S.target = 0.04;
    S.level += (S.target - S.level) * (S.target > S.level ? 0.35 : 0.12);
    S.spin += dt * (S.mode === "thinking" ? 2.4 : 0.35);
    if (meterEl) meterEl.style.width = Math.round(S.level * 100) + "%";

    const dpr = Math.min(2, window.devicePixelRatio || 1), size = canvas.clientWidth;
    if (canvas.width !== Math.round(size * dpr)) { canvas.width = canvas.height = Math.round(size * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, size, size);
    const cx = size / 2, cy = size / 2, base = size * 0.25, amp = reduce ? 0.35 : 1;
    const [c1, c2] = S.colors;

    // soft outer glow
    const glow = ctx.createRadialGradient(cx, cy, base * 0.6, cx, cy, base * (2.0 + S.level));
    glow.addColorStop(0, c1 + "55"); glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, base * (2.0 + S.level), 0, 7); ctx.fill();

    // three stacked blobs give the "fluid" look
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      for (let i = 0; i <= POINTS; i++) {
        const a = (i / POINTS) * Math.PI * 2, band = S.bands[i % S.bands.length] || 0;
        const wob = noise(a * (1 + layer * 0.4) + S.spin * (layer % 2 ? -1 : 1), S.t + layer * 2) * (0.05 + S.level * 0.2);
        const fre = S.mode === "listening" ? band * 0.22 : 0;
        const r = base * (1 + layer * 0.07 + (wob + fre + S.level * 0.12) * amp + Math.sin(S.t * 1.4 + layer) * 0.012);
        const x = cx + Math.cos(a + S.spin * 0.2) * r, y = cy + Math.sin(a + S.spin * 0.2) * r;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      const g = ctx.createLinearGradient(cx - base, cy - base, cx + base, cy + base);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      ctx.globalAlpha = layer === 0 ? 0.95 : 0.22; ctx.fillStyle = g; ctx.fill();
      if (layer) { ctx.globalAlpha = 0.5; ctx.lineWidth = 1.25; ctx.strokeStyle = c1; ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
    // glassy highlight
    const hl = ctx.createRadialGradient(cx - base * 0.35, cy - base * 0.45, 2, cx - base * 0.2, cy - base * 0.25, base * 0.9);
    hl.addColorStop(0, "rgba(255,255,255,.55)"); hl.addColorStop(0.5, "rgba(255,255,255,.08)"); hl.addColorStop(1, "transparent");
    ctx.fillStyle = hl; ctx.beginPath(); ctx.arc(cx, cy, base * 0.98, 0, 7); ctx.fill();
  }
  requestAnimationFrame(frame);

  /* ----------------------------------------------------------------- state --- */
  function setMode(name) {
    const m = String(name || "idle").toLowerCase();
    S.mode = m === "listening" ? "listening" : m === "thinking" ? "thinking" : m === "speaking" ? "speaking" : "idle";
    if (S.mode === "listening") startMic(); else stopMic();
  }
  window.addEventListener("voicestate", (e) => setMode(e.detail));
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopMic(); });
  canvas.addEventListener("click", () => { const mic = document.getElementById("voiceMic"); if (mic) mic.click(); });
  window.HanzlaOrb = { setMode, startMic, stopMic };
})();
