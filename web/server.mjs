// Web UI for the montage tool: upload a video, run the pipeline, watch progress, get the mp4.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.env.PORT || 7860;
// 'upload' = the three montage tools (green/yellow/poetry). 'chat' = the conversation front-end,
// which runs the very same pipeline behind a chat: type a request, get an mp4.
const MODE = process.env.APP_MODE || 'upload';
// A phone upload is capped so one huge clip cannot fill the codespace disk.
const MAX_UPLOAD = Number(process.env.MAX_UPLOAD_BYTES || 300 * 1024 * 1024);
// One render at a time across every tool on the box: the chat refuses to start while another
// instance is rendering, because two Chromium renders on two cores fight each other.
const LOCK_FILE = process.env.RENDER_LOCK || path.join(ROOT, '.render.lock');
const lockStatus = () => {
  try {
    const held = JSON.parse(fs.readFileSync(LOCK_FILE, 'utf8'));
    if (!held || Date.now() - held.at > 30 * 60 * 1000) return {busy: false};
    let alive = false;
    try {
      process.kill(held.pid, 0);
      alive = true;
    } catch (e) {
      alive = false;
    }
    return alive && held.pid !== process.pid ? {busy: true, ...held} : {busy: false};
  } catch (e) {
    return {busy: false};
  }
};
const takeLock = (slug) => {
  try {
    fs.writeFileSync(LOCK_FILE, JSON.stringify({pid: process.pid, slug, port: PORT, at: Date.now()}));
  } catch (e) {}
};
const dropLock = () => {
  try {
    const held = JSON.parse(fs.readFileSync(LOCK_FILE, 'utf8'));
    if (held && held.pid === process.pid) fs.unlinkSync(LOCK_FILE);
  } catch (e) {}
};
// The chat modules are imported only by the chat instance: the montage tools run from copies of
// this file that do not carry them, so the import stays lazy.
let chatMods = null;
const getChat = async () => {
  if (!chatMods) {
    chatMods = {page: await import('./chat-page.mjs'), core: await import('./chat-core.mjs')};
  }
  return chatMods;
};
const readJson = (req, limit = 512 * 1024) =>
  new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (c) => {
      body += c.toString();
      if (body.length > limit) {
        req.destroy();
        reject(new Error('too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
// A third instance of the same engine (poetry) runs from this same file: the title, the
// subtitle and the extra build flags come from the environment, so nothing forks.
const APP_TITLE = process.env.APP_TITLE || 'أداة المونتاج';
const APP_SUB = process.env.APP_SUB || 'ارفع فيديو، والأداة تسحب الصوت، تفرّغه بكلماته وتوقيتاته، تبني المشاهد، وتطلعلك فيديو بنفس الستايل.';
const BUILD_FLAGS = (process.env.BUILD_FLAGS || '').trim().split(/\s+/).filter(Boolean);
// Behind the proxy an instance lives under a prefix (/poetry), so the key cookie and the
// post-cookie redirect have to stay inside that prefix instead of jumping to the root.
const APP_BASE = (process.env.APP_BASE || '').replace(/\/$/, '');
// Which look this instance wears: emerald (أخضر), amber (أصفر) or poetry (شعر).
const THEME = process.env.THEME || 'emerald';
const UPLOADS = path.join(ROOT, 'projects', 'uploads');
fs.mkdirSync(UPLOADS, {recursive: true});
// Direct-download shelf: a file dropped in this folder is served at /files/<name>?k=... as-is,
// so a phone can download the original quality instead of a compressed chat copy.
const FILES = process.env.FILES_DIR || path.join(ROOT, 'files');
fs.mkdirSync(FILES, {recursive: true});
// The shelf is read from other origins too (a production page fetches a file and builds a File
// from the bytes), so every /files answer is open CORS: no cookies, no credentials, key in the URL.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Range, Content-Type, If-Range, Accept, Cache-Control',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Content-Disposition, Accept-Ranges',
  'Access-Control-Max-Age': '86400',
};
const MIME = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.zip': 'application/zip',
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

let state = {phase: 'idle', slug: null, log: [], progress: 0, startedAt: null, endedAt: null, outFile: null};

// Turn the pipeline's own log lines into a 0-100 progress figure.
const updateProgress = () => {
  if (state.phase === 'done') { state.progress = 100; return; }
  if (state.phase !== 'running') { state.progress = 0; return; }
  let pct = 4;
  for (let i = state.log.length - 1; i >= 0 && i > state.log.length - 60; i--) {
    const line = state.log[i];
    const render = line.match(/Rendered (\d+)\/(\d+)/);
    if (render) {
      const done = Number(render[1]) / Math.max(1, Number(render[2]));
      pct = Math.max(pct, 15 + done * 80);
      break;
    }
    const bundle = line.match(/Bundling (\d+)%/);
    if (bundle) { pct = Math.max(pct, 5 + Number(bundle[1]) * 0.1); break; }
    if (/transcript saved|props ->/.test(line)) pct = Math.max(pct, 12);
    if (/rendering video ->/.test(line)) pct = Math.max(pct, 15);
    if (/muxing the original audio/.test(line)) pct = Math.max(pct, 97);
  }
  state.progress = Math.min(99, Math.round(pct));
};

// Optional shared key in the link (?k=...): sets a long-lived cookie so the clean URL keeps
// working on the owner's phone, and keeps a stranger who finds the port from using the box.
const KEY = process.env.MONTAGE_KEY || '';
const COOKIE = 'montage_key';

const hasKey = (req, url) => {
  if (!KEY) return true;
  if (url.searchParams.get('k') === KEY) return true;
  return (req.headers.cookie || '').split(';').some((c) => c.trim() === `${COOKIE}=${KEY}`);
};

const locked = (res) => send(res, 401, 'text/html; charset=utf-8',
  '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<body style="background:#0b1220;color:#e8eefc;font-family:system-ui;padding:40px;text-align:center">' +
  '<h2>اللينك ناقص</h2><p style="color:#9db0d0">افتح اللينك كامل بالكود اللي اتبعتلك.</p></body></html>');

const THEME_CSS = `
/* ================= one server, three looks ================= */
.wrap{display:flex;flex-direction:column}
.head{order:1}#maincard{order:2}#outcard{order:3}#logcard{order:4}.sticky{order:5}

/* ---------- أخضر: emerald ---------- */
html[data-theme=emerald]{--bg:#04160f;--card:#0a2419;--line:#1b5138;--gold:#34e29b;--txt:#eafff4;--dim:#8fbfa8;--ok:#34e29b;--bad:#ff9a9a;--glow:rgba(52,226,155,.35);
  background:radial-gradient(120% 80% at 80% -10%,#0a2f20 0%,#04160f 55%,#03110c 100%)}
html[data-theme=emerald] .aura{opacity:.7;background:radial-gradient(40% 30% at 75% 8%,rgba(52,226,155,.22),transparent 70%),radial-gradient(35% 30% at 20% 85%,rgba(20,140,96,.22),transparent 70%)}
html[data-theme=emerald] .wrap{max-width:760px}
html[data-theme=emerald] h1{font-family:Cairo,system-ui;font-size:26px;letter-spacing:-.2px}
html[data-theme=emerald] .card{border-radius:26px;border:1px solid #1b5138;background:linear-gradient(180deg,#0c2a1d,#081f15);box-shadow:0 18px 40px -26px #000}
html[data-theme=emerald] .badge{background:#0e3524;color:#8affc9;border-radius:999px}
html[data-theme=emerald] .step{background:#0b2a1c;border:1px solid #1b5138;border-radius:999px}
html[data-theme=emerald] .step.on{background:#123f2b;border-color:#2f7f58;color:#d8ffe9}
html[data-theme=emerald] .step.on b{background:#34e29b;color:#03160e}
html[data-theme=emerald] .drop{border:1.5px solid #1b5138;border-radius:20px;background:#0a2519}
html[data-theme=emerald] .drop:hover{border-color:#34e29b;background:#0c2e1f}
html[data-theme=emerald] .drop-ico{color:#34e29b}
html[data-theme=emerald] button#go{background:linear-gradient(180deg,#3ef0a6,#17b578);color:#04170f;border-radius:18px;font-weight:800;box-shadow:0 14px 30px -18px #34e29b}
html[data-theme=emerald] .bar i{background:linear-gradient(90deg,#34e29b,#8affc9)}
html[data-theme=emerald] .sticky{background:#071c13;border-top:1px solid #1b5138}
html[data-theme=emerald] .btn{background:#34e29b;color:#04170f;border-radius:14px}
html[data-theme=emerald] .btn.ghost{background:transparent;color:#8affc9;border:1px solid #1b5138}

/* ---------- أصفر: warm amber ---------- */
html[data-theme=amber]{--bg:#171006;--card:#221806;--line:#4b3614;--gold:#ffc23d;--txt:#fff5e1;--dim:#c8a86f;--ok:#ffc23d;--bad:#ff9a8b;--glow:rgba(255,194,61,.35);
  background:linear-gradient(180deg,#1d1407,#120c04)}
html[data-theme=amber] .aura{opacity:.8;background:radial-gradient(45% 35% at 50% -5%,rgba(255,194,61,.20),transparent 70%)}
html[data-theme=amber] .wrap{max-width:700px}
html[data-theme=amber] .head{text-align:center;order:1}
html[data-theme=amber] #outcard{order:2}html[data-theme=amber] #maincard{order:3}html[data-theme=amber] #logcard{order:4}
html[data-theme=amber] h1{font-family:'IBM Plex Sans Arabic',system-ui;font-size:22px;letter-spacing:.4px}
html[data-theme=amber] .head:after{content:'';display:block;width:64px;height:2px;margin:14px auto 0;background:linear-gradient(90deg,transparent,#ffc23d,transparent)}
html[data-theme=amber] .card{border-radius:10px;border:1px solid #4b3614;border-left:4px solid #ffc23d;background:#221806;box-shadow:none}
html[data-theme=amber] .badge{background:transparent;border:1px solid #4b3614;color:#ffc23d;border-radius:6px;letter-spacing:.5px}
html[data-theme=amber] .steps{justify-content:space-between}
html[data-theme=amber] .step{background:transparent;border:0;padding:0;flex-direction:column;gap:5px;font-size:11px;color:#c8a86f}
html[data-theme=amber] .step b{width:26px;height:26px;background:transparent;border:1.5px solid #4b3614;color:#c8a86f}
html[data-theme=amber] .step.on{color:#fff5e1}
html[data-theme=amber] .step.on b{border-color:#ffc23d;background:#ffc23d;color:#1b1206}
html[data-theme=amber] .drop{border:1px solid #4b3614;border-radius:10px;background:#1b1305}
html[data-theme=amber] .drop:hover{border-color:#ffc23d;background:#241a07}
html[data-theme=amber] button#go{background:#ffc23d;color:#1b1206;border-radius:8px;font-weight:800;letter-spacing:.3px}
html[data-theme=amber] .bar i{background:#ffc23d}
html[data-theme=amber] .sticky{background:#1b1305;border-top:1px solid #4b3614}
html[data-theme=amber] .btn{background:#ffc23d;color:#1b1206;border-radius:8px}
html[data-theme=amber] .btn.ghost{background:transparent;color:#ffc23d;border:1px solid #4b3614}

/* ---------- شعر: midnight and gold, Amiri ---------- */
@font-face{font-family:'AmiriQ';src:url('/fonts/AmiriQuran-arabic.woff2') format('woff2');font-display:swap}
html[data-theme=poetry]{--bg:#05070f;--card:#080d1c;--line:#1d2745;--gold:#d9b96a;--txt:#e9ecf5;--dim:#95a1c0;--ok:#d9b96a;--bad:#e2837a;--glow:rgba(217,185,106,.25);
  background:radial-gradient(120% 90% at 50% -20%,#0d1530 0%,#05070f 60%,#03050b 100%)}
html[data-theme=poetry] .aura{opacity:.6;background:radial-gradient(30% 22% at 50% 6%,rgba(217,185,106,.12),transparent 70%)}
html[data-theme=poetry] .wrap{max-width:640px}
html[data-theme=poetry] .head{text-align:center;padding:10px 0 4px}
html[data-theme=poetry] h1{font-family:'AmiriQ',serif;font-size:31px;font-weight:400;letter-spacing:.6px;color:#f3e6c4}
html[data-theme=poetry] .head:after{content:'';display:block;width:120px;height:1px;margin:16px auto 0;background:linear-gradient(90deg,transparent,#d9b96a,transparent)}
html[data-theme=poetry] .card{border-radius:4px;border:1px solid #1d2745;background:rgba(9,14,28,.85);box-shadow:none;padding:20px 18px}
html[data-theme=poetry] .badge{background:transparent;border:1px solid #2a3557;color:#d9b96a;border-radius:2px;letter-spacing:1px;font-size:12px}
html[data-theme=poetry] .steps{flex-direction:column;align-items:flex-start;gap:6px}
html[data-theme=poetry] .step{background:transparent;border:0;padding:2px 0;font-size:12.5px;color:#7f8bab}
html[data-theme=poetry] .step b{width:auto;height:auto;background:transparent;color:#3d4869;font-size:11px}
html[data-theme=poetry] .step.on{color:#e9ecf5}
html[data-theme=poetry] .step.on b{color:#d9b96a;background:transparent;box-shadow:none}
html[data-theme=poetry] .drop{border:1px dashed #2a3557;border-radius:3px;background:transparent}
html[data-theme=poetry] .drop:hover{border-color:#d9b96a;background:rgba(217,185,106,.04)}
html[data-theme=poetry] .drop-ico{color:#d9b96a;font-size:18px}
html[data-theme=poetry] button#go{background:transparent;border:1px solid #d9b96a;color:#f3e6c4;border-radius:2px;font-family:'AmiriQ',serif;font-size:17px;letter-spacing:.5px}
html[data-theme=poetry] button#go:hover{background:rgba(217,185,106,.10)}
html[data-theme=poetry] .bar i{background:linear-gradient(90deg,#8a6f33,#d9b96a)}
html[data-theme=poetry] .sticky{background:#070b18;border-top:1px solid #1d2745}
html[data-theme=poetry] .btn{background:transparent;border:1px solid #d9b96a;color:#f3e6c4;border-radius:2px}
html[data-theme=poetry] .btn.ghost{background:transparent;border:1px solid #1d2745;color:#95a1c0}
`;

const html = () => `<!doctype html><html lang="ar" dir="rtl" data-theme="${THEME}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0b1220"><title>${APP_TITLE}</title>
<style>
:root{--bg:#0b1220;--card:#121a2b;--line:#22314d;--gold:#f4d58d;--txt:#e8eefc;--dim:#9db0d0;--ok:#59d49a;--bad:#ff8b8b;--glow:rgba(244,213,141,.35)}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{min-height:100%}
body{margin:0;background:var(--bg);color:var(--txt);font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;padding:22px 16px calc(96px + env(safe-area-inset-bottom));display:flex;justify-content:center;overflow-x:hidden}
.aura{position:fixed;inset:-20%;z-index:-1;pointer-events:none;opacity:.55;
  background:
    radial-gradient(38% 30% at 78% 12%,rgba(244,213,141,.20),transparent 70%),
    radial-gradient(34% 28% at 18% 78%,rgba(88,140,255,.18),transparent 70%),
    radial-gradient(30% 26% at 50% 50%,rgba(89,212,154,.10),transparent 70%);
  animation:drift 26s ease-in-out infinite alternate}
@keyframes drift{from{transform:translate3d(-2%,-1%,0) scale(1)}to{transform:translate3d(3%,2%,0) scale(1.08)}}
.wrap{width:100%;max-width:760px}
.head{animation:rise .5s ease both}
h1{font-size:23px;margin:0 0 6px}
p.sub{color:var(--dim);margin:0 0 18px;line-height:1.7;font-size:15px}
.card{background:linear-gradient(180deg,#131c2e,#111927);border:1px solid var(--line);border-radius:20px;padding:18px;margin-bottom:16px;box-shadow:0 10px 30px -18px #000;animation:rise .5s ease both}
.card.outcard{animation:rise .45s cubic-bezier(.2,.9,.25,1) both}
@keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.steps{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 16px}
@media (max-width:420px){.step{padding:7px 9px;font-size:12px}}
.step{flex:0 1 auto;display:flex;align-items:center;gap:6px;padding:8px 11px;border-radius:999px;border:1px solid var(--line);background:#0e1626;color:var(--dim);font-size:12.5px;white-space:nowrap;transition:all .35s ease}
.step b{width:17px;height:17px;border-radius:50%;display:grid;place-items:center;font-size:10px;background:#1b2740;color:var(--dim);transition:all .35s ease}
.step.on{color:var(--txt);border-color:#3a5378;background:#16213a}
.step.on b{background:var(--gold);color:#101826}
.step.cur{border-color:var(--gold);box-shadow:0 0 0 3px rgba(244,213,141,.12);animation:pulse 1.8s ease-in-out infinite}
.step.cur b{box-shadow:0 0 10px var(--glow)}
@keyframes pulse{0%,100%{box-shadow:0 0 0 3px rgba(244,213,141,.10)}50%{box-shadow:0 0 0 6px rgba(244,213,141,.05)}}
.badge{display:inline-block;padding:7px 15px;border-radius:999px;background:#1d2a44;color:var(--gold);font-size:14px;margin-bottom:14px;transition:all .3s ease}
.badge.live{animation:breathe 2.2s ease-in-out infinite}
@keyframes breathe{0%,100%{background:#1d2a44}50%{background:#26375a}}
.drop{display:flex;flex-direction:column;align-items:center;gap:6px;padding:26px 16px;border:1.5px dashed var(--line);border-radius:16px;background:#0e1626;cursor:pointer;text-align:center;transition:all .25s ease}
.drop:hover{border-color:#3a5378;background:#101c31}
.drop.over{border-color:var(--gold);background:#16213a;box-shadow:0 0 0 4px rgba(244,213,141,.10);transform:scale(1.01)}
.drop input{display:none}
.drop-ico{font-size:22px;color:var(--gold);transition:transform .25s ease}
.drop:hover .drop-ico{transform:translateY(-2px)}
.drop-t{font-size:15px;font-weight:600}
.drop-s{font-size:12.5px;color:var(--dim)}
.drop.has .drop-t{color:var(--ok)}
button,.btn{margin-top:16px;width:100%;min-height:54px;background:linear-gradient(180deg,#ffe9b8,#f4d58d);color:#101826;border:0;border-radius:14px;padding:15px 22px;font-size:17px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;text-decoration:none;font-family:inherit;transition:transform .14s ease,box-shadow .24s ease,filter .2s ease;box-shadow:0 8px 22px -14px var(--gold)}
button:hover,.btn:hover{transform:translateY(-1px);box-shadow:0 12px 26px -14px var(--gold);filter:brightness(1.03)}
button:active,.btn:active{transform:scale(.975);box-shadow:0 4px 12px -10px var(--gold)}
button:focus-visible,.btn:focus-visible,a:focus-visible{outline:2px solid var(--gold);outline-offset:3px}
button:disabled{opacity:.45;cursor:default;transform:none;box-shadow:none;filter:grayscale(.2)}
.bar{position:relative;height:16px;border-radius:999px;background:#0a1120;border:1px solid var(--line);overflow:hidden;margin-top:20px}
.bar>i{display:block;height:100%;width:0%;border-radius:999px;background:linear-gradient(90deg,#e8b96a,#f4d58d,#fff1cf);transition:width .7s cubic-bezier(.25,.9,.3,1);position:relative}
.bar>i::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);transform:translateX(-100%);animation:sheen 1.6s linear infinite}
.bar.idle>i::after{animation:none;opacity:0}
@keyframes sheen{to{transform:translateX(100%)}}
.pct{margin-top:10px;font-size:14px;color:var(--dim);display:flex;justify-content:space-between;gap:12px}
#pnum{font-variant-numeric:tabular-nums;font-weight:700;color:var(--txt);transition:color .3s ease}
.hint{color:var(--dim);font-size:13px;margin-top:12px;line-height:1.6}
.err{color:var(--bad)}
details{margin-top:0}
summary{cursor:pointer;color:var(--dim);font-size:14px;list-style:none;display:flex;align-items:center;justify-content:space-between;transition:color .2s ease}
summary:hover{color:var(--txt)}
summary::-webkit-details-marker{display:none}
summary::after{content:"⌄";transition:transform .25s ease}
details[open] summary::after{transform:rotate(180deg)}
pre{background:#0a1120;border-radius:12px;padding:12px;max-height:280px;overflow:auto;font-size:12px;line-height:1.6;color:#9fd0ff;direction:ltr;text-align:left;white-space:pre-wrap;margin:10px 0 0}
video{width:100%;border-radius:16px;margin-top:14px;background:#000;animation:rise .5s ease both}
.row{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
.row .btn{flex:1 1 180px;margin-top:0}
.sticky{position:fixed;left:0;right:0;bottom:0;z-index:5;display:flex;gap:10px;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:rgba(11,18,32,.86);backdrop-filter:blur(10px);border-top:1px solid var(--line);animation:slideup .4s cubic-bezier(.2,.9,.25,1) both}
.sticky[hidden]{display:none}
@keyframes slideup{from{transform:translateY(100%)}to{transform:none}}
.sticky .btn{margin-top:0;flex:1;min-height:50px;font-size:16px}
.btn.ghost{background:transparent;color:var(--txt);border:1px solid var(--line);box-shadow:none}
.btn.ghost:hover{border-color:#3a5378}
@media (min-width:640px){h1{font-size:26px}.sticky{justify-content:center}.sticky .btn{max-width:320px}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style><style>${THEME_CSS}</style></head><body>
<div class="aura" aria-hidden="true"></div>
<div class="wrap">
<div class="head">
  <h1>${APP_TITLE}</h1>
  <p class="sub">${APP_SUB}</p>
</div>
<div class="card" id="maincard">
  <div class="badge" id="st">جاهز</div>
  <div class="steps" id="steps">
    <span class="step" data-i="0"><b>١</b>رفع</span>
    <span class="step" data-i="1"><b>٢</b>سحب الصوت</span>
    <span class="step" data-i="2"><b>٣</b>التفريغ</span>
    <span class="step" data-i="3"><b>٤</b>بناء المشاهد</span>
    <span class="step" data-i="4"><b>٥</b>الرندر</span>
  </div>
  <label class="drop" id="drop">
    <input type="file" id="f" accept="video/*,audio/*">
    <span class="drop-ico">↑</span>
    <span class="drop-t" id="dname">اسحب الفيديو هنا أو اضغط للاختيار</span>
    <span class="drop-s">MP4 · MOV · صوت — من موبايلك أو الكمبيوتر</span>
  </label>
  <label class="drop" id="drop2" style="margin-top:14px">
    <input type="file" id="f2" accept=".txt,text/plain">
    <span class="drop-ico">✎</span>
    <span class="drop-t" id="dname2">نص الفيديو (اختياري) — ملف txt بالكلام المكتوب</span>
    <span class="drop-s">لو الكلام مكتوب عندك (قصيدة/سكريبت): النص اللي على الشاشة هيبقى هو بالحرف، والتفريغ بيتستخدم للتوقيت بس</span>
  </label>
  <label class="drop" id="drop3" style="margin-top:14px">
    <input type="file" id="f3" accept=".srt,text/plain">
    <span class="drop-ico">⏱</span>
    <span class="drop-t" id="dname3">ترجمة SRT (اختياري) — كل cue = مشهد</span>
    <span class="drop-s">لو عندك ملف ترجمة: مفيش تفريغ ومفيش موديل، التوقيت والكلام بيتاخدوا من الـSRT زي ما هما</span>
  </label>
  <button id="go" onclick="start()">ابدأ المعالجة والرندر</button>
  <div class="bar idle" id="barwrap"><i id="fill"></i></div>
  <div class="pct"><span id="pnum">0%</span><span id="phint">المدة المتوقعة: فيديو دقيقة ≈ 3-5 دقايق</span></div>
  <div class="hint" id="hint"></div>
</div>
<div class="card outcard" id="outcard" hidden><div id="out"></div></div>
<div class="card" id="logcard">
  <details><summary>تفاصيل التشغيل</summary><pre id="log">في انتظار الفيديو…</pre></details>
</div>
</div>
<div class="sticky" id="sticky" hidden>
  <a class="btn" id="sdl" href="#" download="montage.mp4">تنزيل الفيديو</a>
  <a class="btn ghost" id="sopen" href="#" target="_blank" rel="noopener">افتح الفيديو</a>
</div>
<script>
const st=document.getElementById('st'),log=document.getElementById('log'),out=document.getElementById('out'),
      outcard=document.getElementById('outcard'),go=document.getElementById('go'),fill=document.getElementById('fill'),
      pnum=document.getElementById('pnum'),phint=document.getElementById('phint'),hint=document.getElementById('hint'),
      barwrap=document.getElementById('barwrap'),steps=[].slice.call(document.querySelectorAll('.step')),
      drop=document.getElementById('drop'),dname=document.getElementById('dname'),fileInput=document.getElementById('f'),
      sticky=document.getElementById('sticky'),sdl=document.getElementById('sdl'),sopen=document.getElementById('sopen'),
      drop2=document.getElementById('drop2'),dname2=document.getElementById('dname2'),fileInput2=document.getElementById('f2'),drop3=document.getElementById('drop3'),dname3=document.getElementById('dname3'),fileInput3=document.getElementById('f3');
let timer=null, lastSlug=null, startedHere=false, curStep=-1;

fileInput.addEventListener('change',function(){
  const f=fileInput.files[0];
  if(f){ dname.textContent=f.name+' · '+(f.size/1048576).toFixed(1)+' ميجا'; drop.classList.add('has'); }
  else { dname.textContent='اسحب الفيديو هنا أو اضغط للاختيار'; drop.classList.remove('has'); }
});
fileInput2.addEventListener('change',function(){
  const f=fileInput2.files[0];
  if(f){ dname2.textContent=f.name+' · '+(f.size/1024).toFixed(0)+' كيلو'; drop2.classList.add('has'); }
  else { dname2.textContent='نص الفيديو (اختياري) — ملف txt بالكلام المكتوب'; drop2.classList.remove('has'); }
});
fileInput3.addEventListener('change',function(){
  const f=fileInput3.files[0];
  if(f){ dname3.textContent=f.name+' · '+(f.size/1024).toFixed(0)+' كيلو'; drop3.classList.add('has'); }
  else { dname3.textContent='ترجمة SRT (اختياري) — كل cue = مشهد'; drop3.classList.remove('has'); }
});
['dragenter','dragover'].forEach(function(ev){ drop.addEventListener(ev,function(e){ e.preventDefault(); drop.classList.add('over'); }); });
['dragleave','dragend'].forEach(function(ev){ drop.addEventListener(ev,function(){ drop.classList.remove('over'); }); });
drop.addEventListener('drop',function(e){
  e.preventDefault(); drop.classList.remove('over');
  const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];
  if(!f) return;
  try{ const dt=new DataTransfer(); dt.items.add(f); fileInput.files=dt.files; }catch(err){}
  dname.textContent=f.name+' · '+(f.size/1048576).toFixed(1)+' ميجا'; drop.classList.add('has');
});

function setSteps(n, running){
  steps.forEach(function(el,i){
    el.classList.toggle('on', i<=n);
    el.classList.toggle('cur', running && i===n);
  });
  curStep=n;
}
function stageFromLog(lines){
  const t=(lines||[]).slice(-40).join(' ');
  if(/muxing/i.test(t)) return 4;
  if(/Rendered \\d+\\//i.test(t)) return 4;
  if(/rendering video/i.test(t)) return 4;
  if(/transcript saved|props ->/i.test(t)) return 3;
  if(/audio|ffmpeg/i.test(t)) return 1;
  return 0;
}
function setProgress(p){
  fill.style.width=p+'%'; pnum.textContent=p+'%';
  barwrap.classList.toggle('idle', p<=0);
}
function showSticky(on){ sticky.hidden=!on; }
function render(s){
  const running=s.phase==='running';
  const label = running ? 'بيشتغل…' : (s.phase==='done' ? 'خلص' : (s.phase==='failed' ? 'فشل' : 'جاهز'));
  st.textContent=label;
  st.classList.toggle('live', running);
  st.style.color = s.phase==='done' ? 'var(--ok)' : (s.phase==='failed' ? 'var(--bad)' : 'var(--gold)');
  log.textContent=(s.log||[]).join('\\n')||'في انتظار الفيديو…';
  setProgress(s.phase==='done' ? 100 : (s.progress||0));
  if(running){ setSteps(stageFromLog(s.log), true); phint.textContent='بيشتغل… استنى لما يوصل 100%'; hint.textContent=''; }
  else if(s.phase==='done'){ setSteps(4,false); phint.textContent='الفيديو جاهز'; }
  else if(s.phase==='failed'){ phint.textContent='وقفت قبل الآخر'; hint.innerHTML='حصل خطأ — افتح «تفاصيل التشغيل» تحت وابعتلي آخر سطور.'; }
  else { setSteps(-1,false); }
  if(s.phase==='done' && s.slug && startedHere){
    phint.textContent='الفيديو جاهز';
    if(lastSlug!==s.slug){
      lastSlug=s.slug;
      const v='/video?slug='+s.slug+'&t='+Date.now();
      outcard.hidden=false;
      out.innerHTML='<video controls playsinline preload="metadata" src="'+v+'"></video>'
        +'<div class="row">'
        +'<a class="btn" href="/download?slug='+s.slug+'&t='+Date.now()+'" download="montage.mp4">تنزيل الفيديو</a>'
        +'<a class="btn ghost" href="'+v+'" target="_blank" rel="noopener">افتح الفيديو</a>'
        +'</div>'
        +'<div class="hint">لو التنزيل ما اشتغلش على الموبايل: اضغط «افتح الفيديو» وبعدين ضغطة طويلة على الفيديو ← حفظ.</div>';
      sdl.href='/download?slug='+s.slug+'&t='+Date.now();
      sopen.href=v;
      showSticky(true);
      outcard.scrollIntoView({behavior:'smooth',block:'start'});
    }
  }
  if(!running){ go.disabled=false; clearInterval(timer); timer=null; }
}
async function poll(){ try{ const r=await fetch('/status',{cache:'no-store'}); const s=await r.json(); if(!startedHere && s.phase==='running') startedHere=true; render(s); }catch(e){} }
async function start(){
  const f=fileInput.files[0];
  if(!f){ alert('اختار فيديو الأول'); return; }
  const f2=fileInput2.files[0];
  go.disabled=true; out.innerHTML=''; lastSlug=null; outcard.hidden=true; startedHere=true; showSticky(false);
  st.textContent='بترفع…'; setProgress(2); phint.textContent='بترفع الملف…'; setSteps(0,true);
  let scriptParam='';
  if(f2){ try{ const r=await fetch('/script?name='+encodeURIComponent(f2.name),{method:'POST',body:f2}); const j=await r.json(); if(j&&j.file) scriptParam='&script='+encodeURIComponent(j.file); }catch(e){} }
  const f3=fileInput3.files[0];
  if(f3){ try{ const r=await fetch('/script?name='+encodeURIComponent(f3.name),{method:'POST',body:f3}); const j=await r.json(); if(j&&j.file) scriptParam='&srt='+encodeURIComponent(j.file); }catch(e){} }
  try{ await fetch('/upload?name='+encodeURIComponent(f.name)+scriptParam,{method:'POST',body:f}); }catch(e){}
  if(!timer) timer=setInterval(poll,2000);
  poll();
}
render({phase:'idle', log:[], progress:0});
poll();
setInterval(poll,2000);
</script></body></html>`;


const send = (res, code, type, body, extra = {}) => {
  res.writeHead(code, {'Content-Type': type, 'Cache-Control': 'no-store', ...extra});
  res.end(body);
};

// Nothing of the user's stays behind: once the result has been downloaded (or the run has sat
// finished for WIPE_AFTER_MS) the upload, the extracted audio, the project and the render are gone.
const WIPE_AFTER_MS = 45 * 60 * 1000;
let wipeTimer = null;
const wipeRun = (slug) => {
  clearTimeout(wipeTimer); wipeTimer = null;
  slug = slug || state.slug;
  if (!slug) return;
  // a run that started after this wipe was scheduled owns the folder now: never delete it mid-build
  if (slug === state.slug && state.phase === 'running') { scheduleWipe(60 * 1000, slug); return; }
  const targets = [path.join(ROOT, 'projects', slug), path.join(ROOT, 'public', 'projects', slug), path.join(ROOT, 'out', `${slug}.mp4`)];
  for (const t of targets) { try { fs.rmSync(t, {recursive: true, force: true}); } catch (e) {} }
  try {
    for (const f of fs.readdirSync(UPLOADS)) if (f.startsWith(slug)) fs.rmSync(path.join(UPLOADS, f), {force: true});
  } catch (e) {}
  if (state.slug === slug && state.scriptFile) { try { fs.rmSync(state.scriptFile, {force: true}); } catch (e) {} }
  if (state.slug === slug) state = {phase: 'idle', slug: null, log: [], progress: 0, startedAt: null, endedAt: null, outFile: null};
  console.log('wiped run ' + slug);
};
const scheduleWipe = (ms, slug) => {
  clearTimeout(wipeTimer);
  wipeTimer = setTimeout(() => wipeRun(slug), ms);
};

const startJob = (inputPath, slug, scriptPath, srtPath) => {
  state = {phase: 'running', slug, log: [], progress: 4, startedAt: Date.now(), endedAt: null, outFile: null, scriptFile: scriptPath || null};
  takeLock(slug);
  const args = ['scripts/build.mjs', '--input', inputPath, '--slug', slug, ...BUILD_FLAGS];
  if (srtPath && fs.existsSync(srtPath)) args.push('--srt', srtPath);
  else if (scriptPath && fs.existsSync(scriptPath)) args.push('--text-file', scriptPath);
  if (!process.env.OPENROUTER_API_KEY) args.push('--heuristic');
  const p = spawn('node', args, {cwd: ROOT, env: process.env});
  const push = (d) => {
    for (const line of d.toString().split('\n')) {
      if (line.trim()) state.log.push(line.trim());
    }
    if (state.log.length > 800) state.log = state.log.slice(-800);
    updateProgress();
  };
  p.stdout.on('data', push); p.stderr.on('data', push);
  p.on('close', (code) => {
    dropLock();
    state.endedAt = Date.now();
    if (code === 0) {
      state.phase = 'done';
      state.outFile = path.join(ROOT, 'out', `${slug}.mp4`);
      state.log.push('تم: out/' + slug + '.mp4');
      scheduleWipe(WIPE_AFTER_MS, state.slug);
    } else {
      state.phase = 'failed';
      state.log.push('فشل بكود ' + code);
    }
    updateProgress();
  });
};

// Serve a finished mp4. The page passes ?slug=<slug>, so a render stays downloadable even after a
// newer run has taken over the shared state (that reset used to turn finished downloads into 404s).
const outFor = (slug) => {
  if (slug) {
    const f = path.join(ROOT, 'out', `${slug}.mp4`);
    if (fs.existsSync(f)) return {file: f, slug};
  }
  if (state.outFile && fs.existsSync(state.outFile)) return {file: state.outFile, slug: state.slug};
  return null;
};

// inline=player for the <video> tag, attachment for downloads.
const serveVideo = (req, res, asAttachment, wantSlug) => {
  const hit = outFor(wantSlug);
  if (!hit) return send(res, 404, 'text/plain; charset=utf-8', 'لا يوجد فيديو بعد');
  const size = fs.statSync(hit.file).size;
  const name = `montage-${hit.slug || 'video'}.mp4`;
  const headers = {
    'Content-Type': 'video/mp4',
    'Accept-Ranges': 'bytes',
    'Content-Disposition': `${asAttachment ? 'attachment' : 'inline'}; filename="${name}"`,
    'Cache-Control': 'no-store',
  };
  const range = req.headers.range;
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    const start = m && m[1] ? Number(m[1]) : 0;
    const end = m && m[2] ? Number(m[2]) : size - 1;
    if (start >= size) return send(res, 416, 'text/plain', 'range not satisfiable', {'Content-Range': `bytes */${size}`});
    res.writeHead(206, {...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1});
    return fs.createReadStream(hit.file, {start, end}).pipe(res);
  }
  res.writeHead(200, {...headers, 'Content-Length': size});
  if (req.method === 'HEAD') return res.end();
  // no 2-minute wipe after a download any more: the user may download twice, or open the link on a
  // phone after the desktop. The 45-minute rule still removes everything.
  return fs.createReadStream(hit.file).pipe(res);
};

// Serve one file from the shelf. Range requests work, so a player can stream it too; the
// default is a download (attachment) and ?inline=1 shows it in the browser instead.
const serveFile = (req, res, wantName, asAttachment) => {
  const name = path.basename(String(wantName || ''));
  if (!name || name.startsWith('.')) return send(res, 404, 'text/plain; charset=utf-8', 'مفيش ملف بالاسم ده');
  const file = path.join(FILES, name);
  if (!file.startsWith(FILES + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    return send(res, 404, 'text/plain; charset=utf-8', 'مفيش ملف بالاسم ده');
  }
  const size = fs.statSync(file).size;
  const headers = {
    ...CORS,
    'Content-Type': MIME[path.extname(name).toLowerCase()] || 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Content-Disposition': `${asAttachment ? 'attachment' : 'inline'}; filename="${encodeURIComponent(name)}"`,
    'Cache-Control': 'no-store',
  };
  const range = req.headers.range;
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    const start = m && m[1] ? Number(m[1]) : 0;
    const end = m && m[2] ? Number(m[2]) : size - 1;
    if (start >= size) return send(res, 416, 'text/plain', 'range not satisfiable', {'Content-Range': `bytes */${size}`});
    res.writeHead(206, {...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1});
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(file, {start, end}).pipe(res);
  }
  res.writeHead(200, {...headers, 'Content-Length': size});
  if (req.method === 'HEAD') return res.end();
  return fs.createReadStream(file).pipe(res);
};

// Drop a file on the shelf: POST/PUT the bytes to /files/<name>?k=... (same key as the page).
const saveFile = (req, res, wantName) => {
  const name = path.basename(String(wantName || ''));
  if (!name || name.startsWith('.')) return send(res, 400, 'application/json', JSON.stringify({error: 'اسم غير صالح'}));
  const file = path.join(FILES, name);
  if (!file.startsWith(FILES + path.sep)) return send(res, 400, 'application/json', JSON.stringify({error: 'مسار غير صالح'}));
  const ws = fs.createWriteStream(file);
  req.pipe(ws);
  ws.on('finish', () => {
    const bytes = fs.existsSync(file) ? fs.statSync(file).size : 0;
    send(res, 200, 'application/json', JSON.stringify({ok: true, name, bytes, url: `/files/${encodeURIComponent(name)}`}), CORS);
  });
  ws.on('error', (e) => send(res, 500, 'application/json', JSON.stringify({error: e.message})));
};

// ---- chat mode -------------------------------------------------------------------------
// The chat page posts here. The model answers, or it hands back a narration script which is
// read out loud (free TTS), fed to the same build.mjs, and comes back as an mp4.
const receiveClip = (req, res, url) => {
  const raw = (url.searchParams.get('name') || 'clip.mp4').replace(/[^\w.\-]/g, '_');
  const ext = (path.extname(raw) || '.mp4').toLowerCase();
  const token = 'clip-' + Date.now().toString(36) + ext;
  const dest = path.join(UPLOADS, token);
  const ws = fs.createWriteStream(dest);
  let bytes = 0;
  let tooBig = false;
  req.on('data', (chunk) => {
    bytes += chunk.length;
    if (bytes > MAX_UPLOAD && !tooBig) {
      tooBig = true;
      req.unpipe(ws);
      ws.destroy();
      try {
        fs.unlinkSync(dest);
      } catch (e) {}
      send(res, 413, 'application/json; charset=utf-8', JSON.stringify({error: 'الملف أكبر من الحد المسموح'}));
    }
  });
  req.pipe(ws);
  ws.on('finish', () => {
    if (tooBig) return;
    send(res, 200, 'application/json; charset=utf-8', JSON.stringify({ok: true, token, name: raw, bytes}));
  });
  ws.on('error', (e) => {
    try {
      fs.unlinkSync(dest);
    } catch (err) {}
    if (!res.headersSent) send(res, 500, 'application/json; charset=utf-8', JSON.stringify({error: e.message}));
  });
};

// The narration mp3 the page plays back while the video renders.
const serveVoice = (req, res, wantName) => {
  const name = path.basename(String(wantName || ''));
  const file = path.join(UPLOADS, name);
  if (!name || name.startsWith('.') || !file.startsWith(UPLOADS + path.sep) || !fs.existsSync(file)) {
    return send(res, 404, 'text/plain; charset=utf-8', 'مفيش صوت بالاسم ده');
  }
  const size = fs.statSync(file).size;
  res.writeHead(200, {
    'Content-Type': name.endsWith('.mp3') ? 'audio/mpeg' : 'audio/mp4',
    'Content-Length': size,
    'Cache-Control': 'no-store',
    'Accept-Ranges': 'none',
  });
  if (req.method === 'HEAD') return res.end();
  return fs.createReadStream(file).pipe(res);
};

const handleChat = async (req, res) => {
  const reply = (payload, code = 200) => send(res, code, 'application/json; charset=utf-8', JSON.stringify(payload));
  let body;
  try {
    body = await readJson(req);
  } catch (e) {
    return reply({error: 'الرسالة وصلت مش مفهومة — جرب تاني.'}, 400);
  }
  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (!messages.length) return reply({error: 'اكتب طلبك الأول.'}, 400);
  const clipToken = typeof body.clip === 'string' ? path.basename(body.clip) : null;
  const clipPath = clipToken && fs.existsSync(path.join(UPLOADS, clipToken)) ? path.join(UPLOADS, clipToken) : null;
  // an optional corrected transcript: when it is there the engine uses these exact lines
  // (one scene per line) instead of its own speech recognition
  const srtToken = typeof body.srt === 'string' ? path.basename(body.srt) : null;
  const srtPath = srtToken && fs.existsSync(path.join(UPLOADS, srtToken)) ? path.join(UPLOADS, srtToken) : null;

  const {core} = await getChat();
  let order;
  try {
    order = await core.plan({history: messages, hasClip: Boolean(clipPath)});
  } catch (e) {
    console.log('chat model failed: ' + e.message);
    return reply({error: 'الموديل المجاني مش بيرد دلوقتي — جرب تاني بعد لحظة.'});
  }
  if (order.action !== 'render') return reply({reply: order.reply, action: 'chat', model: order.model});

  if (state.phase === 'running') {
    return reply({reply: order.reply, action: 'chat', error: 'فيه فيديو شغال دلوقتي — استنى يخلص وبعدين اطلب التاني.'});
  }
  const held = lockStatus();
  if (held.busy) {
    return reply({
      reply: order.reply,
      action: 'chat',
      error: 'أداة تانية بتعمل رندر دلوقتي — استنى دقيقة وجرب تاني.',
    });
  }

  const id = 'chat' + Date.now().toString(36);
  let inputPath = clipPath;
  let scriptPath = null;
  let voiceUrl = null;

  if (!clipPath) {
    const tts = await import('../scripts/tts.mjs');
    const mp3 = path.join(UPLOADS, id + '.mp3');
    try {
      await tts.synthesize({text: order.script, outFile: mp3, voice: order.voice});
    } catch (e) {
      console.log('tts failed: ' + e.message);
      return reply({reply: order.reply, action: 'chat', error: 'صوت التعليق مش راضي يتولد — جرب تاني.'});
    }
    scriptPath = path.join(UPLOADS, id + '.txt');
    fs.writeFileSync(scriptPath, order.script, 'utf8');
    inputPath = mp3;
    voiceUrl = '/voice/' + id + '.mp3';
  }

  const slug = 'c' + Date.now().toString(36);
  startJob(inputPath, slug, scriptPath, srtPath);
  return reply({
    reply: order.reply,
    action: 'render',
    title: order.title,
    script: order.script,
    seconds: order.seconds,
    slug,
    started: true,
    voiceUrl,
    model: order.model,
  });
};

// Opening the page starts from an empty slate: a finished or failed run is forgotten so nobody
// ever sees a stale render as if it were theirs. A run that is still going stays visible.
const forgetFinishedRun = () => {
  if (state.phase === 'done' || state.phase === 'failed') {
    state = {phase: 'idle', slug: null, log: [], progress: 0, startedAt: null, endedAt: null, outFile: null};
  }
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  // CORS preflight for the shelf. A preflight never carries the key, so it is answered before the
  // key gate; it returns headers only, never a byte of the file.
  if (req.method === 'OPTIONS' && url.pathname.startsWith('/files/')) {
    res.writeHead(204, {...CORS, 'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] || CORS['Access-Control-Allow-Headers']});
    return res.end();
  }
  if (url.pathname !== '/health' && !hasKey(req, url)) return locked(res);
  if (req.method === 'GET' && url.pathname === '/' && url.searchParams.get('k') === KEY && KEY) {
    // remember the key so the short link keeps working
    res.writeHead(302, {'Set-Cookie': `${COOKIE}=${KEY}; Path=${APP_BASE || '/'}; Max-Age=2592000; SameSite=Lax`, Location: (APP_BASE || '') + '/'});
    return res.end();
  }
  if (MODE === 'chat') {
    if (req.method === 'GET' && url.pathname === '/') {
      const {page} = await getChat();
      return send(res, 200, 'text/html; charset=utf-8', page.chatHtml({title: APP_TITLE, key: KEY}));
    }
    if (req.method === 'POST' && url.pathname === '/api/clip') return receiveClip(req, res, url);
    if (req.method === 'POST' && url.pathname === '/api/chat') return handleChat(req, res);
    if ((req.method === 'GET' || req.method === 'HEAD') && url.pathname.startsWith('/voice/')) {
      return serveVoice(req, res, decodeURIComponent(url.pathname.slice('/voice/'.length)));
    }
  }
  if (req.method === 'GET' && url.pathname === '/') {
    forgetFinishedRun();
    return send(res, 200, 'text/html; charset=utf-8', html());
  }
  if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, 'application/json', JSON.stringify({ok: true, phase: state.phase}));
  // the page's own fonts (each project carries public/fonts); no key needed, nothing private
  if (req.method === 'GET' && url.pathname.startsWith('/fonts/')) {
    const fname = path.basename(decodeURIComponent(url.pathname.slice('/fonts/'.length)));
    return fs.readFile(path.join(ROOT, 'public', 'fonts', fname), (err, buf) => {
      if (err) return send(res, 404, 'text/plain', 'not found');
      send(res, 200, fname.endsWith('.css') ? 'text/css; charset=utf-8' : 'font/woff2', buf);
    });
  }
  if (req.method === 'GET' && url.pathname === '/status') return send(res, 200, 'application/json', JSON.stringify(state));
  if ((req.method === 'GET' || req.method === 'HEAD') && url.pathname === '/video') return serveVideo(req, res, false, url.searchParams.get('slug'));
  if ((req.method === 'GET' || req.method === 'HEAD') && url.pathname === '/download') return serveVideo(req, res, true, url.searchParams.get('slug'));
  if (url.pathname.startsWith('/files/')) {
    const name = decodeURIComponent(url.pathname.slice('/files/'.length));
    if (req.method === 'GET' || req.method === 'HEAD') return serveFile(req, res, name, url.searchParams.get('inline') !== '1');
    if (req.method === 'POST' || req.method === 'PUT') return saveFile(req, res, name);
  }
  if (req.method === 'POST' && url.pathname === '/script') {
    if (state.phase === 'running') return send(res, 409, 'application/json', JSON.stringify({error: 'شغل شغال بالفعل'}));
    const id = 'script-' + Date.now().toString(36);
    const rawName = (url.searchParams.get('name') || '').replace(/[^\w.\-]/g, '_');
    const ext = path.extname(rawName) || '.txt';
    const dest = path.join(UPLOADS, id + ext);
    const ws = fs.createWriteStream(dest);
    req.pipe(ws);
    ws.on('finish', () => send(res, 200, 'application/json', JSON.stringify({ok: true, file: id + ext})));
    ws.on('error', (e) => send(res, 500, 'application/json', JSON.stringify({error: e.message})));
    return;
  }
  if (req.method === 'POST' && url.pathname === '/upload') {
    if (state.phase === 'running') return send(res, 409, 'application/json', JSON.stringify({error: 'شغل شغال بالفعل'}));
    const raw = (url.searchParams.get('name') || 'input.mp4').replace(/[^\w.\-]/g, '_');
    const ext = path.extname(raw) || '.mp4';
    const slug = 'v' + Date.now().toString(36);
    const dest = path.join(UPLOADS, slug + ext);
    const scriptName = (url.searchParams.get('script') || '').replace(/[^\w.\-]/g, '_');
    const scriptPath = scriptName ? path.join(UPLOADS, scriptName) : null;
    const srtName = (url.searchParams.get('srt') || '').replace(/[^\w.\-]/g, '_');
    const srtPath = srtName ? path.join(UPLOADS, srtName) : null;
    const ws = fs.createWriteStream(dest);
    req.pipe(ws);
    ws.on('finish', () => {
      send(res, 200, 'application/json', JSON.stringify({ok: true, slug, file: path.basename(dest)}));
      startJob(dest, slug, scriptPath, srtPath);
    });
    ws.on('error', (e) => send(res, 500, 'application/json', JSON.stringify({error: e.message})));
    return;
  }
  send(res, 404, 'text/plain', 'not found');
});
server.listen(PORT, '0.0.0.0', () => console.log('montage web on ' + PORT));
