/* nastaliq-shorts — browser app. MIT License. */
(() => {
  "use strict";
  const C = window.Captions;
  const $ = id => document.getElementById(id);
  const canvas = $("out"), ctx = canvas.getContext("2d");
  const video = document.createElement("video");
  video.playsInline = true;
  video.preload = "auto";

  // Default font for each language.
  const FONTS = { ur: "Noto Nastaliq Urdu", pa: "Noto Nastaliq Urdu", sd: "Lateef", ar: "Noto Naskh Arabic" };
  // Line height and size boost per font (Lateef and MB fonts draw small letters for their size).
  const METRICS = {
    "Noto Nastaliq Urdu": { lh: 1.95, k: 1 },
    "Noto Naskh Arabic": { lh: 1.45, k: 1 },
    "Lateef": { lh: 1.35, k: 1.3 },
    "MB Lateefi": { lh: 1.4, k: 1.3 },
    "MB Sindhi Web": { lh: 1.45, k: 1.15 },
    "My font": { lh: 1.6, k: 1 },
  };
  // Fonts that must already be installed on the viewer's device (not shipped: no open licence).
  const LOCAL_FONTS = ["MB Lateefi", "MB Sindhi Web"];

  /** True if a font is really available (compares its text width with a fallback font). */
  function fontAvailable(name) {
    const c = document.createElement("canvas").getContext("2d");
    const sample = "سنڌي ٻولي ڪيئن آهي";
    return ["serif", "sans-serif", "monospace"].some(fb => {
      c.font = `40px ${fb}`;
      const base = c.measureText(sample).width;
      c.font = `40px "${name}", ${fb}`;
      return c.measureText(sample).width !== base;
    });
  }

  /** The font to draw with, falling back to the language default if it is missing. */
  function fontFor(s) {
    let f = s.font === "auto" ? FONTS[s.lang] : s.font;
    if (LOCAL_FONTS.includes(f) && !fontAvailable(f)) f = FONTS[s.lang];
    if (f === "My font" && !state.userFont) f = FONTS[s.lang];
    return f;
  }
  const RTL_RE = /[\u0590-\u08FF\uFB50-\uFEFF]/;

  const state = {
    hasVideo: false,
    cues: [],
    time: 0,
    playing: false,
    exporting: false,
    lastTick: 0,
    userFont: null,
    tapping: false,
    taps: [],
  };

  // ---------- settings ----------
  function settings() {
    return {
      lang: $("lang").value,
      font: $("font").value,
      mode: $("mode").value,
      size: +$("size").value,
      pos: +$("pos").value / 100,
      color: $("color").value,
      hl: $("hl").value,
      stroke: $("stroke").value,
      strokeW: +$("strokeW").value,
      box: $("boxOn").value === "1",
      boxColor: $("boxColor").value,
      bg: $("bg").value,
    };
  }

  const PRESETS = {
    classic: { mode: "line", color: "#ffffff", stroke: "#000000", strokeW: 12, boxOn: "0" },
    karaoke: { mode: "karaoke", color: "#ffffff", hl: "#facc15", stroke: "#000000", strokeW: 12, boxOn: "0" },
    box: { mode: "line", color: "#ffffff", stroke: "#000000", strokeW: 0, boxOn: "1", boxColor: "#000000" },
    pop: { mode: "word", color: "#facc15", stroke: "#000000", strokeW: 14, boxOn: "0" },
  };
  $("presets").addEventListener("click", e => {
    const p = PRESETS[e.target.dataset.p];
    if (!p) return;
    for (const [k, v] of Object.entries(p)) $(k).value = v;
    [...$("presets").children].forEach(b => b.classList.toggle("on", b === e.target));
    draw();
  });

  // ---------- duration / sizing ----------
  function duration() {
    if (state.hasVideo && isFinite(video.duration)) return video.duration;
    const last = state.cues.length ? state.cues[state.cues.length - 1].end + 0.5 : 0;
    return Math.max(+$("bgDur").value || 10, last);
  }

  function setCanvasSize() {
    if (state.hasVideo && video.videoWidth) {
      // Keep big but sane sizes for phones: cap the long side at 1920.
      const scale = Math.min(1, 1920 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * scale / 2) * 2;
      canvas.height = Math.round(video.videoHeight * scale / 2) * 2;
    } else {
      const [w, h] = $("aspect").value.split("x").map(Number);
      canvas.width = w; canvas.height = h;
    }
  }

  // ---------- captions model ----------
  function readLines() {
    return $("lines").value.split("\n").map(s => s.trim()).filter(Boolean);
  }

  /** Keep timings when only words changed; re-spread when the number of lines changed. */
  function syncCuesFromText() {
    const lines = readLines();
    if (lines.length === state.cues.length) {
      state.cues = state.cues.map((c, i) => ({ ...c, text: lines[i] }));
    } else {
      state.cues = C.cuesEvenly(lines, duration());
    }
    renderCueList();
  }

  function renderCueList() {
    const list = $("cueList");
    list.innerHTML = "";
    state.cues.forEach((c, i) => {
      const row = document.createElement("div");
      row.className = "cue";
      row.dataset.i = i;
      const mk = (val, key) => {
        const inp = document.createElement("input");
        inp.type = "number"; inp.step = "0.1"; inp.min = "0"; inp.value = val.toFixed(2);
        inp.title = key === "start" ? "Start (seconds)" : "End (seconds)";
        inp.addEventListener("input", () => { state.cues[i][key] = +inp.value || 0; draw(); });
        return inp;
      };
      const span = document.createElement("span");
      span.textContent = c.text;
      span.addEventListener("click", () => seek(c.start + 0.01));
      row.append(mk(c.start, "start"), mk(c.end, "end"), span);
      list.append(row);
    });
  }

  function highlightCueRow(cue) {
    const idx = state.cues.indexOf(cue);
    [...$("cueList").children].forEach((r, i) => r.classList.toggle("active", i === idx));
  }

  // ---------- drawing ----------
  function drawBackground(s) {
    const W = canvas.width, H = canvas.height;
    if (state.hasVideo && video.readyState >= 2) {
      ctx.drawImage(video, 0, 0, W, H);
    } else {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, s.bg);
      g.addColorStop(1, shade(s.bg, -0.55));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = c => Math.max(0, Math.min(255, Math.round(c + c * amt)));
    return "#" + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, "0")).join("");
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCaption(t, s) {
    const cue = C.cueAt(state.cues, t);
    highlightCueRow(cue);
    if (!cue) return;

    const W = canvas.width, H = canvas.height;
    const unit = Math.min(W, H) / 1080;          // scale styles with the video size
    const font = fontFor(s);
    const m = METRICS[font] || METRICS["My font"];
    const size = s.size * unit * m.k;
    const lineH = size * m.lh;
    ctx.font = `700 ${size}px "${font}"`;
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.miterLimit = 2;

    const timings = C.wordTimings(cue);
    let words = timings;
    let activeIdx = timings.findIndex(w => t >= w.start && t < w.end);
    if (activeIdx < 0) activeIdx = timings.length - 1;
    if (s.mode === "word") words = [timings[activeIdx]];

    const rtl = RTL_RE.test(cue.text);
    const space = ctx.measureText(" ").width;
    const maxW = W * 0.86;
    const measureLine = ln => ln.reduce((a, w, i) => a + ctx.measureText(w.word).width + (i ? space : 0), 0);
    const lines = C.wrap(words, maxW, measureLine);

    const blockH = lines.length * lineH;
    let y = s.pos * H - blockH / 2 + lineH / 2;
    y = Math.max(lineH / 2, Math.min(H - blockH + lineH / 2, y));

    // Pop-in scale for "one word at a time"
    let scale = 1;
    if (s.mode === "word") {
      const w = timings[activeIdx];
      const k = Math.min(1, (t - w.start) / 0.12);
      scale = 0.7 + 0.3 * (1 - Math.pow(1 - k, 3));
    }

    lines.forEach(ln => {
      const lw = measureLine(ln);
      if (s.box) {
        const padX = size * 0.35, padY = size * 0.12;
        ctx.fillStyle = hexA(s.boxColor, 0.72);
        roundRect(W / 2 - lw / 2 - padX, y - lineH / 2 + padY, lw + padX * 2, lineH - padY * 2, size * 0.25);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(W / 2, y);
      ctx.scale(scale, scale);
      // Lay words out manually so each one can be coloured. RTL runs right → left.
      let x = rtl ? lw / 2 : -lw / 2;
      ctx.textAlign = rtl ? "right" : "left";
      ctx.direction = rtl ? "rtl" : "ltr";
      ln.forEach(w => {
        const ww = ctx.measureText(w.word).width;
        const isActive = timings[activeIdx] === w;
        if (s.strokeW > 0) {
          ctx.lineWidth = s.strokeW * unit;
          ctx.strokeStyle = s.stroke;
          ctx.strokeText(w.word, x, 0);
        }
        ctx.fillStyle = s.mode === "karaoke" && isActive ? s.hl : s.color;
        ctx.fillText(w.word, x, 0);
        x += (rtl ? -1 : 1) * (ww + space);
      });
      ctx.restore();
      y += lineH;
    });
  }

  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }

  function draw() {
    const s = settings();
    drawBackground(s);
    drawCaption(state.time, s);
    const d = duration();
    $("seek").max = d.toFixed(2);
    $("seek").value = state.time.toFixed(2);
    $("clock").textContent = `${fmt(state.time)} / ${fmt(d)}`;
  }

  const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

  // ---------- playback ----------
  function tick(now) {
    if (!state.playing) return;
    if (state.hasVideo) {
      state.time = video.currentTime;
      if (video.ended) stop();
    } else {
      state.time += (now - state.lastTick) / 1000;
      if (state.time >= duration()) { state.time = duration(); stop(); }
    }
    state.lastTick = now;
    draw();
    if (state.playing) requestAnimationFrame(tick);
  }

  function play() {
    if (state.time >= duration() - 0.05) seek(0);
    state.playing = true;
    state.lastTick = performance.now();
    $("playBtn").textContent = "⏸";
    if (state.hasVideo) video.play();
    requestAnimationFrame(tick);
  }

  function stop() {
    state.playing = false;
    $("playBtn").textContent = "▶";
    if (state.hasVideo) video.pause();
    if (state.exporting) finishExport();
    if (state.tapping) endTapping();
  }

  function seek(t) {
    state.time = Math.max(0, Math.min(duration(), t));
    if (state.hasVideo) video.currentTime = state.time;
    draw();
  }

  $("playBtn").onclick = () => (state.playing ? stop() : play());
  $("seek").oninput = e => seek(+e.target.value);
  video.addEventListener("seeked", draw);

  // ---------- video input ----------
  function loadVideo(file) {
    if (!file || !file.type.startsWith("video/")) return;
    stop();
    video.src = URL.createObjectURL(file);
    video.onloadedmetadata = () => {
      state.hasVideo = true;
      setCanvasSize();
      if (!state.cues.length || state.cues[state.cues.length - 1].end > video.duration) state.cues = C.cuesEvenly(readLines(), video.duration);
      renderCueList();
      seek(0);
      $("drop").innerHTML = `✅ ${escapeHtml(file.name)} — <u>change</u>`;
    };
  }
  const escapeHtml = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  $("drop").onclick = () => $("videoFile").click();
  $("videoFile").onchange = e => loadVideo(e.target.files[0]);
  ["dragenter", "dragover"].forEach(ev => $("drop").addEventListener(ev, e => { e.preventDefault(); $("drop").classList.add("over"); }));
  ["dragleave", "drop"].forEach(ev => $("drop").addEventListener(ev, e => { e.preventDefault(); $("drop").classList.remove("over"); }));
  $("drop").addEventListener("drop", e => loadVideo(e.dataTransfer.files[0]));

  $("aspect").onchange = () => { if (!state.hasVideo) { setCanvasSize(); draw(); } };
  $("bgDur").oninput = () => { if (!state.hasVideo) { state.cues = C.cuesEvenly(readLines(), duration()); renderCueList(); draw(); } };

  // ---------- caption tools ----------
  $("lines").addEventListener("input", () => { syncCuesFromText(); draw(); });
  function onFontChange() {
    const s = settings();
    const chosen = s.font === "auto" ? FONTS[s.lang] : s.font;
    const used = fontFor(s);
    $("lines").classList.toggle("sd", !/Nastaliq/.test(used));
    $("lines").style.fontFamily = `"${used}", "Noto Naskh Arabic", serif`;
    let note = "";
    if (LOCAL_FONTS.includes(chosen) && used !== chosen) note = `${chosen} is not installed on this device, so ${used} is used. Install it, then reload this page.`;
    if (chosen === "My font" && !state.userFont) { note = "Choose a .ttf or .otf font file."; $("fontFile").click(); }
    $("fontNote").textContent = note;
    draw();
  }
  $("lang").onchange = onFontChange;
  $("font").onchange = onFontChange;
  $("fontFile").onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const face = new FontFace("My font", await f.arrayBuffer());
      await face.load();
      document.fonts.add(face);
      state.userFont = f.name;
      $("font").value = "My font";
      $("myFontOpt").textContent = `My font: ${f.name}`;
    } catch (err) {
      $("fontNote").textContent = "That file isn't a font this browser can read. Try a .ttf or .otf file.";
      return;
    }
    onFontChange();
  };
  $("fixBtn").onclick = () => {
    $("lines").value = C.fixPunctuation($("lines").value, $("lang").value);
    syncCuesFromText(); draw();
  };
  $("evenBtn").onclick = () => { state.cues = C.cuesEvenly(readLines(), duration()); renderCueList(); draw(); };

  $("importBtn").onclick = () => $("srtFile").click();
  $("srtFile").onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    const cues = C.parseSrt(await f.text());
    if (!cues.length) { alertNote("That file has no captions I can read."); return; }
    state.cues = cues;
    $("lines").value = cues.map(c => c.text).join("\n");
    if (!state.hasVideo) $("bgDur").value = Math.ceil(cues[cues.length - 1].end + 1);
    renderCueList(); draw();
  };

  function alertNote(msg) { $("exportNote").textContent = msg; }

  // Tap to time
  function startTapping() {
    if (!readLines().length) return;
    state.tapping = true;
    state.taps = [];
    $("tapBar").classList.add("on");
    updateTapNext();
    seek(0);
    play();
  }
  function tapNext() {
    if (!state.tapping) return;
    const lines = readLines();
    state.taps.push(state.time);
    state.cues = C.cuesFromTaps(lines, state.taps, duration());
    renderCueList();
    updateTapNext();
    if (state.taps.length >= lines.length) setTimeout(() => { if (state.tapping) updateTapNext(true); }, 0);
  }
  function updateTapNext(done) {
    const lines = readLines();
    const n = state.taps.length;
    $("tapNext").textContent = done || n >= lines.length ? "✓ All lines timed — press Done" : lines[n];
  }
  function endTapping() {
    if (!state.tapping) return;
    state.tapping = false;
    $("tapBar").classList.remove("on");
    const lines = readLines();
    if (state.taps.length) {
      // Lines never tapped keep an even spread after the last tap.
      const rest = lines.slice(state.taps.length);
      const tapped = C.cuesFromTaps(lines.slice(0, state.taps.length), state.taps, rest.length ? state.time : duration());
      const remain = duration() - (tapped.length ? tapped[tapped.length - 1].end : 0);
      const extra = C.cuesEvenly(rest, Math.max(remain, rest.length)).map(c => ({ ...c, start: c.start + state.time, end: c.end + state.time }));
      state.cues = tapped.concat(extra);
      renderCueList();
    }
    if (state.playing) stop();
    draw();
  }
  $("tapBtn").onclick = startTapping;
  $("tapNextBtn").onclick = tapNext;
  $("tapStop").onclick = endTapping;
  document.addEventListener("keydown", e => {
    if (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT") return;
    if (e.code === "Space") {
      e.preventDefault();
      if (state.tapping) tapNext(); else state.playing ? stop() : play();
    }
  });

  // ---------- downloads ----------
  function download(name, blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  $("srtBtn").onclick = () => download("captions.srt", new Blob(["\uFEFF" + C.toSrt(state.cues)], { type: "text/plain;charset=utf-8" }));
  $("assBtn").onclick = () => {
    const s = settings();
    download("captions.ass", new Blob(["\uFEFF" + C.toAss(state.cues, {
      font: fontFor(s), size: Math.round(s.size), color: s.color, outline: s.stroke,
      position: s.pos < 0.34 ? "top" : s.pos < 0.67 ? "middle" : "bottom", width: canvas.width, height: canvas.height,
    })], { type: "text/plain;charset=utf-8" }));
  };

  // ---------- video export ----------
  let recorder = null, chunks = [], audioCtx = null, audioDest = null, speakerGain = null;

  function pickMime() {
    // Only use MP4 with H.264 (what TikTok/Instagram expect); otherwise WebM, which YouTube accepts.
    const options = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    return options.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || "";
  }

  function setupAudio() {
    if (audioCtx || !state.hasVideo) return;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = audioCtx.createMediaElementSource(video);
    audioDest = audioCtx.createMediaStreamDestination();
    speakerGain = audioCtx.createGain();
    src.connect(audioDest);
    src.connect(speakerGain).connect(audioCtx.destination);
  }

  $("exportBtn").onclick = async () => {
    if (state.exporting) return;
    if (!window.MediaRecorder || !canvas.captureStream) { alertNote("Your browser can't record video. Please use Chrome, Edge or Firefox."); return; }
    if (state.tapping) endTapping();
    stop();
    await document.fonts.ready;
    setupAudio();
    if (audioCtx && audioCtx.state === "suspended") await audioCtx.resume();
    const stream = canvas.captureStream(30);
    if (audioDest) audioDest.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
    const mime = pickMime();
    recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 8_000_000 } : undefined);
    chunks = [];
    recorder.ondataavailable = e => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      const type = recorder.mimeType || mime || "video/webm";
      const ext = type.includes("mp4") ? "mp4" : "webm";
      download(`nastaliq-shorts.${ext}`, new Blob(chunks, { type }));
      alertNote(ext === "webm"
        ? "Done! Saved as .webm. YouTube and TikTok accept it; if an app needs .mp4, open the file in CapCut and export again."
        : "Done! Your video is saved as .mp4.");
    };
    state.exporting = true;
    $("exportBtn").disabled = true;
    $("progress").style.display = "block";
    alertNote("Recording… keep this tab open and visible.");
    seek(0);
    if (state.hasVideo) await new Promise(r => (video.readyState >= 2 && !video.seeking ? r() : video.addEventListener("seeked", r, { once: true })));
    recorder.start(500);
    play();
    const prog = () => {
      if (!state.exporting) return;
      $("progress").firstElementChild.style.width = `${Math.min(100, state.time / duration() * 100)}%`;
      requestAnimationFrame(prog);
    };
    prog();
  };

  function finishExport() {
    state.exporting = false;
    $("exportBtn").disabled = false;
    $("progress").style.display = "none";
    if (recorder && recorder.state !== "inactive") setTimeout(() => recorder.stop(), 250);
  }

  // ---------- start ----------
  setCanvasSize();
  state.cues = C.cuesEvenly(readLines(), duration());
  renderCueList();
  Promise.all([
    document.fonts.load('700 40px "Noto Nastaliq Urdu"', "اردو"),
    document.fonts.load('700 40px "Noto Naskh Arabic"', "سنڌي"),
    document.fonts.load('700 40px "Lateef"', "سنڌي"),
  ]).catch(() => {}).then(() => onFontChange());
  draw();
})();
