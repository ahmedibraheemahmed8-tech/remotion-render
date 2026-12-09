# «أصفر» — spoken Arabic in, paper-cutout documentary out

**أصفر** (`#E9B949`) is the paper-cutout tool. Its sibling «أخضر» (`#10B981`) is the
emerald/amber one and lives in its own folder.

You give it a video (or just an audio file). It keeps **only the sound, untouched**, transcribes
the Arabic word by word, cuts the clip into scenes and draws a new 9:16 video: aged paper cards on
a charcoal background, a paper-cutout narrator with a white cut edge and a 2.5D shadow who blinks,
changes expression and moves his mouth with the words, a slow Ken Burns camera, and large Arabic
captions with the keyword printed in gold.

## Build

```
node scripts/build.mjs --input clip.mp4 [--slug name] [--out-size 720x1280]
```

- `--out-size` — the exported size, default `720x1280` (H.264 + AAC, the sound is copied and never
  re-encoded). Pass `1080x1920` to keep the render size.
- `--text-file script.txt` — the speaker's own text is the authoritative on-screen copy; the
  transcript is only used for timing.
- `--heuristic` — skip the model and use the built-in local plan (no key, no credit, no network).
- `--skip-stt` — reuse `projects/<slug>/transcript.json` if it exists.
- `--chunk-frames 40` — frames per render part. Every part gets its own browser, a part that fails
  is split in half and retried, and parts already rendered are reused after a restart.

## What it needs on the server

- Node 18+ and `ffmpeg`/`ffprobe` on PATH.
- `GROQ_API_KEY` for the transcription (free tier), or `python3` + `faster-whisper` with a
  `medium` model as the offline fallback.
- `OPENROUTER_API_KEY` for the scene plan and the text correction. Without it the build still
  finishes: it falls back to the local plan and says so in the log.

## How to check a build went the real path

```
jq '.meta | {sttModel, planModel, theme}' projects/<slug>/props.json
```

- `sttModel: "groq:whisper-large-v3"` and a real model name in `planModel` mean the full path ran.
- `planModel: "heuristic-fallback"` means the model was unreachable: the video is real but the
  on-screen text is raw transcript.
- Every build prints `audio OK: identical to the source track (<md5>)`. If that line is missing or
  says the fingerprint differs, do not ship the file.

## Frame rules

- TikTok safe area: nothing important above y=170, below y=1450, or closer than 120px to the
  right edge (`SAFE` in `src/design/tokens.ts`).
- A scene every 5 to 12 seconds, the hook ends by 3 seconds, the closing card is the last 3 to 5.
- Scene types: `hook`, `talk`, `quote` (Quranic face when the line carries diacritics), `map`
  (dotted ink route), `cta`.
- 30 fps, 1080x1920 render, exported at 720x1280.

## Visual check sheets

```
npx remotion still src/index.ts CharacterSheet out/sheet.png --frame=10
npx remotion still src/index.ts MainVideo out/frame.png --props=projects/<slug>/props.json --frame=300
```
