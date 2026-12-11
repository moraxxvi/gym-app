/* ================= Новые фичи: ввод цифр, вставка из заметок, отдых, вдвоём, гость ================= */

/* ---------- Подходы × повторы: большое окно с кнопками − / + и готовыми вариантами ---------- */
const PRESETS=[[3,8,12,false],[4,6,8,false],[3,12,15,false],[5,5,5,false],[3,10,10,false],[3,30,60,true]];
let CF=null;                                   // что сейчас настраиваем: {o:упражнение, done:что сделать после}
function openCfg(di,ei){openCfgObj(ED.days[di].ex[ei],render)}
function openCfgObj(o,done){CF={o,done};drawCfg();$("#dlg").showModal()}
function drawCfg(){
  const o=CF.o, title=o.id?nm(o.id):esc(o.name);
  const row=(f,label)=>`<div class="stp"><span>${label}</span><button class="sb" onclick="cfgStep('${f}',-1)" aria-label="Меньше">−</button>
    <input type="number" inputmode="numeric" value="${o[f]}" onfocus="this.select()" oninput="cfgSet('${f}',this.value)" aria-label="${label}">
    <button class="sb" onclick="cfgStep('${f}',1)" aria-label="Больше">+</button></div>`;
  $("#dlg").innerHTML=`<button class="x" onclick="cfgClose()" aria-label="Закрыть">✕</button>
    <h2 style="margin:0 30px 4px 0">${title}</h2><div class="muted small">Нажми готовый вариант или настрой кнопками</div>
    <div class="opts">${PRESETS.map(([s,l,h,sec])=>`<button class="opt ${+o.sets===s&&+o.lo===l&&+o.hi===h&&!!o.sec===sec?"on":""}" onclick="cfgPreset(${s},${l},${h},${sec})">${tstr({sets:s,lo:l,hi:h,sec})}</button>`).join("")}</div>
    <div class="seg"><button class="${o.sec?"":"on"}" onclick="cfgSec(false)">Повторы</button><button class="${o.sec?"on":""}" onclick="cfgSec(true)">Секунды</button></div>
    ${row("sets","Подходов")}${row("lo",o.sec?"Секунд от":"Повторов от")}${row("hi","до")}
    <button class="btn big" onclick="cfgClose()">Готово</button>`;
}
function cfgSet(f,v){CF.o[f]=v}
function cfgStep(f,d){
  const o=CF.o, st=f!=="sets"&&o.sec?5:1, max=f==="sets"?10:o.sec?600:100;
  o[f]=Math.min(max,Math.max(1,(+o[f]||0)+d*st));
  if(f==="lo"&&+o.hi<+o.lo) o.hi=o.lo; if(f==="hi"&&+o.lo>+o.hi) o.lo=o.hi;
  drawCfg();
}
function cfgPreset(s,l,h,sec){Object.assign(CF.o,{sets:s,lo:l,hi:h,sec});drawCfg()}
function cfgSec(v){const o=CF.o;if(!!o.sec===v)return;Object.assign(o,v?{sec:true,lo:30,hi:60}:{sec:false,lo:8,hi:12});drawCfg()}
function cfgClose(){
  const o=CF.o; ["sets","lo","hi"].forEach(f=>o[f]=Math.max(1,Math.round(+o[f]||1)));
  if(o.hi<o.lo)[o.lo,o.hi]=[o.hi,o.lo];
  $("#dlg").close(); const d=CF.done; CF=null; d?.();
}

/* ---------- Вставка программы из заметок ---------- */
// Мы НЕ угадываем молча: всё найденное показываем, спорное человек подтверждает сам.
let IMP=null, pickCb=null, pickHint="";
const normT=s=>String(s).toLowerCase().replace(/ё/g,"е").replace(/[^a-zа-я0-9]+/g," ").trim();
// [что ищем в строке, упражнение, 1 = уверены / 0 = похоже, надо проверить]. Сверху — более точные.
const ALIAS=[
  ["обратн\\S* бабочк|задн\\S* дельт|обратн\\S* развед","reverfly",1],["бабочк|пек ?дек","butterfly",1],
  ["боков\\S* планк","sideplank",1],["планк","plank",1],["брусь","dips",1],["отжиман","pushup",1],
  ["подтягив\\S* обратн|обратн\\S* хват","chinup",1],["подтягив|гравитрон","pullup",1],
  ["гоблет","squat",1],["присед\\S* (в|на) смит","smithsquat",1],["(^| )(гакк|хакк|гак)( |$)","hack",1],["болгар","bulgarian",1],
  ["выпад","lunge",1],["зашагив","stepup",1],["жим ног|платформ","legpress",1],
  ["присед\\S* со штанг|присед\\S* штанг","bbsquat",1],["присед","bbsquat",0],
  ["румын","rdl",1],["станов","deadlift",1],["мертв","deadlift",0],
  ["мост\\S* со штанг|мост\\S* от скам|хип ?траст|hip ?thrust","hipthrust",1],["ягодичн\\S* мост|(^| )мост","glute",1],
  ["гиперэкст","hyper",1],["отведен|разведен\\S* ног","abduct",1],
  ["сгибан\\S* ног|бицепс\\S* бедр","legcurl",1],["разгибан\\S* ног","legext",1],
  ["(носк|икр)\\S* сид","seatcalf",1],["носк|икр","calf",1],
  ["т гриф","tbar",1],["верхн\\S* блок|вертикальн|тяга блока к груди|тяга к груди","pulldown",1],
  ["горизонтальн|нижн\\S* блок|к поясу","seatedrow",1],["тяга гантел","row",1],["тяга штанг","bbrow",1],
  ["пуловер","straightpd",1],["канат\\S* к лиц|face ?pull|фейс ?пул","facepull",1],["шраг","shrug",1],["арнольд","arnold",1],
  ["гир|сведен\\S* ног","",0],                                  // такого нет в библиотеке — спросим человека
  ["мах\\S* (гантел\\S* )?в сторон|развед\\S* (гантел\\S* )?в сторон|разводк\\S* в сторон","latraise",1],["(^| )мах","latraise",0],
  ["кроссовер|сведен\\S* рук","fly",1],["разводк|развед","fly",0],
  ["жим гантел\\S* (на )?наклон|наклон\\S* жим гантел","incline",1],["жим штанг\\S* (на )?наклон|наклон\\S* жим штанг","inclinebb",1],
  ["жим на наклон|наклон\\S* жим","inclinebb",0],
  ["жим гантел\\S* сидя|жим гантел\\S* (над голов|вверх)|жим сидя","ohp",1],["армейск|жим штанг\\S* стоя|жим над голов|жим на плеч","ohp",0],
  ["жим гантел","dbbench",1],["жим в тренаж|хаммер","chestpress",0],["жим леж|жим штанг|bench","bench",1],
  ["скотт","preacher",1],["француз","skull",1],["из за голов","ohext",1],["молот","hammer",1],
  ["штанг\\S* на бицепс|подъем штанг","bbcurl",1],["(^| )ez|изогнут","bbcurl",0],["бицепс|сгибан\\S* рук","curl",1],
  ["трицепс|разгибан\\S* (на блок|рук)","pushdown",1],["скручиван\\S* на блок|молитв","cablecrunch",1],
  ["подъем (колен|ног)|колен\\S* в вис","kneeraise",1],["скручиван|пресс","crunch",0]
].map(([r,id,ok])=>[new RegExp(r),id,ok]);
const stems=s=>normT(s.replace(/\(.*?\)/g,"")).split(" ").filter(w=>w.length>2).map(w=>w.slice(0,5));
function matchEx(name){
  const n=normT(name); if(!n) return {st:"none"};
  for(const [id,e] of [...Object.entries(myEx),...Object.entries(EX)]) if(normT(e.n)===n||normT(e.n.replace(/\(.*?\)/g,""))===n) return {id,st:"ok"};
  for(const [re,id,ok] of ALIAS) if(re.test(n)) return id?{id,st:ok?"ok":"check"}:{st:"none"};
  const a=stems(name); let best=null,bs=0;            // запасной вариант: похожие слова
  for(const [id,e] of Object.entries(EX)){const b=stems(e.n),hit=b.filter(w=>a.includes(w)).length,sc=hit/Math.max(b.length,1);
    if(hit>=2&&b.includes(a[0])&&sc>bs){bs=sc;best=id}}   // главное (первое) слово должно совпасть
  return best&&bs>=.5?{id:best,st:"check"}:{st:"none"};
}
const HEAD=/^(день|day|тренировк|неделя|(пн|вт|ср|чт|пт|сб|вс)(?![а-я])|понедельн|вторник|сред[аеуы]|четверг|пятниц|суббот|воскресен)/;
const MUSC=/(грудь|груди|спина|спину|ноги|плечи|руки|бицепс|трицепс|ягодиц|пресс|верх|низ|фулбади|full|push|pull|legs|upper|lower)/;
const SKIP=/^(отдых|разминк|заминк|кардио|растяжк|дорожк|вело)/;
function parseLine(raw){
  const s=raw.replace(/^\s*(?:[-–—•*·▪►✅🔹🔸]+|\d{1,2}\s*[.)])\s*/u,"").trim(); if(!s) return null;
  let t=s.replace(/(\d)\s*[xхXХ×*]\s*(\d)/g,"$1x$2").replace(/\d+(?:[.,]\d+)?\s*(?:кг|kg)/gi," ");
  let m=t.match(/(\d+)x(\d+)(?:\s*[-–—\/]\s*(\d+))?/), sets,lo,hi;
  if(m){sets=+m[1];lo=+m[2];hi=+(m[3]??m[2])}
  else if(m=t.match(/(\d+)\s*(?:подход\S*|сет\S*)?\s+по\s+(\d+)(?:\s*[-–—]\s*(\d+))?/i)){sets=+m[1];lo=+m[2];hi=+(m[3]??m[2])}
  let sec=false;
  if(m){const after=t.slice(m.index+m[0].length).toLowerCase();
    if(/^\s*(сек|с(?![а-я])|s(?![a-z]))/.test(after)) sec=true;
    else if(/^\s*мин/.test(after)){sec=true;lo*=60;hi*=60}}
  let name=m?(t.slice(0,m.index).trim()||t.slice(m.index+m[0].length).trim()):t;
  name=name.replace(/[\s\-–—:,(]+$/,"").replace(/^[\s\-–—:,)]+/,"").replace(/\s*(подход\S*|повтор\S*|раз|сек\S*)$/i,"").trim();
  return {raw:s,name,nums:!!m,sets,lo:Math.min(lo,hi),hi:Math.max(lo,hi),sec};
}
function parseNotes(text){
  const days=[]; let cur=null;
  for(const line of text.split(/\r?\n/)){
    const p=parseLine(line); if(!p||!p.name) continue;
    const n=normT(p.name);
    if(!p.nums&&SKIP.test(n)) continue;
    const mt=matchEx(p.name);
    const head=!p.nums&&(HEAD.test(n)||/:\s*$/.test(p.raw)||(mt.st==="none"&&MUSC.test(n)&&n.split(" ").length<=4));
    if(head){cur={t:p.raw.replace(/:\s*$/,"").slice(0,40),items:[]};days.push(cur);continue}
    if(!cur){cur={t:"День 1",items:[]};days.push(cur)}
    const def=mt.id&&EX[mt.id]?target(mt.id):{sets:3,lo:8,hi:12,sec:false};
    cur.items.push({src:p.raw,name:p.name.charAt(0).toUpperCase()+p.name.slice(1),id:mt.id,st:mt.st,noNums:!p.nums,
      ...(p.nums?{sets:Math.min(p.sets,10),lo:p.lo,hi:p.hi,sec:p.sec}:{sets:def.sets,lo:def.lo,hi:def.hi,sec:def.sec})});
  }
  return days.filter(d=>d.items.length);
}
const IMP_EX=`День 1 — Грудь и трицепс
Жим лёжа 4х8-10
Жим гантелей на наклонной 3х10
Отжимания на брусьях 3 по 12
Французский жим 3х12

День 2 — Ноги
Присед со штангой 4х6-8
Румынская тяга 3х10
Болгарские выпады 3х10
Планка 3х60 сек`;
function openImport(){IMP={text:"",name:"Из заметок",days:null};tab="import";render()}
function importView(){
  if(!IMP.days) return `<div class="hero"><div class="kicker">Своя программа</div><h1>Вставить из заметок</h1>
    <p class="muted">Скопируй программу из Заметок, WhatsApp или от тренера и вставь сюда. Приложение само разберёт дни и упражнения, а ты проверишь.</p></div>
    <textarea class="txt area" id="imt" rows="12" placeholder="${esc(IMP_EX)}" oninput="IMP.text=this.value">${esc(IMP.text)}</textarea>
    <div class="muted small">Пиши как привык: «Жим лёжа 4х8-10», «Присед 3 по 12», «Планка 3х60 сек». Дни — отдельной строкой: «День 1», «Ноги:», «Понедельник».</div>
    <div id="err" class="err"></div>
    <button class="btn big" onclick="doParse()">Разобрать</button>
    <div class="row links"><button class="link" onclick="IMP.text=IMP_EX;render()">Показать пример</button><button class="link" onclick="IMP=null;tab='plan';render()">Отмена</button></div>`;
  const all=IMP.days.flatMap(d=>d.items), c=st=>all.filter(i=>i.st===st).length;
  return `<div class="hero"><div class="kicker">Шаг 2 из 2</div><h1>Проверь программу</h1>
    <p class="muted">Нашли ${all.length} ${plural(all.length,"упражнение","упражнения","упражнений")}: ✅ ${c("ok")} точно${c("check")?` · ⚠️ ${c("check")} проверь`:""}${c("none")?` · ❓ ${c("none")} нет в библиотеке`:""}</p></div>
    <label class="lbl">Название программы<input class="txt" value="${esc(IMP.name)}" oninput="IMP.name=this.value"></label>
    ${IMP.days.map((d,di)=>`<div class="card eday"><input class="txt" value="${esc(d.t)}" oninput="IMP.days[${di}].t=this.value" aria-label="Название дня">
      ${d.items.map((it,ii)=>impRow(it,di,ii)).join("")}</div>`).join("")}
    <div id="err" class="err"></div>
    <button class="btn big" onclick="impNext()">Дальше</button>
    <div class="row links"><button class="link" onclick="IMP.days=null;render()">← Изменить текст</button><button class="link" onclick="IMP=null;tab='plan';render()">Отмена</button></div>`;
}
function impRow(it,di,ii){
  const a=`${di},${ii}`;
  return `<div class="imp ${it.st}"><div class="row"><img src="${it.id?img(it.id):"icon.svg"}" alt="">
      <div class="grow"><div class="ename">${it.id?nm(it.id):esc(it.name)}</div><div class="muted small">в заметке: «${esc(it.src)}»</div></div>
      <button class="ib" onclick="impDel(${a})" aria-label="Убрать">✕</button></div>
    <button class="cfgb" onclick="impCfg(${a})">${tstr(it)} ✎</button>${it.noNums?`<span class="muted small"> подходы не указаны — поставили обычные</span>`:""}
    ${it.st==="check"?`<div class="impq">⚠️ Похоже на это упражнение — проверь<div class="row"><button class="opt on" onclick="impOk(${a})">Да, оно</button><button class="opt" onclick="impPick(${a})">Выбрать другое</button></div></div>`:""}
    ${it.st==="none"?`<div class="impq">❓ Такого нет в нашей библиотеке. Выбери похожее или добавь как своё — без фото, но в программе оно будет.<div class="row"><button class="opt" onclick="impPick(${a})">Выбрать из библиотеки</button><button class="opt on" onclick="impOwn(${a})">Добавить как своё</button></div></div>`:""}
  </div>`;
}
const impIt=(di,ii)=>IMP.days[di].items[ii];
function doParse(){
  const d=parseNotes(IMP.text);
  if(!d.length) return $("#err").textContent="Не нашли ни одного упражнения. Вставь текст программы — по упражнению на строку.";
  IMP.days=d; render();
}
function impOk(di,ii){impIt(di,ii).st="ok";render()}
function impDel(di,ii){const d=IMP.days[di];d.items.splice(ii,1);if(!d.items.length)IMP.days.splice(di,1);render()}
function impCfg(di,ii){openCfgObj(impIt(di,ii),render)}
function impPick(di,ii){const it=impIt(di,ii);pickHint=it.name;
  pickCb=id=>{it.id=id;it.st="ok";if(!it.noNums)return;const t=EX[id]?target(id):null;if(t)Object.assign(it,{sets:t.sets,lo:t.lo,hi:t.hi,sec:t.sec})};
  pq="";pg="Все";drawPicker();$("#dlg").showModal()}
function impOwn(di,ii){const it=impIt(di,ii); it.id=ownEx(it.name); it.st="ok"; render()}
function ownEx(n){        // своё упражнение вне библиотеки (без фото); если такое уже есть — берём его
  const have=Object.entries(myEx).find(([,e])=>normT(e.n)===normT(n)); if(have) return have[0];
  const id="u"+Date.now()+Math.random().toString(36).slice(2,6); myEx[id]={n,m:"Своё упражнение",cues:[],err:[]}; save("myex",myEx); return id;
}
function impNext(){
  const all=IMP.days.flatMap(d=>d.items), bad=all.filter(i=>i.st!=="ok").length;
  if(!all.length) return $("#err").textContent="В программе не осталось упражнений";
  if(bad){$("#err").textContent=`Осталось решить ${bad} ${plural(bad,"упражнение","упражнения","упражнений")} с ⚠️ или ❓`;return document.querySelector(".imp.check,.imp.none")?.scrollIntoView({block:"center"})}
  ED={id:null,name:IMP.name.trim()||"Из заметок",days:IMP.days.map(d=>({t:d.t.trim()||"День",ex:d.items.map(i=>({id:i.id,sets:i.sets,lo:i.lo,hi:i.hi,sec:!!i.sec}))}))};
  IMP=null; tab="edit"; render(); toast("Почти готово! Проверь и нажми «Сохранить»");
}

/* ---------- Свой темп отдыха ---------- */
const REST=[["fast","Быстро",.67],["norm","Обычно",1],["calm","Спокойно",1.33],["long","Долго",2]];
const restMul=()=>(REST.find(r=>r[0]===profile?.rest)??REST[1])[2];
const mmss=s=>s<60?s+" с":`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")} мин`;
function restCard(){
  const base=restSec("bench",{sec:false}), iso=restSec("curl",{sec:false});
  return `<div class="card"><h3 style="margin:0 0 4px">⏱ Отдых между подходами</h3>
    <div class="muted small">У каждого свой темп. Сейчас: в базовых ${mmss(base)}, в лёгких ${mmss(iso)}.</div>
    <div class="seg" style="margin-top:10px">${REST.map(([k,t])=>`<button class="${(profile.rest??"norm")===k?"on":""}" onclick="setRest('${k}')">${t}</button>`).join("")}</div></div>`;
}
function settingsBlock(){
  if(!profile) return "";
  return `<h2>Настройки тренировок</h2>
    ${notifCard()}
    <div class="card"><h3 style="margin:0 0 4px">🔥 Дни тренировок</h3><div class="muted small">По ним горит огонёк. Отметь, в какие дни ходишь.</div>${wdPicker(wdaysNow(),"togglePlanWd")}</div>
    ${restCard()}`;
}
function setRest(k){profile.rest=k;save("profile",profile);render()}

/* ---------- Тренировка вдвоём: один телефон, у каждого свои веса ---------- */
let plogs=cArr(load("plogs",[]),cLog);   // подходы партнёров: {who,ex,w,r,sec,date,ts,sid}
const plogsOf=n=>plogs.filter(l=>l.who===n);
const partners=()=>[...new Set([...plogs].reverse().map(l=>l.who))];
function openPair(i){
  $("#dlg").innerHTML=`<button class="x" onclick="$('#dlg').close()" aria-label="Закрыть">✕</button>
    <h2 style="margin-top:0">👥 Тренировка вдвоём</h2>
    <p class="muted">Делаете одну тренировку на двоих, а веса у каждого свои. Пока один делает подход — второй отдыхает. Приложение запомнит веса партнёра и в следующий раз подскажет и ему.</p>
    ${partners().length?`<div class="muted small">Недавние</div><div class="opts">${partners().slice(0,6).map(n=>`<button class="opt" onclick="pairStart(${i},this.dataset.n)" data-n="${esc(n)}">${esc(n)}</button>`).join("")}</div>`:""}
    <label class="lbl">С кем тренируешься?<input class="txt" id="pn" maxlength="20" placeholder="Имя партнёра"></label>
    <div id="perr" class="err"></div>
    <button class="btn big" onclick="pairStart(${i})">Начать вдвоём</button>`;
  $("#dlg").showModal();
}
function pairStart(i,name){
  name=String(name??$("#pn").value).trim(); if(!name) return $("#perr").textContent="Напиши имя партнёра";
  $("#dlg").close(); startWorkout(i); W.pair={name}; save("workout",W); render();
}
function pairBlock(ex,t){
  const n=W.pair.name, s=suggest(ex,t,plogsOf(n)), done=plogs.filter(l=>l.sid===W.sid&&l.who===n&&l.ex===ex);
  return `<div class="pairbox"><div class="row"><b>👤 ${esc(n)}</b><span class="muted small">${s.prev?"прошлый: "+s.prev:"первый раз"}</span></div>
    ${done.length?`<div class="muted small">Сегодня: ${done.map(l=>t.sec?l.r+" с":wSh(l)+"×"+l.r).join(", ")}</div>`:""}
    <div class="row inputs">${t.sec?"":`<label>Вес, <span class="ulab">${unitOf(ex)==="lb"?"lb":"кг"}</span><input id="pw" type="number" inputmode="decimal" step="0.5" value="${wPre(ex,done,s)}"></label>`}
      <label>${t.sec?"Секунд":"Повторы"}<input id="pr" type="number" inputmode="numeric" value="${s.r||""}"></label></div>
    <div class="muted small">Пропустил подход — оставь повторы пустыми</div></div>`;
}
// возвращает false, если у партнёра ошибка в цифрах
function pairLog(ex,t){
  if(!W.pair) return true;
  const rv=$("#pr").value.trim(); if(!rv) return true;
  const w=t.sec?0:parseFloat(String($("#pw").value).replace(",",".")), r=parseInt(rv);
  if(!t.sec&&!(w>=0)||!(r>0)){$("#err").textContent=`Проверь цифры у ${W.pair.name}`;return false}
  const L={who:W.pair.name,ex,w,r,sec:t.sec,date:today(),ts:Date.now(),sid:W.sid}; if(!t.sec&&unitOf(ex)==="lb") L.u="lb"; plogs.push(L); save("plogs",plogs);
  if(isPR(L,plogsOf(W.pair.name))) setTimeout(()=>toast(`🏆 <b>Рекорд у ${esc(W.pair.name)}!</b> ${nm(ex)}: ${t.sec?r+" с":wTxt(w,L.u)+" × "+r}`),t.sec?0:1500);
  return true;
}
function pairSummary(sid,name){
  const ls=plogs.filter(l=>l.sid===sid&&l.who===name);
  return {name,sets:ls.length,ton:ls.reduce((a,l)=>a+kgW(l)*(l.sec?0:l.r),0),prs:ls.filter(l=>isPR(l,plogsOf(name))).length};
}
function partnersCard(){
  const ns=partners(); if(!ns.length) return "";
  return `<h2>👥 Тренировки вдвоём</h2><div class="list">${ns.map(n=>{const ls=plogsOf(n),k=new Set(ls.map(l=>l.sid)).size;
    return `<div class="ex" onclick="openPartner(this.dataset.n)" data-n="${esc(n)}"><div class="grow"><div class="name">${esc(n)}</div>
      <div class="muted small">${k} ${plural(k,"тренировка","тренировки","тренировок")} · последняя ${ls[ls.length-1].date}</div></div><span class="tag">›</span></div>`}).join("")}</div>`;
}
function openPartner(n){
  const ls=plogsOf(n), last={}; ls.forEach(l=>last[l.ex]=l);
  $("#dlg").innerHTML=`<button class="x" onclick="$('#dlg').close()" aria-label="Закрыть">✕</button>
    <h2 style="margin-top:0">👤 ${esc(n)}</h2><div class="muted small">Последние результаты по упражнениям</div>
    <div class="list">${Object.values(last).map(l=>`<div class="ex"><img src="${img(l.ex)}" alt=""><div class="grow"><div class="name">${nm(l.ex)}</div>
      <div class="muted small">${esc(l.date)}</div></div><span class="tag">${l.sec?l.r+" с":wTxt(l.w,l.u)+" × "+l.r}</span></div>`).join("")}</div>
    <button class="link" onclick="delPartner(this.dataset.n)" data-n="${esc(n)}">Удалить историю ${esc(n)}</button>`;
  $("#dlg").showModal();
}
function delPartner(n){if(!confirm(`Удалить все записи ${n}? Вернуть будет нельзя.`))return;plogs=plogs.filter(l=>l.who!==n);save("plogs",plogs);$("#dlg").close();render()}

/* ---------- Гостевой режим: всё работает, но данные только на этом телефоне ---------- */
let GUEST=load("guest",false);
function guestStart(){GUEST=true;try{localStorage.setItem("guest","true")}catch{};$("#tour").hidden=true;tab="today";render()}
function guestBanner(){
  if(!GUEST||!sessions.length) return "";
  return `<div class="sbanner inst"><span>👤</span><div class="grow"><b>Ты в гостевом режиме</b><div class="muted small">Прогресс только на этом телефоне</div></div>
    <button class="opt on" onclick="authMode='signup';authMsg='';tab='auth';render()">Сохранить</button></div>`;
}
function guestView(){
  return `<button class="link back" onclick="tab='today';render()">← Назад</button><div class="hero"><div class="kicker">Гостевой режим</div><h1>Ты гость</h1>
    <p class="muted">Всё работает, но данные лежат только на этом телефоне. Создай аккаунт — прогресс перенесётся в облако и не потеряется, даже если сменишь телефон.</p></div>
    <button class="btn big" onclick="authMode='signup';authMsg='';tab='auth';render()">Создать аккаунт</button>
    <button class="btn ghost" onclick="authMode='login';authMsg='';tab='auth';render()">Войти в аккаунт</button>
    ${settingsBlock()}
    ${isStandalone()?"":`<button class="btn ghost" onclick="openInstall()">📲 Установить на телефон</button>`}
    <h2>Опасная зона</h2>
    <button class="btn ghost danger" onclick="guestExit()">Выйти и стереть данные с телефона</button>`;
}
function guestExit(){
  if(!confirm("Выйти из гостевого режима? Все тренировки и программы на этом телефоне удалятся.")) return;
  clearLocal(); GUEST=false; try{localStorage.removeItem("guest")}catch{}; tab="welcome"; render();
}

/* ---------- Уведомления: огонёк, напоминания, итог недели ----------
   Телефон сам составляет расписание на 2 недели вперёд — как будто ты больше не придёшь —
   и отправляет его на сервер. Потренировался → расписание пересчитывается, лишнего не придёт.
   Сервер (Supabase) раз в 5 минут шлёт то, чему пришло время, даже если приложение закрыто. */
const NOTIF_KINDS=[["workout","Напоминание в день тренировки"],["streak","Огонёк в опасности"],["week","Итог недели — в воскресенье"],["comeback","Если пропал надолго"]];
const notifCfg=()=>({on:false,time:"18:00",workout:true,streak:true,week:true,comeback:true,...(profile?.notif??{})});
const pushOK=()=>"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
const b64u=s=>{const b=atob((s+"=".repeat((4-s.length%4)%4)).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(b,c=>c.charCodeAt(0))};
let pushDev=null, lastPlan="";        // pushDev: подписан ли ЭТОТ телефон (null — ещё не знаем)

function buildPushPlan(){
  const N=notifCfg(); if(!N.on||!profile) return [];
  const [hh,mm]=N.time.split(":").map(Number), now=Date.now(), d0=dayStart(now), out=[];
  const day=n=>{const x=new Date(d0);x.setDate(d0.getDate()+n);return x};
  const at=(d,h,m=0)=>{const x=new Date(d);x.setHours(h,m,0,0);return x};
  const add=(t,kind,title,body)=>{if(+t>now+60e3) out.push({at:t.toISOString(),kind,title,body})};
  const isPl=d=>wdaysAt(d).includes(d.getDay()), s=streakInfo(), D=days();
  const todo=[]; for(let i=0;i<8;i++){const d=day(i); if(isPl(d)&&!(i===0&&s.trainedToday)) todo.push(d)}
  // Когда огонёк посереет и до какого дня его можно спасти (если больше не тренироваться)
  let grey=null, dl=null;
  if(s.state==="grey"){grey=d0;dl=dayStart(s.deadline)}
  else if(s.state==="fire"&&todo[0]){grey=new Date(todo[0]);grey.setDate(grey.getDate()+1);dl=todo[1]??null}
  const lose=s.freezes?"сгорит заморозка ❄️":"огонёк погаснет";
  if(N.streak&&grey&&s.count){
    const missed=s.state==="grey"?s.missed:todo[0];
    add(at(grey,10),"streak","🩶 Огонёк в опасности!",`Ты ${gx("пропустил","пропустила")} ${DOW_FULL[missed.getDay()]}. Потренируйся ${dl?(+dl===+grey?"сегодня":"до конца "+DOW_END[dl.getDay()]):"на этой неделе"}, иначе ${lose}.`);
    if(dl) add(at(dl,20,30),"last","⏰ Последний шанс!",`Огонёк ${s.count} ${plural(s.count,"день","дня","дней")} — если не потренироваться сегодня, ${lose}.`);
  }
  if(N.workout){let k=nextDayIdx();
    for(const d of todo){const dd=D[k%D.length]; k++;
      const n=`День ${(k-1)%D.length+1}: ${dd.t}.`;
      if(dl&&+d===+dl&&N.streak&&s.count) add(at(d,hh,mm),"workout","🩶 Спаси огонёк сегодня",`${n} Потренируйся сегодня, иначе ${lose}.`);
      else add(at(d,hh,mm),"workout","💪 Сегодня тренировка",`${n} ${s.count&&s.state!=="none"&&(!dl||d<dl)?`Огонёк ${s.count} 🔥 ждёт тебя!`:"Самое время зажечь огонёк 🔥"}`);}
  }
  if(N.week){const sun=day((7-d0.getDay())%7), mon=new Date(sun);mon.setDate(sun.getDate()-6);
    let plan=0;for(let i=0;i<7;i++){const d=new Date(mon);d.setDate(mon.getDate()+i);if(isPl(d))plan++}
    const done=new Set(sessions.filter(x=>x.ts>=+mon&&x.ts<+sun+864e5).map(x=>dkey(x.ts))).size;
    add(at(sun,19),"week","📊 Итог недели",`${done} из ${plan} ${plural(plan,"тренировки","тренировок","тренировок")} по плану. ${done>=plan&&plan?"Идеальная неделя! 🏆":done?"Неплохо! На следующей добьём 💪":"Новая неделя — новый шанс 💪"}`);
  }
  if(N.comeback&&sessions.length){
    add(at(day(9),hh,mm),"comeback","🥲 Скучаем по тебе","Огонёк погас, но вернуться никогда не поздно. Начни с лёгкой тренировки — приложение подскажет веса.");
    add(at(day(14),hh,mm),"comeback","👋 Зал ждёт","Две недели без тренировок. Давай с малого: одна тренировка — и огонёк снова горит 🔥");
  }
  return out.sort((a,b)=>a.at<b.at?-1:1).slice(0,40);
}
async function pushSync(force){            // отправить расписание на сервер (если изменилось)
  if(!sb||!ACCT||DEMO) return;
  const items=buildPushPlan(), key=JSON.stringify(items);
  if(!force&&key===lastPlan) return;
  try{const r=await sb.rpc("set_my_push_plan",{items}); if(!r.error) lastPlan=key}catch{}
}
async function pushCheck(){
  if(!pushOK()) return;
  try{const r=await navigator.serviceWorker.getRegistration(), s=await r?.pushManager.getSubscription(), v=!!s;
    if(v!==pushDev){pushDev=v; if(tab==="account") render()}}catch{}
}
async function pushEnable(){
  if(!ACCT) return;
  try{
    const perm=await Notification.requestPermission();
    if(perm!=="granted"){toast("🔕 Уведомления не разрешены");return render()}
    const reg=await navigator.serviceWorker.ready;
    const sub=await reg.pushManager.getSubscription()??await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(VAPID_PUBLIC)});
    const j=sub.toJSON(), r=await sb.from("push_subs").upsert({endpoint:j.endpoint,user_id:ACCT.id,p256dh:j.keys.p256dh,auth:j.keys.auth});
    if(r.error) throw r.error;
    profile.notif={...notifCfg(),on:true}; save("profile",profile); pushDev=true; localStorage.setItem("notifAsked","1");
    await pushSync(true); render(); toast("🔔 Уведомления включены");
  }catch(e){toast("Не получилось включить уведомления. Попробуй ещё раз")}
}
async function pushUnsubDevice(){          // отписать этот телефон (при выключении и при выходе из аккаунта)
  try{const r=await navigator.serviceWorker.getRegistration(), s=await r?.pushManager.getSubscription();
    if(s){await sb?.from("push_subs").delete().eq("endpoint",s.endpoint); await s.unsubscribe()}}catch{}
  pushDev=false;
}
async function pushDisable(){
  profile.notif={...notifCfg(),on:false}; save("profile",profile);
  await pushUnsubDevice(); await pushSync(true); render(); toast("🔕 Уведомления выключены");
}
function notifSet(k,v){profile.notif={...notifCfg(),[k]:v}; save("profile",profile); pushSync(); render()}
async function pushTest(){
  try{const {data}=await sb.auth.getSession();
    const r=await fetch(SUPABASE_URL+"/functions/v1/push-send",{method:"POST",headers:{"Content-Type":"application/json",apikey:SUPABASE_KEY,Authorization:"Bearer "+data.session.access_token},body:'{"test":true}'});
    const j=await r.json(); toast(j.ok?"Отправили! Уведомление придёт через пару секунд":"Не дошло. Выключи и снова включи уведомления");
  }catch{toast("Нет связи с сервером")}
}
function notifCard(){
  const N=notifCfg(), ios=platform()==="ios";
  const box=(inner)=>`<div class="card"><h3 style="margin:0 0 4px">🔔 Уведомления</h3>${inner}</div>`;
  if(!ACCT) return box(`<div class="muted small">Напоминания про огонёк работают, когда есть аккаунт — так сервер знает, кому их слать.</div>
    <button class="btn ghost" onclick="authMode='signup';authMsg='';tab='auth';render()">Создать аккаунт</button>`);
  if(ios&&!isStandalone()) return box(`<div class="muted small">На iPhone уведомления работают, только если приложение добавлено на главный экран (iOS 16.4 и новее). Добавь — и включи здесь.</div>
    <button class="btn ghost" onclick="openInstall('ios')">📲 Как добавить на экран</button>`);
  if(!pushOK()) return box(`<div class="muted small">Этот браузер не умеет присылать уведомления. Открой приложение в Chrome или Safari.</div>`);
  if(Notification.permission==="denied") return box(`<div class="muted small">Уведомления для этого сайта запрещены. Разреши их в настройках телефона или браузера и вернись сюда.</div>`);
  if(!N.on||pushDev===false) return box(`<div class="muted small">Напомним в день тренировки, предупредим, когда огонёк в опасности, и пришлём итог недели. Без спама.</div>
    <button class="btn" onclick="pushEnable()">🔔 Включить уведомления</button>`);
  return box(`<div class="muted small">Включены на этом телефоне</div>
    <div class="tgls">${NOTIF_KINDS.map(([k,t])=>`<label class="tgl"><span>${t}</span><input type="checkbox" ${N[k]?"checked":""} onchange="notifSet('${k}',this.checked)"><i></i></label>`).join("")}</div>
    <label class="lbl">Во сколько напоминать в день тренировки<select onchange="notifSet('time',this.value)">${Array.from({length:33},(_,i)=>{const m=360+i*30,t=String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");return `<option ${t===N.time?"selected":""}>${t}</option>`}).join("")}</select></label>
    <div class="row"><button class="btn ghost" onclick="pushTest()">Проверить</button><button class="btn ghost" onclick="pushDisable()">Выключить</button></div>`);
}
// После тренировки предлагаем включить (один раз)
function notifAsk(){
  if(!ACCT||DEMO||!pushOK()||profile?.notif?.on||Notification.permission!=="default"||load("notifAsked",false)) return "";
  if(platform()==="ios"&&!isStandalone()) return "";
  return `<div class="card pop" id="nask"><b>🔔 Напомнить, чтобы огонёк не погас?</b><div class="muted small">Напомним в день тренировки и предупредим, если пропустишь.</div>
    <div class="row" style="margin-top:10px"><button class="opt on" onclick="pushEnable()">Включить</button><button class="opt" onclick="localStorage.setItem('notifAsked','1');$('#nask').remove()">Не сейчас</button></div></div>`;
}

/* ---------- Статистика для владельца ----------
   Сервер отдаёт её только аккаунту из списка админов и только обезличенно: без почт, имён и id.
   Гости не считаются — их данные живут только на их телефоне. */
let ADMIN=load("isAdmin",false), STATS=null;
async function adminCheck(){
  if(!ACCT||!sb) return;
  try{const r=await sb.rpc("is_admin"); const v=!!r.data&&!r.error;
    if(v!==ADMIN){ADMIN=v;localStorage.setItem("isAdmin",JSON.stringify(v));if(tab==="account")render()}}catch{}
}
async function openStats(){
  tab="stats";STATS=null;render();
  try{const r=await sb.rpc("admin_stats");STATS=r.error?{err:r.error.message}:r.data}catch(e){STATS={err:String(e.message??e)}}
  if(tab==="stats")render();
}
function statsCalc(D){
  const now=Date.now(), wk=now-7*864e5, t0=+dayStart(now), me=profile;
  const c={total:D.total,new7:D.new7,new1:D.new1,push:D.push,act7:0,actToday:0,fire:0,grey:0,best:0,pr:0,w7:0,wAll:0,old:0,back:0,started:0,
    sex:{},place:{},goal:{},level:{}};
  for(const r of D.rows){
    const S=(r.s??[]).map(ts=>({ts:+ts})).filter(s=>s.ts>0);
    c.wAll+=S.length; c.w7+=S.filter(s=>s.ts>=wk).length;
    if(S.length) c.started++;
    if(S.some(s=>s.ts>=wk)) c.act7++;
    if(S.some(s=>s.ts>=t0)) c.actToday++;
    if(r.pr) c.pr++;
    if(now-r.c>=7*864e5){c.old++; if(S.some(s=>s.ts>=r.c+7*864e5)) c.back++}
    let st={state:"none",count:0};
    try{profile=r.p?.days?r.p:null; st=streakInfo(S)}catch{} finally{profile=me}
    if(st.state==="fire") c.fire++; else if(st.state==="grey") c.grey++;
    c.best=Math.max(c.best,st.best??0);
    const p=r.p??{}, inc=(k,v)=>c[k][v]=(c[k][v]??0)+1;
    if(r.p){inc("sex",p.sex??"—");inc("place",p.place??"gym");inc("goal",p.goal??"—");inc("level",p.level??"—")}
  }
  return c;
}
function statsView(){
  const back=`<button class="link back" onclick="tab='account';render()">← Назад</button>`;
  if(!STATS) return back+`<div class="hero"><h1>Статистика</h1><p class="muted">Считаю…</p></div>`;
  if(STATS.err) return back+`<div class="hero"><h1>Статистика</h1></div><div class="card warn">Не получилось загрузить: ${esc(STATS.err)}</div>`;
  const c=statsCalc(STATS), pc=(a,b)=>b?` <span class="muted small">${Math.round(a/b*100)}%</span>`:"";
  const tile=(t,v,sub="")=>`<div class="stat"><div class="muted">${t}</div><b>${v}</b>${sub?`<div class="muted small">${sub}</div>`:""}</div>`;
  const NAMES={sex:{f:"Девушки",m:"Парни","—":"Не указали"},place:{gym:"Зал",homedb:"Дом + гантели",home:"Дом без инвентаря",street:"Турники"},
    goal:{mass:"Мышцы",strength:"Сила",tone:"Форма",lose:"Похудеть","—":"—"},level:{new:"Новички",back:"Возвращаются",stuck:"Новая программа",plateau:"Не растут","—":"—"}};
  const bars=(k,t)=>{const o=c[k],n=Object.values(o).reduce((a,b)=>a+b,0); if(!n) return "";
    return `<h3>${t}</h3>${Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([v,x])=>`<div class="sbar"><span>${NAMES[k][v]??esc(v)}</span>
      <i><em style="width:${Math.round(x/n*100)}%"></em></i><b>${x}</b></div>`).join("")}`};
  return back+`<div class="hero"><div class="kicker">Только для тебя</div><h1>Статистика</h1>
    <p class="muted small">Без имён и почт. Гости не считаются — их данные только у них на телефоне.</p></div>
  <h2>Люди</h2><div class="stats">${tile("Аккаунтов",c.total)}${tile("За 7 дней",`+${c.new7}`)}${tile("Сегодня",`+${c.new1}`)}</div>
  <h2>Тренируются</h2><div class="stats">${tile("За неделю",c.act7+pc(c.act7,c.total),"хотя бы раз")}${tile("Сегодня",c.actToday)}${tile("Начали",c.started+pc(c.started,c.total),"1+ трен.")}</div>
  <div class="stats">${tile("Тренировок",c.w7,"за неделю")}${tile("Всего",c.wAll,"тренировок")}${tile("Вернулись",c.old?c.back+pc(c.back,c.old):"—","после 1-й недели")}</div>
  <h2>Огонёк и прогресс</h2><div class="stats">${tile("🔥 Горит",c.fire)}${tile("🩶 Серый",c.grey,"могут спасти")}${tile("Рекорд",`${c.best} дн.`,"самый длинный")}</div>
  <div class="stats">${tile("📈 Растут",c.pr+pc(c.pr,c.started),"подняли вес за 2 нед.")}${tile("🔔 Уведомления",c.push)}</div>
  <h2>Кто они</h2><div class="card">${bars("sex","Для кого")}${bars("place","Где тренируются")}${bars("goal","Цель")}${bars("level","Опыт")}</div>
  <button class="btn ghost" onclick="openStats()">Обновить</button>`;
}
