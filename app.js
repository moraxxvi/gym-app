/* ================= Хранение в телефоне ================= */
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,v)=>{
  if(DEMO) return;                                   // в демо-туре ничего не сохраняем
  try{localStorage.setItem(k,JSON.stringify(v));
    if(["profile","myprogs","myex"].includes(k)) localStorage.setItem("objts",Date.now())}catch{}
  queueSync();                                       // и отправляем в облако
};
let profile=load("profile",null);   // анкета + замены + выбранная своя программа
let logs=load("logs",[]);           // подходы: {ex,w,r,sec,date,ts,sid}
let sessions=load("sessions",[]);   // тренировки: {sid,ts,date,day,dayIdx,prog,dur}
let myProgs=load("myprogs",{});     // свои программы: {id:{name,days:[{t,ex:[{id,sets,lo,hi,sec}]}]}}
let myEx=load("myex",{});           // свои упражнения: {id:{n,m,cues,err}}
/* ================= Фильтр на входе =================
   Всё, что пришло из памяти телефона или с сервера, приводим к правильному виду:
   числа — числами, даты — датами, id — только из безопасных символов, тексты — обрезаем.
   Так никакой подсунутый «код» в данных не доберётся до экрана. */
const ID_RE=/^[A-Za-z0-9_-]{1,40}$/, DATE_RE=/^\d{1,2}\.\d{1,2}\.\d{4}$/, TIME_RE=/^\d{2}:\d{2}$/;
const cNum=(v,max=1e6)=>{const n=+v;return Number.isFinite(n)&&n>=0&&n<=max?n:0};
const cStr=(v,max=200)=>typeof v==="string"?v.slice(0,max):"";
const cId=v=>typeof v==="string"&&ID_RE.test(v)?v:null;
const cDate=v=>typeof v==="string"&&DATE_RE.test(v)?v:"";
const cOne=(v,list)=>list.includes(v)?v:undefined;
const cArr=(a,f,max=100000)=>Array.isArray(a)?a.slice(-max).map(f).filter(Boolean):[];
function cLog(l){
  if(!l||typeof l!=="object"||!cId(l.ex)) return null;
  const o={ex:l.ex,w:cNum(l.w,2000),r:Math.round(cNum(l.r,10000)),sec:!!l.sec,date:cDate(l.date)};
  if(l.ts!=null) o.ts=cNum(l.ts,1e14);      // старые записи без времени не трогаем — иначе задвоятся при синхронизации
  if(cId(l.sid)) o.sid=l.sid; if(l.who!=null) o.who=cStr(l.who,20); if(l.u==="lb") o.u="lb"; return o;
}
function cSess(s){
  if(!s||typeof s!=="object"||!cId(s.sid)) return null;
  return {sid:s.sid,ts:cNum(s.ts,1e14),date:cDate(s.date),day:cStr(s.day,80),dayIdx:Math.floor(cNum(s.dayIdx,50)),prog:cId(s.prog)??"",dur:Math.round(cNum(s.dur,1440))};
}
function cProfile(p){
  if(!p||typeof p!=="object") return null;
  const o={sex:cOne(p.sex,["f","m"])??null,goal:cOne(p.goal,["mass","strength","tone","lose"])??"mass",
    level:cOne(p.level,["new","back","stuck","plateau"])??"new",place:cOne(p.place,["gym","home","homedb","street"])??"gym",
    days:Math.min(6,Math.max(2,Math.round(cNum(p.days,6))||3)),time:cOne(+p.time,[45,60,90])??60,
    split:cId(p.split)??"fb3",custom:cId(p.custom)??null,rest:cOne(p.rest,["fast","norm","calm","long"])??"norm",injury:!!p.injury,
    pain:cArr(p.pain,a=>cOne(a,["back","knees","shoulders"]),3),focus:cArr(p.focus,a=>cOne(a,["glutes","legs","back","chest","shoulders","arms","abs"]),2),painOff:cArr(p.painOff,cId,200),swaps:{},units:{},
    wdHist:cArr(p.wdHist,h=>h&&typeof h==="object"?{from:cNum(h.from,1e14),wd:cArr(h.wd,d=>Number.isInteger(d)&&d>=0&&d<=6?String(d):null,7).map(Number)}:null,200)};
  if(!o.wdHist.length) delete o.wdHist;
  if(p.units&&typeof p.units==="object") for(const k in p.units) if(cId(k)&&(p.units[k]==="lb"||p.units[k]==="kg")) o.units[k]=p.units[k];
  if(p.swaps&&typeof p.swaps==="object") for(const k in p.swaps) if(/^[A-Za-z0-9_-]{1,40}\|\d{1,2}\|\d{1,2}$/.test(k)&&cId(p.swaps[k])) o.swaps[k]=p.swaps[k];
  if(p.notif&&typeof p.notif==="object"){const n=p.notif; o.notif={on:!!n.on,time:TIME_RE.test(n.time)?n.time:"18:00",
    workout:n.workout!==false,streak:n.streak!==false,week:n.week!==false,comeback:n.comeback!==false}}
  return o;
}
const cEx=e=>e&&typeof e==="object"?{n:cStr(e.n,80)||"Упражнение",m:cStr(e.m,80),cues:cArr(e.cues,c=>cStr(c,200),20),err:cArr(e.err,c=>cStr(c,200),20)}:null;
const cProg=p=>p&&typeof p==="object"?{name:cStr(p.name,60)||"Программа",days:cArr(p.days,d=>d&&typeof d==="object"?{t:cStr(d.t,60),
  ex:cArr(d.ex,e=>e&&cId(e.id)?{id:e.id,sets:Math.round(cNum(e.sets,10))||3,lo:Math.round(cNum(e.lo,600))||8,hi:Math.round(cNum(e.hi,600))||12,sec:!!e.sec}:null,30)}:null,7)}:null;
const cMap=(o,f)=>{const r={};if(o&&typeof o==="object") for(const k in o) if(cId(k)){const v=f(o[k]);if(v) r[k]=v} return r};
function cleanAll(d){
  return {profile:cProfile(d.profile),logs:cArr(d.logs,cLog),sessions:cArr(d.sessions,cSess),myprogs:cMap(d.myprogs,cProg),
    myex:cMap(d.myex,cEx),plogs:cArr(d.plogs,cLog),objts:cNum(d.objts,1e14)};
}
{ const c=cleanAll({profile,logs,sessions,myprogs:myProgs,myex:myEx,plogs:load("plogs",[]),objts:0});
  profile=c.profile; logs=c.logs; sessions=c.sessions; myProgs=c.myprogs; myEx=c.myex; }
let W=load("workout",null);         // текущая тренировка (переживает перезагрузку)
if(W&&(typeof W!=="object"||!Array.isArray(W.ex)||!W.ex.every(cId)||typeof W.sid!=="string"||!cId(W.sid))) W=null;   // испорченная запись — не открываем
if(W) wFix(W);
function wFix(w){   // порядок упражнений (sl — номер места в плане), пропущенные и замены «только сегодня»
  const n=w.ex.length, okI=x=>Number.isInteger(x)&&x>=0&&x<50;
  if(!Array.isArray(w.sl)||w.sl.length!==n||!w.sl.every(okI)||new Set(w.sl).size!==n) w.sl=w.ex.map((_,i)=>i);
  w.skip=Array.isArray(w.skip)?[...new Set(w.skip.filter(x=>w.sl.includes(x)))]:[];
  const t={}; if(w.tmp&&typeof w.tmp==="object") for(const k in w.tmp) if(w.sl.includes(+k)&&cId(w.tmp[k])) t[+k]=w.tmp[k]; w.tmp=t;
  if(!Number.isInteger(w.i)||w.i<0||w.i>=n) w.i=0;
}
let tab=W?"workout":"today", libFilter="Все", chartEx=null, summary=null, planMode="cur", ED=null, pickDi=0;

const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=n=>(+n).toLocaleString("ru-RU",{maximumFractionDigits:2});
const today=()=>new Date().toLocaleDateString("ru-RU");
const X=id=>EX[id]??myEx[id]??{n:"Удалённое упражнение",m:"",cues:[],err:[]};   // любое упражнение по id
const img=(id,n=0)=>EX[id]?`img/${id}-${n}.jpg`:"icon.svg";
const nm=id=>esc(X(id).n);
/* Вес: записываем ровно то, что ввёл человек, и в чём (кг или lb). В кг переводим только для сравнения: рекорды, тоннаж, график */
const LB=0.45359237;
const kgW=l=>l.u==="lb"?+l.w*LB:+l.w;
const wTxt=(w,u)=>num(w)+(u==="lb"?" lb":" кг");
const wSh=l=>num(l.w)+(l.u==="lb"?" lb":"");               // коротко: «45×12» или «100 lb×12»
const unitOf=ex=>profile?.units?.[ex]??(lastSets(ex)?.[0]?.u==="lb"?"lb":"kg");
const gx=(m,f)=>profile?.sex==="f"?f:m;   // мужская / женская форма слова

/* ================= Цели (подходы × повторы) ================= */
const baseSets=()=>{const g=profile?.goal??"mass"; return profile?.level==="new"&&(g==="mass"||g==="strength")?SETS.mass:SETS[g]??SETS.mass};
const tstr=t=>`${t.sets} × ${t.lo===t.hi?t.lo:t.lo+"–"+t.hi}${t.sec?" с":""}`;
function target(ex){
  const s=ISO[ex]??baseSets(), m=s.match(/(\d+)\s*×\s*(\d+)(?:–(\d+))?/);
  const t={sets:+m[1],lo:+m[2],hi:+(m[3]??m[2]),sec:s.includes(" с")}; t.s=tstr(t); return t;
}
const mkT=c=>{const t={sets:+c.sets,lo:+c.lo,hi:+c.hi,sec:!!c.sec};t.s=tstr(t);return t};
const restSec=(ex,t)=>Math.max(15,Math.round(((ISO[ex]||t.sec)?60:(profile.goal==="strength"&&profile.level!=="new"?150:profile.goal==="lose"?75:90))*restMul()/15)*15);   // с учётом своего темпа

/* ================= Текущая программа ================= */
const progKey=()=>profile.custom&&myProgs[profile.custom]?profile.custom:profile.split;
function curProg(){
  const c=profile.custom&&myProgs[profile.custom];
  if(c) return {custom:true,t:c.name,about:"Твоя программа",days:c.days.map(d=>({t:d.t,ex:d.ex.map(e=>e.id),tg:d.ex.map(mkT)}))};
  const p=progOf(profile), tm=profile.time??60;
  return {t:p.t,about:p.about,days:p.d.map(id=>{const ex=addFocus(fitTime(DAYS[id].ex,id,tm),profile,tm);
    return {t:DAYS[id].t,ex,tg:ex.map((e,j)=>{const t=target(e);if(tm>=90&&j<2&&!ISO[e]){t.sets++;t.s=tstr(t)}return t})}})};
}
/* Длина тренировки: 45 мин — первые 5 (база идёт первой), 90 мин — +2 упражнения дня */
function fitTime(ex,id,tm){
  if(tm<=45) return ex.slice(0,5);
  if(tm>=90) return [...ex,...(PLUS[id]??[]).filter(e=>!ex.includes(e))];
  return [...ex];
}
/* Акцент: в дни, где группа уже работает, добавляем упражнение на неё (45 мин — вместо последнего, чтобы влезть по времени) */
function addFocus(ex,pr,tm){
  const F=(pr.focus??[]).filter(a=>FOCUS_MG[a]); if(!F.length) return ex;
  const pl=pr.place??"gym", here=pl==="gym"?null:atPlace(pl), max=tm<=45?1:tm>=90?3:2, add=[];
  const hits=a=>ex.some(e=>(MG[e]??[]).some(m=>FOCUS_MG[a].includes(m)));
  const A=F.filter(hits);
  for(let lv=0;lv<2;lv++) for(const a of A){const list=FOCUS_EX[a][lv]; if(!list) continue;   // по очереди: сначала по одному на каждый акцент
    const e=list.find(x=>EX[x]&&!ex.includes(x)&&!add.includes(x)&&(!here||here.has(x))); if(e) add.push(e)}
  const extra=add.slice(0,max); if(!extra.length) return ex;
  const cap=tm<=45?5:tm>=90?ex.length+extra.length:8;     // чтобы влезть по времени, убираем последние (самые лёгкие) упражнения дня
  return [...ex.slice(0,Math.max(4,cap-extra.length)),...extra];
}
/* Что болит → какие упражнения дня заменить. Ничего не меняем молча: всё видно в анкете и в плане */
const atPlace=pl=>{const S=new Set();for(const k in DAYS_AT[pl]??{}) DAYS_AT[pl][k].ex.forEach(e=>S.add(e));
  for(const k in PLUS) if(k.startsWith(pl+"_")) PLUS[k].forEach(e=>S.add(e));return S};
function painMap(ex,pr=profile){
  const out={}, off=new Set(pr.painOff??[]), pl=pr.place??"gym", ok=pl==="gym"?null:atPlace(pl), areas=pr.pain??[];
  const risky=e=>areas.some(a=>PAIN[a][e]);
  for(const a of areas) for(const e of ex){
    if(out[e]||off.has(e)||!PAIN[a][e]) continue;
    const used=new Set([...ex,...Object.values(out).map(x=>x.to)]);
    const to=PAIN[a][e].find(o=>!used.has(o)&&(!ok||ok.has(o))&&!risky(o));
    out[e]={to:to??null,a};            // нет безопасной замены — не прячем, а помечаем
  }
  return out;
}
const PAIN_WHY={back:"спину",knees:"колени",shoulders:"плечи"};
const slotKey=(di,ei)=>progKey()+"|"+di+"|"+ei;
function days(){   // дни с учётом замен «тренажёр занят»
  const p=curProg(), sw=profile.swaps??{};
  return p.days.map((d,di)=>{const pm=p.custom?{}:painMap(d.ex), base=d.ex.map(e=>pm[e]?.to??e);
    const ex=base.map((e,ei)=>sw[slotKey(di,ei)]??e);
    const long=!p.custom&&(profile.time??60)>=90;    // 90 мин: +1 подход в первых двух базовых, даже после замены
    return {...d,orig:base,raw:d.ex,pain:pm,ex,tg:ex.map((e,ei)=>{if(p.custom||e===d.ex[ei]) return d.tg[ei];
      const t=target(e); if(long&&ei<2&&!ISO[e]){t.sets++;t.s=tstr(t)} return t})}});
}
function nextDayIdx(){
  const d=days(), last=[...sessions].reverse().find(s=>s.prog===progKey());
  return last?(last.dayIdx+1)%d.length:0;
}

/* Последняя тренировка с этим упражнением (текущая не считается) */
function lastSets(ex,src=logs){
  const ls=src.filter(l=>l.ex===ex&&!(W&&l.sid===W.sid)); if(!ls.length) return null;
  const key=l=>l.sid??l.date, k=key(ls[ls.length-1]);
  return ls.filter(l=>key(l)===k);
}
/* Подсказка по весу: двойная прогрессия. Только совет — вес вводит сам человек */
function suggest(ex,t,src=logs){   // src — чьи записи: свои или партнёра
  const last=lastSets(ex,src);
  if(!last) return {w:"",r:"",text:"Первый раз — возьми лёгкий вес и сосредоточься на технике.",prev:""};
  const sec=last[0].sec??t.sec;
  const u=last[last.length-1].u==="lb"?"lb":"kg", same=last.filter(s=>(s.u==="lb"?"lb":"kg")===u);   // сравниваем только в одних единицах
  const prev=sec?last.map(s=>s.r+" с").join(", "):`${wTxt(same[0].w,u)} × ${same.map(s=>s.r).join(", ")}`;
  if(t.sec) return {w:last[0].w,r:last[0].r,text:"Если было легко — добавь 5–10 секунд.",prev};
  const w=Math.max(...same.map(s=>+s.w));
  const done=same.filter(s=>+s.w>=w&&+s.r>=t.hi).length>=t.sets;
  if(done&&w>0){const inc=u==="lb"?(ISO[ex]?2.5:5):(ISO[ex]?1:2.5);return {w:+(w+inc).toFixed(2),u,r:t.lo,prev,up:true,
    text:`В прошлый раз все подходы по ${t.hi}+ — пора добавить вес: ${wTxt(w+inc,u)}. Начни с ${t.lo} повторов.`};}
  if(done) return {w,u,r:"",prev,up:true,text:`Цель выполнена! Добавь повторы или возьми вес.`};
  return {w,u,r:"",prev,text:`Оставь ${wTxt(w,u)} и добивай до ${t.hi} повторов во всех подходах.`};
}

/* ================= Отрисовка ================= */
function render(){
  if(!ACCT&&!DEMO&&!GUEST&&!["welcome","auth"].includes(tab)) tab="welcome";   // без аккаунта — приветствие и регистрация
  if(tab==="workout"&&!W&&!summary) tab="today";
  const gate=["welcome","auth"].includes(tab);
  document.body.classList.toggle("inwork",tab==="workout"||gate);
  const nt=["edit","import"].includes(tab)?"plan":tab;
  document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("on",b.dataset.tab===nt));
  const v={stats:statsView,today:todayView,plan:planView,lib:libView,progress:progressView,guides:guidesView,workout:workoutView,edit:editView,import:importView,
    welcome:welcomeView,auth:authView,account:accountView}[tab];
  const top=TITLES[tab]!==undefined?topBar():"";
  $("#app").innerHTML=top+((!profile&&["today","plan"].includes(tab))?quizView():v());
  if(tab==="workout") tick();
  if(tab==="workout"&&summary?.reward) requestAnimationFrame(playReward);
  if(tab!==lastTab||tab==="workout") window.scrollTo(0,0);   // на том же экране не прыгаем наверх
  lastTab=tab;
}
let lastTab=null;
/* Шапка: слева огонёк и уровень (на «Сегодня») или название раздела, справа — аватарка */
const TITLES={today:"",plan:"План",lib:"Упражнения",progress:"Прогресс",guides:"Гайды"};
const ICON_USER=`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>`;
function topBar(){
  const left=tab==="today"&&profile?gameBar():`<b class="ttl">${TITLES[tab]||"Зал"}</b>`;
  const ava=DEMO?`<span class="ava">М</span>`:ACCT?`<button class="ava" onclick="tab='account';render()" aria-label="Профиль">${esc((ACCT.name||ACCT.email)[0].toUpperCase())}</button>`
    :GUEST?`<button class="ava guest" onclick="tab='account';render()" aria-label="Профиль">${ICON_USER}</button>`:"";
  return `<div class="topbar">${left}${ava}</div>`;
}
const exRow=(e,right,click,sub="")=>`<div class="ex" onclick="${click}"><img src="${img(e)}" alt="" loading="lazy">
  <div class="grow"><div class="name">${nm(e)}</div>${sub}</div><span class="tag">${right}</span></div>`;

/* ---------- Анкета: по одному вопросу на экран ---------- */
const DRAFT0={sex:null,goal:null,level:null,place:null,days:3,wdays:[1,3,5],time:null,focus:null,pain:[],painOff:[],split:null};
let draft={...DRAFT0,...load("draft",{})}, qStep=+load("qstep",0)||0;      // ответы не теряются, если закрыть посередине
const saveDraft=()=>{try{localStorage.setItem("draft",JSON.stringify(draft));localStorage.setItem("qstep",qStep)}catch{}};
const GOALS={mass:"Набрать мышцы",strength:"Стать сильнее",tone:"Подтянуть форму",lose:"Похудеть"};
const QS=[
  {k:"sex",q:"Для кого план?",opts:[["f","🙋‍♀️","Для девушки","Акцент на ягодицы или любую другую часть — выберешь сам"],["m","🙋‍♂️","Для парня","Грудь, спина, плечи, руки — и ноги"]]},
  {k:"goal",q:"Какая у тебя цель?",opts:[["mass","💪",GOALS.mass,"Больше объёма мышц"],["strength","🏋️",GOALS.strength,"Тяжелее веса, меньше повторов"],
    ["tone","✨",GOALS.tone,"Рельеф и выносливость"],["lose","🔥",GOALS.lose,"Зал сохранит мышцы, а уходить будет жир"]]},
  {k:"level",q:"Какой у тебя опыт?",opts:[["new","🌱","Только начинаю","Сначала техника на лёгких весах"],["back","🔄","Возвращаюсь после перерыва","Мягкий вход первые 2 недели"],
    ["stuck","📋","Занимаюсь, хочу новую программу","Свежий план под мои дни"],["plateau","📉","Тренируюсь активно, но не расту","Разберём, что мешает, и включим прогрессию"]]},
  {k:"place",q:"Где тренируешься?",opts:PLACES},
  {k:"days",q:"Сколько раз в неделю?"},
  {k:"time",q:"Сколько времени на тренировку?",opts:TIMES},
  {k:"focus",q:"На что сделать акцент?"},
  {k:"pain",q:"Есть что-то, что болит?"},
  {k:"done",q:"Твой план готов"}
];
const recProg=(d=draft)=>{const L=progsFor(d.place??"gym",d.days), f=d.focus??(d.sex==="f"?["glutes"]:[]);   // программа «ягодицы» — только если сам выбрал этот акцент
  return (f.some(a=>a==="glutes"||a==="legs")&&d.sex==="f"&&L.find(p=>p.id.includes("glute")))||L[0]};
function quizView(){
  const s=QS[qStep], n=QS.length-1;
  const head=`<div class="qhead">${qStep?`<button class="qback" onclick="qGo(-1)">‹ Назад</button>`:"<span></span>"}<span class="muted small">${qStep<n?`${qStep+1} из ${n}`:"Готово"}</span></div>
    <div class="qbar"><i style="width:${Math.round((qStep+1)/(n+1)*100)}%"></i></div>`;
  const body=s.k==="days"?qDays():s.k==="focus"?qFocus():s.k==="pain"?qPain():s.k==="done"?qDone()
    :`<div class="qlist">${s.opts.map(([v,ic,t,sub])=>`<button class="qopt ${draft[s.k]===v?"on":""}" onclick="qPick('${s.k}',${typeof v==="string"?`'${v}'`:v})">
      <span class="qic">${ic}</span><span class="grow"><b>${t}</b>${sub?`<span class="muted small">${sub}</span>`:""}</span></button>`).join("")}</div>`;
  return `<div class="quiz">${head}${qStep===0?`<div class="kicker">Собери свой план · 1 минута</div>`:""}<h1 class="qq">${s.q}</h1>${body}
    ${qStep===0?`<button class="btn ghost" onclick="ownStart()">У меня своя программа →</button>`:""}</div>`;
}
function qGo(d){qStep=Math.max(0,Math.min(QS.length-1,qStep+d));saveDraft();render();window.scrollTo(0,0)}
let qT=null;
function qPick(k,v){if(k==="sex"&&draft.sex!==v)draft.focus=null;draft[k]=v;if(k==="place"||k==="sex")draft.split=null;saveDraft();render();clearTimeout(qT);qT=setTimeout(()=>qGo(1),200)}   // выбрал — сразу дальше
function qSetDays(n){draft.days=n;draft.wdays=[...DEF_WDAYS[n]];draft.split=null;saveDraft();render()}
function qDays(){
  const ok=draft.wdays.length===draft.days;
  return `<div class="qnums">${[2,3,4,5,6].map(n=>`<button class="opt ${draft.days===n?"on":""}" onclick="qSetDays(${n})">${n}</button>`).join("")}</div>
    ${draft.level==="new"&&draft.days>=5?`<div class="card warn small">Новичку обычно хватает 3–4 тренировок: мышцы растут во время отдыха. Но выбор за тобой.</div>`:""}
    <h2>В какие дни?</h2>${wdPicker(draft.wdays,"toggleDraftWd")}
    <div class="muted small" style="margin-top:10px">${ok?"По этим дням будет гореть твой огонёк 🔥":`Выбери ${draft.days} ${plural(draft.days,"день","дня","дней")} (сейчас ${draft.wdays.length})`}</div>
    <button class="btn" ${ok?"":"disabled"} onclick="qGo(1)">Дальше</button>`;
}
function qPain(){
  const P=draft.pain??[];
  return `<p class="muted">Уберём упражнения, которые туда грузят, и поставим похожие. На следующем экране покажем, что поменяли — решишь сам.</p>
    <div class="qlist">${PAIN_AREAS.map(([v,t])=>`<button class="qopt ${P.includes(v)?"on":""}" onclick="qPainArea('${v}')">
      <span class="qic qchk">${P.includes(v)?"✓":""}</span><b class="grow">${t}</b></button>`).join("")}
    <button class="qopt ${P.length?"":"on"}" onclick="draft.pain=[];draft.painOff=[];saveDraft();qGo(1)"><span class="qic">👍</span><b class="grow">Ничего не болит</b></button></div>
    ${P.length?`<button class="btn" onclick="qGo(1)">Дальше</button>`:""}`;
}
function qFocus(){
  if(draft.focus==null) draft.focus=draft.sex==="f"?["glutes"]:[];   // девушкам ягодицы отмечены заранее — можно снять
  const F=draft.focus;
  return `<p class="muted">Выбери до двух — добавим на них упражнение в тех днях, где они работают. Можно без акцента.</p>
    <div class="qlist">${FOCUS.map(([v,ic,t])=>`<button class="qopt ${F.includes(v)?"on":""}" onclick="qFocusPick('${v}')">
      <span class="qic qchk">${F.includes(v)?"✓":ic}</span><b class="grow">${t}</b></button>`).join("")}
    <button class="qopt ${F.length?"":"on"}" onclick="draft.focus=[];draft.split=null;saveDraft();qGo(1)"><span class="qic">⚖️</span><b class="grow">Равномерно, без акцента</b></button></div>
    ${F.length?`<button class="btn" onclick="qGo(1)">Дальше</button>`:""}`;
}
function qFocusPick(a){
  let F=[...(draft.focus??[])]; F=F.includes(a)?F.filter(x=>x!==a):[...F,a];
  if(F.length>2) F=F.slice(-2);    // максимум два: самый старый выбор уходит
  draft.focus=F; draft.split=null; saveDraft(); render();
}
function qPainArea(a){const P=new Set(draft.pain??[]);P.has(a)?P.delete(a):P.add(a);draft.pain=[...P];saveDraft();render()}
function qPainOff(e){const S=new Set(draft.painOff??[]);S.has(e)?S.delete(e):S.add(e);draft.painOff=[...S];saveDraft();render()}
function qDone(){
  const L=progsFor(draft.place??"gym",draft.days), rec=recProg();
  if(!L.find(p=>p.id===draft.split)) draft.split=rec.id;
  const prog=L.find(p=>p.id===draft.split), tm=draft.time??60, place=PLACES.find(x=>x[0]===draft.place)??PLACES[0];
  const dex=prog.d.map(id=>addFocus(fitTime(DAYS[id].ex,id,tm),draft,tm)), nEx=Math.round(dex.reduce((a,x)=>a+x.length,0)/dex.length);
  // замены из-за боли по всей программе (одно упражнение — одна строка)
  const sw=[], seen=new Set();
  const keep=[];
  for(const ex of dex){const pm=painMap(ex,{...draft,painOff:[]});for(const e in pm) if(!seen.has(e)){seen.add(e);(pm[e].to?sw:keep).push([e,pm[e]])}}
  const off=new Set(draft.painOff??[]), sets=draft.level==="new"&&(draft.goal==="mass"||draft.goal==="strength")?SETS.mass:SETS[draft.goal??"mass"];
  const notes=[
    `Цель — ${GOALS[draft.goal??"mass"].toLowerCase()}: в базовых упражнениях <b>${sets}</b>`,
    tm<=45?"Под 45 минут: по 5 упражнений, только главное":tm>=90?"Под полтора часа: +2 упражнения в день и +1 подход в базовых":`Около часа: ${nEx} ${plural(nEx,"упражнение","упражнения","упражнений")} в день`,
    draft.sex==="f"&&prog.id.includes("glute")?"Программа с упором на ноги и ягодицы, плюс спина и плечи для осанки":"",
    draft.focus?.length?`Акцент: ${draft.focus.map(a=>FOCUS.find(x=>x[0]===a)[2].toLowerCase()).join(" и ")} — +1 упражнение в днях, где ${draft.focus.length>1?"они работают":"эта группа работает"}`:"",
    draft.place&&draft.place!=="gym"?`Только то, что можно сделать ${draft.place==="street"?"на турниках и брусьях":draft.place==="homedb"?"дома с гантелями":"дома без инвентаря"}`:"",
    {new:"Первые 2–4 недели — лёгкие веса, учим технику",back:"Первые 2 недели — на подход меньше и ~60% от прежних весов",
     plateau:"Включаем прогрессию: приложение подскажет, когда добавлять вес или повторы"}[draft.level]??""
  ].filter(Boolean);
  const areas=(draft.pain??[]).map(a=>PAIN_WHY[a]).join(", ");
  return `<div class="card wcard"><div class="kicker">${place[1]} ${place[2]} · ${draft.days} ${plural(draft.days,"раз","раза","раз")} в неделю · ~${tm} мин</div>
      <h2 style="margin:6px 0 4px">${esc(prog.t)}</h2><div class="muted small">${esc(prog.about)} ~${nEx} ${plural(nEx,"упражнение","упражнения","упражнений")} в день.</div>
      <div class="small" style="margin-top:8px">🔥 ${wdText(draft.wdays)}</div></div>
    <h2>Что мы учли</h2><div class="card qnotes">${notes.map(t=>`<div>✓ ${t}</div>`).join("")}</div>
    ${draft.pain?.length?`<h2>Бережём ${areas}</h2>
      ${sw.length?`<p class="muted small">Нажми на строку, если хочешь оставить упражнение как было.</p><div class="qlist">${sw.map(([e,x])=>`<button class="qswap ${off.has(e)?"":"on"}" onclick="qPainOff('${e}')">
        <span class="qic qchk">${off.has(e)?"":"✓"}</span><span class="grow"><s class="muted">${esc(X(e).n)}</s><br>→ <b>${esc(X(x.to).n)}</b></span></button>`).join("")}</div>`
        :keep.length?"":`<div class="card small">В этой программе нет упражнений, которые сильно грузят ${areas}. Менять ничего не нужно.</div>`}
      ${keep.length?`<div class="card small">⚠️ Без хорошей замены: ${keep.map(([e,x])=>`<b>${esc(X(e).n)}</b> (грузит ${PAIN_WHY[x.a]})`).join(", ")}. Делай в комфортной амплитуде без боли или пропусти.</div>`:""}
      <div class="card warn small">Если болит сильно или дольше пары недель — сначала к врачу. Упражнение вызывает боль — пропусти его.</div>`:""}
    ${draft.level==="plateau"?`<div class="card"><h3>Почему может не быть роста</h3><div class="small qnotes">
      <div>• Одни и те же веса месяцами — мышцам нечем удивиться</div><div>• Подходы «для галочки», без усилия в последних повторах</div>
      <div>• Мало сна (меньше 7 ч) или белка (меньше ~1,6 г на кг)</div><div>• Программа меняется слишком часто — держи одну 8–12 недель</div></div>
      <div class="muted small" style="margin-top:6px">Подробнее — в «Гайдах»: «Тренируюсь, но не расту».</div></div>`:""}
    ${draft.goal==="lose"?`<div class="card small">🔥 Худеют на кухне: небольшой дефицит калорий и 7–10 тыс. шагов. Силовые нужны, чтобы уходил жир, а не мышцы.</div>`:""}
    ${draft.place==="street"&&draft.level==="new"?`<div class="card small">🤸 Не подтягиваешься пока? Открой упражнение и нажми замену: там австралийские подтягивания и вис на лопатках.</div>`:""}
    <details class="card qother"><summary>Выбрать другую схему</summary>${L.map(p=>`<div class="card pick ${p.id===draft.split?"sel":""}" onclick="draft.split='${p.id}';saveDraft();render()">
      <h3>${esc(p.t)}${p.id===rec.id?` <span class="badge">⭐ Советуем</span>`:""}</h3><div class="muted small">${esc(p.about)}</div></div>`).join("")}</details>
    <button class="btn" onclick="makePlan()">Начать</button>`;
}
function makePlan(){
  const {wdays:wd,...rest}=draft;
  profile={...rest,goal:rest.goal??"mass",level:rest.level??"new",place:rest.place??"gym",time:rest.time??60,swaps:{},wdHist:[{from:0,wd:[...wd].sort()}]};
  draft={...DRAFT0};qStep=0;try{localStorage.removeItem("draft");localStorage.removeItem("qstep")}catch{}
  save("profile",profile);tab="today";render();window.scrollTo(0,0)}
function ownStart(){const {wdays:wd,...rest}=draft;
  profile={...rest,goal:rest.goal??"mass",level:"stuck",place:rest.place??"gym",time:rest.time??60,split:recProg().id,swaps:{},wdHist:[{from:0,wd:[...wd].sort()}]};
  draft={...DRAFT0};qStep=0;try{localStorage.removeItem("draft");localStorage.removeItem("qstep")}catch{}
  save("profile",profile);newProg()}
function redoQuiz(){
  if(!confirm("Пройти анкету заново? Дневник и прогресс сохранятся.")) return;
  const {sex,goal,level,place,time,pain,painOff,days,focus}=profile;     // прошлые ответы подставим — проще поменять одно
  draft={...DRAFT0,sex,goal,level,place,time:time??null,focus:focus??null,pain:pain??[],painOff:painOff??[],days:Math.min(6,Math.max(2,days||3)),wdays:[...wdaysNow()]};
  if(draft.wdays.length!==draft.days) draft.wdays=[...DEF_WDAYS[draft.days]];
  qStep=0;saveDraft();profile=null;save("profile",null);render()}

/* ---------- Сегодня ---------- */
function weekKey(d){const t=new Date(d);t.setHours(0,0,0,0);t.setDate(t.getDate()-((t.getDay()+6)%7));return t.getTime()}
function streak(){
  const S=new Set(sessions.map(s=>weekKey(s.ts)));
  let d=new Date(); if(!S.has(weekKey(d))) d.setDate(d.getDate()-7);
  let n=0; while(S.has(weekKey(d))){n++;d.setDate(d.getDate()-7)} return n;
}
const thisWeek=()=>sessions.filter(s=>weekKey(s.ts)===weekKey(Date.now())).length;
let pickDay=null;
function todayView(){
  const d=days(); if(pickDay>=d.length) pickDay=null;
  const i=pickDay??nextDayIdx(), day=d[i];
  const date=new Date().toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long"});
  const mins=Math.round(day.tg.reduce((a,t)=>a+t.sets,0)*2.5/5)*5;
  const work=`<div class="card wcard"><div class="kicker">${date}</div><h1>День ${i+1}: ${esc(day.t)}</h1>
    <div class="muted small">${esc(curProg().t)} · ${day.ex.length} ${plural(day.ex.length,"упражнение","упражнения","упражнений")} · ~${mins} мин</div>
    <div class="list">${day.ex.map((e,j)=>{const t=day.tg[j],s=suggest(e,t);
      return exRow(e,t.s,`openEx('${e}',${i},${j})`,`<div class="muted small">${s.prev?"прошлый: "+s.prev:gx("ещё не делал","ещё не делала")}</div>`)}).join("")}</div>
    <button class="btn big" onclick="startWorkout(${i})">Начать тренировку</button>
    <button class="btn ghost" onclick="openPair(${i})">👥 Тренироваться вдвоём</button>
    ${d.length>1?`<details class="other"><summary>Выбрать другой день</summary><div class="opts">${d.map((x,j)=>
      `<button class="opt ${j===i?"on":""}" onclick="pickDay=${j};render()">День ${j+1}: ${esc(x.t)}</button>`).join("")}</div></details>`:""}
    <p class="muted small" style="margin:6px 0 0">Перед тренировкой: 5–10 мин кардио + 1–2 лёгких разминочных подхода.</p></div>`;
  const recov=pickDay===null?recoveryCard():"";        // день отдыха: главное — восстановление
  return `${profile.injury&&!profile.pain?`<div class="card warn">Раз есть травмы или боли — перед началом покажись врачу. Если упражнение вызывает боль, пропусти его.</div>`:""}
  ${weekStrip()}${streakBanner(streakInfo())}${guestBanner()||installBanner()}
  ${recov?`${recov}<button class="btn ghost" onclick="pickDay=${i};render()">Всё равно потренироваться</button>`:work}`;
}

/* ---------- План ---------- */
function planView(){
  const seg=`<div class="seg"><button class="${planMode==="cur"?"on":""}" onclick="planMode='cur';render()">Текущая</button>
    <button class="${planMode==="mine"?"on":""}" onclick="planMode='mine';render()">Мои программы</button></div>`;
  return seg+(planMode==="mine"?mineView():curView());
}
function curView(){
  const p=curProg();
  const tips={new:"Первые 2–4 недели бери лёгкий вес и учи технику.",
    back:"Первые 2 недели делай на 1 подход меньше и бери ~60% от прежних весов. Мышцы вспомнят быстро, связки — медленнее.",
    stuck:"Записывай каждый подход — приложение подскажет, когда добавлять вес.",
    plateau:"Главное — прогрессия: каждую неделю-две +1 повтор или +вес. Записывай подходы — приложение подскажет, когда прибавлять. Подробнее — в гайде «Тренируюсь, но не расту»."};
  return `<div class="hero"><div class="kicker">${p.days.length} дн. в неделю${p.custom?" · своя":""}</div><h1>${esc(p.t)}</h1><p class="muted">${esc(p.about)}</p></div>
  <button class="card setrow" onclick="tab='account';render()"><span>🔥 ${wdText(wdaysNow())}</span><span>⏱ Отдых: ${(REST.find(r=>r[0]===(profile.rest??"norm"))??REST[1])[1].toLowerCase()}</span><span class="acc">›</span></button>
  ${p.custom?"":`<div class="card small">Подходы × повторы: <b class="acc">${baseSets()}</b> в базовых. ${tips[profile.level]??""}
    <div class="muted" style="margin-top:6px">📍 ${(PLACES.find(x=>x[0]===(profile.place??"gym"))??PLACES[0])[2]} · ⏱ ~${profile.time??60} мин${profile.pain?.length?` · 🩹 бережём ${profile.pain.map(a=>PAIN_WHY[a]).join(", ")}`:""}</div></div>`}
  ${days().map((d,i)=>`<h2>День ${i+1} — ${esc(d.t)}</h2><div class="list">${d.ex.map((e,j)=>
    exRow(e,d.tg[j].s,`openEx('${e}',${i},${j})`,e!==d.orig[j]?`<div class="small acc">заменено</div>`
      :d.pain?.[d.raw[j]]?.to?`<div class="small acc">🩹 вместо «${esc(X(d.raw[j]).n)}» — бережём ${PAIN_WHY[d.pain[d.raw[j]].a]}</div>`
      :d.pain?.[d.raw[j]]?`<div class="small" style="color:var(--warn)">⚠️ грузит ${PAIN_WHY[d.pain[d.raw[j]].a]} — делай аккуратно или пропусти</div>`:"")).join("")}</div>`).join("")}
  ${p.custom?`<button class="btn" onclick="editProg('${profile.custom}')">Редактировать программу</button>
    <button class="btn ghost" onclick="useProg(null)">Вернуться к программе из анкеты</button>`
   :`<button class="btn" onclick="copyProg()">Изменить под себя</button>
    <button class="btn ghost" onclick="redoQuiz()">Пройти анкету заново</button>`}
  <p class="muted small">Это общий план, не замена тренеру или врачу.</p>`;
}
function mineView(){
  const ids=Object.keys(myProgs);
  return `<div class="hero"><h1>Мои программы</h1><p class="muted">Собери свою программу или переделай нашу.</p></div>
  ${ids.map(id=>{const p=myProgs[id],on=profile.custom===id;return `<div class="card ${on?"sel":""}"><h3>${esc(p.name)}</h3>
    <div class="muted small">${p.days.length} дн. · ${p.days.reduce((a,d)=>a+d.ex.length,0)} упражнений${on?" · <span class='acc'>сейчас используешь</span>":""}</div>
    <div class="row" style="margin-top:10px">${on?"":`<button class="opt on" onclick="useProg('${id}')">Использовать</button>`}
      <button class="opt" onclick="editProg('${id}')">Изменить</button></div></div>`}).join("")}
  ${ids.length?"":`<div class="card muted">Пока нет своих программ.</div>`}
  <button class="btn" onclick="newProg()">+ Создать программу</button>
  <button class="btn ghost" onclick="openImport()">📋 Вставить из заметок</button>
  <button class="btn ghost" onclick="copyProg()">Скопировать текущую и изменить</button>`;
}
function useProg(id){profile.custom=id;save("profile",profile);pickDay=null;planMode="cur";tab="plan";render()}

/* ---------- Конструктор программы ---------- */
const cfgOf=t=>({sets:t.sets,lo:t.lo,hi:t.hi,sec:t.sec});
function newProg(){ED={id:null,name:"",days:[{t:"День 1",ex:[]}]};tab="edit";render()}
function copyProg(){const p=curProg();
  ED={id:null,name:p.t+" (моя)",days:days().map(d=>({t:d.t,ex:d.ex.map((e,j)=>({id:e,...cfgOf(d.tg[j])}))}))};tab="edit";render()}
function editProg(id){ED=JSON.parse(JSON.stringify({id,...myProgs[id]}));tab="edit";render()}
function editView(){
  return `<div class="hero"><div class="kicker">${ED.id?"Редактирование":"Новая программа"}</div><h1>Конструктор</h1></div>
  <label class="lbl">Название<input class="txt" value="${esc(ED.name)}" placeholder="Например: Мой сплит" oninput="ED.name=this.value"></label>
  ${ED.days.map((d,di)=>`<div class="card eday">
    <div class="row"><input class="txt" value="${esc(d.t)}" oninput="ED.days[${di}].t=this.value" aria-label="Название дня">
      <button class="ib" onclick="edDelDay(${di})" aria-label="Удалить день">✕</button></div>
    ${d.ex.map((e,ei)=>`<div class="erow"><div class="ename">${nm(e.id)}</div>
      <div class="ectl"><button class="cfgb" onclick="openCfg(${di},${ei})">${tstr(e)}${e.sec?"":" повт"} ✎</button>
        <button class="ib" onclick="edMove(${di},${ei},-1)" aria-label="Выше">↑</button>
        <button class="ib" onclick="edMove(${di},${ei},1)" aria-label="Ниже">↓</button>
        <button class="ib" onclick="ED.days[${di}].ex.splice(${ei},1);render()" aria-label="Удалить">✕</button></div></div>`).join("")}
    <button class="opt" style="margin-top:10px" onclick="openPicker(${di})">+ Упражнение</button></div>`).join("")}
  <button class="btn ghost" onclick="ED.days.push({t:'День '+(ED.days.length+1),ex:[]});render()">+ Добавить день</button>
  <div id="err" class="err"></div>
  <button class="btn big" onclick="edSave()">Сохранить и использовать</button>
  <div class="row links"><button class="link" onclick="ED=null;tab='plan';render()">Отмена</button>
    ${ED.id?`<button class="link" onclick="edDelete()">Удалить программу</button>`:""}</div>`;
}
function edNum(di,ei,f,v){ED.days[di].ex[ei][f]=v}
function edMove(di,ei,dir){const a=ED.days[di].ex,j=ei+dir;if(j<0||j>=a.length)return;[a[ei],a[j]]=[a[j],a[ei]];render()}
function edDelDay(di){if(ED.days.length===1)return alert("Должен остаться хотя бы один день");
  if(!ED.days[di].ex.length||confirm("Удалить день «"+ED.days[di].t+"»?")){ED.days.splice(di,1);render()}}
function edSave(){
  const err=m=>{$("#err").textContent=m;$("#err").scrollIntoView({block:"center"})};
  ED.name=ED.name.trim(); if(!ED.name) return err("Придумай название программы");
  for(const [i,d] of ED.days.entries()){
    d.t=d.t.trim()||"День "+(i+1);
    if(!d.ex.length) return err(`В дне «${d.t}» нет упражнений`);
    for(const e of d.ex){
      e.sets=+e.sets;e.lo=+e.lo;e.hi=+e.hi;
      if(!(e.sets>=1&&e.sets<=10&&Number.isInteger(e.sets))) return err(`${X(e.id).n}: подходов должно быть от 1 до 10`);
      if(!(e.lo>=1&&e.hi>=e.lo&&e.hi<=(e.sec?600:100))) return err(`${X(e.id).n}: проверь повторы (от меньшего к большему)`);
    }
  }
  const id=ED.id??"p"+Date.now(); const {id:_,...data}=ED;
  if(ED.id&&profile.swaps) for(const k in profile.swaps) if(k.startsWith(id+"|")) delete profile.swaps[k]; // программа изменилась — старые замены сбрасываем
  myProgs[id]=data;save("myprogs",myProgs);ED=null;useProg(id);
}
function edDelete(){if(!confirm("Удалить программу «"+ED.name+"»? Дневник и прогресс сохранятся."))return;
  delete myProgs[ED.id];save("myprogs",myProgs);if(profile.custom===ED.id)profile.custom=null;save("profile",profile);
  ED=null;planMode="mine";tab="plan";render()}

/* Выбор упражнения для конструктора */
let pq="",pg="Все";
function openPicker(di){pickDi=di;pickCb=null;pickHint="";pq="";pg="Все";drawPicker();$("#dlg").showModal()}
function drawPicker(){
  const g=GROUPS[pg], q=pq.trim().toLowerCase();
  const all=[...Object.keys(EX),...Object.keys(myEx)].filter(id=>(!g||(MG[id]??[]).some(m=>g.includes(m)))&&(!q||X(id).n.toLowerCase().includes(q)));
  $("#dlg").innerHTML=`<button class="x" onclick="$('#dlg').close()" aria-label="Закрыть">✕</button>
    <h2 style="margin-top:0">${pickCb?"Какое это упражнение?":"Добавить упражнение"}</h2>${pickHint&&pickCb?`<div class="muted small" style="margin-bottom:8px">В заметке: «${esc(pickHint)}»</div>`:""}
    <input class="txt" id="pqi" placeholder="Поиск: жим, тяга, присед…" value="${esc(pq)}" oninput="pq=this.value;drawPicker();const i=$('#pqi');i.focus();i.setSelectionRange(i.value.length,i.value.length)">
    <div class="opts scroll">${["Все",...Object.keys(GROUPS)].map(f=>`<button class="opt ${f===pg?"on":""}" onclick="pg='${f}';drawPicker()">${f}</button>`).join("")}</div>
    <div class="list">${all.map(id=>exRow(id,"+",`pickerAdd('${id}')`,`<div class="muted small">${esc(X(id).m)}</div>`)).join("")||`<div class="ex muted">Ничего не нашлось</div>`}</div>
    <h3>Нет в списке? Добавь своё</h3>
    <div class="row"><input class="txt" id="own" placeholder="Название упражнения"><button class="opt on" style="flex:none" onclick="addOwnEx()">Добавить</button></div>`;
}
function pickerAdd(id){if(pickCb){const f=pickCb;pickCb=null;$("#dlg").close();f(id);return render()}
  const t=EX[id]?target(id):mkT({sets:3,lo:8,hi:12});ED.days[pickDi].ex.push({id,...cfgOf(t)});$("#dlg").close();render()}
function addOwnEx(){const n=$("#own").value.trim(); if(!n) return $("#own").focus(); pickerAdd(ownEx(n))}

/* ---------- Библиотека ---------- */
function libView(){
  const g=GROUPS[libFilter];
  const list=[...Object.keys(EX),...(g?[]:Object.keys(myEx))].filter(id=>!g||(MG[id]??[]).some(m=>g.includes(m)));
  return `<p class="muted small" style="margin-top:0">${Object.keys(EX).length} упражнений с фото и техникой</p>
  <div class="opts scroll">${["Все",...Object.keys(GROUPS)].map(f=>`<button class="opt ${f===libFilter?"on":""}" onclick="libFilter='${f}';render()">${f}</button>`).join("")}</div>
  <div class="list">${list.map(id=>exRow(id,"›",`openEx('${id}')`,`<div class="muted small">${esc(X(id).m)}</div>`)).join("")}</div>`;
}

/* ---------- Карточка упражнения ---------- */
function openEx(id,di,ei){
  const e=X(id), slot=di!=null, hist=[...new Set(logs.filter(l=>l.ex===id).map(l=>l.sid??l.date))].slice(-5).reverse();
  const pl=profile?.place??"gym", here=slot&&pl!=="gym"?atPlace(pl):null;   // дома и на турниках — только то, что есть под рукой
  const day=slot?days()[di]:null, wk=slot&&W&&W.dayIdx===di&&W.prog===progKey();
  const tmpOrig=wk&&W.tmp[ei]?day.ex[ei]:null;     // замена «только сегодня» — вернуть можно к упражнению из программы
  const orig=slot?(tmpOrig??day.orig[ei]):null;
  const inDay=new Set(slot?[...day.ex,...(wk?W.ex:[])]:[]);   // то, что уже есть в этот день, не предлагаем — иначе будет два одинаковых
  const alts=(ALT[id]??[]).filter(a=>(!here||here.has(a))&&!inDay.has(a));
  $("#dlg").innerHTML=`<button class="x" onclick="$('#dlg').close()" aria-label="Закрыть">✕</button>
    <h2 style="margin-top:0">${esc(e.n)}</h2><div class="muted">${esc(e.m)}</div>
    ${EX[id]?`<div class="pics"><figure><img src="${img(id,0)}" alt=""><figcaption>начало</figcaption></figure>
      <figure><img src="${img(id,1)}" alt=""><figcaption>конец</figcaption></figure></div>${muscleMap(MG[id]??[])}`:""}
    ${e.cues.length?`<h3>Как делать</h3><ul>${e.cues.map(c=>`<li>${esc(c)}</li>`).join("")}</ul>`:""}
    ${e.err.length?`<h3 class="acc">Частые ошибки</h3><ul>${e.err.map(c=>`<li>${esc(c)}</li>`).join("")}</ul>`:""}
    ${alts.length||(slot&&orig!==id)?`<h3>${slot?(pl==="gym"?"Тренажёр занят? Замени на":"Хочешь заменить? Вот похожие"):"Похожие упражнения"}</h3><div class="opts">${alts.map(a=>slot
      ?`<button class="opt" onclick="${wk?"swapAsk":"swapEx"}(${di},${ei},'${a}')">${nm(a)}</button>`
      :`<button class="opt" onclick="openEx('${a}')">${nm(a)}</button>`).join("")}
      ${slot&&orig!==id?`<button class="opt on" onclick="${tmpOrig?`swapToday(${ei},null)`:`swapEx(${di},${ei},null)`}">Вернуть: ${nm(orig)}</button>`:""}</div>
      ${slot&&!wk?`<p class="muted small">Замена сохранится в программе.</p>`:""}`:""}
    ${hist.length?`<h3>История</h3>${hist.map(k=>{const ls=logs.filter(l=>l.ex===id&&(l.sid??l.date)===k);
      return `<div class="muted small">${esc(ls[0].date)}: ${ls.map(l=>(l.sec??target(id).sec)?l.r+" с":wSh(l)+"×"+l.r).join(", ")}</div>`}).join("")}`:""}
    ${EX[id]?`<p class="muted small">Фото: Free Exercise DB (public domain)</p>`:""}`;
  if(!$("#dlg").open)$("#dlg").showModal();
  $("#dlg").scrollTop=0;
}
function swapAsk(di,ei,to){   // во время тренировки: заменить только сегодня или в программе
  $("#dlg").innerHTML=`<button class="x" onclick="$('#dlg').close()" aria-label="Закрыть">✕</button>
    <h2 style="margin-top:0">Заменить на «${nm(to)}»</h2>
    <div class="col">
      <button class="btn" onclick="swapToday(${ei},'${to}')">Только сегодня</button>
      <button class="btn ghost" onclick="swapEx(${di},${ei},'${to}')">Навсегда в программе</button>
    </div>
    <p class="muted small">«Только сегодня» — если тренажёр занят. «Навсегда» — если упражнение не подходит, и в следующий раз будет замена.</p>`;
  $("#dlg").scrollTop=0;
}
function wSync(){   // пересобрать упражнения тренировки из плана, сохранив порядок и замены «только сегодня»
  const d=days()[W.dayIdx];
  W.ex=W.sl.map(k=>W.tmp[k]??d.ex[k]); W.tg=W.sl.map(k=>W.tmp[k]?target(W.tmp[k]):d.tg[k]);
  W.set=Math.min(setsDone(W.i)+1,W.tg[W.i].sets); save("workout",W);
}
function swapToday(ei,to){
  if(to) W.tmp[ei]=to; else delete W.tmp[ei];
  wSync(); $("#dlg").close(); render();
}
function swapEx(di,ei,to){
  profile.swaps=profile.swaps??{};
  const k=slotKey(di,ei); if(to&&to!==days()[di].orig[ei]) profile.swaps[k]=to; else delete profile.swaps[k];
  save("profile",profile);
  if(W&&W.dayIdx===di&&W.prog===progKey()){delete W.tmp[ei]; wSync()}
  $("#dlg").close();render();
}

/* ================= Режим тренировки ================= */
let audio;
function beep(){
  try{navigator.vibrate?.([300,150,300])}catch{}
  try{const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=880;o.connect(g);g.connect(audio.destination);
    g.gain.setValueAtTime(.3,audio.currentTime);o.start();o.stop(audio.currentTime+.5)}catch{}
}
function startWorkout(i){
  try{audio=audio??new (window.AudioContext||window.webkitAudioContext)()}catch{}
  const d=days()[i];
  W={dayIdx:i,prog:progKey(),title:d.t,ex:d.ex,tg:d.tg,sl:d.ex.map((_,k)=>k),skip:[],tmp:{},i:0,set:1,sid:"s"+Date.now(),start:Date.now(),restUntil:null};
  save("workout",W);pickDay=null;tab="workout";render();
}
function workoutView(){
  if(summary) return summaryView();
  const ex=W.ex[W.i], t=W.tg[W.i], s=suggest(ex,t);
  const done=logs.filter(l=>l.sid===W.sid&&l.ex===ex);
  const nd=W.ex.filter((_,j)=>isDoneAt(j)).length;
  const bar=`<div class="wbar"><span>${esc(W.title)} · ${Math.min(nd+1,W.ex.length)}/${W.ex.length}</span><button class="link" onclick="endWorkout()">Завершить</button></div>
    <div class="prog"><i style="width:${Math.round(nd/W.ex.length*100)}%"></i></div>`;
  if(W.restUntil){
    return `${bar}<div class="rest"><div class="kicker">Отдых</div><div id="cd" class="cd">--:--</div>
      <div class="muted">Дальше: подход ${W.set} из ${t.sets} — ${nm(ex)}</div>
      <div class="row"><button class="btn ghost" onclick="W.restUntil-=30000;save('workout',W);tick()">−30 с</button>
      <button class="btn ghost" onclick="W.restUntil+=30000;save('workout',W);tick()">+30 с</button>
      <button class="btn" onclick="W.restUntil=null;save('workout',W);render()">Поехали</button></div></div>`;
  }
  const tech=`openEx('${ex}',${W.prog===progKey()?W.dayIdx:"undefined"},${W.sl[W.i]})`;
  return `${bar}${EX[ex]?`<div class="anim" onclick="${tech}"><img src="${img(ex,0)}" alt=""><img class="b" src="${img(ex,1)}" alt=""></div>`:""}
    <button class="techbtn" onclick="${tech}">📖 Техника и замена</button>
    <h1 class="wname">${nm(ex)}</h1>
    <div class="setinfo"><b class="acc">Подход ${W.set} из ${t.sets}</b><span>цель: ${t.lo===t.hi?t.lo:t.lo+"–"+t.hi}${t.sec?" с":" повт."}</span></div>
    <div class="card small ${s.up?"up":""}">${s.prev?`Прошлый раз: <b>${s.prev}</b><br>`:""}${s.text}</div>
    ${done.length?`<div class="muted small">Сегодня: ${done.map(l=>t.sec?l.r+" с":wSh(l)+"×"+l.r).join(", ")}</div>`:""}
    ${W.pair?`<div class="small" style="margin-top:10px"><b>🙋 Ты</b></div>`:""}
    <div class="row inputs">${t.sec?"":`<label><span class="wlab">Вес${unitSeg(ex)}</span><input id="w" type="number" inputmode="decimal" step="0.5" value="${wPre(ex,done,s)}"></label>`}
      <label>${t.sec?"Секунд":"Повторы"}<input id="r" type="number" inputmode="numeric" value="${s.r||""}"></label></div>
    ${W.pair?pairBlock(ex,t):""}
    <div id="err" class="err"></div>
    <button class="btn big" onclick="doneSet()">${W.pair?"Подходы сделаны":"Подход сделан"}</button>
    <div class="row links"><button class="link" onclick="orderView()">Поменять порядок</button>
      <button class="link" onclick="skipAsk()">Пропустить упражнение</button></div>`;
}
/* Кг или lb: запоминается для каждого упражнения (у тренажёра своя шкала) */
function unitSeg(ex){const u=unitOf(ex);
  return `<span class="seg">${[["kg","кг"],["lb","lb"]].map(([k,t])=>`<button type="button" class="${u===k?"on":""}" onclick="setUnit(event,'${ex}','${k}')">${t}</button>`).join("")}</span>`}
function wPre(ex,done,s){   // что подставить в поле веса — только если единицы совпадают, иначе пусто (не пересчитываем за человека)
  const u=unitOf(ex), last=done[done.length-1];
  if(last) return (last.u==="lb"?"lb":"kg")===u?last.w:"";
  return s.w!==""&&(s.u??"kg")===u?s.w:"";
}
function setUnit(ev,ex,u){
  ev.preventDefault(); ev.stopPropagation();
  if(unitOf(ex)===u) return;
  profile.units={...(profile.units??{}),[ex]:u}; save("profile",profile);
  const keep=["#r","#pr"].map(q=>[q,$(q)?.value]); render(); keep.forEach(([q,v])=>{if($(q)&&v)$(q).value=v});
}
function doneSet(){
  const ex=W.ex[W.i], t=W.tg[W.i];
  const w=t.sec?0:parseFloat(String($("#w").value).replace(",",".")), r=parseInt($("#r").value);
  if(!t.sec&&!(w>=0)) return $("#err").textContent="Введи вес (0, если без веса)";
  if(!(r>0)) return $("#err").textContent=t.sec?"Введи, сколько секунд держал":"Введи количество повторов";
  if(!pairLog(ex,t)) return;
  const u=unitOf(ex), L={ex,w,r,sec:t.sec,date:today(),ts:Date.now(),sid:W.sid}; if(!t.sec&&u==="lb") L.u="lb";
  logs.push(L);save("logs",logs);
  try{navigator.vibrate?.(30)}catch{}
  if(isPR(L)){toast(`🏆 <b>Новый рекорд!</b> ${nm(ex)}: ${t.sec?r+" с":wTxt(w,L.u)+" × "+r}`);try{navigator.vibrate?.([80,50,80,50,160])}catch{}}
  if(W.set<t.sets){W.set++;W.restUntil=Date.now()+restSec(ex,t)*1000}
  else{const j=nextPending(); if(j==null) return leftAsk(); wGo(j); W.restUntil=Date.now()+restSec(ex,t)*1000}
  save("workout",W);render();
}
/* Порядок упражнений: «сделать позже», переход к любому, возврат к пропущенным */
const setsDone=j=>logs.filter(l=>l.sid===W.sid&&l.ex===W.ex[j]).length;
const isDoneAt=j=>setsDone(j)>=W.tg[j].sets;
const isSkipAt=j=>W.skip.includes(W.sl[j]);
function wGo(j){W.i=j;W.set=Math.min(setsDone(j)+1,W.tg[j].sets);W.restUntil=null}
function wMove(from,to){for(const a of [W.ex,W.tg,W.sl]){const [x]=a.splice(from,1);a.splice(to,0,x)}}
function nextPending(){   // следующее несделанное и непропущенное (сначала дальше по списку, потом то, что раньше)
  const n=W.ex.length;
  for(let k=1;k<n;k++){const j=(W.i+k)%n; if(!isDoneAt(j)&&!isSkipAt(j)) return j}
  return null;
}
const leftover=()=>W.ex.map((_,j)=>j).filter(j=>!isDoneAt(j));
function skipAsk(){
  const ex=W.ex[W.i], more=nextPending()!=null;
  $("#dlg").innerHTML=`<button class="x" onclick="$('#dlg').close()" aria-label="Закрыть">✕</button>
    <h2 style="margin-top:0">Пропустить «${nm(ex)}»?</h2>
    <div class="col">
      ${more?`<button class="btn" onclick="skipLater()">⏭ Сделать позже</button>`:""}
      <button class="btn ghost" onclick="skipNow()">Пропустить совсем</button>
      <button class="link" onclick="$('#dlg').close()">Отмена</button>
    </div>
    ${more?`<p class="muted small">«Сделать позже» — упражнение уйдёт в конец тренировки. Удобно, если тренажёр занят.</p>`:""}`;
  if(!$("#dlg").open)$("#dlg").showModal();
}
function skipLater(){
  W.skip=W.skip.filter(x=>x!==W.sl[W.i]); wMove(W.i,W.ex.length-1);
  const j=isDoneAt(W.i)||isSkipAt(W.i)?nextPending():W.i; wGo(j??W.i); save("workout",W); $("#dlg").close(); render();
}
function skipNow(){
  if(!isSkipAt(W.i)) W.skip.push(W.sl[W.i]);
  $("#dlg").close(); const j=nextPending(); if(j==null) return leftAsk();
  wGo(j); save("workout",W); render();
}
function leftAsk(){   // дошли до конца, но что-то пропущено или не доделано — спрашиваем, а не завершаем молча
  const left=leftover(); if(!left.length) return finish();
  save("workout",W);
  $("#dlg").innerHTML=`<h2 style="margin-top:0">Остались упражнения</h2>
    <div>${left.map(j=>`<div class="muted" style="margin:4px 0">· ${nm(W.ex[j])}${setsDone(j)?` — сделано ${setsDone(j)} из ${W.tg[j].sets}`:""}</div>`).join("")}</div>
    <div class="col" style="margin-top:14px">
      <button class="btn" onclick="backToLeft()">Вернуться к ним</button>
      <button class="btn ghost" onclick="$('#dlg').close();finish()">Завершить тренировку</button>
    </div>`;
  if(!$("#dlg").open)$("#dlg").showModal();
  render();
}
function backToLeft(){const j=leftover()[0]; W.skip=[]; wGo(j); save("workout",W); $("#dlg").close(); render()}
function orderView(){   // список упражнений: можно сразу перейти к любому
  $("#dlg").innerHTML=`<button class="x" onclick="$('#dlg').close()" aria-label="Закрыть">✕</button>
    <h2 style="margin-top:0">Порядок упражнений</h2>
    <p class="muted small">Тренажёр занят? Нажми на упражнение — сделаешь его сейчас, а текущее подождёт.</p>
    <div class="list">${W.ex.map((e,j)=>{const d=isDoneAt(j), cur=j===W.i, sk=isSkipAt(j);
      return `<button class="orow${cur?" cur":""}" ${d||cur?"disabled":""} onclick="wJump(${j})">
        <span class="oic">${d?"✓":cur?"▶":sk?"⏭":j+1}</span><span>${nm(e)}<span class="muted small">${d?"сделано":cur?"сейчас":sk?"пропущено":setsDone(j)?`сделано ${setsDone(j)} из ${W.tg[j].sets}`:""}</span></span></button>`}).join("")}</div>`;
  if(!$("#dlg").open)$("#dlg").showModal();
  $("#dlg").scrollTop=0;
}
function wJump(j){
  if(j===W.i||isDoneAt(j)) return;
  W.skip=W.skip.filter(x=>x!==W.sl[j]);
  const to=j<W.i?W.i-1:W.i; wMove(j,to); wGo(to); save("workout",W); $("#dlg").close(); render();
}
function endWorkout(){
  const n=logs.filter(l=>l.sid===W.sid).length;
  if(!n){if(confirm("Ни одного подхода не записано. Отменить тренировку?")){plogs=plogs.filter(l=>l.sid!==W.sid);save("plogs",plogs);W=null;save("workout",null);tab="today";render()}return}
  if(confirm("Завершить тренировку?")) finish();
}
function finish(){
  const ls=logs.filter(l=>l.sid===W.sid), w=W;
  const s={sid:w.sid,ts:w.start,date:today(),day:w.title,dayIdx:w.dayIdx,prog:w.prog,dur:Math.round((Date.now()-w.start)/60000)};
  sessions.push(s);save("sessions",sessions);
  W=null;save("workout",null);
  const ups=[...new Set(ls.map(l=>l.ex))].filter(e=>suggest(e,w.tg[w.ex.indexOf(e)]??target(e)).up).length;
  summary={...s,sets:ls.length,ton:ls.reduce((a,l)=>a+kgW(l)*(l.sec?0:l.r),0),ups,reward:rewardData(s.sid),pair:w.pair?pairSummary(w.sid,w.pair.name):null};
  render();
}
function summaryView(){
  const s=summary; if(s.reward) return rewardView(s);
  return `<div class="rest"><div class="kicker">Тренировка завершена</div><h1>Красава 🔥</h1>
    <div class="stats"><div class="stat"><div class="muted">Подходов</div><b>${s.sets}</b></div>
      <div class="stat"><div class="muted">Минут</div><b>${s.dur}</b></div>
      <div class="stat"><div class="muted">Тоннаж</div><b>${num(Math.round(s.ton))} кг</b></div></div>
    ${s.ups?`<div class="card up small">В ${s.ups} упр. ты выполнил цель — в следующий раз приложение предложит добавить вес.</div>`:""}
    <button class="btn big" onclick="summary=null;tab='today';render()">Готово</button></div>`;
}
let timer;
function tick(){
  clearInterval(timer);
  if(!W||!W.restUntil) return;
  const upd=()=>{const left=Math.max(0,Math.ceil((W.restUntil-Date.now())/1000));
    const el=$("#cd"); if(el) el.textContent=`${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}`;
    if(left<=0){clearInterval(timer);beep();W.restUntil=null;save("workout",W);render()}};
  upd();timer=setInterval(upd,250);
}

/* ---------- Прогресс ---------- */
function progressView(){
  const now=new Date(), y=now.getFullYear(), mo=now.getMonth();
  const daysIn=new Date(y,mo+1,0).getDate(), off=(new Date(y,mo,1).getDay()+6)%7;
  const trained=new Set(sessions.filter(s=>{const d=new Date(s.ts);return d.getFullYear()===y&&d.getMonth()===mo}).map(s=>new Date(s.ts).getDate()));
  const cal=`<div class="cal">${["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map(d=>`<span class="muted">${d}</span>`).join("")}
    ${"<span></span>".repeat(off)}${Array.from({length:daysIn},(_,i)=>`<span class="${trained.has(i+1)?"on":""} ${i+1===now.getDate()?"now":""}">${i+1}</span>`).join("")}</div>`;
  const used=[...new Set(logs.map(l=>l.ex))];
  if(!chartEx||!used.includes(chartEx)) chartEx=used[0]??null;
  return `  <div class="stats"><div class="stat"><div class="muted">Тренировок</div><b>${sessions.length}</b></div>
    <div class="stat"><div class="muted">Огонёк</div><b class="acc">🔥 ${streakInfo().count}</b></div>
    <div class="stat"><div class="muted">В этом месяце</div><b>${trained.size}</b></div></div>
  ${levelBlock()}
  <h2>${now.toLocaleDateString("ru-RU",{month:"long",year:"numeric"})}</h2>${cal}
  <h2>Рост по упражнению</h2>
  ${used.length?`<select onchange="chartEx=this.value;render()">${used.map(e=>`<option value="${e}" ${e===chartEx?"selected":""}>${nm(e)}</option>`).join("")}</select>${chart(chartEx)}`
    :`<div class="card muted">Начни первую тренировку — здесь появится график.</div>`}
  ${achBlock()}
  ${partnersCard()}
  ${sessions.length?`<h2>Последние тренировки</h2><div class="list">${[...sessions].reverse().slice(0,10).map(s=>
    `<div class="ex"><div class="grow"><div class="name">${esc(s.day)}</div><div class="muted small">${esc(s.date)} · ${num(s.dur)} мин</div></div></div>`).join("")}</div>`:""}`;
}
function chart(ex){
  const by={}; let sec=false;
  const L=logs.filter(l=>l.ex===ex), anyLb=L.some(l=>l.u==="lb");
  L.forEach(l=>{const s=l.sec??target(ex).sec;sec=s;const k=l.sid??l.date,v=s?+l.r:+kgW(l).toFixed(1);if(!by[k]||v>by[k].v)by[k]={v,d:l.date}});
  const pts=Object.values(by).slice(-12), u=sec?" с":" кг";
  if(pts.length<2) return `<div class="card muted small">Нужно минимум 2 тренировки с этим упражнением. Сейчас: ${pts.length?num(pts[0].v)+u:"—"}</div>`;
  const vs=pts.map(p=>p.v), mn=Math.min(...vs), mx=Math.max(...vs), H=140, Wd=320, pad=24;
  const Xp=i=>pad+i*(Wd-2*pad)/(pts.length-1), Y=v=>mx===mn?H/2:H-pad-(v-mn)/(mx-mn)*(H-2*pad);
  return `<div class="card"><svg viewBox="0 0 ${Wd} ${H}" class="chart">
    <polyline fill="none" stroke="#ff5a1f" stroke-width="3" points="${pts.map((p,i)=>Xp(i)+","+Y(p.v)).join(" ")}"/>
    ${pts.map((p,i)=>`<circle cx="${Xp(i)}" cy="${Y(p.v)}" r="4" fill="#ff5a1f"/>`).join("")}
    <text x="${Xp(0)}" y="${H-4}" text-anchor="start">${pts[0].d}</text><text x="${Xp(pts.length-1)}" y="${H-4}" text-anchor="end">${pts[pts.length-1].d}</text>
    <text x="${Xp(pts.length-1)}" y="${Y(pts[pts.length-1].v)-10}" text-anchor="end" class="hi">${num(pts[pts.length-1].v)}${u}</text></svg>
    <div class="muted small">Лучший результат за тренировку. Было ${num(pts[0].v)}, стало ${num(vs[vs.length-1])}${u}.${anyLb&&!sec?" Подходы в lb переведены в кг, чтобы сравнивать.":""}</div></div>`;
}

/* ---------- Гайды ---------- */
function guidesView(){
  return `<p class="muted" style="margin-top:0">Коротко о том, что важно знать новичку.</p>
  <button class="card guide pick" style="width:100%;text-align:left;color:var(--text);font:inherit" onclick="openInstall()"><b>📲 Как установить приложение на телефон</b></button>
  ${GUIDES.map(g=>`<details class="card guide"><summary>${g.t}</summary><ul>${g.b.map(x=>`<li>${x}</li>`).join("")}</ul></details>`).join("")}`;
}

/* Запуск — в конце auth.js (он подключается последним) */
