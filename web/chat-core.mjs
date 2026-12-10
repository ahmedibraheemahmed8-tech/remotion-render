// The chat's brain: turn what he types into either a conversation answer or a render order
// (a narration script + the design decisions), using the free model from scripts/lib/llm.mjs.
import {chatComplete} from '../scripts/lib/llm.mjs';
import {VOICES, DEFAULT_VOICE, voiceExists, spokenSeconds} from '../scripts/tts.mjs';

const LIBRARY = `المكتبة (type + data) — دي الأنواع الوحيدة المسموحة:
1. hook {text, highlight} — افتتاحية. highlight لازم يكون جزء حرفي من text.
2. quote {text, source?} — جملة أو آية أو حديث على كارت زجاجي بإطار ذهبي.
3. bullets {title?, items[]} — من 2 لـ5 نقاط قصيرة.
4. isnad {title?, narrators[], verdict?} — سلسلة الرواة.
5. grading {text?, grade, source?} — ختم: صحيح / حسن / ضعيف / لا يصح / باطل / موضوع.
6. timeline {title?, events[{year,text}]} — ترتيب زمني.
7. counter {value, label, suffix?} — رقم واحد مهم.
8. comparison {title?, left{label,value}, right{label,value}, loser, stamp} — مقارنة بين حاجتين.
9. checklist {title?, rows[{name,done}], pending} — قايمة شروط.
10. network {title?, avatars[]} — مجموعة أشخاص/رواة حول مركز.
11. cta {title?, cta, sub?} — خاتمة بدعوة للمتابعة.

كل مشهد بياخد كمان data.icon = اسم المفهوم اللي الرسمة بتعبّر عنه بالعربي (مثال: «قلب»، «ميزان»، «ساعة رملية»، «كتاب»، «جبل»، «بذرة»)، وممنوع تكرار نفس المفهوم مرتين في الفيديو.`;

const STYLE = `الستايل ثابت ومش بيتغير: خلفية أخضر غامق متدرّج (#082421 → #030F0E)، جلو أمبر (#F59E0B)، كابشنز كلمة بكلمة في بيل (#FDF8EE) والكلمة النشطة (#D97706)، خط عربي هندسي، حركة سبرينج، مقاس 1080×1920 بـ30 فريم. إنت بتختار المشاهد بس، مش الستايل.`;

export const SYSTEM = `إنت مخرج موشن جرافيك ومصمم مشاهد لقناة «ابو الخليل» — قناة إسلامية عمودية (شورتس) بتشرح مصطلح الحديث والسيرة والقراءات، وصاحبها بيرفع فيديوهات بستايل موشن جرافيك ثابت.

${STYLE}

${LIBRARY}

طريقة شغلك:
- لو الطلب فيلم/فيديو/شورت/مونتاج عن موضوع، أو طلب تحويل مقطع: action = "render"، وتكتب "script" (كلام التعليق اللي هيتقرا بصوت) و"title".
- لو الطلب كلام عادي (سؤال، تعديل، سلام، استفسار عن الأداة): action = "chat"، و"script" تبقى "".
- "reply" دايمًا بالمصري، قصير (سطر لـ3 سطور)، من غير مبالغة ومن غير وعود: متقولش «الفيديو جاهز» ولا «خلص» — قول «هبدأ/هجهّز» لآن النظام هو اللي بيرندر ويبلّغ.

قواعد السكريبت:
- عربي فصيح بسيط، ٤٥ لـ٩٠ ثانية (حوالي ١١٠ لـ٢١٠ كلمة)، جمل قصيرة، بلا حشو.
- ممنوع تحط حديث أو آية بين علامات تنصيص («» أو "")؛ اذكر المعنى بصيغة غير مقتبسة زي «ورد عن النبي ﷺ إن صلاة الفجر نور»، وممنوع تكتب نص حديث أو آية بالحرف إلا لو المستخدم كتبه بنفسه في رسالته.
- ممنوع تخترع حديث أو آية أو رقم آية أو اسم سورة أو رقم حديث أو مصدر أو سنة. وممنوع تكتب رقم آية أو اسم سورة أو رقم حديث من عندك خالص. لو المستخدم قال المصدر اكتبه زي ما قاله بالظبط. لو عايز تقتبس آية اكتب نصها بس من غير أي رقم ولا اسم سورة، ولو مش متأكد من نصها بالحرف متكتبهاش.
- خليك أمين مع المحتوى: مفيش كلام على الله أو الأنبياء بشكل مباشر، ومفيش موسيقى.
- اختم بجملة دعوة قصيرة للمتابعة.

قواعد المشاهد:
- من 4 لـ8 مشاهد بالترتيب، تغطي مدة الصوت من الأول للآخر من غير فراغات.
- كل النصوص على الشاشة عربي سليم وقصير (الهوك ٨ كلمات أو أقل، الاقتباس ٣٠ كلمة أو أقل، النقط ٩ كلمات أو أقل).
- اختار النوع اللي المحتوى بيستحقه: حديث → quote + isnad + grading، سيرة/تاريخ → timeline، شرح → bullets/counter، نهاية → cta.
- الرد النهائي JSON بس بالشكل:
{"reply":"...","action":"render" أو "chat","title":"...","script":"...","scenes":[{"type":"...","start":0,"end":6,"data":{...}}],"voice":"${DEFAULT_VOICE}"}
- "scenes" تبقى [] لما action = "chat".`;

const clipNote = (hasClip) =>
  hasClip
    ? `\n\nملاحظة مهمة: المستخدم رفع مقطع/فويس نوت في الرسالة دي. الصوت اللي هيترندر هو صوته هو، مش صوت TTS، فمش محتاج تكتب سكريبت طويل — سكريبت قصير (سطر أو اتنين) يشرح اللي هتعمله، والمشاهد هتتبني من كلامه هو.`
    : '';

const voiceNote = `\nالأصوات المتاحة للتعليق: ${VOICES.map((v) => `${v.id} (${v.label})`).join('، ')}.`;

/** Messages for the model: the standing brief + the conversation so far. */
export const directorMessages = ({history = [], hasClip = false}) => [
  {role: 'system', content: SYSTEM + clipNote(hasClip) + voiceNote},
  ...history.slice(-10).map((m) => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: String(m.content || '').slice(0, 4000),
  })),
];

const trimScript = (text, maxWords = 230) => {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ');
  if (words.length <= maxWords) return words.join(' ');
  const cut = words.slice(0, maxWords).join(' ');
  const stop = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('!'), cut.lastIndexOf('؟'), cut.lastIndexOf('،'));
  return stop > cut.length * 0.6 ? cut.slice(0, stop + 1) : cut;
};

/** Ask the model and hand back a validated order. Never throws for a bad shape: says so instead. */
export const plan = async ({history, hasClip = false}) => {
  const res = await chatComplete({messages: directorMessages({history, hasClip}), json: true, maxTokens: 3500});
  let data;
  try {
    data = JSON.parse(res.content);
  } catch (e) {
    // a model that wrapped the JSON in prose: take the outermost object
    const m = res.content.match(/\{[\s\S]*\}/);
    if (!m) throw new Error('الموديل رجّع كلام مش JSON');
    data = JSON.parse(m[0]);
  }
  const action = data.action === 'render' ? 'render' : 'chat';
  const script = trimScript(String(data.script || '').trim());
  const out = {
    model: res.model,
    reply: String(data.reply || '').trim() || (action === 'render' ? 'تمام، هبدأ الفيديو.' : 'تمام.'),
    action,
    title: String(data.title || '').trim(),
    script,
    scenes: Array.isArray(data.scenes) ? data.scenes : [],
    voice: voiceExists(data.voice) ? data.voice : DEFAULT_VOICE,
    seconds: script ? spokenSeconds(script) : 0,
  };
  if (out.action === 'render' && !hasClip && out.script.split(/\s+/).filter(Boolean).length < 20) {
    out.action = 'chat';
    out.reply = out.reply || 'محتاج تفاصيل أكتر عن الموضوع عشان أكتب سكريبت.';
  }
  return out;
};

/** Turn the pipeline's own failure into a sentence he can act on. */
export const explainFailure = (log = []) => {
  const text = log.slice(-40).join(' ');
  if (/input has no audio track/i.test(text)) return 'المقطع مافيهوش صوت — ابعت مقطع فيه كلام.';
  if (/no space left|ENOSPC/i.test(text)) return 'مساحة السيرفر امتلت — مسحت الرندرات القديمة وجرب تاني.';
  if (/whisper|transcrib|stt/i.test(text)) return 'التفريغ وقف — جرّب تاني، ولو كرر هات المقطع بصوت أوضح.';
  if (/الصوت مش راضي يتعمل|edge_tts|gtts/i.test(text)) return 'صوت التعليق مش راضي يتولد — جرّب تاني كمان شوية.';
  if (/remotion|chrome|browser|render frames/i.test(text)) return 'الرندر نفسه وقع في النص — جرّب تاني، ولو كرر قوللي.';
  if (/كل الموديلات|empty answer/i.test(text)) return 'الموديل المجاني مش بيرد دلوقتي — جرّب تاني بعد دقيقة.';
  return 'حصل خطأ وأنا بجهّز الفيديو. التفاصيل تحت.';
};
