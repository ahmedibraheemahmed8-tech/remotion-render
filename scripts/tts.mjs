// Narration voice: free, no key, no terms to accept. edge-tts (Microsoft neural voices) first,
// gTTS as the fallback. Both write an mp3 the montage pipeline already knows how to read.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

export const VOICES = [
  {id: 'ar-EG-SalmaNeural', label: 'سلمى (مصرية)'},
  {id: 'ar-EG-ShakirNeural', label: 'شاكر (مصري)'},
  {id: 'ar-SA-ZariyahNeural', label: 'زارية (سعودية)'},
  {id: 'ar-SA-HamedNeural', label: 'حامد (سعودي)'},
];

export const DEFAULT_VOICE = process.env.TTS_VOICE || VOICES[0].id;
export const voiceExists = (v) => VOICES.some((x) => x.id === v);

const PYTHONS = ['/opt/whisper/bin/python3', 'python3'];

const run = (cmd, argv, timeoutMs = 120000) =>
  new Promise((resolve, reject) => {
    const p = spawn(cmd, argv, {stdio: ['ignore', 'pipe', 'pipe']});
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      try {
        p.kill('SIGKILL');
      } catch {}
    }, timeoutMs);
    p.stdout.on('data', (d) => (out += d.toString()));
    p.stderr.on('data', (d) => (err += d.toString()));
    p.on('error', (e) => {
      clearTimeout(timer);
      reject(new Error(`${cmd}: ${e.message}`));
    });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve({out, err});
      else reject(new Error(`${path.basename(cmd)} exit ${code}: ${(err || out).slice(-400)}`));
    });
  });

const usable = (file) => fs.existsSync(file) && fs.statSync(file).size > 2000;

/**
 * Read `text` out loud into `outFile` (mp3). Returns {file, voice, engine}.
 * Throws only when every engine failed, with each engine's reason in the message.
 */
export const synthesize = async ({text, outFile, voice = DEFAULT_VOICE, timeoutMs = 180000}) => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length < 2) throw new Error('مفيش كلام يتقرا');
  fs.mkdirSync(path.dirname(outFile), {recursive: true});
  const tries = [];

  for (const py of PYTHONS) {
    try {
      await run(
        py,
        ['-m', 'edge_tts', '--voice', voice, '--rate=+0%', '--text', clean, '--write-media', outFile],
        timeoutMs,
      );
      if (usable(outFile)) return {file: outFile, voice, engine: 'edge-tts'};
      tries.push(`${py}: edge_tts wrote ${fs.existsSync(outFile) ? fs.statSync(outFile).size : 0} bytes`);
    } catch (e) {
      tries.push(`${py}: ${e.message}`);
    }
  }

  for (const py of PYTHONS) {
    try {
      await run(py, ['-m', 'gtts.cli', clean, '--lang', 'ar', '--output', outFile], timeoutMs);
      if (usable(outFile)) return {file: outFile, voice: 'gtts', engine: 'gtts'};
      tries.push(`${py}: gtts wrote ${fs.existsSync(outFile) ? fs.statSync(outFile).size : 0} bytes`);
    } catch (e) {
      tries.push(`${py}: gtts ${e.message}`);
    }
  }

  throw new Error(`الصوت مش راضي يتعمل: ${tries.slice(-3).join(' | ')}`);
};

/** Rough spoken length of an Arabic script, to keep the video a sane size. */
export const spokenSeconds = (text) => {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.round((words / 145) * 60); // ~145 words per minute for clear narration
};
