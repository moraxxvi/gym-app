/* ================= Геймификация: огонёк, опыт, уровни, рекорды, достижения =================
   Всё считается заново из истории тренировок — поэтому одинаково на всех устройствах
   и ничего не надо отдельно хранить. */

const DOW=["Вс","Пн","Вт","Ср","Чт","Пт","Сб"];
const DOW_FULL=["воскресенье","понедельник","вторник","среду","четверг","пятницу","субботу"];
const DOW_END=["воскресенья","понедельника","вторника","среды","четверга","пятницы","субботы"];
const DOW_ORDER=[1,2,3,4,5,6,0];
const DEF_WDAYS={1:[3],2:[1,4],3:[1,3,5],4:[1,2,4,5],5:[1,2,3,4,5],6:[1,2,3,4,5,6],7:[0,1,2,3,4,5,6]};
const dkey=t=>{const d=new Date(t);return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate()};
const dayStart=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d};

/* ---------- Дни тренировок по плану (с историей, чтобы смена дней не ломала прошлый огонёк) ---------- */
function defWdays(){return DEF_WDAYS[Math.min(7,Math.max(1,profile?days().length:3))]}
function wdaysAt(t){
  const h=profile?.wdHist; if(!h?.length) return defWdays();
  let wd=h[0].wd; for(const e of h) if(e.from<=+t) wd=e.wd; return wd;
}
const wdaysNow=()=>wdaysAt(Date.now());
function setWdays(arr){
  const from=+dayStart(Date.now()), h=[...(profile.wdHist??[{from:0,wd:defWdays()}])];
  if(h[h.length-1].from===from) h.pop();
  h.push({from,wd:[...arr].sort()}); profile.wdHist=h; save("profile",profile);
}
const wdText=wd=>DOW_ORDER.filter(d=>wd.includes(d)).map(d=>DOW[d]).join(", ");

/* ---------- Огонёк ----------
   Горит, пока ты тренируешься по своему расписанию. Дни отдыха по плану его не гасят.
   Пропустишь свой день → огонёк серый: успей потренироваться до конца следующего дня по плану.
   Не успел → погас (если нет заморозки ❄️: даётся за каждые 5 тренировок, максимум 2). */
function streakInfo(S=sessions){
  const perDay={}; S.forEach(s=>{const k=dkey(s.ts);perDay[k]=(perDay[k]??0)+1});
  const today=dayStart(Date.now()), r={count:0,best:0,state:"none",missed:null,deadline:null,freezes:0,
    planToday:wdaysAt(today).includes(today.getDay()),trainedToday:!!perDay[dkey(today)],had:S.length>0};
  if(!S.length) return r;
  let alive=false,count=0,debt=null,freezes=0,done=0;
  for(const d=dayStart(Math.min(...S.map(s=>s.ts))); d<=today; d.setDate(d.getDate()+1)){
    const n=perDay[dkey(d)]??0, isToday=+d===+today, planned=wdaysAt(d).includes(d.getDay());
    if(n){ for(let i=0;i<n;i++){done++; if(done%5===0) freezes=Math.min(2,freezes+1)}
      if(!alive){alive=true;count=0} debt=null; }
    else if(alive&&planned&&!isToday){
      if(!debt) debt=new Date(d);                                   // первый пропуск — огонёк серый
      else if(freezes>0){freezes--;debt=new Date(d);r.froze=true}  // заморозка спасла
      else {alive=false;count=0;debt=null}                          // второй пропуск — погас
    }
    if(alive){count++; r.best=Math.max(r.best,count)}
  }
  r.count=count; r.freezes=freezes;
  if(alive&&debt){
    r.state="grey"; r.missed=debt;
    const dl=new Date(debt); do dl.setDate(dl.getDate()+1); while(!wdaysAt(dl).includes(dl.getDay())&&dl-debt<8*864e5);
    r.deadline=dl;
  } else r.state=alive?"fire":"none";
  return r;
}

/* ---------- Опыт, уровни и личные рекорды ---------- */
const LEVELS=[[1,"Новичок"],[3,"Любитель"],[6,"Регуляр зала"],[10,"Качок"],[15,"Машина"],[20,"Зверь"],[30,"Легенда зала"]];
const needXp=n=>50*n*(n-1);                       // ур.2 = 100 XP, ур.5 = 1000, ур.10 = 4500
const levelOf=xp=>Math.max(1,Math.floor((1+Math.sqrt(1+0.08*xp))/2));
const LEVELS_F=[[1,"Новенькая"],[3,"Любительница"],[6,"Своя в зале"],[10,"Спортсменка"],[15,"Машина"],[20,"Огонь"],[30,"Легенда зала"]];
const titleOf=lv=>(profile?.sex==="f"?LEVELS_F:LEVELS).filter(([n])=>lv>=n).pop()[1];
const e1rm=(w,r)=>w*(1+r/30);                     // примерный максимум на 1 раз (формула Эпли)
const XP={set:10,workout:50,pr:100,ach:50};

function gameStats(L=logs,S=sessions){
  const sorted=[...L].sort((a,b)=>(a.ts??0)-(b.ts??0)), best={}, prs=[];
  let xp=0, ton=0, maxW=0;
  for(const l of sorted){
    xp+=XP.set; const w=kgW(l), r=+l.r, sec=!!l.sec;
    if(!sec){ton+=w*r; maxW=Math.max(maxW,w)}
    const k=l.ex+(sec?"|s":w>0?"|w":"|bw"), v=sec?r:w>0?e1rm(w,r):r;
    if(best[k]!=null&&v>best[k]+1e-9){prs.push(l);xp+=XP.pr}
    best[k]=Math.max(best[k]??0,v);
  }
  xp+=S.length*XP.workout;
  const st=streakInfo(S);
  const g={workouts:S.length,best:st.best,prs:prs.length,ton,maxW,
    early:S.some(s=>new Date(s.ts).getHours()<8),late:S.some(s=>new Date(s.ts).getHours()>=21),
    fullWeek:fullWeek(S)};
  const ach=ACH.filter(a=>a.test(g)).map(a=>a.id);
  xp+=ach.length*XP.ach;
  const level=levelOf(xp);
  return {xp,level,title:titleOf(level),cur:xp-needXp(level),next:needXp(level+1)-needXp(level),prs,ach,streak:st,best};
}
function fullWeek(S){   // была ли неделя, где ты закрыл все дни по плану
  const wk={}; S.forEach(s=>{const d=dayStart(s.ts),m=new Date(d);m.setDate(d.getDate()-((d.getDay()+6)%7));(wk[+m]??=new Set()).add(d.getDay())});
  return Object.entries(wk).some(([m,set])=>wdaysAt(+m).every(d=>set.has(d)));
}

/* ---------- Достижения ---------- */
const ACH=[
  {id:"w1",ic:"👟",t:"Первый шаг",d:"Первая тренировка",test:g=>g.workouts>=1},
  {id:"w5",ic:"💪",t:"Втянулся",d:"5 тренировок",test:g=>g.workouts>=5},
  {id:"w10",ic:"🔟",t:"Десятка",d:"10 тренировок",test:g=>g.workouts>=10},
  {id:"w25",ic:"🏋️",t:"Постоянный",d:"25 тренировок",test:g=>g.workouts>=25},
  {id:"w50",ic:"🥈",t:"Полтинник",d:"50 тренировок",test:g=>g.workouts>=50},
  {id:"w100",ic:"🥇",t:"Сотня",d:"100 тренировок",test:g=>g.workouts>=100},
  {id:"s7",ic:"🔥",t:"Неделя огня",d:"Огонёк 7 дней",test:g=>g.best>=7},
  {id:"s30",ic:"☄️",t:"Месяц огня",d:"Огонёк 30 дней",test:g=>g.best>=30},
  {id:"s100",ic:"🌋",t:"Сто дней огня",d:"Огонёк 100 дней",test:g=>g.best>=100},
  {id:"wk",ic:"✅",t:"Без пропусков",d:"Закрыл все дни недели по плану",test:g=>g.fullWeek},
  {id:"pr1",ic:"🏆",t:"Первый рекорд",d:"Побил свой рекорд",test:g=>g.prs>=1},
  {id:"pr10",ic:"👑",t:"Рекордсмен",d:"10 личных рекордов",test:g=>g.prs>=10},
  {id:"t1",ic:"🧱",t:"Тонна",d:"Поднял 1 000 кг за всё время",test:g=>g.ton>=1000},
  {id:"t10",ic:"🏗️",t:"10 тонн",d:"Поднял 10 000 кг за всё время",test:g=>g.ton>=10000},
  {id:"t100",ic:"🚛",t:"100 тонн",d:"Поднял 100 000 кг за всё время",test:g=>g.ton>=100000},
  {id:"kg100",ic:"💯",t:"Сотка",d:"100 кг в одном подходе",test:g=>g.maxW>=100},
  {id:"early",ic:"🌅",t:"Ранняя пташка",d:"Тренировка до 8 утра",test:g=>g.early},
  {id:"late",ic:"🌙",t:"Ночной качок",d:"Тренировка после 21:00",test:g=>g.late}
];
// Для девушек — женские формы (то же достижение, тот же id)
const ACH_F={w5:["Втянулась"],w25:["Постоянная"],pr10:["Рекордсменка"],late:["Ночная тренировка"],wk:[0,"Закрыла все дни недели по плану"],
  pr1:[0,"Побила свой рекорд"],t1:[0,"Подняла 1 000 кг за всё время"],t10:[0,"Подняла 10 000 кг за всё время"],t100:[0,"Подняла 100 000 кг за всё время"]};
for(const a of ACH){const f=ACH_F[a.id];if(!f)continue;const t=a.t,d=a.d;
  Object.defineProperty(a,"t",{get:()=>profile?.sex==="f"&&f[0]||t});Object.defineProperty(a,"d",{get:()=>profile?.sex==="f"&&f[1]||d})}

/* ---------- Верхняя плашка на экране «Сегодня» ---------- */
function gameBar(){
  const g=gameStats(), s=g.streak, pct=Math.round(g.cur/g.next*100);
  return `<div class="gamebar"><button class="flame ${s.state}" onclick="openStreak()" aria-label="Огонёк">
      <span class="fi">${s.state==="fire"?"🔥":"🔥"}</span><b>${s.count}</b></button>
    <button class="lvl" onclick="tab='progress';render()" aria-label="Уровень"><span>Ур. ${g.level}</span>
      <i class="xpbar"><i style="width:${pct}%"></i></i></button>
    ${s.freezes?`<span class="frz" title="Заморозки">❄️${s.freezes}</span>`:""}</div>`;
}
function streakBanner(s){
  const wd=DOW_ORDER.map(d=>d);
  if(s.state==="grey"){
    const dl=s.deadline, dlToday=+dayStart(dl)===+dayStart(Date.now());
    return `<div class="sbanner grey">🩶 <div><b>Огонёк в опасности!</b><br>Ты ${gx("пропустил","пропустила")} ${DOW_FULL[s.missed.getDay()]}. Потренируйся ${dlToday?"сегодня":"до конца "+DOW_END[dl.getDay()]}, иначе он погаснет.${s.freezes?` Если не успеешь — сгорит одна заморозка ❄️.`:""}</div></div>`;
  }
  if(s.state==="none"&&s.had) return `<div class="sbanner grey">💨 <div><b>Огонёк погас</b><br>Ничего страшного — начни новую серию сегодня 💪</div></div>`;
  if(s.trainedToday) return `<div class="wnote">✅ Сегодня ты уже ${gx("потренировался","потренировалась")} — огонёк горит!</div>`;
  if(s.planToday) return `<div class="wnote">🔥 Сегодня по плану тренировка — держи огонь!</div>`;
  if(s.state==="fire") return `<div class="wnote">😌 Сегодня отдых по плану — огонёк в безопасности</div>`;
  return "";
}
function weekStrip(){
  const t=dayStart(Date.now()), mon=new Date(t); mon.setDate(t.getDate()-((t.getDay()+6)%7));
  const done=new Set(sessions.map(s=>dkey(s.ts)));
  return `<div class="wstrip">${[0,1,2,3,4,5,6].map(i=>{const d=new Date(mon);d.setDate(mon.getDate()+i);
    const k=dkey(d), plan=wdaysAt(d).includes(d.getDay()), past=d<t, isT=+d===+t;
    const cls=done.has(k)?"done":plan&&past?"miss":plan?"plan":"off";
    return `<div class="wd ${cls} ${isT?"today":""}"><span>${DOW[d.getDay()]}</span><i>${done.has(k)?"🔥":plan&&past?"✕":plan?"":"·"}</i></div>`}).join("")}</div>`;
}
function openStreak(){
  const s=streakInfo();
  $("#dlg").innerHTML=`<button class="x" onclick="$('#dlg').close()" aria-label="Закрыть">✕</button>
    <div class="bigflame ${s.state}">🔥</div><h2 style="text-align:center;margin:0">${s.count} ${plural(s.count,"день","дня","дней")}</h2>
    <p class="muted" style="text-align:center">Рекорд: ${s.best} ${plural(s.best,"день","дня","дней")} · Заморозки: ${"❄️".repeat(s.freezes)||"нет"}</p>
    ${weekStrip()}
    <h3>Как работает огонёк</h3><ul>
      <li>Твои дни тренировок: <b>${wdText(wdaysNow())}</b>. Дни отдыха огонёк не гасят.</li>
      <li>Пропустишь свой день — огонёк станет серым. Успей потренироваться до конца следующего дня по плану.</li>
      <li>За каждые 5 тренировок даётся заморозка ❄️ (максимум 2). Она спасёт огонёк, если заболел или уехал.</li></ul>
    <button class="btn ghost" onclick="$('#dlg').close();tab='plan';planMode='cur';render()">Изменить дни тренировок</button>`;
  if(!$("#dlg").open)$("#dlg").showModal();
}
const plural=(n,a,b,c)=>{const m=n%10,h=n%100;return m===1&&h!==11?a:m>=2&&m<=4&&(h<10||h>=20)?b:c};

/* ---------- Выбор дней тренировок ---------- */
function wdPicker(sel,onTap){
  return `<div class="opts wdp">${DOW_ORDER.map(d=>`<button class="opt ${sel.includes(d)?"on":""}" onclick="${onTap}(${d})">${DOW[d]}</button>`).join("")}</div>`;
}
function toggleDraftWd(d){const w=new Set(draft.wdays);w.has(d)?w.delete(d):w.add(d);draft.wdays=[...w];saveDraft();render()}
function togglePlanWd(d){const w=new Set(wdaysNow());w.has(d)?w.delete(d):w.add(d);if(!w.size)return alert("Нужен хотя бы один день");setWdays([...w]);render()}

/* ---------- Рекорд прямо во время тренировки ---------- */
function isPR(l,src=logs){
  const sec=!!l.sec, w=kgW(l), k=sec?"s":w>0?"w":"bw", v=sec?+l.r:w>0?e1rm(w,+l.r):+l.r;
  const prev=src.filter(x=>x!==l&&x.ex===l.ex&&(x.sec?"s":+x.w>0?"w":"bw")===k&&(x.ts??0)<=(l.ts??0));
  if(!prev.length) return false;
  return v>Math.max(...prev.map(x=>x.sec?+x.r:+x.w>0?e1rm(kgW(x),+x.r):+x.r))+1e-9;
}
let toastT;
function toast(html){const t=$("#toast");t.innerHTML=html;t.classList.add("show");clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove("show"),2800)}

/* ---------- Экран награды после тренировки (как в Duolingo) ---------- */
const PRAISE=["Красава! 💪","Машина! 🔥","Вот это работа!","Так держать, бро!","Мощно! 🚀","Сегодня ты стал сильнее"];
function rewardData(sid){
  const before=gameStats(logs.filter(l=>l.sid!==sid),sessions.filter(s=>s.sid!==sid)), after=gameStats();
  return {before,after,gain:after.xp-before.xp,newPrs:after.prs.filter(l=>l.sid===sid),
    newAch:ACH.filter(a=>after.ach.includes(a.id)&&!before.ach.includes(a.id)),praise:PRAISE[Math.floor(Math.random()*PRAISE.length)]};
}
function rewardView(s){
  const R=s.reward, a=R.after, b=R.before, up=a.level>b.level, sc=a.streak;
  return `<div class="reward">
    <div class="kicker">Тренировка завершена</div><h1>${R.praise}</h1>
    <div class="xpgain">+<b id="xpn" data-to="${R.gain}">0</b> XP</div>
    ${up?`<div class="lvlup pop">🎉 Новый уровень: ${a.level} — ${a.title}!</div>`:""}
    <div class="card lvlcard"><div class="row"><b>Ур. ${a.level} · ${a.title}</b><span class="muted small">${a.cur} / ${a.next} XP</span></div>
      <i class="xpbar big"><i id="xpb" style="width:${up?0:Math.round(b.cur/b.next*100)}%" data-to="${Math.round(a.cur/a.next*100)}"></i></i></div>
    <div class="card flamecard pop"><span class="bigflame fire">🔥</span><div><b>${sc.count} ${plural(sc.count,"день","дня","дней")}</b><div class="muted small">${sc.count>b.streak.count?"Огонёк растёт!":"Огонёк горит"}${sc.best===sc.count&&sc.count>1?" · это твой рекорд!":""}</div></div></div>
    ${R.newPrs.length?`<h3>🏆 Новые рекорды</h3>${R.newPrs.map(l=>`<div class="card pr pop">${nm(l.ex)}: <b>${l.sec?l.r+" с":wTxt(l.w,l.u)+" × "+l.r}</b></div>`).join("")}`:""}
    ${R.newAch.length?`<h3>Новые достижения</h3><div class="achs">${R.newAch.map(x=>achCard(x,true)).join("")}</div>`:""}
    ${s.pair?`<div class="card pop">👥 <b>${esc(s.pair.name)}</b>: ${s.pair.sets} ${plural(s.pair.sets,"подход","подхода","подходов")} · ${num(Math.round(s.pair.ton))} кг${s.pair.prs?` · 🏆 ${s.pair.prs} ${plural(s.pair.prs,"рекорд","рекорда","рекордов")}`:""}<div class="muted small">Отличная работа вдвоём!</div></div>`:""}
    <div class="stats"><div class="stat"><div class="muted">Подходов</div><b>${s.sets}</b></div>
      <div class="stat"><div class="muted">Минут</div><b>${s.dur}</b></div>
      <div class="stat"><div class="muted">Тоннаж</div><b>${num(Math.round(s.ton))} кг</b></div></div>
    ${notifAsk()}
    ${s.ups?`<div class="card up small">В ${s.ups} упр. ты выполнил цель — в следующий раз приложение предложит добавить вес.</div>`:""}
    <button class="btn big" onclick="summary=null;tab='today';render()">Продолжить</button></div>`;
}
const achCard=(a,on)=>`<div class="ach ${on?"on":""}"><span>${on?a.ic:"🔒"}</span><b>${a.t}</b><small>${a.d}</small></div>`;

/* Анимации после отрисовки экрана награды */
function playReward(){
  const n=$("#xpn"); if(!n||n.dataset.done) return; n.dataset.done=1;
  const to=+n.dataset.to, t0=performance.now();
  const step=t=>{const p=Math.min(1,(t-t0)/1200);n.textContent=Math.round(to*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(step)};
  requestAnimationFrame(step);
  setTimeout(()=>{const b=$("#xpb");if(b)b.style.width=b.dataset.to+"%"},300);
  confetti(); try{navigator.vibrate?.([60,40,60])}catch{}
}

/* Конфетти */
function confetti(){
  const c=document.createElement("canvas"); c.className="confetti"; document.body.append(c);
  const x=c.getContext("2d"), W=c.width=innerWidth, H=c.height=innerHeight, cols=["#ff5a1f","#ffb648","#ffffff","#ff8a5c"];
  const P=Array.from({length:140},()=>({x:W/2+(Math.random()-.5)*80,y:H*.35,vx:(Math.random()-.5)*14,vy:-Math.random()*14-4,
    s:4+Math.random()*6,r:Math.random()*6,vr:(Math.random()-.5)*.3,c:cols[Math.floor(Math.random()*4)]}));
  const t0=performance.now();
  const f=t=>{x.clearRect(0,0,W,H);P.forEach(p=>{p.vy+=.35;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;
    x.save();x.translate(p.x,p.y);x.rotate(p.r);x.fillStyle=p.c;x.fillRect(-p.s/2,-p.s/2,p.s,p.s*.6);x.restore()});
    if(t-t0<2600)requestAnimationFrame(f);else c.remove()};
  requestAnimationFrame(f);
}

/* Карточка уровня и достижения на вкладке «Прогресс» */
function levelBlock(){
  const g=gameStats();
  return `<div class="card lvlcard"><div class="row"><b>Ур. ${g.level} · ${g.title}</b><span class="muted small">${g.xp} XP всего</span></div>
    <i class="xpbar big"><i style="width:${Math.round(g.cur/g.next*100)}%"></i></i>
    <div class="muted small">До уровня ${g.level+1}: ${g.next-g.cur} XP · подход +${XP.set}, тренировка +${XP.workout}, рекорд +${XP.pr}, достижение +${XP.ach}</div></div>`;
}
// Достижения: полученные + 3 ближайших, остальные — по кнопке
function achBlock(){
  const g=gameStats(), got=ACH.filter(a=>g.ach.includes(a.id)), next=ACH.filter(a=>!g.ach.includes(a.id)).slice(0,3);
  return `<h2>Достижения · ${got.length}/${ACH.length}</h2><div class="achs">${[...got,...next].map(a=>achCard(a,g.ach.includes(a.id))).join("")}</div>
    <button class="btn ghost" onclick="openAch()">Все достижения</button>`;
}
function openAch(){const g=gameStats();
  $("#dlg").innerHTML=`<button class="x" onclick="$('#dlg').close()" aria-label="Закрыть">✕</button><h2 style="margin-top:0">Достижения · ${g.ach.length}/${ACH.length}</h2>
    <div class="achs">${ACH.map(a=>achCard(a,g.ach.includes(a.id))).join("")}</div>`;$("#dlg").showModal()}

/* ---------- День восстановления: советы по прошлой тренировке ---------- */
const MUSCLE_RU={chest:"грудь",back:"спину",shoulders:"плечи",reardelt:"задние дельты",traps:"трапеции",biceps:"бицепс",
  triceps:"трицепс",forearms:"предплечья",abs:"пресс",quads:"переднюю часть бёдер",hams:"заднюю часть бёдер",glutes:"ягодицы",calves:"икры"};
function nextPlanned(){
  const d=dayStart(Date.now()); for(let i=1;i<=7;i++){d.setDate(d.getDate()+1); if(wdaysAt(d).includes(d.getDay())) return new Date(d)} return null;
}
function recoveryCard(){
  const s=streakInfo(); if(s.planToday||s.trainedToday) return "";      // только в дни отдыха
  const last=[...sessions].sort((a,b)=>b.ts-a.ts)[0]; if(!last) return "";
  const ago=Math.round((dayStart(Date.now())-dayStart(last.ts))/864e5); if(ago>3) return "";
  const ls=logs.filter(l=>l.sid===last.sid), sets=ls.length, ton=ls.reduce((a,l)=>a+(l.sec?0:kgW(l)*l.r),0);
  const mus=[...new Set(ls.flatMap(l=>MG[l.ex]??[]))];
  const load=sets>=18?"высокой":sets>=10?"средней":"лёгкой";
  const when=ago===1?"вчера":ago===2?"позавчера":DOW_FULL[new Date(last.ts).getDay()].replace(/у$/,"а").replace(/^в /,"");
  const nx=nextPlanned(), musTxt=mus.map(m=>MUSCLE_RU[m]).filter(Boolean);
  const tips=[
    ["💧","Пей воду","2–3 литра в течение дня — мышцам нужна вода для восстановления."],
    ["🍗","Ешь белок","В каждый приём пищи: мясо, рыба, яйца, творог, бобовые. Ориентир — около 1,6 г на кг веса."],
    ["😴","Выспись","7–9 часов. Мышцы растут именно во сне."],
    ["🚶","Двигайся легко","Прогулка 20–30 минут и растяжка разгонят кровь и уменьшат боль в мышцах."],
    musTxt.length?["🛑","Не нагружай","Дай отдохнуть: "+musTxt.slice(0,5).join(", ")+". Им нужно около 48 часов."]:null,
    load==="высокой"?["🔥","Если мышцы ноют","Это нормально после тяжёлой тренировки. Тёплый душ и растяжка помогут. Резкая боль в суставе — повод к врачу."]:null
  ].filter(Boolean);
  return `<div class="card recov"><div class="kicker">День восстановления</div>
    <h3 style="margin:4px 0">😌 Сегодня отдыхаем правильно</h3>
    <p class="muted small" style="margin:0">${ago===0?"Сегодня":when[0].toUpperCase()+when.slice(1)} — ${esc(last.day)}: ${sets} ${plural(sets,"подход","подхода","подходов")}, ${num(Math.round(ton))} кг. Нагрузка была <b class="acc">${load}</b>.</p>
    ${mus.length?muscleMap(mus):""}
    <div class="tips">${tips.map(([i,t,d])=>`<div class="tip1"><span>${i}</span><div><b>${t}</b><div class="muted small">${d}</div></div></div>`).join("")}</div>
    ${nx?`<p class="small" style="margin-bottom:0">Следующая тренировка — <b>${DOW_FULL[nx.getDay()]}</b>.</p>`:""}
    <p class="muted small" style="margin-bottom:0">Общие советы, не медицинская рекомендация.</p></div>`;
}

/* ---------- Инструкция: как добавить приложение на главный экран ---------- */
let installEvt=null;   // Android/Chrome: можно установить в одно нажатие
addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEvt=e});
const isStandalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const platform=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)?"ios"
  :/android/i.test(navigator.userAgent)?"android":"desktop";
function installBanner(){
  if(isStandalone()||load("installHide",false)) return "";
  return `<div class="sbanner inst"><span>📲</span><div class="grow"><b>Установи на главный экран</b><div class="muted small">Будет открываться с иконки, как приложение</div></div>
    <button class="opt on" onclick="openInstall()">Как</button><button class="ib" onclick="try{localStorage.setItem('installHide','true')}catch{};render()" aria-label="Скрыть">✕</button></div>`;
}
function openInstall(pf){
  pf=pf??(platform()==="android"?"android":"ios");
  const steps={
    ios:[["1","Открой сайт в <b>Safari</b>"],["2","Нажми <b>«Поделиться»</b> внизу экрана — квадрат со стрелкой вверх"],
      ["3","Прокрути список вниз и выбери <b>«На экран „Домой“»</b>"],["4","Нажми <b>«Добавить»</b> справа вверху"],["5","Готово! Открывай приложение с иконки на рабочем столе 🔥"]],
    android:[["1","Открой сайт в <b>Chrome</b>"],["2","Нажми <b>⋮</b> (три точки) справа вверху"],
      ["3","Выбери <b>«Установить приложение»</b> или <b>«Добавить на главный экран»</b>"],["4","Подтверди <b>«Установить»</b>"],["5","Готово! Иконка появится на рабочем столе 🔥"]]
  };
  $("#dlg").innerHTML=`<button class="x" onclick="$('#dlg').close()" aria-label="Закрыть">✕</button>
    <h2 style="margin-top:0">📲 Приложение на главный экран</h2>
    <p class="muted small">Так оно открывается без браузера, на весь экран, и работает даже без интернета.</p>
    <div class="seg"><button class="${pf==="ios"?"on":""}" onclick="openInstall('ios')">iPhone</button><button class="${pf==="android"?"on":""}" onclick="openInstall('android')">Android</button></div>
    ${pf==="android"&&installEvt?`<button class="btn" onclick="installEvt.prompt();installEvt.userChoice.finally(()=>{installEvt=null;$('#dlg').close();render()})">Установить в одно нажатие</button><p class="muted small">Или вручную:</p>`:""}
    <div class="isteps">${steps[pf].map(([n,t])=>`<div class="istep"><b>${n}</b><div>${t}</div></div>`).join("")}</div>
    ${pf==="ios"?`<p class="muted small">В Chrome на iPhone тоже можно: «Поделиться» в адресной строке → «На экран „Домой“». Но в Safari надёжнее.</p>`:""}
    <button class="btn ghost" onclick="$('#dlg').close()">Понятно</button>`;
  if(!$("#dlg").open)$("#dlg").showModal();
}
