// The chat page: one screen, Arabic RTL, built for a phone. Typing a request or attaching a clip
// goes to /api/chat, which either answers or starts a render; the render card polls /status.
export const chatHtml = ({title = 'شات المونتاج', key = ''} = {}) => `<!doctype html><html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#07120f"><title>${title}</title>
<style>
@font-face{font-family:CairoX;src:url('/fonts/Cairo-600-arabic.woff2') format('woff2');font-weight:600;font-display:swap}
@font-face{font-family:CairoX;src:url('/fonts/Cairo-700-arabic.woff2') format('woff2');font-weight:700;font-display:swap}
@font-face{font-family:CairoX;src:url('/fonts/Cairo-800-arabic.woff2') format('woff2');font-weight:800;font-display:swap}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{height:100%}
body{margin:0;font-family:CairoX,system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:#eafff6;
  background:radial-gradient(120% 90% at 80% -10%,#0d3b2c 0%,#071a14 45%,#040d0a 100%);
  display:flex;flex-direction:column;overflow:hidden}
header{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #123527;
  background:rgba(4,15,11,.7);backdrop-filter:blur(8px);position:relative;z-index:2}
header h1{font-size:17px;margin:0;font-weight:800;letter-spacing:.2px}
header .sub{font-size:11.5px;color:#7fb79f;margin-top:2px}
.dot{width:9px;height:9px;border-radius:50%;background:#5a7a6d;margin-inline-start:auto;flex:none}
.dot.on{background:#34e29b;box-shadow:0 0 0 4px rgba(52,226,155,.15)}
.dot.off{background:#ff8b8b;box-shadow:0 0 0 4px rgba(255,139,139,.12)}
#feed{flex:1;overflow-y:auto;padding:16px 14px 8px;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}
.msg{max-width:86%;padding:11px 14px;border-radius:18px;font-size:15px;line-height:1.75;white-space:pre-wrap;word-wrap:break-word;animation:rise .25s ease both}
@keyframes rise{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.msg.me{align-self:flex-start;background:linear-gradient(180deg,#1b6b4d,#125139);border:1px solid #2a7d5c;border-end-start-radius:6px}
.msg.bot{align-self:flex-end;background:#0e2a20;border:1px solid #1d4b39;border-end-end-radius:6px}
.msg.note{align-self:flex-end;background:transparent;border:1px dashed #24503f;color:#a9d8c4;font-size:13.5px;max-width:92%}
.msg.err{align-self:flex-end;background:#3a1516;border:1px solid #6b2325;color:#ffc9c9;font-size:13.5px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:2px 0 4px}
.chip{background:#0f2b21;border:1px solid #235240;color:#bfe9d7;font-family:inherit;font-size:13px;padding:8px 12px;border-radius:999px;cursor:pointer}
.chip:active{transform:scale(.97)}
#job{align-self:flex-end;width:100%;max-width:100%;background:#0c261d;border:1px solid #1f4a39;border-radius:18px;padding:14px}
#job .top{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700;margin-bottom:10px}
#job .top .st{color:#8affc9}
.bar{height:10px;border-radius:999px;background:#08201a;border:1px solid #1a4234;overflow:hidden}
.bar>i{display:block;height:100%;width:0;background:linear-gradient(90deg,#34e29b,#8affc9);transition:width .6s ease}
.meta{display:flex;justify-content:space-between;font-size:12.5px;color:#8fc0ac;margin-top:8px}
video{width:100%;border-radius:14px;margin-top:12px;background:#000}
.row{display:flex;gap:8px;margin-top:10px}
.row a{flex:1;text-align:center;text-decoration:none;padding:12px;border-radius:12px;font-size:14.5px;font-weight:700}
.dl{background:linear-gradient(180deg,#3ef0a6,#17b578);color:#04170f}
.open{background:transparent;color:#8affc9;border:1px solid #235240}
details{margin-top:10px;font-size:12px;color:#86b6a2}
details pre{max-height:160px;overflow:auto;background:#061914;padding:8px;border-radius:8px;direction:ltr;text-align:left;white-space:pre-wrap;font-size:11px}
#composer{display:flex;align-items:flex-end;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));
  border-top:1px solid #123527;background:rgba(4,15,11,.9);backdrop-filter:blur(10px)}
#ta{flex:1;resize:none;max-height:120px;min-height:46px;padding:12px 14px;border-radius:16px;font-family:inherit;font-size:15px;
  background:#0c2419;border:1px solid #1d4b39;color:#eafff6;outline:none;line-height:1.5}
#ta::placeholder{color:#6f9d8b}
button.ic{flex:none;width:46px;height:46px;border-radius:14px;border:1px solid #1d4b39;background:#0c2419;color:#8affc9;font-size:19px;cursor:pointer}
button.send{flex:none;width:46px;height:46px;border-radius:14px;border:0;background:linear-gradient(180deg,#3ef0a6,#17b578);color:#04170f;font-size:19px;font-weight:800;cursor:pointer}
button:disabled{opacity:.5}
#attach{display:none;font-size:12.5px;color:#bfe9d7;padding:6px 12px;background:#0c2419;border-top:1px solid #123527}
#attach.on{display:block}
#attach b{color:#8affc9}
audio{width:100%;margin-top:8px;height:34px}
</style></head><body>
<header>
  <div>
    <h1>شات المونتاج</h1>
    <div class="sub">اكتب فيديو أو ابعت مقطع — يطلعلك MP4 بستايل القناة</div>
  </div>
  <span class="dot" id="dot" title="حالة المحرك"></span>
</header>
<div id="feed">
  <div class="msg bot">أهلاً 👋 اكتب عايز فيديو عن إيه (مثلاً: «فيديو عن الصبر وأنواعه»)، أو ابعت مقطع/فويس نوت من الموبايل وأنا أحوّله لستايل القناة. الفيديو بينزل MP4 جاهز.</div>
  <div class="chips">
    <button class="chip" data-t="اعمل فيديو عن الصبر وأنواعه، دقيقة تقريبًا">فيديو عن الصبر</button>
    <button class="chip" data-t="فيديو عن فضل صلاة الفجر">فضل الفجر</button>
    <button class="chip" data-t="إيه اللي الأداة بتعمله بالظبط؟">الأداة بتعمل إيه؟</button>
  </div>
</div>
<div id="attach"><b>مقطع مرفق:</b> <span id="aname"></span> <button class="chip" id="arm" style="padding:3px 9px;font-size:12px">شيل</button></div>
<div id="composer">
  <button class="ic" id="pick" title="ارفع مقطع أو صوت">📎</button>
  <input type="file" id="file" accept="video/*,audio/*" style="display:none">
  <textarea id="ta" rows="1" placeholder="اكتب طلبك…"></textarea>
  <button class="send" id="go" title="ابعت">↑</button>
</div>
<script>
var feed=document.getElementById('feed'), ta=document.getElementById('ta'), go=document.getElementById('go'),
    pick=document.getElementById('pick'), fileInput=document.getElementById('file'), dot=document.getElementById('dot'),
    attach=document.getElementById('attach'), aname=document.getElementById('aname'), arm=document.getElementById('arm');
var history=[], clip=null, busy=false, pollTimer=null, typingEl=null, lastSlug=null;

function scrollDown(){ feed.scrollTop = feed.scrollHeight; }
function bubble(kind, text){
  var d=document.createElement('div'); d.className='msg '+kind; d.textContent=text; feed.appendChild(d); scrollDown(); return d;
}
function typing(on){
  if(on){ typingEl=bubble('bot','…'); } else if(typingEl){ typingEl.remove(); typingEl=null; }
}
function jobCard(){
  var d=document.createElement('div'); d.id='job';
  d.innerHTML='<div class="top"><span class="st" id="jst">بيجهّز…</span><span id="jpct" style="margin-inline-start:auto;font-size:12.5px;color:#8fc0ac">0%</span></div>'+
    '<div class="bar"><i id="jfill"></i></div><div class="meta"><span id="jhint">سحب الصوت والتفريغ…</span></div><div id="jout"></div>';
  feed.appendChild(d); scrollDown(); return d;
}
function fmt(n){ return (n/1048576).toFixed(1)+' ميجا'; }
function renderClip(){ if(clip){ attach.classList.add('on'); aname.textContent=clip.name+' · '+fmt(clip.bytes); } else { attach.classList.remove('on'); } }

pick.onclick=function(){ fileInput.click(); };
arm.onclick=function(){ clip=null; renderClip(); };
fileInput.onchange=function(){
  var f=fileInput.files[0]; if(!f) return;
  if(f.size > 300*1048576){ bubble('err','المقطع أكبر من 300 ميجا — قصّه شوية وابعته تاني.'); fileInput.value=''; return; }
  var xhr=new XMLHttpRequest();
  xhr.open('POST','/api/clip?name='+encodeURIComponent(f.name));
  xhr.upload.onprogress=function(e){ if(e.lengthComputable) aname.textContent=f.name+' · بيرفع '+Math.round(e.loaded/e.total*100)+'%'; };
  xhr.onload=function(){
    try{ var j=JSON.parse(xhr.responseText);
      if(j.error){ bubble('err','الرفع فشل: '+j.error); return; }
      clip={token:j.token,name:f.name,bytes:j.bytes}; renderClip();
    }catch(e){ bubble('err','الرفع فشل.'); }
  };
  xhr.onerror=function(){ bubble('err','الرفع فشل — اتأكد من النت وجرب تاني.'); };
  attach.classList.add('on'); aname.textContent=f.name+' · بيرفع 0%';
  xhr.send(f);
};
ta.addEventListener('input',function(){ ta.style.height='auto'; ta.style.height=Math.min(120, ta.scrollHeight)+'px'; });
ta.addEventListener('keydown',function(e){ if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); send(); } });
go.onclick=send;
document.querySelectorAll('.chip[data-t]').forEach(function(c){ c.onclick=function(){ ta.value=c.dataset.t; send(); }; });

async function send(){
  var text=ta.value.trim();
  if(busy) return;
  if(!text && !clip) return;
  bubble('me', text + (clip? (text? '\\n':'') + '📎 '+clip.name : ''));
  history.push({role:'user', content: text || 'حوّل المقطع اللي رفعته لستايل القناة'});
  ta.value=''; ta.style.height='auto';
  busy=true; go.disabled=true; typing(true);
  try{
    var r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({messages:history, clip: clip? clip.token : null})});
    var j=await r.json();
    typing(false);
    if(j.error){ bubble('err', j.error); busy=false; go.disabled=false; return; }
    if(j.reply) bubble('bot', j.reply);
    history.push({role:'assistant', content: j.reply || ''});
    if(j.script) bubble('note','السكريبت:\\n'+j.script);
    if(j.voiceUrl){
      var a=document.createElement('audio'); a.controls=true; a.preload='none'; a.src=j.voiceUrl;
      var w=document.createElement('div'); w.className='msg note'; w.appendChild(document.createTextNode('صوت التعليق:')); w.appendChild(a);
      feed.appendChild(w); scrollDown();
    }
    if(j.started){ clip=null; renderClip(); lastSlug=j.slug; startPoll(); }
  }catch(e){ typing(false); bubble('err','مش قادر أوصل للسيرفر — جرب تاني.'); }
  busy=false; go.disabled=false;
}

function startPoll(){
  if(pollTimer) clearInterval(pollTimer);
  jobCard();
  var tick=async function(){
    try{
      var r=await fetch('/status',{cache:'no-store'}); var s=await r.json();
      var st=document.getElementById('jst'), fill=document.getElementById('jfill'),
          pct=document.getElementById('jpct'), hint=document.getElementById('jhint'), out=document.getElementById('jout');
      if(!st) { clearInterval(pollTimer); pollTimer=null; return; }
      var p = s.phase==='done'?100:(s.progress||0);
      fill.style.width=p+'%'; pct.textContent=p+'%';
      if(s.phase==='running'){ st.textContent='بيشتغل…'; hint.textContent=(s.log||[]).slice(-1)[0]||'شغال'; }
      if(s.phase==='done'){
        st.textContent='الفيديو جاهز ✅'; hint.textContent='نزّله من تحت';
        clearInterval(pollTimer); pollTimer=null;
        if(!out.dataset.done){
          out.dataset.done='1';
          var slug=s.slug||lastSlug, v='/video?slug='+encodeURIComponent(slug)+'&t='+Date.now();
          out.innerHTML='<video controls playsinline preload="metadata" src="'+v+'"></video>'+
            '<div class="row"><a class="dl" href="/download?slug='+encodeURIComponent(slug)+'&t='+Date.now()+'" download>نزّل الفيديو</a>'+
            '<a class="open" href="'+v+'" target="_blank" rel="noopener">افتح</a></div>'+
            '<div class="meta" style="margin-top:8px"><span>لو التنزيل وقف على الموبايل: اضغط «افتح» وبعدين ضغطة طويلة ← حفظ.</span></div>';
          scrollDown();
        }
      }
      if(s.phase==='failed'){
        st.textContent='وقف قبل الآخر'; clearInterval(pollTimer); pollTimer=null;
        var d=document.createElement('details'); d.innerHTML='<summary>تفاصيل الخطأ</summary><pre></pre>';
        d.querySelector('pre').textContent=(s.log||[]).slice(-25).join('\\n');
        out.appendChild(d);
        bubble('err', j_fail(s.log));
      }
    }catch(e){}
  };
  tick(); pollTimer=setInterval(tick, 2500);
}
function j_fail(log){
  var t=(log||[]).slice(-40).join(' ');
  if(/input has no audio/i.test(t)) return 'المقطع مافيهوش صوت — ابعت مقطع فيه كلام.';
  if(/whisper|transcrib/i.test(t)) return 'التفريغ وقف — جرب تاني.';
  if(/edge_tts|gtts|الصوت مش/i.test(t)) return 'صوت التعليق مش راضي يتولد — جرب تاني.';
  if(/remotion|chrome|render frames/i.test(t)) return 'الرندر وقع في النص — جرب تاني.';
  return 'حصل خطأ وأنا بجهّز الفيديو.';
}

async function health(){
  try{ var r=await fetch('/health',{cache:'no-store'}); var j=await r.json();
    dot.className='dot '+(j.ok?'on':'off'); }catch(e){ dot.className='dot off'; }
}
health(); setInterval(health, 20000);
window.addEventListener('load', function(){ ta.focus(); });
</script></body></html>`;
