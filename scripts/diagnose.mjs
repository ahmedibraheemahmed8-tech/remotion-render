#!/usr/bin/env node
/**
 * Print every number that decides the output length, so a short render can be
 * traced to the exact stage. Usage:
 *   node scripts/diagnose.mjs --slug warraq [--out out/warraq4/final.mp4]
 *   node scripts/diagnose.mjs --input /path/clip.mp4 --props projects/x/props.json --out out.mp4
 */
import fs from 'node:fs';
import path from 'node:path';
import {probeDuration} from './lib/audio.mjs';

const argv = process.argv.slice(2);
const flag = (name, def = '') => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : def;
};

const slug = flag('slug');
const projectDir = slug ? path.resolve('projects', slug) : '';
const propsFile = flag('props', projectDir ? path.join(projectDir, 'props.json') : '');
const input = flag('input');
const out = flag('out');

const rows = [];
const row = (k, v) => rows.push([k, v]);

if (!propsFile || !fs.existsSync(propsFile)) {
  console.error(`props not found: ${propsFile || '(missing)'}`);
  process.exit(1);
}
const props = JSON.parse(fs.readFileSync(propsFile, 'utf8'));
const FPS = 60;

row('props.duration (s)', props.duration);
row('props.meta.audioDuration', props.meta?.audioDuration ?? '-');
row('props.meta.sourceDuration', props.meta?.sourceDuration ?? '-');
row('props.meta.planModel', props.meta?.planModel ?? '-');
row('words', (props.words || []).length);

const audioRel = props.audio;
const audioPath = audioRel
  ? [path.resolve(audioRel), path.resolve('public', audioRel), path.join(projectDir, path.basename(audioRel))].find(
      (p) => fs.existsSync(p),
    )
  : '';
if (audioPath) row('audio file duration (s)', (await probeDuration(audioPath)).duration);
else row('audio file', 'not found (looked at props.audio / public/ / project dir)');

const scenes = props.scenes || props.plan?.scenes || [];
row('scenes', scenes.length);
let prevEnd = 0;
let gaps = 0;
for (const s of scenes) {
  if (typeof s.start === 'number' && s.start > prevEnd + 0.05) gaps++;
  if (typeof s.end === 'number') prevEnd = Math.max(prevEnd, s.end);
}
row('last scene end (s)', scenes.length ? prevEnd : '-');
row('uncovered gaps between scenes', gaps);
const expected = Math.round((props.duration || 0) * FPS);
row('frames the composition should render', expected);

if (input && fs.existsSync(input)) row('input file duration (s)', (await probeDuration(input)).duration);
if (out && fs.existsSync(out)) {
  const o = await probeDuration(out);
  row('output file duration (s)', o.duration);
  row('output vs props.duration (s)', (o.duration - (props.duration || 0)).toFixed(3));
}

const width = Math.max(...rows.map(([k]) => k.length));
for (const [k, v] of rows) console.log(`${k.padEnd(width)}  ${v}`);
