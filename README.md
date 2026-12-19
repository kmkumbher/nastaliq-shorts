<div align="center">

<img src="docs/social-preview.png" alt="Nastaliq Shorts — beautiful Urdu captions on your videos" width="720">

# ✍️ Nastaliq Shorts

**Free, open-source Urdu & Sindhi captions for YouTube Shorts, Reels and TikTok.**
A free alternative to paid auto-caption apps, made for Urdu, Sindhi and Punjabi (Shahmukhi) creators.

### [▶ Try it now — no sign-up](https://kmkumbher.github.io/nastaliq-shorts/)

<img src="docs/demo.gif" alt="Word-by-word highlighted Urdu Nastaliq captions" width="260">

</div>

---

## Why?

Over 300 million people read Urdu and Sindhi, but most caption tools:

- show Urdu in the wrong style (Naskh) instead of the **Nastaliq** that Urdu readers love,
- break Sindhi letters like **ڪ ٻ ڄ ڻ**,
- forget the Urdu full stop **۔** and question mark **؟**,
- hide captions behind a paid plan or add a watermark.

Nastaliq Shorts fixes all of that, for free.

## Features

- 🖋️ **Real Nastaliq** for Urdu and Punjabi, and **Lateef** for Sindhi (every Sindhi letter supported)
- 🔠 Uses **MB Lateefi** or **MB Sindhi Web** if they are installed on your device, or upload **your own font** (it stays in your browser)
- ✨ **4 styles**: Classic, word **Highlight** (karaoke), **Box**, and **Word pop** (one word at a time, TikTok style)
- ⏱️ **Tap to time**: play your video and tap once when each line starts. That's it.
- 📥 **Import SRT/VTT** from YouTube, CapCut, Whisper or any auto-caption tool, then fix the words
- 🔤 **Fix Urdu punctuation** in one click: `. , ? ;` → `۔ ، ؟ ؛`, Arabic ي ك → Urdu ی ک
- 🎬 **Download the finished video** with captions burned in (MP4 where your browser supports H.264, otherwise WebM)
- 📝 Export **SRT** and **ASS** subtitle files for other editors
- 🎨 Text colour, highlight colour, outline, background box, size and position
- 📱 Works for 9:16 Shorts, 1:1 square and 16:9 YouTube, and makes text videos even **without** a video
- 🔒 **100% private**: everything runs in your browser. Your video is never uploaded anywhere.
- 🆓 No sign-up, no watermark, no limits

## How to use

1. Open **[the app](https://kmkumbher.github.io/nastaliq-shorts/)** (or `index.html` on your computer).
2. Drop in your video (or skip it to make a text video).
3. Type one caption per line, or **Import SRT**.
4. Press **⏱ Tap to time** and tap **Next** (or press <kbd>Space</kbd>) when each line starts.
5. Pick a style and press **⬇ Download video**.

## اردو میں

**نستعلیق شارٹس** ایک مفت ٹول ہے جس سے آپ اپنی شارٹس، ریلز اور ٹک ٹاک ویڈیوز پر خوبصورت اردو نستعلیق اور سندھی کیپشن لگا سکتے ہیں۔ کوئی سائن اپ نہیں، کوئی واٹر مارک نہیں، اور آپ کی ویڈیو آپ کے فون یا کمپیوٹر سے باہر نہیں جاتی۔

## سنڌيءَ ۾

**نستعليق شارٽس** هڪ مفت اوزار آهي، جنهن سان توهان پنهنجين وڊيوز تي سهڻا سنڌي ۽ اردو ڪيپشن لڳائي سگهو ٿا.

## Run it yourself

It is plain HTML and JavaScript with no build step and no dependencies:

```bash
git clone https://github.com/kmkumbher/nastaliq-shorts
cd nastaliq-shorts
python3 -m http.server 8000   # then open http://localhost:8000
node test.js                  # run the tests
```

## Roadmap

- [ ] Automatic Urdu/Sindhi captions with Whisper, running in the browser
- [ ] Roman Urdu → Urdu script converter (type `aap kaise hain`, get `آپ کیسے ہیں`)
- [ ] More open-licence fonts and emoji
- [ ] Pashto, Saraiki, Balochi and Kashmiri presets
- [ ] Urdu / Sindhi interface language

Ideas and pull requests are very welcome. Please open an issue first for big changes.

## Credits

- Fonts: [Noto Nastaliq Urdu](https://github.com/notofonts/nastaliq) and [Noto Naskh Arabic](https://github.com/notofonts/arabic) by the Noto Project ([SIL OFL](fonts/Noto-OFL.txt)), and [Lateef](https://github.com/silnrsi/font-lateef) by SIL Global, named after Shah Abdul Latif Bhitai ([SIL OFL](fonts/Lateef-OFL.txt)).
- MB Lateefi and MB Sindhi Web are by Abdul-Majid Bhurgri. They are not included in this repo; the app uses them only if they are already installed on your device.
- Made in Sindh, Pakistan by [Khair Muhammad Kumbher](https://github.com/kmkumbher).

## License

Code: [MIT](LICENSE). Fonts: SIL OFL 1.1 ([Noto](fonts/Noto-OFL.txt), [Lateef](fonts/Lateef-OFL.txt)).

If this helped you, please ⭐ star the repo and share it with a creator friend.
