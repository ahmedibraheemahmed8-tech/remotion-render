import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import {run, ensureDir} from './audio.mjs';

/** Offline transcription with faster-whisper (free, word-level timestamps). */
export const transcribeLocal = async ({audioFile, model = process.env.WHISPER_MODEL || 'medium', language = 'ar', log = () => {}}) => {
  const dir = ensureDir(path.join(os.tmpdir(), `whisper-${Date.now()}`));
  const out = path.join(dir, 'transcript.json');
  const script = path.resolve('scripts/lib/whisper_transcribe.py');
  log(`local whisper (${model}) on ${path.basename(audioFile)}`);
  await run('python3', [script, audioFile, out, model, language]);
  const res = JSON.parse(fs.readFileSync(out, 'utf8'));
  return {...res, usage: {cost: 0, seconds: res.duration}};
};
