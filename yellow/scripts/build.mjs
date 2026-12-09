import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {ensureDir, extractAudio, probeDuration, audioFingerprint} from './lib/audio.mjs';
import {transcribeFile, DEFAULT_STT_MODEL, DEFAULT_STT_PROVIDER} from './transcribe.mjs';
import {alignWords} from './lib/align.mjs';
import {parseSrt, transcriptFromSegments} from './lib/srt.mjs';
import {renderChunked} from './lib/renderChunks.mjs';

// must match FPS in src/design/tokens.ts
const FPS = 30;
import {makePlan, heuristicPlan, rulePlan, DEFAULT_PLAN_MODEL} from './lib/planYellow.mjs';

const args = process.argv.slice(2);
const flag = (name, def = null) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : def;
};
const has = (name) => args.includes(`--${name}`);

const input = flag('input');
const slug = flag('slug') || (input ? path.basename(input).replace(/\.[^.]+$/, '') : 'demo');
const sttModel = flag('stt-model', DEFAULT_STT_MODEL);
const sttProvider = flag('stt-provider', DEFAULT_STT_PROVIDER);
const planModel = flag('plan-model', DEFAULT_PLAN_MODEL);
const textFile = flag('text-file');
const srtFile = flag('srt');
/** timed cues from the user: no ASR and no model, one cue = one scene */
const srtSegments =
  typeof srtFile === 'string' && srtFile && fs.existsSync(srtFile) ? parseSrt(fs.readFileSync(srtFile, 'utf8')) : null;
/** optional: the speaker's own script (a poem, a transcript he wrote). When present it is
 *  the authoritative on-screen copy and the ASR text is used for timing only. */
const knownText =
  typeof textFile === 'string' && textFile && fs.existsSync(textFile) ? fs.readFileSync(textFile, 'utf8').trim() : '';
const projectDir = path.resolve('projects', slug);
const publicDir = path.resolve('public/projects', slug);
const outFile = path.resolve(flag('out') || path.join('out', `${slug}.mp4`));
const log = (m) => console.error(`[أصفر] ${m}`);

const fileHash = (file) => {
  const h = crypto.createHash('md5');
  h.update(fs.readFileSync(file));
  return h.digest('hex');
};

const runNode = (cmd, argv) =>
  new Promise((resolve, reject) => {
    const p = spawn(cmd, argv, {stdio: 'inherit'});
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`))));
  });

const main = async () => {
  if (!input) throw new Error('usage: node scripts/build.mjs --input <video-or-audio> [--slug name]');
  ensureDir(projectDir);
  ensureDir(publicDir);
  const transcriptFile = path.join(projectDir, 'transcript.json');
  const planFile = path.join(projectDir, 'plan.json');
  const propsFile = path.join(projectDir, 'props.json');

  // a build lock lets any external cleaner see this project is mid-build and leave its files alone
  const lockFile = path.join(projectDir, '.building');
  fs.writeFileSync(lockFile, JSON.stringify({pid: process.pid, at: Date.now()}));
  const releaseLock = () => {
    try {
      fs.unlinkSync(lockFile);
    } catch {}
  };
  process.on('exit', releaseLock);

  let transcript = null;
  if (has('skip-stt') && fs.existsSync(transcriptFile)) {
    // the file can vanish between the existsSync and the read (a cleaner or a second build):
    // never crash on that, just transcribe again
    try {
      transcript = JSON.parse(fs.readFileSync(transcriptFile, 'utf8'));
      if (!transcript || !Array.isArray(transcript.words)) transcript = null;
    } catch (e) {
      log(`transcript unreadable (${e.code || e.message}) -> transcribing again`);
      transcript = null;
    }
    if (transcript) log(`reusing transcript (${transcript.words.length} words)`);
  }
  if (srtSegments) {
    if (!srtSegments.length) throw new Error('the SRT has no cues');
    const info = await probeDuration(input);
    transcript = transcriptFromSegments(srtSegments, info.duration);
    fs.writeFileSync(transcriptFile, JSON.stringify(transcript, null, 2));
    log(`SRT: ${srtSegments.length} cues, no speech recognition, no model`);
  }
  if (!transcript) {
    const info = await probeDuration(input);
    log(`input ${info.duration.toFixed(2)}s video=${info.hasVideo} audio=${info.hasAudio}`);
    if (!info.hasAudio) throw new Error('input has no audio track');
    const audioFile = await extractAudio(input, path.join(projectDir, 'audio.mp3'));
    let sttFallback = false;
    try {
      transcript = await transcribeFile({audioFile, provider: sttProvider, model: sttModel, log});
    } catch (e) {
      if (sttProvider === 'local') throw e;
      log(`stt provider "${sttProvider}" failed (${e.message.slice(0, 120)}) -> falling back to local whisper`);
      sttFallback = true;
      transcript = await transcribeFile({audioFile, provider: 'local', log});
    }
    if (sttFallback) log('transcript came from the local fallback');
    const tmpTranscript = `${transcriptFile}.${process.pid}.tmp`;
    fs.writeFileSync(tmpTranscript, JSON.stringify(transcript, null, 2));
    fs.renameSync(tmpTranscript, transcriptFile);
    log(`transcript saved (${transcript.words.length} words, $${transcript.usage.cost.toFixed(4)})`);
  }

  const sourceHash = fileHash(input);
  const sourceInfo = await probeDuration(input);
  const audioBase = path.join(projectDir, 'audio');
  const audioFile = await extractAudio(input, audioBase);
  const audioName = path.join('projects', slug, path.basename(audioFile));
  fs.copyFileSync(audioFile, path.join(publicDir, path.basename(audioFile)));
  // remove a stale track from an earlier source so the composition can never pick the wrong one.
  // only files older than 10 minutes: a render started a moment ago may still be reading its own track.
  const now = Date.now();
  for (const f of fs.readdirSync(publicDir)) {
    if (!/^audio\.(mp3|m4a|wav)$/.test(f) || f === path.basename(audioFile)) continue;
    const target = path.join(publicDir, f);
    try {
      const ageMin = (now - fs.statSync(target).mtimeMs) / 60000;
      if (ageMin < 10) {
        log(`keeping ${f} (${ageMin.toFixed(1)} min old, possibly in use)`);
        continue;
      }
      fs.unlinkSync(target);
    } catch (e) {
      log(`could not inspect ${f}: ${e.code || e.message}`);
    }
  }
  const audioInfo = await probeDuration(audioFile);
  if (Math.abs(audioInfo.duration - sourceInfo.duration) > 0.2) {
    throw new Error(
      `audio duration ${audioInfo.duration.toFixed(2)}s does not match source ${sourceInfo.duration.toFixed(2)}s`,
    );
  }
  log(`audio from source: ${path.basename(audioFile)} ${audioInfo.duration.toFixed(2)}s`);

  let plan;
  if (srtSegments) {
    const rp = rulePlan({segments: srtSegments, duration: audioInfo.duration, strict: true});
    if (!rp) throw new Error('could not plan from the SRT');
    plan = {model: 'srt-rule-plan', plan: rp};
    fs.writeFileSync(planFile, JSON.stringify(plan, null, 2));
    log(`SRT plan: ${rp.scenes.length} scenes, one per cue`);
  } else if (has('heuristic')) {
    const hp = heuristicPlan(transcript.words, transcript.duration);
    plan = {model: 'heuristic-defaults', plan: hp};
    log(`using built-in heuristic plan (${hp.scenes.length} scenes)`);
  } else if (has('skip-plan') && fs.existsSync(planFile)) {
    plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
    log('reusing plan');
  } else {
    try {
      log(knownText ? 'on-screen text: the supplied script' : 'on-screen text: corrected from the transcript');
      const res = await makePlan({
        words: transcript.words,
        duration: transcript.duration,
        model: planModel,
        knownText,
        polish: !has('no-polish'),
      });
      plan = {model: res.model, plan: res.plan, usage: res.usage};
      fs.writeFileSync(planFile, JSON.stringify(plan, null, 2));
      log(`plan saved (${res.mode})`);
    } catch (e) {
      // no key, no credit, a 429, or every model down: never fail the build. The rule
      // planner cuts the speaker's own text into beats and rotates the scene types, so the
      // video still comes out varied without any model at all.
      log(`smart plan failed (${String(e.message).slice(0, 160)}) -> rule planner`);
      const title = String(knownText || '')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)[0] || '';
      const rp = rulePlan({
        segments: transcript.segments,
        words: transcript.words,
        duration: transcript.duration,
        knownText,
        title,
      });
      if (rp) {
        plan = {model: 'rule-plan', plan: rp};
        log(`rule plan: ${rp.scenes.length} scenes (${rp.scenes.map((s) => s.type).join(' / ')})`);
      } else {
        log('rule planner had no text -> heuristic plan with library drawings');
        const hp = heuristicPlan(transcript.words, transcript.duration);
        plan = {model: 'heuristic-fallback', plan: hp};
      }
      fs.writeFileSync(planFile, JSON.stringify(plan, null, 2));
    }
  }

  // a supplied script also drives the word-by-word caption: same span, his own words
  const screenWords = knownText ? alignWords(transcript.words, knownText) : transcript.words;
  if (knownText) log(`caption words from the script: ${screenWords.length}`);

  const props = {
    audio: audioName,
    duration: audioInfo.duration,
    words: screenWords,
    plan: plan.plan,
    scenes: plan.plan?.scenes,
    meta: {
      source: path.basename(input),
      sourceHash,
      sourceDuration: +sourceInfo.duration.toFixed(3),
      audioDuration: +audioInfo.duration.toFixed(3),
      audioFingerprint: await audioFingerprint(audioFile),
      sttModel: transcript.model,
      planModel: plan.model,
      theme: 'yellow',
      app: 'أصفر',
      knownText: Boolean(knownText),
      polished: plan.polished ?? null,
    },
  };
  fs.writeFileSync(propsFile, JSON.stringify(props, null, 2));
  fs.writeFileSync(path.join(publicDir, 'props.json'), JSON.stringify(props, null, 2));
  log(`props -> ${propsFile}`);

  if (has('no-render')) return;
  ensureDir(path.dirname(outFile));
  const silent = outFile.replace(/\.mp4$/, '.video.mp4');
  // round up: the picture must cover the whole audio, never the other way round
  const frames = Math.max(1, Math.ceil(props.duration * FPS));
  const chunkFrames = Math.max(6, Number(flag('chunk-frames', 40)) || 40);
  log(`rendering ${frames} frames in chunks of ${chunkFrames} -> ${silent}`);
  // small boxes run out of memory on one long render; each chunk gets a fresh browser
  await renderChunked({
    propsFile,
    silentOut: silent,
    frames,
    chunkFrames,
    tmpDir: path.join(projectDir, '.chunks'),
    log,
  });
  const joined = await probeDuration(silent);
  if (Math.abs(joined.duration - props.duration) > 0.1) {
    log(`WARNING joined video is ${joined.duration.toFixed(2)}s, expected ${props.duration.toFixed(2)}s`);
  } else {
    log(`joined video ${joined.duration.toFixed(2)}s (${frames} frames at ${FPS}fps)`);
  }
  const outSize = String(flag('out-size', '1080x1920'));
  const [outW, outH] = outSize.split('x').map((n) => parseInt(n, 10));
  const muxed = outFile.replace(/\.mp4$/, '.muxed.mp4');
  log('muxing the original audio track (no re-encode)');
  // no -shortest: it drops the last audio frame whenever the picture is a hair shorter,
  // and the whole point is that the sound comes out exactly as it went in
  await runNode('ffmpeg', [
    '-y', '-i', silent, '-i', audioFile,
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'copy', muxed,
  ]);
  if (outW && outH && (outW !== 1080 || outH !== 1920)) {
    log(`exporting ${outW}x${outH} H.264 + AAC (the sound is copied, never re-encoded)`);
    await runNode('ffmpeg', [
      '-y', '-i', muxed,
      '-vf', `scale=${outW}:${outH}:flags=lanczos`,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
      '-c:a', 'copy', '-movflags', '+faststart', outFile,
    ]);
    fs.unlinkSync(muxed);
  } else {
    fs.renameSync(muxed, outFile);
  }
  const outFp = await audioFingerprint(outFile);
  const srcFp = props.meta.audioFingerprint;
  log(outFp === srcFp ? `audio OK: identical to the source track (${outFp})` : `WARNING audio fingerprint differs: ${srcFp} vs ${outFp}`);
  log(`done: ${outFile}`);
};

main().catch((e) => {
  console.error(`[montage] FAILED: ${e.message}`);
  process.exit(1);
});
