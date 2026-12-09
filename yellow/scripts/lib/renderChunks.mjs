import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {ensureDir} from './audio.mjs';

const run = (cmd, argv) =>
  new Promise((resolve, reject) => {
    const p = spawn(cmd, argv, {stdio: ['ignore', 'inherit', 'inherit']});
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`))));
  });

/** Render a composition in small frame ranges, then join the parts without re-encoding.
 *  A 2 vCPU / 2 GB box crashes Chrome on a long render (seen at ~50 frames), so every
 *  chunk gets its own browser, and a chunk that still fails is split in half and retried
 *  until it fits. The audio is muxed once at the end, never per chunk. */
export const renderChunked = async ({
  entry = 'src/index.ts',
  composition = 'MainVideo',
  propsFile,
  silentOut,
  frames,
  chunkFrames = 40,
  tmpDir,
  log = () => {},
  attempts = 2,
  maxSplitDepth = 5,
  resume = true,
}) => {
  const cores = os.cpus().length || 1;
  const concurrency =
    Number(process.env.RENDER_CONCURRENCY) || (os.totalmem() / 1e9 >= 4 ? Math.min(cores, 4) : 1);
  const dir = ensureDir(path.resolve(tmpDir));
  const props = path.resolve(propsFile);
  // a build can be killed by a box restart: parts already rendered for the same props are kept
  const stampFile = path.join(dir, 'props.md5');
  const stamp = crypto.createHash('md5').update(fs.readFileSync(props)).digest('hex');
  const stale = !resume || (fs.existsSync(stampFile) && fs.readFileSync(stampFile, 'utf8').trim() !== stamp);
  if (stale) {
    for (const f of fs.readdirSync(dir)) {
      if (/^part-\d+-\d+(\.tmp)?\.mp4$/.test(f)) fs.unlinkSync(path.join(dir, f));
    }
  }
  fs.writeFileSync(stampFile, stamp);

  const renderRange = async (start, end, depth) => {
    const part = path.join(dir, `part-${String(start).padStart(5, '0')}-${String(end).padStart(5, '0')}.mp4`);
    if (resume && fs.existsSync(part) && fs.statSync(part).size > 0) {
      log(`reusing frames ${start}-${end} (already rendered)`);
      return [part];
    }
    // render into a temp name: a killed build must never leave a half-written part behind
    const tmpPart = part.replace(/\.mp4$/, '.tmp.mp4');
    let lastErr;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        log(`render frames ${start}-${end} (${end - start + 1} frames, attempt ${attempt})`);
        await run('npx', [
          'remotion',
          'render',
          entry,
          composition,
          tmpPart,
          `--props=${props}`,
          `--frames=${start}-${end}`,
          '--codec=h264',
          '--crf=18',
          `--concurrency=${concurrency}`,
          '--muted',
        ]);
        if (!fs.existsSync(tmpPart) || fs.statSync(tmpPart).size === 0) throw new Error('no output file');
        fs.renameSync(tmpPart, part);
        return [part];
      } catch (e) {
        lastErr = e;
        log(`chunk ${start}-${end} failed: ${e.message}`);
        try {
          if (fs.existsSync(tmpPart)) fs.unlinkSync(tmpPart);
        } catch {}
      }
    }
    // still failing: the box cannot hold this many frames, split and try again
    if (end > start && depth < maxSplitDepth) {
      const mid = Math.floor((start + end) / 2);
      log(`splitting ${start}-${end} into ${start}-${mid} and ${mid + 1}-${end}`);
      const a = await renderRange(start, mid, depth + 1);
      const b = await renderRange(mid + 1, end, depth + 1);
      return [...a, ...b];
    }
    throw lastErr || new Error(`chunk ${start}-${end} failed`);
  };

  const parts = [];
  const size = Math.max(1, Math.min(chunkFrames, frames));
  for (let start = 0; start < frames; start += size) {
    const end = Math.min(start + size - 1, frames - 1);
    parts.push(...(await renderRange(start, end, 0)));
  }

  const listFile = path.join(dir, 'parts.txt');
  fs.writeFileSync(listFile, parts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n') + '\n');
  log(`joining ${parts.length} parts -> ${silentOut}`);
  await run('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', path.resolve(silentOut)]);
  return parts;
};
