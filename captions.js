/*
 * nastaliq-shorts — caption logic (no dependencies, browser + Node).
 * MIT License.
 */
(function (root) {
  "use strict";

  /** Parse "00:00:01,500" / "00:01.5" / "1.5" into seconds. */
  function parseTime(str) {
    const s = String(str).trim().replace(",", ".");
    if (!s) return NaN;
    const parts = s.split(":").map(Number);
    if (parts.some(isNaN)) return NaN;
    return parts.reduce((acc, p) => acc * 60 + p, 0);
  }

  function pad(n, w) { return String(n).padStart(w, "0"); }

  /** Seconds → "HH:MM:SS,mmm" (SRT). */
  function formatSrtTime(t) {
    const ms = Math.max(0, Math.round(t * 1000));
    const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
    return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)},${pad(ms % 1000, 3)}`;
  }

  /** Seconds → "H:MM:SS.cc" (ASS). */
  function formatAssTime(t) {
    const cs = Math.max(0, Math.round(t * 100));
    const h = Math.floor(cs / 360000), m = Math.floor(cs / 6000) % 60, s = Math.floor(cs / 100) % 60;
    return `${h}:${pad(m, 2)}:${pad(s, 2)}.${pad(cs % 100, 2)}`;
  }

  /** Parse SRT (or WebVTT) text into [{start, end, text}]. */
  function parseSrt(input) {
    const text = String(input).replace(/^\uFEFF/, "").replace(/\r/g, "").replace(/^WEBVTT[^\n]*\n/, "");
    const blocks = text.split(/\n{2,}/);
    const out = [];
    for (const b of blocks) {
      const lines = b.split("\n").filter(l => l.trim() !== "");
      const i = lines.findIndex(l => l.includes("-->"));
      if (i < 0) continue;
      const [a, z] = lines[i].split("-->");
      const start = parseTime(a), end = parseTime(z.trim().split(/\s+/)[0]);
      const body = lines.slice(i + 1).join(" ").replace(/<[^>]+>/g, "").trim();
      if (!isNaN(start) && !isNaN(end) && body) out.push({ start, end, text: body });
    }
    return out.sort((x, y) => x.start - y.start);
  }

  function toSrt(cues) {
    return cues.map((c, i) => `${i + 1}\n${formatSrtTime(c.start)} --> ${formatSrtTime(c.end)}\n${c.text}\n`).join("\n");
  }

  /** ASS subtitle file for editors (CapCut desktop, Premiere via plugins, ffmpeg, Aegisub). */
  function toAss(cues, style) {
    const st = Object.assign({ font: "Noto Nastaliq Urdu", size: 64, color: "#FFFFFF", outline: "#000000", position: "bottom", width: 1080, height: 1920 }, style || {});
    const assColor = hex => {
      const h = hex.replace("#", "");
      return `&H00${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}`.toUpperCase();
    };
    const align = st.position === "top" ? 8 : st.position === "middle" ? 5 : 2;
    const esc = t => t.replace(/\n/g, "\\N").replace(/[{}]/g, "");
    return [
      "[Script Info]", "ScriptType: v4.00+", `PlayResX: ${st.width}`, `PlayResY: ${st.height}`, "WrapStyle: 0", "",
      "[V4+ Styles]",
      "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
      `Style: Default,${st.font},${st.size},${assColor(st.color)},&H000000FF,${assColor(st.outline)},&H80000000,1,0,0,0,100,100,0,0,1,4,0,${align},60,60,${Math.round(st.height * 0.12)},178`,
      "",
      "[Events]",
      "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
      ...cues.map(c => `Dialogue: 0,${formatAssTime(c.start)},${formatAssTime(c.end)},Default,,0,0,0,,${esc(c.text)}`),
      "",
    ].join("\n");
  }

  /**
   * Fix common Urdu/Sindhi typing problems:
   * Latin . , ? ; → Urdu ۔ ، ؟ ؛ when next to Arabic-script letters, Arabic yeh/kaf/heh → Urdu forms (Urdu only).
   */
  function fixPunctuation(text, lang) {
    const AR = "\u0600-\u06FF\u0750-\u077F";
    let t = String(text);
    t = t.replace(new RegExp(`([${AR}])\\s*\\.(?=\\s|$)`, "g"), "$1۔");
    t = t.replace(new RegExp(`([${AR}])\\s*,`, "g"), "$1،");
    t = t.replace(new RegExp(`([${AR}])\\s*\\?`, "g"), "$1؟");
    t = t.replace(new RegExp(`([${AR}])\\s*;`, "g"), "$1؛");
    if (lang !== "sd") {
      t = t.replace(/\u064A/g, "\u06CC")  // Arabic yeh → Farsi/Urdu yeh
           .replace(/\u0643/g, "\u06A9")  // Arabic kaf → keheh
           .replace(/\u0647(?=\s|$|[۔،؟])/g, "\u06C1"); // final heh → heh goal
    }
    return t;
  }

  /** Split a cue's duration across its words, weighted by word length. */
  function wordTimings(cue) {
    const words = cue.text.split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const weights = words.map(w => Math.max(1, w.length) + 1);
    const total = weights.reduce((a, b) => a + b, 0);
    const dur = Math.max(0, cue.end - cue.start);
    let t = cue.start;
    return words.map((w, i) => {
      const d = dur * weights[i] / total;
      const item = { word: w, start: t, end: t + d };
      t += d;
      return item;
    });
  }

  /** The cue showing at time t, or null. */
  function cueAt(cues, t) {
    for (const c of cues) if (t >= c.start && t < c.end) return c;
    return null;
  }

  /**
   * Build cues from plain lines and a list of start times (from "tap to time").
   * Each cue ends at the next start, the last one at `endTime`.
   */
  function cuesFromTaps(lines, starts, endTime) {
    const out = [];
    for (let i = 0; i < lines.length && i < starts.length; i++) {
      const end = i + 1 < starts.length ? starts[i + 1] : Math.max(starts[i] + 2, endTime || starts[i] + 2);
      out.push({ start: starts[i], end, text: lines[i] });
    }
    return out;
  }

  /** Spread lines evenly across a duration (quick start before timing). */
  function cuesEvenly(lines, duration) {
    const n = lines.length;
    if (!n) return [];
    const step = duration / n;
    return lines.map((text, i) => ({ start: i * step, end: (i + 1) * step, text }));
  }

  /** Greedy word wrap. `measure(items)` returns the width of a candidate line (array of items). */
  function wrap(words, maxWidth, measure) {
    const lines = [];
    let cur = [];
    for (const w of words) {
      if (cur.length && measure(cur.concat([w])) > maxWidth) { lines.push(cur); cur = [w]; }
      else cur.push(w);
    }
    if (cur.length) lines.push(cur);
    return lines;
  }

  const api = { parseTime, formatSrtTime, formatAssTime, parseSrt, toSrt, toAss, fixPunctuation, wordTimings, cueAt, cuesFromTaps, cuesEvenly, wrap };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Captions = api;
})(typeof window !== "undefined" ? window : globalThis);
