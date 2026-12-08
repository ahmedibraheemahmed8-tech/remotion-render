import {execFile} from 'node:child_process';
import fs from 'node:fs';

export const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
export const FFPROBE = process.env.FFPROBE_PATH || 'ffprobe';

export const run = (cmd, args) =>
  new Promise((resolve, reject) => {
    execFile(cmd, args, {maxBuffer: 1024 * 1024 * 32}, (err, stdout, stderr) => {
      if (err) {
        err.message = `${cmd} failed: ${stderr?.slice(-800) || err.message}`;
        reject(err);
        return;
      }
      resolve({stdout, stderr});
    });
  });

export const probeDuration = async (file) => {
  const {stdout} = await run(FFPROBE, [
    '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file,
  ]);
  const info = JSON.parse(stdout);
  const dur = parseFloat(info?.format?.duration);
  const hasVideo = (info.streams || []).some((s) => s.codec_type === 'video');
  const hasAudio = (info.streams || []).some((s) => s.codec_type === 'audio');
  return {duration: dur, hasVideo, hasAudio, format: info?.format?.format_name};
};

/**
 * The composition audio: the source's own audio track, stream-copied when the
 * container allows it so the sound is bit-identical to the original.
 * Falls back to a lossless-ish mp3 transcode only when copy is impossible.
 */
export const extractAudio = async (input, outBase) => {
  const m4a = `${outBase}.m4a`;
  try {
    await run(FFMPEG, ['-y', '-i', input, '-vn', '-c:a', 'copy', '-movflags', '+faststart', m4a]);
    return m4a;
  } catch (e) {
    const mp3 = `${outBase}.mp3`;
    await run(FFMPEG, ['-y', '-i', input, '-vn', '-ac', '2', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '320k', mp3]);
    return mp3;
  }
};

/** md5 of the audio STREAM bytes, to prove the rendered file carries the original audio unchanged.
 *  Packet-level (stream copy) rather than decoded PCM: the same AAC packets decode to slightly
 *  different PCM when a container writes a different edit list, which made the old check cry wolf. */
export const audioFingerprint = async (file) => {
  const {stdout} = await run(FFMPEG, ['-v', 'error', '-i', file, '-map', '0:a:0', '-c', 'copy', '-f', 'md5', '-']);
  return stdout.trim().split('=').pop();
};

/** md5 of the decoded audio, for a human-meaningful "sounds the same" comparison. */
export const audioPcmFingerprint = async (file) => {
  const {stdout} = await run(FFMPEG, ['-v', 'error', '-i', file, '-map', '0:a:0', '-c:a', 'pcm_s16le', '-f', 'md5', '-']);
  return stdout.trim().split('=').pop();
};

/** Small mono mp3 for the speech-to-text API. */
export const extractSttAudio = async (input, out) => {
  await run(FFMPEG, ['-y', '-i', input, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'libmp3lame', '-b:a', '48k', out]);
  return out;
};

export const detectSilences = async (file, {noise = '-32dB', minDur = 0.3} = {}) => {
  const {stderr} = await run(FFMPEG, ['-i', file, '-af', `silencedetect=noise=${noise}:d=${minDur}`, '-f', 'null', '-']);
  const silences = [];
  let current = null;
  for (const line of stderr.split('\n')) {
    const s = line.match(/silence_start:\s*(-?[\d.]+)/);
    const e = line.match(/silence_end:\s*(-?[\d.]+)/);
    if (s) current = {start: parseFloat(s[1]), end: null};
    if (e && current) {
      current.end = parseFloat(e[1]);
      silences.push(current);
      current = null;
    }
  }
  return silences;
};

/** Cut points that keep every request under the provider's per-call limit. */
export const planChunks = (duration, silences, {maxSec = 35, minSec = 5} = {}) => {
  const mids = silences
    .filter((s) => typeof s.end === 'number' && s.end > s.start)
    .map((s) => (s.start + s.end) / 2)
    .filter((p) => p > 1 && p < duration - 1)
    .sort((a, b) => a - b);
  const chunks = [];
  let cursor = 0;
  let guard = 0;
  while (cursor < duration - 0.05 && guard++ < 500) {
    const limit = Math.min(duration, cursor + maxSec);
    let cut = limit;
    if (limit < duration) {
      const candidates = mids.filter((p) => p > cursor + minSec && p <= limit);
      if (candidates.length) cut = candidates[candidates.length - 1];
    }
    chunks.push({start: cursor, end: cut});
    cursor = cut;
  }
  return chunks.length ? chunks : [{start: 0, end: duration}];
};

export const cutAudio = async (file, start, end, out) => {
  await run(FFMPEG, [
    '-y', '-ss', String(start), '-t', String(Math.max(0.2, end - start)), '-i', file,
    '-ac', '1', '-ar', '16000', '-c:a', 'libmp3lame', '-b:a', '48k', out,
  ]);
  return out;
};

export const ensureDir = (dir) => {
  fs.mkdirSync(dir, {recursive: true});
  return dir;
};
