import fs from 'node:fs';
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
 *  A small box crashes Chrome on a long render, so every chunk gets its own browser, and a
 *  chunk that still fails is split in half and retried until it fits. The audio is muxed
 *  once at the end, never per chunk. */
export const renderChunked = async ({
  entry = 'src/index.ts',
  composition = 'MainVideo',
  propsFile,
  silentOut,
  frames,
  chunkFrames = 0, // 0 = choose automatically (about 8 chunks per video) to avoid re-bundling per chunk
  tmpDir,
  log = () => {},
  attempts = 2,
  maxSplitDepth = 5,
}) => {
  const cores = os.cpus().length || 1;
  const concurrency =
    Number(process.env.RENDER_CONCURRENCY) || (os.totalmem() / 1e9 >= 4 ? Math.min(cores, 2) : 1);
  const dir = ensureDir(path.resolve(tmpDir));
  const props = path.resolve(propsFile);
  // Bundle once. Every `remotion render <entry>` re-runs webpack and launches a browser, which was
  // the bulk of the time (a 113 s video needed ~170 bundles). Render the chunks from this bundle.
  const bundleDir = path.join(dir, 'bundle');
  log('bundling once for all chunks');
  await run('npx', ['remotion', 'bundle', entry, `--out-dir=${bundleDir}`]);
  for (const f of fs.readdirSync(dir)) {
    if (/^part-\d+-\d+\.mp4$/.test(f)) fs.unlinkSync(path.join(dir, f));
  }

  const renderRange = async (start, end, depth) => {
    const part = path.join(dir, `part-${String(start).padStart(5, '0')}-${String(end).padStart(5, '0')}.mp4`);
    let lastErr;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        log(`render frames ${start}-${end} (${end - start + 1} frames, attempt ${attempt})`);
        await run('npx', [
          'remotion',
          'render',
          bundleDir,
          composition,
          part,
          `--props=${props}`,
          `--frames=${start}-${end}`,
          '--codec=h264',
          '--crf=18',
          `--concurrency=${concurrency}`,
          '--muted',
        ]);
        if (!fs.existsSync(part) || fs.statSync(part).size === 0) throw new Error('no output file');
        return [part];
      } catch (e) {
        lastErr = e;
        log(`chunk ${start}-${end} failed: ${e.message}`);
        try {
          if (fs.existsSync(part)) fs.unlinkSync(part);
        } catch {}
      }
    }
    // a single trailing frame the composition does not have must not kill the whole render
    if (end === start) {
      log(`dropping frame ${start}: the composition is shorter than the computed length`);
      return [];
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
  const auto = Math.ceil(frames / 8);
  const size = Math.max(1, Math.min(chunkFrames || auto, frames));
  log(`concurrency=${concurrency} chunk=${size} frames`);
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
