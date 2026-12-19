// Run with: node test.js
const assert = require("assert");
const C = require("./captions.js");

// Time parsing and formatting
assert.strictEqual(C.parseTime("00:00:01,500"), 1.5);
assert.strictEqual(C.parseTime("01:02.25"), 62.25);
assert.strictEqual(C.formatSrtTime(3661.007), "01:01:01,007");
assert.strictEqual(C.formatAssTime(62.25), "0:01:02.25");

// SRT round trip with Urdu text
const srt = "\uFEFF1\r\n00:00:00,000 --> 00:00:02,000\r\nسلام دوستو\r\n\r\n2\r\n00:00:02,000 --> 00:00:04,500\r\n<i>آج</i> کی ویڈیو\r\n";
const cues = C.parseSrt(srt);
assert.strictEqual(cues.length, 2);
assert.strictEqual(cues[1].text, "آج کی ویڈیو");
assert.strictEqual(cues[1].end, 4.5);
assert.deepStrictEqual(C.parseSrt(C.toSrt(cues)), cues);

// WebVTT is accepted too
assert.strictEqual(C.parseSrt("WEBVTT\n\n00:01.000 --> 00:02.000\nسندھ\n").length, 1);

// Punctuation fixes
assert.strictEqual(C.fixPunctuation("یہ اچھا ہے.", "ur"), "یہ اچھا ہے۔");
assert.strictEqual(C.fixPunctuation("کیا حال ہے ?", "ur"), "کیا حال ہے؟");
assert.strictEqual(C.fixPunctuation("ہاں, ٹھیک", "ur"), "ہاں، ٹھیک");
assert.strictEqual(C.fixPunctuation("\u064A\u0643", "ur"), "\u06CC\u06A9");
assert.strictEqual(C.fixPunctuation("ڪيئن آهيو?", "sd"), "ڪيئن آهيو؟"); // Sindhi letters untouched
assert.strictEqual(C.fixPunctuation("Hello. World", "ur"), "Hello. World"); // English left alone

// Word timings cover the whole cue in order
const wt = C.wordTimings({ start: 1, end: 3, text: "ایک دو تین" });
assert.strictEqual(wt.length, 3);
assert.strictEqual(wt[0].start, 1);
assert(Math.abs(wt[2].end - 3) < 1e-9);
assert(wt[1].start >= wt[0].end - 1e-9);

// Lookup and building cues
assert.strictEqual(C.cueAt(cues, 2.1).text, "آج کی ویڈیو");
assert.strictEqual(C.cueAt(cues, 9), null);
const tapped = C.cuesFromTaps(["a", "b"], [0.5, 2], 5);
assert.deepStrictEqual(tapped, [{ start: 0.5, end: 2, text: "a" }, { start: 2, end: 5, text: "b" }]);
assert.strictEqual(C.cuesEvenly(["a", "b", "c", "d"], 8)[3].start, 6);

// Word wrap
const lines = C.wrap(["aa", "bb", "cc"], 5, items => items.join(" ").length);
assert.deepStrictEqual(lines, [["aa", "bb"], ["cc"]]);

// ASS export
const ass = C.toAss(cues, { color: "#FFCC00" });
assert(ass.includes("Dialogue: 0,0:00:02.00,0:00:04.50,Default,,0,0,0,,آج کی ویڈیو"));
assert(ass.includes("&H0000CCFF"));

console.log("All tests passed ✓");
