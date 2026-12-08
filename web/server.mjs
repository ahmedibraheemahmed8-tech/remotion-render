// Web UI for the montage tool: upload a video, run the pipeline, watch progress, get the mp4.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.env.PORT || 7860;
const UPLOADS = path.join(ROOT, 'projects', 'uploads');
fs.mkdirSync(UPLOADS, {recursive: true});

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

const html = () => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>أداة المونتاج</title>
<style>
:root{--bg:#0b1220;--card:#121a2b;--line:#22314d;--gold:#f4d58d;--txt:#e8eefc;--dim:#9db0d0;--ok:#59d49a;--bad:#ff8b8b}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--txt);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;padding:20px 16px 40px;display:flex;justify-content:center}
.wrap{width:100%;max-width:760px}
h1{font-size:23px;margin:0 0 6px}
p.sub{color:var(--dim);margin:0 0 18px;line-height:1.7;font-size:15px}
.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px;margin-bottom:16px}
input[type=file]{width:100%;padding:14px;border:1px dashed var(--line);border-radius:12px;background:#0e1626;color:var(--txt);font-size:15px}
button,.btn{margin-top:14px;background:var(--gold);color:#101826;border:0;border-radius:12px;padding:14px 22px;font-size:16px;font-weight:700;cursor:pointer;display:inline-block;text-align:center;text-decoration:none}
button:disabled{opacity:.5;cursor:default}
.badge{display:inline-block;padding:6px 14px;border-radius:999px;background:#1d2a44;color:var(--gold);font-size:14px;margin-bottom:12px}
.bar{height:14px;border-radius:999px;background:#0a1120;border:1px solid var(--line);overflow:hidden;margin-top:6px}
.bar > i{display:block;height:100%;width:0%;background:linear-gradient(90deg,#f4d58d,#ffe9b8);transition:width .5s ease}
.pct{margin-top:8px;font-size:14px;color:var(--dim);display:flex;justify-content:space-between}
details{margin-top:14px}
summary{cursor:pointer;color:var(--dim);font-size:14px;list-style:none}
summary::-webkit-details-marker{display:none}
pre{background:#0a1120;border-radius:12px;padding:12px;max-height:280px;overflow:auto;font-size:12px;line-height:1.6;color:#9fd0ff;direction:ltr;text-align:left;white-space:pre-wrap;margin:10px 0 0}
video{width:100%;border-radius:14px;margin-top:14px;background:#000}
.row{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}
.row .btn{flex:1 1 180px;margin-top:0}
.hint{color:var(--dim);font-size:13px;margin-top:12px;line-height:1.6}
.err{color:var(--bad)}
</style></head><body><div class="wrap">
<h1>أداة المونتاج</h1>
<p class="sub">ارفع فيديو، والأداة تسحب الصوت، تفرّغه بكلماته وتوقيتاته، تبني المشاهد، وتطلعلك فيديو بنفس الستايل.</p>
<div class="card">
  <div class="badge" id="st">جاهز</div>
  <input type="file" id="f" accept="video/*,audio/*">
  <button id="go" onclick="start()">ابدأ المعالجة والرندر</button>
  <div class="bar"><i id="fill"></i></div>
  <div class="pct"><span id="pnum">0%</span><span id="phint">المدة المتوقعة: فيديو دقيقة ≈ 3-5 دقايق</span></div>
  <div class="hint" id="hint"></div>
</div>
<div class="card" id="outcard" style="display:none"><div id="out"></div></div>
<div class="card">
  <details><summary>تفاصيل التشغيل</summary><pre id="log">في انتظار الفيديو…</pre></details>
</div>
</div>
<script>
const st=document.getElementById('st'),log=document.getElementById('log'),out=document.getElementById('out'),
      outcard=document.getElementById('outcard'),go=document.getElementById('go'),fill=document.getElementById('fill'),
      pnum=document.getElementById('pnum'),phint=document.getElementById('phint'),hint=document.getElementById('hint');
let timer=null, lastSlug=null, startedHere=false;
function setProgress(p){
  fill.style.width=p+'%'; pnum.textContent=p+'%';
  pnum.classList.toggle('err', false);
}
function render(s){
  const label = s.phase==='running' ? 'بيشتغل…' : (s.phase==='done' ? 'خلص ✅' : (s.phase==='failed' ? 'فشل ❌' : 'جاهز'));
  st.textContent=label;
  st.style.color = s.phase==='done' ? 'var(--ok)' : (s.phase==='failed' ? 'var(--bad)' : 'var(--gold)');
  log.textContent=(s.log||[]).join('\\n')||'في انتظار الفيديو…';
  setProgress(s.phase==='done' ? 100 : (s.progress||0));
  if(s.phase==='running'){ phint.textContent='بيشتغل… استنى لما يوصل 100%'; hint.textContent=''; }
  if(s.phase==='failed'){ phint.textContent='وقفت قبل الآخر'; hint.innerHTML='حصل خطأ — افتح «تفاصيل التشغيل» تحت وابعتلي آخر سطور.'; }
  if(s.phase==='done' && s.slug && startedHere){
    phint.textContent='الفيديو جاهز';
    if(lastSlug!==s.slug){
      lastSlug=s.slug;
      outcard.style.display='block';
      const v='/video?t='+Date.now();
      out.innerHTML='<video controls playsinline preload="metadata" src="'+v+'"></video>'
        +'<div class="row">'
        +'<a class="btn" href="/download?t='+Date.now()+'" download="montage.mp4">تنزيل الفيديو</a>'
        +'<a class="btn" href="'+v+'" target="_blank" rel="noopener">افتح الفيديو</a>'
        +'</div>'
        +'<div class="hint">لو التنزيل ما اشتغلش على الموبايل: اضغط «افتح الفيديو» وبعدين ضغطة طويلة على الفيديو ← حفظ.</div>';
      outcard.scrollIntoView({behavior:'smooth',block:'start'});
    }
  }
  if(s.phase!=='running'){ go.disabled=false; clearInterval(timer); timer=null; }
}
async function poll(){ try{ const r=await fetch('/status',{cache:'no-store'}); render(await r.json()); }catch(e){} }
async function start(){
  const f=document.getElementById('f').files[0];
  if(!f){ alert('اختار فيديو الأول'); return; }
  go.disabled=true; out.innerHTML=''; lastSlug=null; outcard.style.display='none'; startedHere=true;
  st.textContent='بترفع…'; setProgress(2); phint.textContent='بترفع الملف…';
  await fetch('/upload?name='+encodeURIComponent(f.name),{method:'POST',body:f});
  if(!timer) timer=setInterval(poll,2000);
  poll();
}
render({phase:'idle', log:[], progress:0});
poll();
</script></body></html>`;

const send = (res, code, type, body, extra = {}) => {
  res.writeHead(code, {'Content-Type': type, 'Cache-Control': 'no-store', ...extra});
  res.end(body);
};

// Nothing of the user's stays behind: once the result has been downloaded (or the run has sat
// finished for WIPE_AFTER_MS) the upload, the extracted audio, the project and the render are gone.
const WIPE_AFTER_MS = 45 * 60 * 1000;
let wipeTimer = null;
const wipeRun = () => {
  clearTimeout(wipeTimer); wipeTimer = null;
  const slug = state.slug;
  if (!slug) return;
  const targets = [path.join(ROOT, 'projects', slug), path.join(ROOT, 'public', 'projects', slug), path.join(ROOT, 'out', `${slug}.mp4`)];
  for (const t of targets) { try { fs.rmSync(t, {recursive: true, force: true}); } catch (e) {} }
  try {
    for (const f of fs.readdirSync(UPLOADS)) if (f.startsWith(slug)) fs.rmSync(path.join(UPLOADS, f), {force: true});
  } catch (e) {}
  state = {phase: 'idle', slug: null, log: [], progress: 0, startedAt: null, endedAt: null, outFile: null};
  console.log('wiped run ' + slug);
};
const scheduleWipe = (ms) => {
  clearTimeout(wipeTimer);
  wipeTimer = setTimeout(wipeRun, ms);
};

const startJob = (inputPath, slug) => {
  state = {phase: 'running', slug, log: [], progress: 4, startedAt: Date.now(), endedAt: null, outFile: null};
  const args = ['scripts/build.mjs', '--input', inputPath, '--slug', slug];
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
    state.endedAt = Date.now();
    if (code === 0) {
      state.phase = 'done';
      state.outFile = path.join(ROOT, 'out', `${slug}.mp4`);
      state.log.push('تم: out/' + slug + '.mp4');
      scheduleWipe(WIPE_AFTER_MS);
    } else {
      state.phase = 'failed';
      state.log.push('فشل بكود ' + code);
    }
    updateProgress();
  });
};

// Serve the finished mp4. inline=player for the <video> tag, attachment for downloads.
const serveVideo = (req, res, asAttachment) => {
  if (!state.outFile || !fs.existsSync(state.outFile)) return send(res, 404, 'text/plain; charset=utf-8', 'لا يوجد فيديو بعد');
  const size = fs.statSync(state.outFile).size;
  const name = `montage-${state.slug || 'video'}.mp4`;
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
    return fs.createReadStream(state.outFile, {start, end}).pipe(res);
  }
  res.writeHead(200, {...headers, 'Content-Length': size});
  if (req.method === 'HEAD') return res.end();
  const stream = fs.createReadStream(state.outFile);
  if (asAttachment) res.on('finish', () => scheduleWipe(2 * 60 * 1000));
  return stream.pipe(res);
};

// Opening the page starts from an empty slate: a finished or failed run is forgotten so nobody
// ever sees a stale render as if it were theirs. A run that is still going stays visible.
const forgetFinishedRun = () => {
  if (state.phase === 'done' || state.phase === 'failed') {
    state = {phase: 'idle', slug: null, log: [], progress: 0, startedAt: null, endedAt: null, outFile: null};
  }
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname !== '/health' && !hasKey(req, url)) return locked(res);
  if (req.method === 'GET' && url.pathname === '/' && url.searchParams.get('k') === KEY && KEY) {
    // remember the key so the short link keeps working
    res.writeHead(302, {'Set-Cookie': `${COOKIE}=${KEY}; Path=/; Max-Age=2592000; SameSite=Lax`, Location: '/'});
    return res.end();
  }
  if (req.method === 'GET' && url.pathname === '/') {
    forgetFinishedRun();
    return send(res, 200, 'text/html; charset=utf-8', html());
  }
  if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, 'application/json', JSON.stringify({ok: true, phase: state.phase}));
  if (req.method === 'GET' && url.pathname === '/status') return send(res, 200, 'application/json', JSON.stringify(state));
  if ((req.method === 'GET' || req.method === 'HEAD') && url.pathname === '/video') return serveVideo(req, res, false);
  if ((req.method === 'GET' || req.method === 'HEAD') && url.pathname === '/download') return serveVideo(req, res, true);
  if (req.method === 'POST' && url.pathname === '/upload') {
    if (state.phase === 'running') return send(res, 409, 'application/json', JSON.stringify({error: 'شغل شغال بالفعل'}));
    const raw = (url.searchParams.get('name') || 'input.mp4').replace(/[^\w.\-]/g, '_');
    const ext = path.extname(raw) || '.mp4';
    const slug = 'v' + Date.now().toString(36);
    const dest = path.join(UPLOADS, slug + ext);
    const ws = fs.createWriteStream(dest);
    req.pipe(ws);
    ws.on('finish', () => {
      send(res, 200, 'application/json', JSON.stringify({ok: true, slug, file: path.basename(dest)}));
      startJob(dest, slug);
    });
    ws.on('error', (e) => send(res, 500, 'application/json', JSON.stringify({error: e.message})));
    return;
  }
  send(res, 404, 'text/plain', 'not found');
});
server.listen(PORT, '0.0.0.0', () => console.log('montage web on ' + PORT));
