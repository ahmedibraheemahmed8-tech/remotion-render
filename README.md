# «أخضر» — any video in, same motion-graphics style out

**أخضر** (`#10B981`) — the emerald/amber tool. Its sibling app «أصفر» lives in a separate folder.

Remotion 4 + React 19 + TypeScript. 1080x1920, 60fps.

## What is fixed vs generated

Fixed: the design system (tokens in `src/design/tokens.ts`), the Arabic fonts, the
background, the word-by-word caption pill, the spring physics.

Generated per video: the scene list. A planner reads the transcript with word
timings and picks scenes from a library, returning JSON.

## Scene library (`src/scenes/Primitives.tsx`)

| type | data | use |
|---|---|---|
| hook | {text, highlight, sub?} | opening title |
| quote | {text, source?, size?} | spoken sentence / hadith / ayah |
| bullets | {title?, items[]} | takeaways |
| isnad | {title?, narrators[], verdict?} | chain of narrators |
| grading | {text?, grade, source?} | صحيح / حسن / ضعيف / لا يصح |
| timeline | {title?, events[{year,text}]} | seerah, history |
| counter | {value, label, suffix?} | one number |
| comparison | {left, right, loser, stamp} | two things compared |
| checklist | {rows[{name,done}], pending} | conditions list |
| network | {avatars[]} | group of people |
| cta | {title?, cta, sub?} | closing |

## Run

```bash
node scripts/build.mjs --input video.mp4 --slug myvideo          # full pipeline + render
node scripts/build.mjs --input video.mp4 --slug myvideo --no-render
node scripts/build.mjs --input video.mp4 --slug myvideo --skip-stt --skip-plan  # reuse cached steps
```

Pipeline: ffprobe -> audio extract -> speech-to-text with word timestamps ->
scene plan -> `projects/<slug>/props.json` -> `remotion render`.

## Speech-to-text providers

- `--stt-provider local` (default): faster-whisper in this sandbox, free, offline.
  `WHISPER_MODEL` picks the size (tiny/base/small/medium/large-v3).
- `--stt-provider openrouter --stt-model elevenlabs/scribe-v2`: better Arabic,
  needs OpenRouter credit. Audio on OpenRouter requires >= $0.50 balance.

## Scene planner

`--plan-model` on OpenRouter. Default is a free model; `google/gemini-3.8-flash`
is the paid upgrade for better Arabic reasoning and speed.

## Outputs

- `out/<slug>.mp4`
- `projects/<slug>/transcript.json`, `plan.json`, `props.json`
- `public/projects/<slug>/props.json` for `remotion studio src/index.ts`

## الرسم داخل الأداة

اختيار الرسمة بيحصل **جوه الأداة نفسها** وقت الرندر، مش في سكربت برة:

- `src/library/icons.json` — ٧٣٧ أيقونة (game-icons ٤٩٧، Tabler ١٢٧، Lucide ١١٣) من مصادر مفتوحة الترخيص.
- `src/library/concepts.json` — ١٢١ مفهوم ديني مكتوب بإيد، بيربط الكلمة بالرسمة الصح (شهادة → قبر وورد، مش طابع بريد).
- `src/library/index.ts` — `conceptIcon()` و`pickIcon()` و`iconForConcept()` و`CONCEPTS`.
- `src/engine/scenes.ts` — كل مشهد بياخد رسمته من المكتبة بمعنى نصه؛ لو البلان عايز يثبّت رسمة يحط `illustrationLocked: true` مع `illustration`.
- `src/components/Illustration.tsx` — ٢٢ رسمة متعددة الطبقات بإيد + fallback لأي أيقونة من المكتبة.
- الترخيص والنسبة في `src/library/CREDITS.md`.

كل حاجة offline: مفيش أي طلب إنترنت وقت الرندر.

## Build options

```
node scripts/build.mjs --input clip.mp4 [--slug name] [--no-render]
```

- `--text-file script.txt` — the speaker's own text (a poem, a transcript he wrote).
  When present it is the authoritative on-screen copy: the plan is built from it, the
  caption words are taken from it (spread over the same timings), and the ASR text is
  only used for timing.
- `--no-polish` — skip the text-correction pass that rewrites the ASR transcript into
  clean Arabic for the on-screen copy.
- `--stt-model` / `--stt-provider` — default `openai/whisper-large-v3` on Groq.
- `--plan-model` — default `nvidia/nemotron-3-ultra-550b-a55b:free`.

## «شات» — the same engine behind a conversation (port 7864)

`APP_MODE=chat node web/server.mjs` serves one page: type a request in Arabic and it either
answers or starts a render; attach a clip from the phone and it montages that clip's own audio.

- The model (Groq free tier, `openai/gpt-oss-120b`, fallback `qwen/qwen3.8-27b`) returns
  `{reply, action, title, script, voice}` — see `web/chat-core.mjs` for the brief it follows.
- No clip: the script is read out loud by `scripts/tts.mjs` (edge-tts, Egyptian Arabic voices,
  gTTS as fallback), and the mp3 is the build input, with the script as `--text-file`.
- With a clip: the clip is the input and its own audio track is what comes out (no TTS).
- Either way it calls the same `scripts/build.mjs`, so the style, the scene library and the
  render are identical to أخضر. The result is served at `/download?slug=<slug>`.
- `POST /api/clip` (raw body) uploads, `POST /api/chat` ({messages, clip}) plans, `/status`
  reports, `/voice/<name>.mp3` plays the narration back.
- One render at a time across every tool on the box: `RENDER_LOCK` names a shared lock file.
