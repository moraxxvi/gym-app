/* Какие мышцы работают в каждом упражнении (для карты мышц) */
const MG = {
  squat:["quads","glutes"], bbsquat:["quads","glutes","abs"], bench:["chest","triceps","shoulders"],
  rdl:["hams","glutes","back"], pulldown:["back","biceps"], row:["back","biceps","reardelt"],
  ohp:["shoulders","triceps"], legpress:["quads","glutes"], lunge:["quads","glutes"],
  incline:["chest","shoulders","triceps"], seatedrow:["back","biceps","reardelt"], glute:["glutes","hams"],
  curl:["biceps"], pushdown:["triceps"], dbbench:["chest","triceps"], pullup:["back","biceps"],
  dips:["chest","triceps"], fly:["chest"], latraise:["shoulders"], facepull:["reardelt","traps"],
  legcurl:["hams"], legext:["quads"], calf:["calves"], hammer:["biceps","forearms"],
  kneeraise:["abs"], plank:["abs"],
  deadlift:["back","glutes","hams"], bbrow:["back","biceps","reardelt"], tbar:["back","biceps","reardelt"],
  hipthrust:["glutes","hams"], bulgarian:["quads","glutes"], hack:["quads","glutes"], smithsquat:["quads","glutes"],
  seatcalf:["calves"], pushup:["chest","triceps","shoulders"], chestpress:["chest","triceps"],
  inclinebb:["chest","shoulders","triceps"], butterfly:["chest"], chinup:["back","biceps"], straightpd:["back"],
  shrug:["traps"], arnold:["shoulders","triceps"], reverfly:["reardelt"], bbcurl:["biceps","forearms"],
  preacher:["biceps"], skull:["triceps"], ohext:["triceps"], cablecrunch:["abs"], crunch:["abs"], sideplank:["abs"],
  abduct:["glutes"], hyper:["back","glutes","hams"], stepup:["quads","glutes"]
};

/* Чем заменить, если тренажёр занят или его нет (та же мышца) */
const ALT = {
  squat:["legpress","bbsquat","lunge"], bbsquat:["squat","legpress"], bench:["dbbench","incline","dips"],
  rdl:["glute","legcurl"], pulldown:["pullup","seatedrow"], row:["seatedrow","pulldown"],
  ohp:["latraise","incline"], legpress:["squat","lunge"], lunge:["squat","legpress"],
  incline:["dbbench","bench"], seatedrow:["row","pulldown"], glute:["rdl","lunge"],
  curl:["hammer"], pushdown:["ohext","seatext","dips","skull"], dbbench:["bench","incline"], pullup:["pulldown"],
  dips:["pushdown","dbbench"], fly:["dbbench","incline"], latraise:["ohp"], facepull:["row","seatedrow"],
  legcurl:["rdl","glute"], legext:["squat","legpress"], calf:[], hammer:["curl"],
  kneeraise:["plank"], plank:["kneeraise"],
  deadlift:["rdl","hyper"], bbrow:["tbar","row","seatedrow"], tbar:["bbrow","seatedrow"], hipthrust:["glute","rdl"],
  bulgarian:["lunge","stepup"], hack:["legpress","smithsquat","squat"], smithsquat:["squat","hack","legpress"],
  seatcalf:["calf"], pushup:["bench","dbbench"], chestpress:["bench","dbbench"], inclinebb:["incline","bench"],
  butterfly:["fly","dbbench"], chinup:["pullup","pulldown"], straightpd:["pulldown"], shrug:["facepull"],
  arnold:["ohp","latraise"], reverfly:["facepull"], bbcurl:["curl","hammer"], preacher:["curl","bbcurl"],
  skull:["ohext","seatext","pushdown"], ohext:["seatext","dbext","skull","pushdown"], cablecrunch:["crunch","kneeraise"], crunch:["cablecrunch","plank"],
  sideplank:["plank"], abduct:["glute"], hyper:["rdl","glute"], stepup:["lunge","bulgarian"]
};
ALT.calf=["seatcalf"]; ALT.pullup.push("chinup"); ALT.fly.unshift("butterfly"); ALT.squat.push("hack","smithsquat");
// Дома и на турниках
Object.assign(MG,{bwsquat:["quads","glutes"],bwlunge:["quads","glutes"],splitsq:["quads","glutes"],incpush:["chest","triceps"],
  dpush:["triceps","chest"],feetpush:["chest","shoulders","triceps"],benchdip:["triceps"],invrow:["back","biceps","reardelt"],
  bwbridge:["glutes","hams"],slbridge:["glutes","hams"],kickback:["glutes"],superman:["back","glutes"],revcrunch:["abs"],deadbug:["abs"],
  climber:["abs"],jumpsq:["quads","glutes"],scappull:["back"],barraise:["abs"],dbcalf:["calves"],floorpress:["chest","triceps"],
  sldl:["hams","glutes","back"],dbext:["triceps"],seatext:["triceps"],rearraise:["reardelt"],plie:["quads","glutes"]});
Object.assign(ALT,{bwsquat:["splitsq","bwlunge","squat"],bwlunge:["splitsq","bwsquat","lunge"],splitsq:["bwlunge","bulgarian"],
  incpush:["pushup","dbbench"],dpush:["benchdip","pushdown"],feetpush:["pushup","incline"],benchdip:["dpush","dips","pushdown"],
  invrow:["row","seatedrow","pullup"],bwbridge:["slbridge","glute","hipthrust"],slbridge:["bwbridge","glute"],kickback:["bwbridge","abduct"],
  superman:["hyper","deadbug"],revcrunch:["kneeraise","crunch"],deadbug:["plank","revcrunch"],climber:["plank","revcrunch"],
  jumpsq:["bwsquat","squat"],scappull:["invrow","pulldown"],barraise:["kneeraise","revcrunch"],dbcalf:["calf","seatcalf"],
  floorpress:["dbbench","pushup"],sldl:["rdl","slbridge"],dbext:["seatext","ohext","benchdip"],seatext:["dbext","ohext","skull","benchdip"],rearraise:["reverfly","facepull"],plie:["squat","bwsquat"]});
// Дополнительные похожие упражнения (добавляются в конец списка, без повторов)
for(const [k,v] of Object.entries({
  pulldown:["scappull","invrow"],legpress:["hack","bulgarian","bwsquat"],lunge:["bulgarian","splitsq","bwlunge"],incline:["inclinebb","chestpress","feetpush"],
  seatedrow:["tbar","bbrow","invrow"],curl:["bbcurl","preacher"],bbsquat:["smithsquat","hack"],dbbench:["chestpress","floorpress","pushup"],
  latraise:["arnold","rearraise"],facepull:["reverfly","rearraise"],legcurl:["sldl","hyper","slbridge"],legext:["bulgarian","splitsq"],
  calf:["dbcalf"],hammer:["bbcurl","preacher"],kneeraise:["revcrunch","barraise","cablecrunch"],deadlift:["sldl","hipthrust"],
  tbar:["row","pulldown"],hipthrust:["bwbridge","slbridge","kickback"],bulgarian:["splitsq","bwlunge"],seatcalf:["dbcalf"],
  chestpress:["incline","pushup"],inclinebb:["chestpress","feetpush"],butterfly:["chestpress","pushup"],straightpd:["pullup","seatedrow"],
  shrug:["rearraise","reverfly"],arnold:["rearraise"],reverfly:["rearraise","row"],bbcurl:["preacher"],
  preacher:["hammer"],cablecrunch:["revcrunch","deadbug"],crunch:["revcrunch","deadbug"],sideplank:["deadbug","climber"],
  abduct:["kickback","hipthrust"],hyper:["sldl","superman"],stepup:["splitsq","bwlunge"],plank:["sideplank","climber"],
  splitsq:["lunge","stepup"],incpush:["feetpush","chestpress"],dpush:["skull","seatext","dips"],feetpush:["dpush","inclinebb"],
  slbridge:["hipthrust","kickback"],kickback:["slbridge","glute"],superman:["sldl","plank"],revcrunch:["cablecrunch","barraise"],
  deadbug:["sideplank","crunch"],climber:["kneeraise","sideplank"],jumpsq:["splitsq","legpress"],scappull:["pullup","row"],
  barraise:["cablecrunch","deadbug"],dbcalf:["plie"],floorpress:["incline","feetpush"],sldl:["legcurl","bwbridge"],
  rearraise:["shrug","invrow"],plie:["legpress","bwbridge"]
})) ALT[k]=[...new Set([...(ALT[k]??[]),...v])].filter(x=>x&&x!==k&&EX[x]);

ALT.pullup.push("invrow","scappull"); ALT.chinup.push("invrow"); ALT.dips.push("benchdip"); ALT.pushup.unshift("incpush","dpush");
ALT.row.push("invrow"); ALT.ohp.push("rearraise"); ALT.rdl.push("sldl"); ALT.glute.unshift("bwbridge"); ALT.plank.push("deadbug");

/* Фильтр в библиотеке */
const GROUPS = {
  "Грудь":["chest"], "Спина":["back","traps","reardelt"], "Ноги":["quads","hams","glutes","calves"],
  "Плечи":["shoulders","reardelt"], "Руки":["biceps","triceps","forearms"], "Пресс":["abs"]
};

/* Гайды для новичка */
const GUIDES = [
  {t:"Тренируюсь, но не расту", b:[
    "Самая частая причина — одни и те же веса месяцами. Мышцам нужна новая нагрузка: +1 повтор или +вес каждую неделю-две. Записывай подходы — приложение подскажет, когда прибавлять.",
    "Подходы «для галочки» не работают. Последние 1–2 повтора должны даваться тяжело (но с чистой техникой).",
    "Сон 7–9 часов. Мышцы растут, пока ты отдыхаешь, а не в зале.",
    "Белок: примерно 1,6 г на кг веса в день. И еды в целом должно хватать — на дефиците мышцы почти не растут.",
    "Держи одну программу 8–12 недель. Если каждую неделю всё менять, тело не успевает привыкнуть и прогрессировать.",
    "Каждую мышцу лучше тренировать 2 раза в неделю, а не один.",
    "Устал и веса падают несколько тренировок подряд — сделай лёгкую неделю (веса ~60%), потом продолжай."]},
  {t:"Тренировки дома и на турниках", b:[
    "Свой вес — полноценная нагрузка. Становится легко? Делай медленнее (3 секунды вниз), добавляй повторы или усложняй вариант.",
    "Отжимания: от стола → от пола → ноги на опоре → узкие. Подтягивания: вис на лопатках → австралийские → обычные.",
    "Не подтягиваешься пока? Делай подтягивания лопатками и австралийские — через несколько недель получится первое настоящее.",
    "Дома для спины подойдёт крепкий стол: ложишься под край и подтягиваешь грудь к нему. Проверь, что стол не опрокинется.",
    "Гантели (даже разборные) сильно расширяют выбор упражнений — если появятся, пройди анкету заново и выбери «Дома с гантелями»."]},
  {t:"Девушкам: с чего начать", b:[
    "Не бойся весов. «Перекачаться» случайно невозможно — тестостерона у девушек в 10–20 раз меньше. Веса делают тело подтянутым, а не огромным.",
    "Основа — ноги и ягодицы: ягодичный мост, присед, румынская тяга, выпады. Плюс спина и плечи — для осанки.",
    "В анкете выбери «Для девушки» — приложение посоветует программу с акцентом на ноги и ягодицы. 3 раза в неделю хватает.",
    "Кардио — бонус, а не основа. Форму дают силовые, еда и сон.",
    "Белок: примерно 1,6 г на кг веса в день. Без него мышцам не из чего расти.",
    "Перед и во время месячных нормально брать веса полегче. Слушай своё тело."]},
  {t:"Если ведёшь в зал подругу или друга", b:[
    "Пусть пройдёт свою анкету — не давай свою программу один в один. Новичку нужен свой план.",
    "Начни с тренажёров и гантелей — в них проще с техникой: жим ногами, тяга верхнего блока, ягодичный мост, жим гантелей.",
    "Первые 2–3 тренировки — лёгкие веса, задача — выучить движение. Открывайте фото и подсказки в приложении.",
    "Поправляй по одной вещи за подход, а не всё сразу.",
    "Включите «Тренироваться вдвоём»: веса у каждого свои, пока один делает подход — второй отдыхает.",
    "Хвали за технику, а не за вес. Главное в первые недели — чтобы понравилось и захотелось прийти снова."]},
  {t:"Первая неделя в зале", b:[
    "Бери лёгкие веса. Первые 2–4 недели главная цель — выучить технику, а не поднять больше всех.",
    "Не делай подходы до полного отказа. Оставляй 2–3 повтора в запасе.",
    "3 тренировки в неделю с днём отдыха между ними — идеальный старт.",
    "Через 1–2 дня мышцы будут болеть — это нормально, со временем пройдёт."]},
  {t:"Сколько отдыхать между подходами", b:[
    "Тяжёлые базовые упражнения (присед, жим, тяги): 1,5–3 минуты.",
    "Лёгкие упражнения на одну мышцу (бицепс, махи, пресс): 60–90 секунд.",
    "Приложение само ставит таймер отдыха во время тренировки."]},
  {t:"Как правильно дышать", b:[
    "Выдох — на усилии (когда поднимаешь), вдох — когда опускаешь.",
    "В тяжёлых базовых упражнениях перед повтором вдохни животом и напряги пресс — так спина защищена.",
    "Если есть проблемы с давлением или сердцем — не задерживай дыхание, посоветуйся с врачом."]},
  {t:"Когда добавлять вес", b:[
    "Схема называется «двойная прогрессия». Например, цель 3 × 8–12.",
    "Сначала держишь вес и добавляешь повторы, пока во всех подходах не сделаешь 12.",
    "Как только сделал 12 во всех подходах — добавляешь вес (+2,5 кг) и снова начинаешь с 8.",
    "Приложение подсказывает это само, но решение всегда за тобой: если техника плывёт — не добавляй."]},
  {t:"Мышцы болят — это нормально?", b:[
    "Тянущая боль в мышцах через 1–3 дня после тренировки (крепатура) — нормально.",
    "Резкая боль во время упражнения, боль в суставе, щелчки с болью — сразу остановись.",
    "Если боль не проходит несколько дней или мешает двигаться — к врачу."]},
  {t:"Что съесть перед тренировкой", b:[
    "За 1,5–3 часа — обычная еда: углеводы + белок, немного жира. Например: гречка или рис с курицей, омлет с хлебом, паста с мясом.",
    "Если времени мало (30–60 минут) — что-то лёгкое: банан, йогурт, творог с фруктами, хлебец с мёдом.",
    "Углеводы дают энергию на подходы, белок помогает мышцам восстановиться.",
    "Прямо перед тренировкой не наедайся и не ешь жирное, жареное и много клетчатки — будет тяжело в животе.",
    "Пей воду: стакан-два за пару часов до зала и понемногу во время тренировки.",
    "Кофе за 30–60 минут добавит бодрости, если нормально его переносишь. Энергетики не нужны.",
    "Тренируешься утром натощак и нормально себя чувствуешь — это ок. Кружится голова или нет сил — съешь банан или йогурт.",
    "Это общие советы, не медицинская рекомендация."]},
  {t:"Питание и сон коротко", b:[
    "Мышцы растут не в зале, а во время отдыха. Спи 7–9 часов.",
    "Ешь достаточно белка: мясо, рыба, яйца, творог, бобовые. Ориентир для тех, кто тренируется, — около 1,6 г на кг веса в день.",
    "Пей воду, особенно в день тренировки.",
    "Это общие советы, не медицинская рекомендация."]},
  {t:"Как не стесняться в зале", b:[
    "Все когда-то пришли в первый раз. Большинству вообще не до тебя — каждый занят своим.",
    "Когда план открыт в телефоне, ты не теряешься и выглядишь уверенно.",
    "Не знаешь, как работает тренажёр — спроси у дежурного тренера, это нормально.",
    "Убирай за собой блины и гантели — и тебя будут уважать."]}
];

/* Простая карта мышц: спереди и сзади */
function muscleMap(active){
  const on = m => active.includes(m) ? "#ff5a1f" : "#2a2a2a";
  const E=(m,cx,cy,rx,ry)=>`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${on(m)}"/>`;
  const R=(m,x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${on(m)}"/>`;
  const head=cx=>`<circle cx="${cx}" cy="16" r="9" fill="#2a2a2a"/>`;
  const front = head(50)+E("shoulders",33,38,8,7)+E("shoulders",67,38,8,7)+E("chest",43,47,9,8)+E("chest",57,47,9,8)
    +E("biceps",26,57,5,10)+E("biceps",74,57,5,10)+E("forearms",23,79,4,10)+E("forearms",77,79,4,10)
    +R("abs",42,57,16,30)+E("quads",43,112,7,20)+E("quads",57,112,7,20)+E("x",43,152,5,14)+E("x",57,152,5,14);
  const back = head(150)+E("traps",150,32,12,6)+E("reardelt",133,39,8,7)+E("reardelt",167,39,8,7)
    +E("back",142,54,9,14)+E("back",158,54,9,14)+R("back",144,68,12,16)
    +E("triceps",126,57,5,10)+E("triceps",174,57,5,10)+E("forearms",123,79,4,10)+E("forearms",177,79,4,10)
    +E("glutes",143,94,8,8)+E("glutes",157,94,8,8)+E("hams",143,118,7,17)+E("hams",157,118,7,17)
    +E("calves",143,150,6,14)+E("calves",157,150,6,14);
  return `<svg viewBox="0 0 200 172" class="mmap" role="img" aria-label="Карта мышц">${front}${back}
    <text x="50" y="171" text-anchor="middle">спереди</text><text x="150" y="171" text-anchor="middle">сзади</text></svg>`;
}
