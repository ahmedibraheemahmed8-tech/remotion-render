import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {ensureDir, extractAudio, probeDuration, audioFingerprint, audioPcmFingerprint} from './lib/audio.mjs';
import {transcribeFile, DEFAULT_STT_MODEL, DEFAULT_STT_PROVIDER} from './transcribe.mjs';
import {makePlan, DEFAULT_PLAN_MODEL} from './plan.mjs';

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
const projectDir = path.resolve('projects', slug);
const publicDir = path.resolve('public/projects', slug);
const outFile = path.resolve(flag('out') || path.join('out', `${slug}.mp4`));
const log = (m) => console.error(`[montage] ${m}`);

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

  let transcript;
  if (has('skip-stt') && fs.existsSync(transcriptFile)) {
    transcript = JSON.parse(fs.readFileSync(transcriptFile, 'utf8'));
    log(`reusing transcript (${transcript.words.length} words)`);
  } else {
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
    fs.writeFileSync(transcriptFile, JSON.stringify(transcript, null, 2));
    log(`transcript saved (${transcript.words.length} words, $${transcript.usage.cost.toFixed(4)})`);
  }

  const sourceHash = fileHash(input);
  const sourceInfo = await probeDuration(input);
  const audioBase = path.join(projectDir, 'audio');
  const audioFile = await extractAudio(input, audioBase);
  const audioName = path.join('projects', slug, path.basename(audioFile));
  fs.copyFileSync(audioFile, path.join(publicDir, path.basename(audioFile)));
  // remove a stale track from an earlier source so the composition can never pick the wrong one
  for (const f of fs.readdirSync(publicDir)) {
    if (/^audio\.(mp3|m4a|wav)$/.test(f) && f !== path.basename(audioFile)) fs.unlinkSync(path.join(publicDir, f));
  }
  const audioInfo = await probeDuration(audioFile);
  if (Math.abs(audioInfo.duration - sourceInfo.duration) > 0.2) {
    throw new Error(
      `audio duration ${audioInfo.duration.toFixed(2)}s does not match source ${sourceInfo.duration.toFixed(2)}s`,
    );
  }
  log(`audio from source: ${path.basename(audioFile)} ${audioInfo.duration.toFixed(2)}s`);

  let plan;
  if (has('heuristic')) {
    plan = {model: 'heuristic-defaults', plan: null};
    log('using built-in heuristic plan');
  } else if (has('skip-plan') && fs.existsSync(planFile)) {
    plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
    log('reusing plan');
  } else {
    const res = await makePlan({words: transcript.words, duration: transcript.duration, model: planModel});
    plan = {model: res.model, plan: res.plan, usage: res.usage};
    fs.writeFileSync(planFile, JSON.stringify(plan, null, 2));
    log(`plan saved (${res.mode})`);
  }

  const props = {
    audio: audioName,
    duration: audioInfo.duration,
    words: transcript.words,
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
    },
  };
  fs.writeFileSync(propsFile, JSON.stringify(props, null, 2));
  fs.writeFileSync(path.join(publicDir, 'props.json'), JSON.stringify(props, null, 2));
  log(`props -> ${propsFile}`);

  if (has('no-render')) return;
  ensureDir(path.dirname(outFile));
  const silent = outFile.replace(/\.mp4$/, '.video.mp4');
  log(`rendering video -> ${silent}`);
  await runNode('npx', [
    'remotion', 'render', 'src/index.ts', 'MainVideo', silent,
    `--props=${propsFile}`, '--codec=h264', '--crf=18', '--concurrency=1', '--muted',
  ]);
  log('muxing the original audio track (no re-encode)');
  // No -shortest: the rendered video can end a frame before the audio does, and trimming the
  // audio there would silently cut the last few milliseconds of the original sound.
  await runNode('ffmpeg', [
    '-y', '-i', silent, '-i', audioFile,
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'copy', outFile,
  ]);
  const outFp = await audioFingerprint(outFile);
  const srcFp = props.meta.audioFingerprint;
  if (outFp === srcFp) {
    log(`audio OK: original audio stream copied unchanged (${outFp})`);
  } else {
    const [outInfo, outPcm, srcPcm] = [
      await probeDuration(outFile),
      await audioPcmFingerprint(outFile),
      await audioPcmFingerprint(audioFile),
    ];
    log(
      `WARNING audio stream bytes differ from the extracted track (${srcFp} vs ${outFp}); ` +
      `decoded audio ${outPcm === srcPcm ? 'is identical' : 'differs'}, ` +
      `duration ${outInfo.duration.toFixed(3)}s vs source ${audioInfo.duration.toFixed(3)}s`,
    );
  }
  log(`done: ${outFile}`);
};

main().catch((e) => {
  console.error(`[montage] FAILED: ${e.message}`);
  process.exit(1);
});
