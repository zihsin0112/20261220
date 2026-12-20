// 《地球觀察日記》— p5.js 3D 第三人稱遊戲
// 透視攝影機從右上方俯視;滾輪改變 viewSize(攝影機距離)即可縮放;滑鼠左鍵拖曳轉視角
// ===== 題庫:資料來自 data/questions.csv;讀不到檔案時使用下面這份內建的相同內容 =====
const QCSV = `"id","area","question","option1","option2","option3","option4","answer"
"1","人情世故","認識但不熟的人突然傳訊息:「在嗎?」請問這時候「最」有可能發生什麼事?","他想送錢給你","他想幫你做程式設計的期末作業","他想跟你借錢","他想送你台積電股票","3"
"2","人情世故","朋友約你吃飯,結果他遲到了半小時,這時你最適合怎麼做?","當場翻桌","傳訊息關心他是不是遇到狀況,並保持平常心等待","直接回家,順便把他封鎖","在社群貼文公審他","2"
"3","交通安全","你走在路上,看到還有3秒就要綠燈,旁邊的人卻宛如噴氮氣般加速前進,這時該怎麼做?","跟著衝!","加速奔跑,證明自己比車快","等待綠燈亮時,確認安全後才通行","拿掃把夾腿中間,假裝自己有載具右轉進得來速","3"
"4","交通安全","開車時,聽到後方有救護車鳴笛接近,應該怎麼做?","加速超過它","按喇叭催它快一點","減速靠邊禮讓,讓救護車先通過","跟在它後面一起衝","3"
"5","科技網路","你收到一封電子郵件,內容寫著「恭喜您中獎一億元,請提供銀行帳戶進行兌獎。」最合理的反應為何?","趕快提供,財富就在眼前。","回信詢問能不能再給多一點。","把銀行密碼改成1234方便對方輸入","不輕易提供資料","4"
"6","科技網路","朋友傳來一個不明連結,說「點進去領免費貼圖」,你該怎麼做?","立刻點開並輸入帳號密碼","轉發給所有人,讓大家一起領","先向朋友確認,不確定就不要點","把手機借給陌生人處理","3"
"7","人體健康","人類打噴嚏時為何會不自覺閉上眼睛?","自然反射","怕眼球噴出來","突然想睡覺","因為進沙","1"
"8","人體健康","想要保持身體健康,下列哪個習慣最好?","每天熬夜打電動到天亮","只吃零食不吃正餐","均衡飲食、規律運動、充足睡眠","平常不動,週末一口氣運動十小時","3"
"9","地球生物","以下生物在受傷後獲得的能力是對的?","海星 斷肢後有再生能力","紅牛 會長出一對翅膀","奶龍 會細胞分裂","上班族 會穿越進異世界","1"
"10","地球生物","貓咪從高處跳下常常能平安落地,主要是因為什麼?","牠身上藏了降落傘","牠的平衡感與反射神經很好","牠有九條命","牠偷偷學了輕功","2"
`;
const QS = [[], [], [], [], []], PASS_SCORE = 60; // 總分 100,達 60 分才能修好飛船
let qIdx = [0, 0, 0, 0, 0];
function parseCSV(t) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x !== '')) rows.push(row); row = []; } else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); } return rows;
}
function loadQuestions(text) {
  const qs = [[], [], [], [], []];
  for (const r of parseCSV(text.replace(/^\uFEFF/, '')).slice(1)) { const ai = AREAS.findIndex(a => a.n === (r[1] || '').trim()), a = parseInt(r[7]) - 1; if (ai < 0 || r.length < 8 || !(a >= 0 && a < 4)) continue; qs[ai].push({ q: r[2], o: [r[3], r[4], r[5], r[6]], a }); }
  if (qs.every(x => x.length > 0)) for (let i = 0; i < 5; i++) { QS[i] = qs[i]; qIdx[i] = min(qIdx[i], qs[i].length - 1); }
}
function fetchQuestions() { fetch('data/questions.csv').then(r => { if (!r.ok) throw 0; return r.text(); }).then(loadQuestions).catch(() => {}); }
const totalScore = () => round(res.reduce((a, b) => a + b, 0));
let actx; // 音效:用 WebAudio 合成,不需要音檔
function sfx(kind) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
    const t0 = actx.currentTime, tone = (f, st, d, type = 'sine', vol = .25) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0 + st); g.gain.setValueAtTime(.0001, t0 + st); g.gain.exponentialRampToValueAtTime(vol, t0 + st + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + st + d); o.connect(g); g.connect(actx.destination); o.start(t0 + st); o.stop(t0 + st + d + .05); };
    if (kind === 'ok') { tone(660, 0, .18); tone(880, .12, .18); tone(1320, .24, .35); } else { tone(220, 0, .22, 'sawtooth', .2); tone(150, .18, .4, 'sawtooth', .2); }
  } catch (e) { }
}
let isTouch = false, TBRAKE = false, badShown = false; const JOY = { x: 0, y: 0 };
const WY = 70; // (舊島嶼參數,保留避免舊函式報錯)
const AREAS = [
  { n: '人情世故', c: [235, 120, 165], q: '認識但不熟的人突然傳訊息:「在嗎?」請問這時候「最」有可能發生什麼事?', o: ['他想送錢給你', '他想幫你做程式設計的期末作業', '他想跟你借錢', '他想送你台積電股票'], a: 2 },
  { n: '交通安全', c: [240, 170, 50], q: '你走在路上,看到還有3秒就要綠燈,旁邊的人卻宛如噴氮氣般加速前進,這時該怎麼做?', o: ['跟著衝!', '加速奔跑,證明自己比車快', '等待綠燈亮時,確認安全後才通行', '拿掃把夾腿中間,假裝自己有載具右轉進得來速'], a: 2 },
  { n: '科技網路', c: [70, 150, 240], q: '你收到一封電子郵件,內容寫著「恭喜您中獎一億元,請提供銀行帳戶進行兌獎。」最合理的反應為何?', o: ['趕快提供,財富就在眼前。', '回訊詢問能不能再給多一點。', '把銀行密碼改成1234方便對方輸入', '不輕易提供資料'], a: 3 },
  { n: '人體健康', c: [230, 80, 80], q: '人類打噴嚏時為何會不自覺閉上眼睛?', o: ['自然反射', '怕眼球噴出來', '突然想睡覺', '因為進沙'], a: 0 },
  { n: '地球生物', c: [70, 190, 110], q: '以下生物在受傷後獲得的能力是對的?', o: ['海星 斷肢後有再生能力', '紅牛 會長出一對翅膀', '奶龍 會細胞分裂', '上班族 會穿越進異世界'], a: 0 }
];
const SHIP = { x: -190, z: 270 };
const hyp = Math.hypot;
const S = 520, BX = i => -780 + S * i, BZ = j => -780 + S * j; // 城市棋盤:4x4 街區,街區中心 BX/BZ,道路在街區之間
const NPCS = [], NPCP = i => NPCS[i]; // 五位題目NPC分散在城市各處
let bases = [], paths = [], lakes = [], SCREENS = [], FAR = false, screenTex, starTex;
let NODES = [], EDGES = [], ADJ = []; // 道路網:5x5 路口的棋盤格
const $ = id => document.getElementById(id);
const show = (id, v) => $(id).classList.toggle('hidden', !v);

let state = 'menu', stateT = 0, night = false, nightK = 0;
let viewSize = 800, az = 0.8, pit = 0.65; // viewSize:攝影機與角色的距離(滾輪縮放)
let P, veh = [], peds = [], pets = [], cols = [], lamps = [], trees = [], benches = [], smoke = [], hearts = [];
let done = [0, 0, 0, 0, 0], wrong = [0, 0, 0, 0, 0], res = [0, 0, 0, 0, 0], quizOpen = -1, locked = false;
let earthTex, faceTex, planetTex, pawTex, labels = [], stars = [], capCache = '';

function setup() {
  pixelDensity(constrain(window.devicePixelRatio || 1, 1, matchMedia('(pointer:coarse)').matches ? 1.5 : 2));
  createCanvas(windowWidth, windowHeight, WEBGL);
  noiseSeed(7);
  earthTex = createGraphics(512, 256); earthTex.noStroke();
  for (let y = 0; y < 256; y += 4) for (let x = 0; x < 512; x += 4) {
    earthTex.fill(noise(x * .02, y * .03) > .55 ? color(70, 160, 80) : color(30, 100, 200)); earthTex.rect(x, y, 4, 4);
  }
  earthTex.fill(255, 255, 255, 120);
  for (let i = 0; i < 40; i++) earthTex.ellipse(random(512), random(256), random(30, 80), random(8, 18));
  planetTex = createGraphics(512, 256); planetTex.noStroke();
  for (let y = 0; y < 256; y += 4) for (let x = 0; x < 512; x += 4) {
    const n = noise(x * .025 + 50, y * .04 + 50); planetTex.fill(n > .6 ? color(90, 165, 70) : n > .45 ? color(150, 205, 80) : color(178, 226, 98)); planetTex.rect(x, y, 4, 4);
  }
  faceTex = createGraphics(400, 300); faceTex.noStroke(); faceTex.fill(25, 20, 25);
  faceTex.ellipse(110, 110, 46, 56); faceTex.ellipse(290, 110, 46, 56);
  faceTex.noFill(); faceTex.stroke(25, 20, 25); faceTex.strokeWeight(7);
  faceTex.arc(184, 150, 34, 28, 0, PI); faceTex.arc(216, 150, 34, 28, 0, PI);
  faceTex.stroke(110, 70, 50); faceTex.strokeWeight(8);
  faceTex.line(25, 105, 75, 112); faceTex.line(30, 140, 78, 135); faceTex.line(325, 135, 375, 140); faceTex.line(322, 112, 372, 105);
  pawTex = createGraphics(200, 200); pawTex.noStroke(); pawTex.fill(70, 130, 60, 210);
  pawTex.ellipse(100, 125, 86, 66); [[40, 80], [75, 52], [125, 52], [160, 80]].forEach(p => pawTex.ellipse(p[0], p[1], 28, 38));
  for (let i = 0; i < 5; i++) labels.push(mkLabel(AREAS[i].n, AREAS[i].c));
  for (let i = 0; i < 220; i++) stars.push([random(-2600, 2600), random(-1500, 1500), -1500]);
  buildUI(); initTouch(); loadQuestions(QCSV); fetchQuestions(); buildWorld(); resetPlayer(); showMenu();
}
function windowResized() { resizeCanvas(windowWidth, windowHeight); }
function mkLabel(t, c) {
  const g = createGraphics(256, 80); g.noStroke(); g.fill(...c); g.rect(0, 0, 256, 80, 20);
  g.fill(255); g.textAlign(CENTER, CENTER); g.textSize(40); g.textStyle(BOLD); g.text(t, 128, 42); return g;
}

// ================= UI =================
function buildUI() {
  const ui = createDiv(); ui.id('ui');
  ui.html(`
  <div id="menu" class="panel"><h1>地球觀察日記</h1><div class="sub">喵喵星人的地球迫降記</div>
    <button id="bStart">開始遊戲</button><button id="bHelp">遊戲說明</button><button id="bCtrl">基本操作</button></div>
  <div id="help" class="panel hidden"><h2>遊戲說明</h2><div class="card">你是一名從喵喵星球來的貓星人,因為對地球感到好奇,所以偷偷來到地球。然而飛船在降落時不小心失誤,導致飛船損毀、暫時無法起飛。<br>你必須通過五個區域的題目(人情世故、交通安全、科技網路、人體健康、地球生物)才能修復飛船,回到喵喵星球!</div><button class="back">返回</button></div>
  <div id="ctrl" class="panel hidden"><h2>基本操作</h2><div class="card"><b>W A S D</b>:上下左右移動<br><b>F</b>:與場景互動(題目NPC、摸摸貓狗、起飛)<br><b>空白鍵</b>:跳躍<br><b>滑鼠左鍵拖曳</b>:移動視角<br><b>滾輪</b>:縮放<br><b>N</b>:切換白天 / 晚上<br>小心!被機車撞到會跌倒,被汽車撞到會被撞飛。</div><button class="back">返回</button></div>
  <div id="hud" class="hidden"><div id="prog"></div><div class="tip">N:日夜切換 ｜ 左鍵拖曳:轉視角 ｜ 滾輪:縮放 ｜ F:互動/騎腳踏車</div></div>
  <div id="prompt" class="hidden">按F鍵互動</div><div id="toast" class="hidden"></div>
  <div id="cap" class="hidden"></div><div id="dlg" class="hidden"></div><div id="skip" class="hidden">點一下或按空白鍵略過</div>
  <div id="quiz" class="hidden"><div class="card"><div id="qTag"></div><div id="qText"></div><div id="qOpts"></div><div id="qFb"></div><button id="qClose" class="small">離開 (Esc)</button></div></div>
  <div id="topbtns"><button id="btnAch" class="ico" title="成就">🏆</button><button id="btnMusic" class="ico" title="背景音樂 開/關">🔊</button><button id="btnGoal" class="ico" title="現在該做什麼?">?</button></div><div id="goal" class="hidden"></div>
  <div id="touch" class="hidden"><div id="joy"><div id="knob"></div></div><div id="tbtns"><button id="tN">🌙</button><button id="tX" class="hidden">放棄</button><button id="tB" class="hidden">煞車</button><button id="tJ">跳</button><button id="tF">F<br><small>互動</small></button></div></div><div id="rot">📱 橫放手機玩起來更舒服</div><div id="ach" class="panel hidden"></div><div id="achpop" class="hidden"></div><div id="drive" class="hidden"></div><div id="warn" class="hidden"></div><div id="coach" class="panel hidden"></div><div id="card" class="panel hidden"></div>
  <div id="report" class="panel hidden"></div><div id="flash"></div>`);
  $('bStart').onclick = startGame;
  $('bHelp').onclick = () => { show('menu', 0); show('help', 1); };
  $('bCtrl').onclick = () => { show('menu', 0); show('ctrl', 1); };
  document.querySelectorAll('.back').forEach(b => b.onclick = showMenu);
  $('qClose').onclick = closeQuiz;
  const st = document.createElement('style');
  st.textContent = 'html,body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}canvas{touch-action:none}#touch{position:absolute;inset:0;pointer-events:none;z-index:4}#joy{position:absolute;left:calc(22px + env(safe-area-inset-left));bottom:calc(22px + env(safe-area-inset-bottom));width:130px;height:130px;border-radius:50%;background:rgba(255,255,255,.16);border:2px solid rgba(255,255,255,.45);pointer-events:auto;touch-action:none}#knob{position:absolute;left:50%;top:50%;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;background:rgba(255,255,255,.55)}#tbtns{position:absolute;right:calc(18px + env(safe-area-inset-right));bottom:calc(22px + env(safe-area-inset-bottom));display:flex;gap:12px;align-items:flex-end;justify-content:flex-end;max-width:70vw}#tbtns button{pointer-events:auto;touch-action:none;min-width:0!important;width:66px;height:66px;padding:0!important;border-radius:50%!important;font-size:20px!important;line-height:1.1}#tbtns #tF{width:92px;height:92px;font-size:30px!important}#tbtns small{font-size:12px}#rot{display:none;position:absolute;bottom:8px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,.6);padding:4px 12px;border-radius:10px;font-size:13px;white-space:nowrap}@media (orientation:portrait) and (pointer:coarse){#rot{display:block}}@media (max-width:900px),(max-height:560px){h1{font-size:min(11vw,52px)}.sub{font-size:16px;margin-bottom:12px}button{font-size:18px;padding:9px 26px;min-width:170px}.card{font-size:15px;padding:14px 16px;max-height:84vh;overflow:auto;line-height:1.6}#qText{font-size:17px;margin-bottom:8px}.opt{font-size:15px;padding:8px 12px}#hud .tip{display:none}#prog{font-size:13px;padding:5px 9px}.chip{font-size:11px;padding:1px 6px;margin-left:4px}#drive{font-size:14px;padding:6px 12px;max-width:62vw}#warn{font-size:18px;padding:8px 16px;white-space:normal;max-width:84vw}#toast{font-size:14px;max-width:84vw;top:62px}#cap{font-size:20px;padding:0 12px}.ico{width:40px!important;height:40px!important;font-size:18px!important}#goal{top:62px;font-size:14px}#prompt{font-size:14px}.report table{font-size:15px}.report .total{font-size:24px}.back{right:14px;bottom:14px}.achgrid{gap:14px}.achi{width:76px;height:76px}.ic{font-size:36px}.achi .tip{width:200px;font-size:13px}}@media (pointer:coarse){button{min-height:44px}.opt{min-height:46px}}.achgrid{display:flex;gap:26px;justify-content:center;margin:18px 0}.achi{position:relative;width:96px;height:96px}.ic{display:flex;width:100%;height:100%;border-radius:50%;font-size:48px;align-items:center;justify-content:center;background:radial-gradient(#fff3b0,#f0b030);box-shadow:0 0 20px #ffd37a}.ic.lock{filter:grayscale(1);opacity:.32;background:#99a;box-shadow:none}.achi .tip{display:none;position:absolute;bottom:110%;left:50%;transform:translateX(-50%);width:240px;background:rgba(0,0,0,.94);border:2px solid #ffd37a;border-radius:10px;padding:8px 12px;font-size:15px;line-height:1.5;z-index:9;text-align:left}.achi:hover .tip{display:block}#achpop{position:absolute;top:80px;left:50%;transform:translateX(-50%);background:rgba(60,40,0,.94);border:3px solid #ffd37a;border-radius:14px;padding:10px 26px;font-size:20px;text-align:center;z-index:7}#drive{position:absolute;top:14px;left:50%;transform:translateX(-50%);background:rgba(10,20,50,.88);border:2px solid #8cf;border-radius:12px;padding:8px 18px;font-size:18px;text-align:center;line-height:1.6}#drive small{opacity:.85}#warn{position:absolute;top:22%;left:50%;transform:translateX(-50%);background:rgba(200,30,30,.93);border:3px solid #ffd;border-radius:14px;padding:10px 26px;font-size:26px;white-space:nowrap}#topbtns{position:absolute;top:14px;right:16px;display:flex;gap:10px;z-index:6}.ico{min-width:0!important;width:46px;height:46px;padding:0!important;border-radius:50%!important;font-size:22px!important;background:rgba(10,20,50,.82)!important;color:#fff!important;border:2px solid #8cf!important;box-shadow:none!important}#goal{position:absolute;top:70px;right:16px;width:min(340px,80vw);background:rgba(10,20,50,.93);border:2px solid #ffd37a;border-radius:14px;padding:12px 16px;font-size:16px;line-height:1.7;z-index:6;pointer-events:auto}#goal small{display:block;margin-top:6px;opacity:.75}#dlg{position:absolute;left:50%;bottom:9%;transform:translateX(-50%);width:min(620px,86vw);background:rgba(10,20,50,.88);border:2px solid #ffd37a;border-radius:16px;padding:14px 22px;font-size:20px;line-height:1.7}#dlg b{display:block;color:#ffd37a;margin-bottom:2px}#dlg small{display:block;opacity:.7;margin-top:4px;font-size:14px}';
  document.head.appendChild(st);
  document.addEventListener('click', e => e.target.blur && e.target.blur());
  initMusic();
  $('btnMusic').onclick = () => { musicOn = !musicOn; syncMusic(); };
  $('btnAch').onclick = () => { if (panelOpen) closePanel(); else openAch(); };
  $('btnGoal').onclick = () => { const open = $('goal').classList.contains('hidden'); if (open) $('goal').innerHTML = goalText(); show('goal', open); };
  setInterval(() => { if (!$('goal').classList.contains('hidden')) $('goal').innerHTML = goalText(); }, 1000);
}
// 背景音樂:Pixabay「Gym Monster」(SoulProdMusic)。請把下載的 mp3 命名為 gym-monster.mp3,放在專案資料夾(與 index.html 同一層)
const MUSIC_SRC = 'gym-monster.mp3';
let bgm, musicOn = true;
function initMusic() {
  bgm = new Audio(MUSIC_SRC); bgm.loop = true; bgm.volume = .45;
  bgm.onerror = () => { $('btnMusic').title = '找不到音樂檔 ' + MUSIC_SRC; };
  const kick = () => { if (musicOn && bgm.paused) syncMusic(); };
  document.addEventListener('pointerdown', kick); document.addEventListener('keydown', kick); // 瀏覽器需要使用者操作後才能播放
  syncMusic();
}
function syncMusic() {
  $('btnMusic').textContent = musicOn ? '🔊' : '🔇';
  if (musicOn) { const p = bgm.play(); if (p && p.catch) p.catch(() => {}); } else bgm.pause();
}
function goalText() { // 「?」按鈕:提示玩家現在該做什麼
  if (state === 'menu' || state === 'intro') return '按下「開始遊戲」,看完開場動畫就能出發囉!';
  const n = done.filter(Boolean).length;
  if (n === 5) return totalScore() >= PASS_SCORE ? '🚀 五個題目都完成了!回到「墜機廣場」(開局的地方)的飛碟旁,按 <b>F</b> 起飛,回喵喵星球吧!' : `⚠ 五個區域都答完了,但總分只有 ${totalScore()} 分(要 ${PASS_SCORE} 分以上)。飛船恐怕修不好……回「墜機廣場」的飛碟旁試試看吧。`;
  const where = ['購物中心(貓咪大螢幕)前的噴水廣場', '公園旁、城市中央的大路口', '科技大樓區(星星大螢幕)的廣場', '操場跑道與體育館之間', '大公園的湖邊'];
  const todo = AREAS.map((a, i) => done[i] ? '' : `• ${a.n}:${where[i]}`).filter(Boolean).join('<br>');
  return `修復飛船進度 ${n}/5(目前 ${totalScore()} 分;全部答完後總分要 ${PASS_SCORE} 分以上才能修好飛船,答錯會少拿分)。<br>每位題目NPC有 2 題。去找頭上有 <b>黃色向下箭頭</b> 的題目NPC,走近後按 <b>F</b> 作答:<br>${todo}<small>小提示:路邊腳踏車按 F 可以騎;過馬路要看紅綠燈;路人和貓狗也可以按 F 互動。駕訓班(有停車場的街區)的林教練可以讓你考汽車/機車的道路安全考試;街上還有老奶奶和哭哭的小孩需要幫忙。成就請看右上角 🏆。</small>`;
}
function initTouch() {
  isTouch = matchMedia('(pointer:coarse)').matches; window.addEventListener('touchstart', () => { isTouch = true; }, { passive: true });
  const joy = $('joy'), knob = $('knob'); let jid = null;
  const setJ = e => { const r = joy.getBoundingClientRect(); let dx = (e.clientX - r.left - r.width / 2) / 55, dy = (e.clientY - r.top - r.height / 2) / 55; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } JOY.x = Math.abs(dx) < .18 ? 0 : dx; JOY.y = Math.abs(dy) < .18 ? 0 : dy; knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`; };
  joy.addEventListener('pointerdown', e => { jid = e.pointerId; joy.setPointerCapture(jid); setJ(e); e.preventDefault(); });
  joy.addEventListener('pointermove', e => { if (e.pointerId === jid) setJ(e); });
  const endJ = e => { if (e.pointerId === jid) { jid = null; JOY.x = JOY.y = 0; knob.style.transform = ''; } };
  joy.addEventListener('pointerup', endJ); joy.addEventListener('pointercancel', endJ);
  const press = (id, fn, up) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); fn(); }); if (up) ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, up)); };
  press('tF', () => { if (state === 'play' && !busy()) interact(); });
  press('tJ', () => { if (state === 'play' && !busy() && !P.fly && P.lie <= 0 && P.pet <= 0 && P.y <= 0) P.vy = 7.5; });
  press('tN', () => { if (!busy() && (state === 'play' || state === 'drive')) night = !night; });
  press('tB', () => { TBRAKE = true; }, () => { TBRAKE = false; });
  press('tX', () => { if (state === 'drive') endTest(); });
  document.addEventListener('pointerdown', () => { if (state === 'intro') startPlay(); });
  const cv = document.querySelector('canvas'), pts = new Map(); let pd = 0; // 單指拖曳轉視角、雙指縮放
  cv.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { pts.set(e.pointerId, [e.clientX, e.clientY]); pd = 0; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch' || !pts.has(e.pointerId)) return; const p = pts.get(e.pointerId), ok = (state === 'play' || state === 'drive') && !busy();
    if (ok && pts.size === 1) { az -= (e.clientX - p[0]) * .006; pit = constrain(pit + (e.clientY - p[1]) * .004, .25, 1.3); }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (ok && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) viewSize = constrain(viewSize * pd / d, 220, 1600); pd = d; }
  });
  const up = e => { pts.delete(e.pointerId); pd = 0; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
function updTouch() {
  const on = isTouch && (state === 'play' || state === 'drive') && !busy(); show('touch', on);
  show('tB', state === 'drive'); show('tX', state === 'drive'); show('tJ', state === 'play'); if (!on) { JOY.x = JOY.y = 0; }
}
function showMenu() { state = 'menu'; ['help', 'ctrl'].forEach(i => show(i, 0)); show('menu', 1); }
function setCap(t) { if (t === capCache) return; capCache = t; $('cap').textContent = t; show('cap', !!t); }
function toast(t, ms = 5000) { const e = $('toast'); e.textContent = t; show('toast', 1); clearTimeout(toast.h); toast.h = setTimeout(() => show('toast', 0), ms); }
function renderHud() {
  const n = done.filter(Boolean).length;
  $('prog').innerHTML = `修復進度 ${n}/5　分數 ${totalScore()} ` + AREAS.map((a, i) => `<span class="chip${done[i] ? ' on' : ''}">${a.n}</span>`).join('');
}
function startGame() { show('menu', 0); state = 'intro'; stateT = 0; show('skip', 1); }
function startPlay() {
  state = 'play'; stateT = 0; resetPlayer(); spawnRoadside(); setCap(''); show('skip', 0); show('hud', 1); renderHud();
  setTimeout(() => $('flash').style.opacity = 0, 150);
  toast('貓星人墜落地球了!找到五個區域的題目NPC,按F作答來修復飛船吧!路邊的腳踏車也可以按F騎喔~', 7000);
}

// ================= 題目 =================
function openQuiz(i) {
  const A = AREAS[i], Q = QS[i][qIdx[i]]; quizOpen = i; locked = false;
  $('qTag').textContent = `【${A.n}】第 ${qIdx[i] + 1}/${QS[i].length} 題`; $('qText').textContent = Q.q; $('qFb').textContent = ''; $('qOpts').innerHTML = '';
  Q.o.forEach((o, k) => { const b = document.createElement('button'); b.className = 'opt'; b.textContent = (k + 1) + '. ' + o; b.onclick = () => answer(k); $('qOpts').appendChild(b); });
  show('quiz', 1);
}
function closeQuiz() { quizOpen = -1; show('quiz', 0); }
function answer(k) {
  if (quizOpen < 0 || locked) return;
  const i = quizOpen, Q = QS[i][qIdx[i]], btns = $('qOpts').children;
  if (k === Q.a) {
    locked = true; sfx('ok'); const pts = 100 / QS.flat().length * [1, .5, .2][min(wrong[i], 2)]; res[i] += pts; wrong[i] = 0; btns[k].classList.add('good');
    if (qIdx[i] + 1 < QS[i].length) { qIdx[i]++; $('qFb').textContent = `✔ 答對了!+${round(pts)} 分,再來下一題…`; setTimeout(() => { if (quizOpen === i) openQuiz(i); }, 1300); }
    else { done[i] = 1; $('qFb').textContent = `✔ 答對了!+${round(pts)} 分,這一區的飛船零件修好了!`; setTimeout(() => { closeQuiz(); renderHud(); if (done.every(Boolean)) allDoneMsg(); }, 1700); }
  } else { sfx('bad'); wrong[i]++; btns[k].classList.add('bad'); btns[k].disabled = true; $('qFb').textContent = '✘ 不對喔,再想想看!(答錯會少拿分)'; }
}
function allDoneMsg() { const t = totalScore(); toast(t >= PASS_SCORE ? `五個區域全部完成,總分 ${t}!飛船修復完成,回到飛船旁按F起飛吧!` : `五個區域都答完了,但總分只有 ${t} 分(要 ${PASS_SCORE} 分以上)…飛船的零件恐怕修不好,回飛船旁試試看吧。`, 9000); }

// ================= 場景建立 =================
function resetPlayer() { P = { x: -330, z: 320, y: 0, vy: 0, f: 0.8, ph: 0, mv: 0, lie: 200, la: 1, pet: 0, fly: false, vx: 0, vz: 0, spin: 0, inv: 400, wave: 0, pe: null, bike: null }; }
let rects = []; // 建築物的矩形範圍(角色不能穿進去)
function inRect(x, z, r, m) { const dx = x - r.x, dz = z - r.z; return abs(dx * r.c - dz * r.s) < r.hw + m && abs(dx * r.s + dz * r.c) < r.hd + m; }
const free = (x, z, pad) => !cols.some(c => hyp(x - c.x, z - c.z) < c.r + pad) && !rects.some(r => inRect(x, z, r, pad));
function pushOut(e, m) { // 把角色/車輛推出建築物與障礙物;有被推開就回傳 true
  let hit = false;
  for (const r of rects) {
    const dx = e.x - r.x, dz = e.z - r.z; if (dx * dx + dz * dz > (r.hw + r.hd + m) ** 2) continue;
    const lx = dx * r.c - dz * r.s, lz = dx * r.s + dz * r.c, px = r.hw + m - abs(lx), pz = r.hd + m - abs(lz);
    if (px > 0 && pz > 0) { let nx = lx, nz = lz; if (px < pz) nx = Math.sign(lx || 1) * (r.hw + m); else nz = Math.sign(lz || 1) * (r.hd + m); e.x = r.x + nx * r.c + nz * r.s; e.z = r.z - nx * r.s + nz * r.c; hit = true; }
  }
  for (const c of cols) { const d = hyp(e.x - c.x, e.z - c.z), mm = c.r + m; if (d < mm && d > 0) { e.x = c.x + (e.x - c.x) / d * mm; e.z = c.z + (e.z - c.z) / d * mm; hit = true; } }
  return hit;
}
let BLD = [], flowers = [], talkers = [], SIGG = [], bikes = [], GRAN = null, KID = null, POLICE = null;
function segDist(x, z, a, b) { const dx = b.x - a.x, dz = b.z - a.z, t = constrain(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1); return hyp(x - a.x - dx * t, z - a.z - dz * t); }
function roadDist(x, z) { let m = 1e9; for (const [i, j] of EDGES) m = min(m, segDist(x, z, NODES[i], NODES[j])); return m; }
function walk(x, z) { return max(abs(x), abs(z)) < 1115; }
function mkEnt(x, z, o) { return Object.assign({ x, z, cx: x, cz: z, cr: 60, tx: x, tz: z, f: random(TWO_PI), ph: 0, mv: 0, hold: random(60), sp: .6, ht: 0 }, o); }
function newTarget(e) { let n = 0, tx, tz; do { const a = random(TWO_PI), r = sqrt(random()) * e.cr; tx = e.cx + cos(a) * r; tz = e.cz + sin(a) * r; } while (!free(tx, tz, 14) && ++n < 10); e.tx = tx; e.tz = tz; }
// 固定路人 [街區x, 街區z, 局部x, 局部z, 名字, 對話]
const TALK = [
  [1, 2, -20, 125, '導遊小美', ['嗨嗨~你是從哪裡來的呀?', '城市裡有五位題目NPC,頭上都有黃色箭頭,每位有 2 題喔!', '答對才能修好飛船零件,答錯會少拿分。']],
  [2, 0, 70, 95, '市長伯伯', ['哈囉,貓咪朋友!歡迎來到我們的城市。', '往東邊是公園和遊樂場,往北邊有操場喔。']],
  [1, 1, 198, 198, '交通警察', ['你好!注意安全喔。', '紅燈停、綠燈行,等綠燈再走最安全。']],
  [2, 1, 75, 45, '生物學家', ['哇,這種綠色的貓我沒看過!', '海星斷了腕還能慢慢長回來,很神奇吧?']],
  [1, 0, 140, -95, '慢跑大哥', ['早!今天也要跑步~', '運動前記得先暖身!']],
  [3, 0, 70, 140, '工程師', ['你好啊,貓咪~', '收到「中獎」郵件別亂點,那多半是詐騙。']]
];
function buildWorld() {
  randomSeed(11);
  screenTex = createGraphics(256, 128); screenTex.noStroke(); screenTex.background(255, 150, 200); screenTex.fill(255); screenTex.ellipse(128, 70, 120, 84);
  screenTex.triangle(76, 44, 84, 6, 108, 34); screenTex.triangle(180, 44, 172, 6, 148, 34); screenTex.fill(40, 30, 50); screenTex.ellipse(104, 70, 12, 16); screenTex.ellipse(152, 70, 12, 16); screenTex.fill(255, 120, 150); screenTex.triangle(122, 84, 134, 84, 128, 92);
  starTex = createGraphics(256, 128); starTex.noStroke(); starTex.background(60, 90, 190); starTex.fill(255, 225, 80); starTex.beginShape();
  for (let k = 0; k < 10; k++) { const a = -HALF_PI + k * PI / 5, r = k % 2 ? 24 : 54; starTex.vertex(128 + cos(a) * r, 64 + sin(a) * r); } starTex.endShape(CLOSE);
  // ---- 道路網:5x5 路口 ----
  NODES = []; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) NODES.push({ x: -1040 + S * i, z: -1040 + S * j });
  EDGES = []; ADJ = NODES.map(() => []);
  const link = (a, b) => { EDGES.push([a, b]); ADJ[a].push(b); ADJ[b].push(a); };
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const n = j * 5 + i; if (i < 4) link(n, n + 1); if (j < 4) link(n, n + 5); }
  SIGG = NODES.map((N, n) => ADJ[n].map(m => { const M = NODES[m]; return ((atan2(M.z - N.z, M.x - N.x) % PI) + PI) % PI < HALF_PI ? 0 : 1; }));
  const pal = [[240, 240, 240], [60, 110, 220], [230, 190, 40], [40, 40, 50], [60, 170, 100], [200, 60, 60]];
  [...Array(12).fill('car'), ...Array(6).fill('moto'), ...Array(4).fill('bus')].forEach(type => {
    const a = floor(random(25)), b = random(ADJ[a]), A = NODES[a], B = NODES[b], ex = B.x - A.x, ez = B.z - A.z, l = hyp(ex, ez), t = random(.2, .8);
    veh.push({ type, from: a, to: b, sp: type === 'moto' ? random(4, 4.8) : type === 'bus' ? random(2.4, 3) : random(3, 3.8), c: type === 'moto' ? [230, 60, 60] : random(pal), h: atan2(ez, ex), x: A.x + ex * t - ez / l * 24, z: A.z + ez * t + ex / l * 24 });
  });
  cols.push({ x: SHIP.x, z: SHIP.z, r: 52 });
  EDGES.forEach(([i, j]) => { // 路燈與行道樹
    const A = NODES[i], B = NODES[j], dx = (B.x - A.x) / S, dz = (B.z - A.z) / S;
    for (let u = 100, n = 0; u < S - 100; u += 90, n++) { const sd = n % 2 ? 63 : -63, x = A.x + dx * u - dz * sd, z = A.z + dz * u + dx * sd; if (free(x, z, 6)) { lamps.push({ x, z }); cols.push({ x, z, r: 4 }); } }
    for (let u = 130; u < S - 110; u += 150) for (const sd of [-76, 76]) { const x = A.x + dx * u - dz * sd, z = A.z + dz * u + dx * sd; if (free(x, z, 12)) { trees.push({ x, z, s: random(.7, 1) }); cols.push({ x, z, r: 8 }); } }
  });
  // ---- 街區工具 ----
  const APT = [[225, 215, 195], [210, 180, 150], [235, 230, 225], [200, 150, 130], [190, 200, 210]], OFF = [[120, 150, 190], [150, 170, 200], [110, 140, 160], [180, 190, 205]];
  const bp = (bi, bj, lx, lz) => ({ x: BX(bi) + lx, z: BZ(bj) + lz });
  const faceTo = (x, z, tx, tz) => round(atan2(tx - x, tz - z) / HALF_PI) * HALF_PI;
  const colRect = (x, z, w, d, rot) => {
    rects.push({ x, z, hw: w / 2, hd: d / 2, c: cos(rot), s: sin(rot) });
    const r = min(w, d) / 2 + 3, len = max(w, d), n = max(1, ceil(len / (r * 1.5))), ax = w >= d ? [cos(rot), -sin(rot)] : [sin(rot), cos(rot)];
    for (let k = 0; k < n; k++) { const u = n === 1 ? 0 : -(len / 2 - r) + k * (len - 2 * r) / (n - 1); cols.push({ x: x + ax[0] * u, z: z + ax[1] * u, r }); }
  };
  const put = (f, x, z, rot, w, d, sc = 1) => { BLD.push({ f, x, z, rot, sc }); if (w) colRect(x, z, w * sc, d * sc, rot); };
  const putB = (f, bi, bj, lx, lz, w, d, sc = 1, rot = 0) => { const p = bp(bi, bj, lx, lz); put(f, p.x, p.z, rot, w, d, sc); return p; };
  const bld = (bi, bj, lx, lz, w, h, d, col, rf = 1, face) => { const p = bp(bi, bj, lx, lz); put(() => tower(w, h, d, col, rf), p.x, p.z, face === undefined ? faceTo(p.x, p.z, BX(bi), BZ(bj)) : face, w, d); };
  const base = (bi, bj, c) => bases.push({ x: BX(bi), z: BZ(bj), w: 396, d: 396, c });
  const disc = (bi, bj, lx, lz, r, c) => bases.push({ x: BX(bi) + lx, z: BZ(bj) + lz, r, c });
  const bench = (bi, bj, lx, lz) => { const p = bp(bi, bj, lx, lz); benches.push(p); cols.push({ x: p.x, z: p.z, r: 14 }); };
  const scatter = (bi, bj, n, ok, sak = 0) => { for (let q = 0, m = 0; q < n * 10 && m < n; q++) { const p = bp(bi, bj, random(-185, 185), random(-185, 185)); if (!ok(p.x - BX(bi), p.z - BZ(bj)) || !free(p.x, p.z, 22)) continue; trees.push({ x: p.x, z: p.z, s: random(.9, 1.5), c: random() < sak ? [245, 170, 200] : undefined }); cols.push({ x: p.x, z: p.z, r: 10 }); m++; } };
  const cross = (x, z) => abs(x) < 55 || abs(z) < 55;
  const towers = (bi, bj) => { base(bi, bj, [190, 186, 178]); for (const [x, z] of [[-100, -100], [100, -100], [-100, 100], [100, 100]]) bld(bi, bj, x + random(-10, 10), z + random(-10, 10), random(95, 125), random(95, 150), random(85, 105), random(OFF), random([1, 2, 3])); scatter(bi, bj, 4, cross); };
  const mid = (bi, bj) => { base(bi, bj, [195, 190, 180]); for (const [x, z] of [[-110, -110], [110, -110], [-110, 110], [110, 110]]) bld(bi, bj, x, z, random(90, 130), random(55, 105), random(80, 100), random(APT), 1); scatter(bi, bj, 4, cross); };
  const resid = (bi, bj) => { base(bi, bj, [175, 205, 150]); for (const [x, z] of [[-110, -110], [110, -110], [-110, 110], [110, 110]]) bld(bi, bj, x, z, random(90, 120), random(55, 95), random(80, 95), random(APT), 1); putB(slide, bi, bj, -25, -5, 20, 40); putB(swings, bi, bj, 35, 10, 50, 16); scatter(bi, bj, 4, cross); };
  // ---- 16 個街區 ----
  towers(0, 0); towers(1, 3); towers(3, 3);
  mid(1, 1); mid(0, 3); resid(0, 2);
  { // (0,1) 購物中心 + 噴水廣場 [人情世故]
    base(0, 1, [200, 190, 175]); const pm = putB(mall, 0, 1, 0, -85, 300, 110);
    SCREENS.push({ x: pm.x - 80, z: pm.z + 56, y: 42, rot: 0, w: 110, h: 44, tex: screenTex });
    disc(0, 1, 0, 95, 62, [215, 205, 190]); putB(fountain, 0, 1, 0, 95, 78, 78, 1.5);
    bld(0, 1, -150, 130, 90, 70, 80, random(APT), 1); bld(0, 1, 150, 130, 90, 60, 80, random(APT), 1); scatter(0, 1, 3, (x, z) => z > -10 && abs(x) > 80 && abs(x) < 120);
    NPCS[0] = bp(0, 1, -75, 105);
  }
  { // (1,0) 操場 + 體育館 + 籃球場 [人體健康]
    base(1, 0, [190, 186, 178]); const tp = bp(1, 0, 0, -95); BLD.push({ f: () => trackField(300, 190), x: tp.x, z: tp.z, rot: 0, sc: 1 });
    for (const x of [-100, 100]) { const p = bp(1, 0, x, 70); BLD.push({ f: court, x: p.x, z: p.z, rot: 0, sc: 1 }); }
    putB(gym, 1, 0, 0, 160, 160, 76); for (const x of [-170, 170]) putB(floodlight, 1, 0, x, -95, 6, 6);
    NPCS[3] = bp(1, 0, 0, 112);
  }
  { // (2,0) 市政廳 + 噴水池
    base(2, 0, [198, 192, 180]); putB(hall, 2, 0, 0, -125, 110, 34, 2); disc(2, 0, 0, 55, 70, [215, 205, 190]); putB(fountain, 2, 0, 0, 55, 62, 62, 1.8);
    bld(2, 0, -150, 130, 90, 70, 70, random(APT), 1); bld(2, 0, 150, 130, 90, 80, 70, random(APT), 1); putB(planetSculpture, 2, 0, 0, 160, 30, 30, 1.3);
    scatter(2, 0, 4, (x, z) => z > -50 && abs(x) > 85 && abs(x) < 130);
  }
  { // (3,0) 科技大樓 + 大螢幕 [科技網路]
    base(3, 0, [170, 172, 180]); bld(3, 0, -110, -110, 110, 150, 95, OFF[0], 3); bld(3, 0, 110, -120, 100, 120, 90, OFF[1], 1); bld(3, 0, -120, 30, 90, 95, 80, OFF[2], 2);
    const tp = bp(3, 0, -110, -110); SCREENS.push({ x: tp.x, z: tp.z + 49, y: 100, rot: 0, w: 72, h: 44, tex: starTex });
    putB(billboard, 3, 0, 120, 60, 60, 20, 2.2); putB(planetSculpture, 3, 0, 0, 40, 40, 40, 1.4);
    NPCS[2] = bp(3, 0, 0, 150);
  }
  { // (2,1) 大公園:草地、湖、噴水、涼亭、櫻花 [地球生物 + 交通安全]
    const L = [{ x: 80, z: -70, w: 170, d: 110 }, { x: -90, z: 110, w: 110, d: 70 }];
    for (const l of L) { const p = bp(2, 1, l.x, l.z); lakes.push({ x: p.x, z: p.z, w: l.w, d: l.d }); }
    for (const [a, len, w] of [[0, 396, 16], [HALF_PI, 396, 16], [QUARTER_PI, 330, 12], [-QUARTER_PI, 330, 12]]) paths.push({ x: BX(2), z: BZ(1), a, len, w });
    disc(2, 1, -70, -70, 66, [218, 205, 175]); putB(fountain, 2, 1, -70, -70, 62, 62, 1.6); putB(gazebo, 2, 1, 120, 100, 80, 80, 1.2); putB(gate, 2, 1, 0, 188, 80, 12, 1.3);
    bench(2, 1, 26, -150); bench(2, 1, -26, 150); bench(2, 1, 150, 24); bench(2, 1, -150, -24);
    for (let k = 0; k < 10; k++) { const a = k * TWO_PI / 10, p = bp(2, 1, -70 + cos(a) * 85, -70 + sin(a) * 85); for (let q = 0; q < 4; q++) flowers.push({ x: p.x + random(-8, 8), z: p.z + random(-8, 8), r: 2.4, c: random([[255, 140, 180], [255, 220, 80], [255, 255, 255], [190, 140, 240]]) }); }
    scatter(2, 1, 32, (x, z) => !L.some(l => ((x - l.x) / (l.w / 2 + 14)) ** 2 + ((z - l.z) / (l.d / 2 + 14)) ** 2 < 1) && abs(x) > 24 && abs(z) > 24 && hyp(x + 70, z + 70) > 80, .35);
    NPCS[4] = bp(2, 1, 40, 25); NPCS[1] = bp(2, 1, -198, 198);
  }
  { // (3,1) 遊樂場:摩天輪、旋轉木馬、溜滑梯、盪鞦韆
    base(3, 1, [205, 198, 185]); disc(3, 1, 50, 70, 95, [232, 205, 150]);
    putB(ferris, 3, 1, -85, -70, 70, 30); putB(carousel, 3, 1, 85, -95, 76, 76); putB(slide, 3, 1, 30, 60, 20, 40); putB(slide, 3, 1, -30, 105, 20, 40); putB(swings, 3, 1, 110, 50, 50, 16); putB(seesaw, 3, 1, 70, 125, 50, 10); putB(gate, 3, 1, 0, 188, 80, 12, 1.3);
    scatter(3, 1, 5, (x, z) => hyp(x - 50, z - 70) > 105 && hyp(x + 85, z + 70) > 100 && hyp(x - 85, z + 95) > 60);
  }
  { // (2,2) 學校 + 學校操場
    base(2, 2, [200, 195, 182]); putB(school, 2, 2, 0, -150, 240, 70); const tp = bp(2, 2, 0, 25); BLD.push({ f: () => trackField(200, 120), x: tp.x, z: tp.z, rot: 0, sc: 1 });
    for (const x of [-120, 120]) { const p = bp(2, 2, x, 150); BLD.push({ f: court, x: p.x, z: p.z, rot: 0, sc: 1 }); }
    scatter(2, 2, 4, (x, z) => abs(x) > 130 && z < 100);
  }
  { // (1,2) 墜機地點廣場
    base(1, 2, [205, 198, 185]); putB(planetSculpture, 1, 2, 0, -130, 30, 30, 1.5); disc(1, 2, -110, -100, 52, [215, 205, 190]); putB(fountain, 1, 2, -110, -100, 52, 52, 1.2);
    bld(1, 2, 130, -125, 80, 55, 70, random(APT), 1); bld(1, 2, -140, 150, 80, 60, 70, random(APT), 1); bld(1, 2, 140, 150, 80, 70, 70, random(APT), 1);
    bench(1, 2, -60, 150); bench(1, 2, 60, 150); scatter(1, 2, 4, (x, z) => abs(x) > 120 && z < 100);
  }
  { // (3,2) 駕訓班:辦公室 + 停車場(考試改在城市馬路上進行)
    const cx = BX(3), cz = BZ(2);
    base(3, 2, [150, 185, 130]); putB(dOffice, 3, 2, 0, -60, 100, 56);
    SCREENS.push({ x: cx, z: cz - 60 + 29.4, y: 30, rot: 0, w: 72, h: 22, tex: mkLabel('駕訓班', [215, 80, 60]) });
    bases.push({ x: cx, z: cz + 110, w: 300, d: 90, c: [75, 77, 84] }); putB(lotLines, 3, 2, 0, 110, 0, 0);
    for (const x of [-125, -75, -25]) putB(schoolCar, 3, 2, x, 110, 54, 28, 1, HALF_PI);
    for (const x of [25, 75]) putB(() => moto({ c: [250, 200, 40] }), 3, 2, x, 110, 30, 12, 1, HALF_PI);
    const cp = bp(3, 2, 0, -10);
    talkers.push({ x: cp.x, z: cp.z, f: 0, name: '林教練', lines: [], coach: true, k: -1, wave: 0, sh: [40, 70, 120], pn: [40, 40, 50], sk: [240, 200, 170], hr: [30, 25, 20], lab: mkLabel('駕訓班教練', [200, 90, 60]) }); cols.push({ x: cp.x, z: cp.z, r: 8 });
    scatter(3, 2, 4, (x, z) => abs(x) > 100 && z < 55);
  }
  { // (2,3) 警察局(全城只有一間)
    base(2, 3, [198, 196, 190]); const pp = putB(policeStation, 2, 3, 0, -100, 130, 80);
    POLICE = { x: pp.x, z: pp.z + 75 }; SCREENS.push({ x: pp.x, z: pp.z + 41.4, y: 50, rot: 0, w: 70, h: 20, tex: mkLabel('警察局', [40, 80, 170]) });
    putB(policeCar, 2, 3, -75, 60, 54, 28, 1, HALF_PI); putB(policeCar, 2, 3, -35, 60, 54, 28, 1, HALF_PI);
    bld(2, 3, -140, 135, 90, 70, 70, random(APT), 1); bld(2, 3, 140, 135, 90, 80, 70, random(APT), 1); bench(2, 3, 70, 40);
    const op = bp(2, 3, 45, 20);
    talkers.push({ x: op.x, z: op.z, f: 0, name: '警察叔叔', lines: ['這裡是警察局。', '看到迷路的小朋友,請帶他來找我們喔!', '遵守交通規則,就是最好的守護。'], k: -1, wave: 0, sh: [50, 90, 170], pn: [40, 50, 90], sk: [240, 200, 170], hr: [30, 25, 20], lab: mkLabel('警察叔叔', [50, 90, 170]) }); cols.push({ x: op.x, z: op.z, r: 8 });
    scatter(2, 3, 4, (x, z) => z > 0 && abs(x) > 85 && abs(x) < 125);
  }
  // ---- 城市外圍的大樓 ----
  for (let t = -1040; t <= 1040; t += 130) for (const [x, z] of [[t, -1190], [t, 1190], [-1190, t], [1190, t]]) {
    const w = random(100, 125), h = random(160, 340), d = random(90, 110), col = random(OFF.concat(APT)), rf = random([1, 2, 3]);
    put(() => tower(w, h, d, col, rf), x, z, faceTo(x, z, 0, 0), w, d);
  }
  const fc = [[255, 140, 180], [255, 220, 80], [255, 255, 255], [190, 140, 240], [255, 150, 90]];
  for (let n = 0, m = 0; n < 600 && m < 40; n++) { const bi = floor(random(4)), bj = floor(random(4)), p = bp(bi, bj, random(-185, 185), random(-185, 185)); if (roadDist(p.x, p.z) < 72 || !free(p.x, p.z, 10) || bases.some(b => !b.r && abs(p.x - b.x) < 215 && abs(p.z - b.z) < 215)) continue; m++; for (let q = 0; q < 5; q++) flowers.push({ x: p.x + random(-9, 9), z: p.z + random(-9, 9), r: 2.2, c: random(fc) }); }
  const skn = [[255, 220, 190], [240, 195, 160], [200, 150, 110], [150, 100, 70]];
  const cl = [[220, 80, 80], [80, 140, 220], [240, 200, 60], [140, 90, 200], [60, 170, 120], [250, 140, 60]];
  const nearFree = p => { for (let r = 0; r < 200; r += 10) for (let a = 0; a < 6.3; a += .8) { const x = p.x + cos(a) * r, z = p.z + sin(a) * r; if (free(x, z, 10)) return { x, z }; } return p; };
  for (const [bi, bj, lx, lz, name, lines] of TALK) {
    const p = nearFree(bp(bi, bj, lx, lz));
    talkers.push({ x: p.x, z: p.z, f: atan2(BX(bi) - p.x, BZ(bj) - p.z), name, lines, k: -1, wave: 0, sh: random(cl), pn: random([[50, 60, 90], [80, 80, 80], [40, 40, 40]]), sk: random(skn), hr: random([[30, 20, 15], [90, 60, 30], [20, 20, 20], [200, 170, 90]]), lab: mkLabel(name, [90, 90, 140]) });
    cols.push({ x: p.x, z: p.z, r: 8 });
  }
  for (let i = 0; i < 5; i++) { const N = NPCP(i); cols.push({ x: N.x, z: N.z, r: 10 }); }
  const home = () => { const bi = floor(random(4)), bj = floor(random(4)), o = { cx: BX(bi), cz: BZ(bj), cr: 190 }, e = mkEnt(o.cx, o.cz, o); newTarget(e); return [e.tx, e.tz, o]; };
  for (let n = 0; n < 40; n++) {
    const [x, z, o] = home();
    peds.push(mkEnt(x, z, Object.assign(o, { sh: random(cl), pn: random([[50, 60, 90], [80, 80, 80], [40, 40, 40]]), sk: random(skn), hr: random([[30, 20, 15], [90, 60, 30], [20, 20, 20], [200, 170, 90]]) })));
  }
  const cc = [[240, 150, 60], [100, 100, 100], [250, 250, 250], [50, 50, 50]], dc = [[170, 120, 70], [230, 200, 150], [60, 45, 35], [240, 240, 240]];
  for (let n = 0; n < 30; n++) {
    const [x, z, o] = n < 2 ? [-360 + n * 30, 330, { cx: -330, cz: 320, cr: 100 }] : home(), dog = n % 2 === 0, c = random(dog ? dc : cc);
    pets.push(mkEnt(x, z, Object.assign(o, { dog, c, c2: c.map(v => min(255, v * .4 + 150)), dk: c.map(v => v * .55), pat: floor(random(3)), col: random() < .6 ? random([[220, 50, 60], [60, 120, 230], [240, 190, 40]]) : null, sp: dog ? .8 : .6 })));
  }
  for (let n = 0, m = 0; n < 900 && m < 30; n++) { // 路邊隨機的腳踏車
    const [i, j] = random(EDGES), A = NODES[i], B = NODES[j], dx = (B.x - A.x) / S, dz = (B.z - A.z) / S, u = random(110, S - 110), sd = random([-1, 1]) * random(52, 60);
    const x = A.x + dx * u - dz * sd, z = A.z + dz * u + dx * sd; if (!free(x, z, 14)) continue;
    bikes.push({ x, z, f: atan2(dx, dz) + (random() < .5 ? PI : 0), c: random([[230, 70, 70], [70, 140, 230], [250, 200, 60], [90, 190, 120], [200, 100, 220]]) }); m++;
  }
}

// ================= 輸入 =================
function keyPressed() {
  const k = key.length === 1 ? key.toLowerCase() : '';
  if (state === 'intro' && (k === ' ' || keyCode === ENTER)) { startPlay(); return false; }
  if (state === 'play' || state === 'liftoff' || state === 'drive') if (k === 'n' && !busy()) night = !night;
  if (state === 'drive') { if (keyCode === ESCAPE) endTest(); return k === ' ' ? false : undefined; }
  if (panelOpen) { if (keyCode === ESCAPE) closePanel(); return false; }
  if (state === 'play') {
    if (quizOpen >= 0) { if ('1234'.includes(k) && k) answer(+k - 1); if (keyCode === ESCAPE) closeQuiz(); return false; }
    if (k === 'f') interact();
    if (k === ' ' && !P.fly && P.lie <= 0 && P.pet <= 0 && P.y <= 0) P.vy = 7.5;
  }
  if (k === ' ') return false;
}
function mouseWheel(e) { if ((state === 'play' || state === 'drive') && !busy()) viewSize = constrain(viewSize + e.delta * .5, 220, 1800); return false; }
function mouseDragged() { if ((state === 'play' || state === 'drive') && !busy()) { az -= movedX * .006; pit = constrain(pit + movedY * .004, .25, 1.3); } }

function nearTarget() {
  if (P.fly || P.lie > 0 || P.pet > 0) return null;
  if (P.bike) return { t: 'bikeoff', txt: '按F鍵下車' };
  for (let i = 0; i < 5; i++) { const c = NPCP(i); if (!done[i] && hyp(P.x - c.x, P.z - c.z) < 70) return { t: 'q', i, txt: '按F鍵互動' }; }
  if (done.every(Boolean) && hyp(P.x - SHIP.x, P.z - SHIP.z) < 95) return { t: 'ship', txt: totalScore() >= PASS_SCORE ? '按F鍵起飛' : '按F鍵嘗試起飛' };
  for (const tk of talkers) if (hyp(P.x - tk.x, P.z - tk.z) < 55) return tk.coach ? { t: 'coach', txt: '按F鍵與教練對話' } : { t: 'talk', tk, txt: '按F鍵打招呼' };
  if (GRAN && GRAN.helping) return { t: 'granoff', txt: '扶著奶奶中…按F鍵放開' };
  if (KID && KID.follow) return { t: 'kidoff', txt: '牽著小孩中…按F鍵放開' };
  if (GRAN && !GRAN.done && hyp(P.x - GRAN.x, P.z - GRAN.z) < 55) return { t: 'gran', txt: '按F鍵扶奶奶過馬路' };
  if (KID && !KID.done && hyp(P.x - KID.x, P.z - KID.z) < 55) return { t: 'kid', txt: '按F鍵牽起小孩的手' };
  for (const b of bikes) if (hyp(P.x - b.x, P.z - b.z) < 42) return { t: 'bike', b, txt: '按F鍵騎腳踏車' };
  let b = null, bd = 48;
  for (const e of pets) { const d = hyp(P.x - e.x, P.z - e.z); if (d < bd) { bd = d; b = e; } }
  return b ? { t: 'pet', e: b, txt: '按F鍵摸摸' } : null;
}
function talk(tk) { // 與固定路人互動:揮手打招呼 + 對話
  P.pe = null; P.pet = 90; P.wave = 90; P.f = atan2(tk.x - P.x, tk.z - P.z); tk.f = atan2(P.x - tk.x, P.z - tk.z); tk.wave = 100;
  tk.k = (tk.k + 1) % tk.lines.length;
  $('dlg').innerHTML = `<b>${tk.name}</b>${tk.lines[tk.k]}<small>(貓星人開心地揮了揮手:「喵~」)</small>`; show('dlg', 1);
  clearTimeout(talk.h); talk.h = setTimeout(() => show('dlg', 0), 5500);
}
function interact() {
  const t = nearTarget(); if (!t) return;
  if (t.t === 'q') openQuiz(t.i);
  else if (t.t === 'talk') talk(t.tk);
  else if (t.t === 'coach') openCoach();
  else if (t.t === 'gran') { GRAN.helping = true; toast('扶著奶奶慢慢走,走到馬路對面的人行道就成功囉!小心來車!', 5000); }
  else if (t.t === 'granoff') GRAN.helping = false;
  else if (t.t === 'kid') { KID.follow = true; toast('小孩牽著你的手了。把他帶到警察局吧!', 5000); }
  else if (t.t === 'kidoff') KID.follow = false;
  else if (t.t === 'bike') { P.bike = t.b; P.pe = null; P.x = t.b.x; P.z = t.b.z; P.f = t.b.f; }
  else if (t.t === 'bikeoff') P.bike = null;
  else if (t.t === 'ship') { state = totalScore() >= PASS_SCORE ? 'liftoff' : 'bad'; stateT = 0; ['hud', 'prompt', 'toast', 'goal'].forEach(i => show(i, 0)); }
  else {
    const e = t.e; P.pe = e; P.pet = 80; P.f = atan2(e.x - P.x, e.z - P.z); e.f = atan2(P.x - e.x, P.z - e.z); e.hold = 140; e.ht = 120;
  }
}

// ================= 更新 =================
const la = (a, b, t) => a + (((b - a + PI) % TWO_PI + TWO_PI) % TWO_PI - PI) * t;
function updatePlayer(s) {
  const ox = P.x, oz = P.z; updPl(s);
  if (!P.fly && !walk(P.x, P.z)) { if (walk(P.x, oz)) P.z = oz; else if (walk(ox, P.z)) P.x = ox; else { P.x = ox; P.z = oz; } }
  if (P.bike) { P.bike.x = P.x; P.bike.z = P.z; P.bike.f = P.f; }
}
function updPl(s) {
  const p = P;
  if (p.inv > 0) p.inv -= s;
  if (p.wave > 0) p.wave -= s;
  if (p.fly) { p.x += p.vx * s; p.z += p.vz * s; p.y += p.vy * s; p.vy -= .35 * s; p.spin += .25 * s; if (p.y <= 0) { p.y = 0; p.vy = 0; p.fly = false; p.lie = 100; p.spin = 0;
    if (!walk(p.x, p.z)) { const n = NODES.reduce((b, q) => hyp(p.x - q.x, p.z - q.z) < hyp(p.x - b.x, p.z - b.z) ? q : b); p.x = n.x; p.z = n.z + 20; toast('掉進海裡了!被浪花送回島上~', 3000); } } }
  else {
    p.vy -= .4 * s; p.y += p.vy * s; if (p.y <= 0) { p.y = 0; p.vy = 0; }
    p.mv = 0;
    if (p.lie > 0) p.lie -= s;
    else if (p.pet > 0) { // 走近動物,手往前伸摸頭
      p.pet -= s; const e = p.pe;
      if (e) { const dx = e.x - p.x, dz = e.z - p.z, d = hyp(dx, dz); p.f = atan2(dx, dz); if (d > 16) { const m = min(2 * s, d - 16); p.x += dx / d * m; p.z += dz / d * m; } }
    }
    else {
      const ix = constrain((keyIsDown(68) || keyIsDown(RIGHT_ARROW) ? 1 : 0) - (keyIsDown(65) || keyIsDown(LEFT_ARROW) ? 1 : 0) + JOY.x, -1, 1);
      const iz = constrain((keyIsDown(87) || keyIsDown(UP_ARROW) ? 1 : 0) - (keyIsDown(83) || keyIsDown(DOWN_ARROW) ? 1 : 0) - JOY.y, -1, 1);
      if (ix || iz) {
        let mx = -sin(az) * iz + cos(az) * ix, mz = -cos(az) * iz - sin(az) * ix; const l = hyp(mx, mz); mx /= l; mz /= l;
        const sp = (p.bike ? 6.4 : 3.6) * (GRAN && GRAN.helping ? .55 : KID && KID.follow ? .85 : 1); p.x += mx * sp * s; p.z += mz * sp * s; p.f = la(p.f, atan2(mx, mz), .25); p.ph += .3 * s; p.mv = 1;
      }
    }
  }
  p.la = lerp(p.la, p.lie > 0 && !p.fly ? 1 : 0, min(.12 * s, 1));
  pushOut(p, 8);
  p.x = constrain(p.x, -1110, 1110); p.z = constrain(p.z, -1110, 1110);
  if (p.inv <= 0 && !p.fly && p.lie <= 0) {
    for (const v of veh) {
      const q = vp(v), d = hyp(p.x - q.x, p.z - q.z), moto = v.type === 'moto';
      if (d < (moto ? 18 : v.type === 'bus' ? 38 : 30) && p.y < (moto ? 26 : 40)) {
        p.inv = 300; p.pet = 0; p.bike = null;
        if (moto) { p.lie = 150; p.x += (p.x - q.x) / d * 18; p.z += (p.z - q.z) / d * 18; }
        else { p.fly = true; p.vy = 8; p.vx = cos(q.h) * 5; p.vz = sin(q.h) * 5; }
        break;
      }
    }
  }
}
function vp(v) { return v; }
function sigState(n, from) { // 路口 n 對「從 from 方向來的車」的號誌:'g' 綠 / 'y' 黃 / 'r' 紅
  const g = SIGG[n][ADJ[n].indexOf(from)], c = (millis() / 1000 + n * 3) % 20, ph = c < 10 ? 0 : 1, tt = c % 10;
  return g !== ph ? 'r' : tt < 7 ? 'g' : tt < 8.5 ? 'y' : 'r';
}
// 車輛沿道路網行駛:紅燈停、綠燈行,前方有車會減速跟車,過彎平滑不會瞬間消失
function updVeh(v, s) {
  const A = NODES[v.from], B = NODES[v.to], ex = B.x - A.x, ez = B.z - A.z, l = hyp(ex, ez), dx = ex / l, dz = ez / l, px = -dz * 24, pz = dx * 24;
  const t = (v.x - (A.x + px)) * dx + (v.z - (A.z + pz)) * dz, rem = l - t;
  if (rem < 50) { const o = ADJ[v.to].filter(n => n !== v.from); const n = o.length ? random(o) : v.from; v.from = v.to; v.to = n; return; }
  let tg = v.sp; const st = sigState(v.to, v.from);
  if ((st === 'r' || (st === 'y' && rem > 150)) && rem > 80) tg = v.sp * constrain((rem - 102) / 90, 0, 1);
  for (const w of OBST) {
    if (w === v) continue; const wx = w.x - v.x, wz = w.z - v.z, fw = wx * cos(v.h) + wz * sin(v.h), lt = -wx * sin(v.h) + wz * cos(v.h);
    if (fw > 0 && fw < 75 && abs(lt) < 20 && cos(w.h - v.h) > .3) tg = min(tg, v.sp * constrain((fw - 34) / 40, 0, 1));
  }
  if (v.cur === undefined) v.cur = v.sp; v.cur += (tg - v.cur) * min(.1 * s, 1);
  const tt = min(t + 70, l);
  v.h = la(v.h, atan2(A.z + pz + dz * tt - v.z, A.x + px + dx * tt - v.x), min(.08 * s, 1));
  v.x += cos(v.h) * v.cur * s; v.z += sin(v.h) * v.cur * s;
}
function wander(e, s) {
  if (e.hold > 0) { e.hold -= s; e.mv = 0; return; }
  const dx = e.tx - e.x, dz = e.tz - e.z, d = hyp(dx, dz);
  if (d < 4) { e.hold = random(60, 200); newTarget(e); e.mv = 0; return; }
  e.x += dx / d * e.sp * s; e.z += dz / d * e.sp * s; e.f = atan2(dx, dz); e.ph += .2 * s; e.mv = 1;
  if (pushOut(e, e.c2 ? 7 : 5)) { e.hold = 20; newTarget(e); } // 走到建築物旁就改走別的方向,不會穿模
}
function updateWorld(s) {
  OBST = state === 'drive' && drv ? veh.concat([drv]) : veh; veh.forEach(v => updVeh(v, s)); if (state === 'play') { updGran(s); updKid(s); } talkers.forEach(k => { if (k.wave > 0) k.wave -= s; });
  peds.forEach(e => wander(e, s)); pets.forEach(e => wander(e, s));
  for (const e of pets) if (e.ht > 0) { e.ht -= s; if (frameCount % 15 === 0) hearts.push({ x: e.x + random(-4, 4), y: 22, z: e.z, a: 90 }); }
  const k = (5 - done.filter(Boolean).length) / 5;
  if ((state === 'play' && random() < .5 * k) || (state === 'bad' && random() < .9)) smoke.push({ x: SHIP.x + 10 + random(-5, 5), y: 36, z: SHIP.z + random(-5, 5), r: 6, a: 170, vx: random(.1, .4) });
  for (const m of smoke) { m.y += .7 * s; m.r += .12 * s; m.a -= 1.1 * s; m.x += m.vx * s; }
  smoke = smoke.filter(m => m.a > 0);
  for (const h of hearts) { h.y += .5 * s; h.a -= s; }
  hearts = hearts.filter(h => h.a > 0);
}

// ================= 繪圖 =================
function draw() {
  const s = min(deltaTime, 50) / 16.67; stateT += deltaTime / 1000;
  nightK = lerp(nightK, night ? 1 : 0, min(.05 * s, 1));
  if (frameCount % 10 === 0) updTouch();
  if (state === 'play' || state === 'liftoff' || state === 'drive' || state === 'bad') world(s);
  else if (state === 'intro') {
    const t = stateT; space('intro', t);
    setCap(t < 3 ? '貓星人搭乘飛船,在浩瀚的宇宙中悠哉旅行……' : t < 6 ? '咦?前方出現一顆美麗的藍色星球——地球!' : t < 9 ? '好奇心爆棚!貓星人決定偷偷降落到地球……' : '警報!飛船失控了——!');
    if (t > 9) $('flash').style.opacity = 1;
    if (t > 10) startPlay();
  } else if (state === 'space') {
    const t = stateT; space('outro', t);
    setCap(t < 3 ? '飛船修復完成,貓星人揮別了地球……' : t < 6 ? '再見了,地球!謝謝你們的題目!' : '喵喵星球,我回來了!');
    if (t > 9.5) { state = 'report'; setCap(''); showReport(); }
  } else if (state === 'report') space('outro', 9.6);
  else space('menu', stateT);
}
function cam(tx, ty, tz, d) {
  perspective(PI / 3, width / height, 10, 8000);
  camera(tx + d * cos(pit) * sin(az), ty - d * sin(pit), tz + d * cos(pit) * cos(az), tx, ty, tz, 0, 1, 0);
}
function shipPose() {
  if (state === 'bad') return { y: -10 - abs(sin(stateT * 30)) * 3, tilt: .5 + sin(stateT * 50) * .04, fl: false };
  if (state === 'liftoff') { const t = stateT, k = min(t / 1.5, 1); return { y: lerp(-10, -60, k) - t * t * 30, tilt: lerp(.5, 0, k), fl: true }; }
  return { y: -10, tilt: .5, fl: false };
}
function world(s) {
  const play = state === 'play';
  if (play && !busy()) updatePlayer(s); if (state === 'drive') updDrive(s);
  updateWorld(s);
  if (play || state === 'drive') cam(P.x, -22, P.z, viewSize);
  else { const sp = shipPose(); cam(SHIP.x, sp.y, SHIP.z, viewSize * 1.3); }
  drawWorld();
  const el = $('prompt'), tg = play && !busy() ? nearTarget() : null;
  if (tg) { const k = constrain(520 / viewSize, .6, 1.8); el.textContent = isTouch ? tg.txt.replace('按F鍵', '點「F」鈕') : tg.txt; el.style.left = (width / 2 + 60 * k) + 'px'; el.style.top = (height / 2 - 40 * k) + 'px'; }
  show('prompt', !!tg);
  if (state === 'bad') {
    setCap(stateT < 1.5 ? '貓星人按下起飛鍵……' : stateT < 3 ? '引擎發出奇怪的聲音……' : '轟!!零件根本沒有拼對……');
    if (stateT > 3 && stateT < 3.6) $('flash').style.opacity = 1; else if (stateT >= 3.6 && !badShown) $('flash').style.opacity = 0;
    if (stateT > 4.6 && !badShown) { badShown = true; setCap(''); showReport(true); }
  }
  if (state === 'liftoff' && stateT > 3.6) { $('flash').style.opacity = 1; state = 'space'; stateT = 0; setTimeout(() => $('flash').style.opacity = 0, 200); }
}
function drawWorld() {
  const k = nightK, t = millis() / 1000;
  background(lerp(135, 10, k), lerp(200, 14, k), lerp(240, 40, k));
  ambientLight(lerp(130, 60, k), lerp(130, 70, k), lerp(135, 120, k));
  directionalLight(lerp(190, 70, k), lerp(190, 80, k), lerp(170, 140, k), .35, .85, -.4);
  noStroke();
  push(); rotateX(HALF_PI); fill(lerp(98, 25, k), lerp(180, 60, k), lerp(86, 40, k)); plane(9000, 9000); pop();
  for (const b of bases) { push(); translate(b.x, b.r ? -.9 : -.7, b.z); fill(...b.c); if (b.r) cylinder(b.r, 1.8, 40, 1); else box(b.w, 1.4, b.d); pop(); }
  for (const p of paths) { push(); translate(p.x, -.5, p.z); rotateY(-p.a); fill(215, 195, 160); box(p.len, 1, p.w); pop(); }
  for (const l of lakes) { push(); translate(l.x, 0, l.z); rotateX(HALF_PI); translate(0, 0, .6); fill(150, 145, 135); ellipse(0, 0, l.w + 10, l.d + 10, 40); translate(0, 0, .3); fill(110, 190, 235); ellipse(0, 0, l.w, l.d, 40); pop(); }
  for (let i = 0; i < 5; i++) { const N = NPCP(i); push(); translate(N.x, -1.1, N.z); fill(...AREAS[i].c.map(v => v * .4 + 140)); cylinder(42, 2.2, 32, 1); pop(); }
  for (const [i, j] of EDGES) { // 柏油馬路 + 人行道 + 斑馬線
    const A = NODES[i], B = NODES[j], l = hyp(B.x - A.x, B.z - A.z), a = atan2(B.z - A.z, B.x - A.x);
    push(); translate((A.x + B.x) / 2, 0, (A.z + B.z) / 2); rotateY(-a);
    fill(62, 64, 70); push(); translate(0, -.65, 0); box(l, 1.3, 90); pop();
    fill(190, 186, 178); for (const sd of [-55, 55]) { push(); translate(0, -1.1, sd); box(l - 120, 2.2, 14); pop(); }
    fill(240); for (const sd of [-42, 42]) { push(); translate(0, -1.4, sd); box(l - 160, .3, 1); pop(); }
    fill(245, 205, 60); for (let u = 100; u < l - 100; u += 36) { push(); translate(u - l / 2, -1.45, 0); box(16, .3, 1.4); pop(); }
    fill(245); for (const u of [72, l - 72]) { for (let z = -38; z <= 38; z += 8) { push(); translate(u - l / 2, -1.5, z); box(12, .3, 4.5); pop(); } push(); translate(u + (u < l / 2 ? 17 : -17) - l / 2, -1.5, 0); box(2.5, .3, 88); pop(); }
    pop();
  }
  for (const b of benches) { push(); translate(b.x, -8, b.z); fill(150, 100, 60); box(34, 4, 10); translate(0, -8, -5); box(34, 8, 2); translate(-14, 10, 5); box(3, 10, 8); translate(28, 0, 0); box(3, 10, 8); pop(); }
  for (const tr of trees) {
    if (abs(tr.x - P.x) > 2200 || abs(tr.z - P.z) > 2200) continue;
    push(); translate(tr.x, -14, tr.z); fill(110, 75, 40); cylinder(4, 28, 8, 1); translate(0, -24, 0); fill(...(tr.c || [45, 140, 60])); sphere(18 * tr.s, 8, 6); translate(0, -14 * tr.s, 0); sphere(12 * tr.s, 8, 6); pop();
  }
  for (const l of lamps) {
    if (abs(l.x - P.x) > 2200 || abs(l.z - P.z) > 2200) continue;
    push(); translate(l.x, -35, l.z); fill(60); cylinder(2, 70, 6, 1); push(); translate(5, -8, 0); fill(130, 90, 190); box(1.2, 18, 8); pop(); translate(0, -36, 0);
    if (k > .5) { emissiveMaterial(255, 230, 120); fill(255, 230, 120); } else fill(230);
    sphere(6, 8, 6); pop();
  }
  sceneLit();
  // 飛船
  const sp = shipPose();
  push(); translate(SHIP.x, sp.y, SHIP.z); rotateZ(sp.tilt); rotateX(sp.tilt * .3); drawShip(sp.fl); pop();
  if (state === 'play') { push(); translate(SHIP.x, 0, SHIP.z); fill(100, 70, 40); ellipsoid(48, 9, 40, 10, 6); pop(); }
  // 題目NPC
  for (let i = 0; i < 5; i++) { const C = NPCP(i); push(); translate(C.x, 0, C.z); rotateY(atan2(-C.x, -C.z)); human(AREAS[i].c, [50, 60, 90], [255, 220, 190], [40, 30, 25], t * 2, 0); pop(); }
  for (const e of peds) { push(); translate(e.x, 0, e.z); rotateY(e.f); human(e.sh, e.pn, e.sk, e.hr, e.ph, e.mv); pop(); }
  for (const k of talkers) { push(); translate(k.x, 0, k.z); rotateY(k.f); human(k.sh, k.pn, k.sk, k.hr, t * .8, 0, k.wave > 0); pop(); }
  for (const e of pets) { push(); translate(e.x, 0, e.z); rotateY(e.f); animal(e, t); pop(); }
  for (const v of veh) { const q = vp(v); push(); translate(q.x, -1.5, q.z); rotateY(-q.h); v.type === 'car' ? car(v, k) : v.type === 'bus' ? (rotateY(HALF_PI), bus()) : moto(v); pop(); }
  if (GRAN) { push(); translate(GRAN.x, 0, GRAN.z); rotateY(GRAN.f); granny(GRAN); pop(); }
  if (KID) { push(); translate(KID.x, 0, KID.z); rotateY(KID.f); kid(KID, t); pop(); }
  if (state === 'drive' && drv) {
    push(); translate(drv.x, -1.5, drv.z); rotateY(-drv.h);
    if (drv.kind === 'moto') { moto({ c: [250, 200, 40] }); push(); translate(-2, -36, 0); fill(178, 235, 95); sphere(5, 8, 6); pop(); }
    else { car({ c: [250, 200, 40] }, k); push(); translate(-2, -36, 0); fill(255); box(14, 5, 8); pop(); push(); translate(-4, -29, -5); fill(178, 235, 95); sphere(5, 8, 6); pop(); }
    pop();
  }
  if (state === 'play') {
    if (P.bike) { push(); translate(P.x, -P.y, P.z); rotateY(P.f); bike(P.ph * 1.6, P.bike.c); pop(); }
    push(); translate(P.x, -P.y, P.z); rotateY(P.f); if (P.bike) translate(0, -11, -3); translate(0, -10 * P.la, 0);
    if (P.fly) { translate(0, -20, 0); rotateX(P.spin); translate(0, 20, 0); } else rotateX(-HALF_PI * P.la);
    if (P.inv > 0 && !P.fly && frameCount % 8 < 3) scale(1.04);
    cat(P.ph, P.mv, P.pet > 0 && !!P.pe, t, P.wave > 0); pop();
  }
  // ---- 無光照的半透明/標示物 ----
  noLights();
  sceneUnlit(t);
  if (state === 'play' && nightK > .05 && P.la < .3 && !P.fly) for (const d of [-1, 1]) { // 晚上天線發亮的光暈
    const lx = d * 6.7, lz = .7, wx = P.x + lx * cos(P.f) + lz * sin(P.f), wz = P.z - lx * sin(P.f) + lz * cos(P.f);
    push(); translate(wx, -(P.y + 41.9), wz); fill(200, 255, 120, nightK * 100); sphere(6, 8, 6); fill(200, 255, 120, nightK * 55); sphere(10, 8, 6); pop();
  }
  for (const m of smoke) { push(); translate(m.x, -m.y, m.z); fill(35, 35, 35, m.a); sphere(m.r, 8, 6); pop(); }
  if (k > .3) {
    const al = k * 70;
    for (const l of lamps) { if (abs(l.x - P.x) > 1800 || abs(l.z - P.z) > 1800) continue; push(); translate(l.x, -1.5, l.z); rotateX(HALF_PI); fill(255, 230, 130, al); ellipse(0, 0, 130, 130); pop(); }
    for (const v of veh) { const q = vp(v); push(); translate(q.x, -1.8, q.z); rotateY(-q.h); fill(255, 240, 160, al + 10); beginShape(); vertex(16, 0, -6); vertex(140, 0, -38); vertex(140, 0, 38); vertex(16, 0, 6); endShape(CLOSE); pop(); }
  }
  for (let i = 0; i < 5; i++) {
    const C = NPCP(i);
    push(); translate(C.x, -70, C.z); rotateY(az); texture(labels[i]); plane(72, 22); pop();
    if (!done[i]) { push(); translate(C.x, -(124 + abs(sin(t * 4)) * 14), C.z); rotateY(t * 1.5); scale(1.5); fill(255, 205, 40); push(); translate(0, -14, 0); box(10, 28, 10); pop(); push(); rotateX(PI); coneUp(20, 24, 6, 16); pop(); pop(); } // 向下箭頭:答完題目後消失
  }
  for (const h of hearts) { push(); translate(h.x, -h.y, h.z); rotateY(az); fill(255, 60, 100, constrain(h.a * 4, 0, 255)); push(); translate(-2.2, -1.6, 0); sphere(2.6, 8, 6); pop(); push(); translate(2.2, -1.6, 0); sphere(2.6, 8, 6); pop(); translate(0, .4, 0); rotateZ(QUARTER_PI); box(4.4, 4.4, 2.6); pop(); }
}

// ---- 島嶼建築與場景 ----
const CREAM = [242, 228, 200];
function pBox(w, h, d) { push(); translate(0, -h / 2, 0); box(w, h, d); pop(); }
function pCyl(r, h, dt = 14) { push(); translate(0, -h / 2, 0); cylinder(r, h, dt, 1); pop(); }
function coneUp(r, h, st = 7, dt = 14) { for (let k = 0; k < st; k++) { push(); translate(0, -(k + .5) * h / st, 0); cylinder(r * (1 - (k + .5) / st) + .2, h / st + .3, dt, 1); pop(); } } // 階梯式圓錐(尖端朝上)
function gable(w, h, d, col, rh) { // 人字屋頂
  push(); translate(0, -h, 0); const th = atan2(rh, w / 2), L = hyp(w / 2, rh) + 5;
  fill(...col); for (const sd of [-1, 1]) { push(); translate(sd * w / 4, -rh / 2, 0); rotateZ(sd * th); box(L, 2.5, d + 8); pop(); }
  fill(...CREAM); for (let k = 0; k < 3; k++) { push(); translate(0, -(k + .5) * rh / 3.4, 0); box(w * (1 - (k + .5) / 3.2), rh / 3.4 + .2, d - 2); pop(); }
  pop();
}
function door(x, h) { push(); translate(x, -h / 2, 0); fill(140, 90, 55); box(11, h, 2); pop(); }
function winL(x, y, w = 11, h = 11, z = 0) { push(); translate(x, -y, z); if (nightK > .4) { emissiveMaterial(255, 220, 130); fill(255, 225, 150); } else fill(130, 200, 240); box(w, h, 2); pop(); }
function win(x, y) { winL(x, y); }
function awning(x, cols, n = 5) { push(); translate(x, -26, 4); rotateX(-.4); for (let k = 0; k < n; k++) { push(); translate(-n * 2.5 + 2.5 + k * 5, 0, 0); fill(...cols[k % 2]); box(5, 1.5, 12); pop(); } pop(); }
function castle() {
  fill(...CREAM); pBox(64, 50, 38); push(); translate(0, -50, 0); fill(205, 90, 95); pBox(70, 4, 44); pop();
  push(); translate(0, 0, -6); fill(...CREAM); pCyl(17, 92, 16); translate(0, -92, 0); fill(205, 90, 95); coneUp(23, 40, 8, 16); translate(0, -40, 0); fill(255); pCyl(.8, 16, 6); translate(4, -14, 0); fill(235, 70, 80); box(8, 5, 1); pop();
  for (const sd of [-1, 1]) { push(); translate(sd * 36, 0, 4); fill(...CREAM); pCyl(11, 68, 14); translate(0, -68, 0); fill(205, 90, 95); coneUp(15, 28, 7, 14); translate(0, -28, 0); fill(255); pCyl(.7, 12, 5); translate(3.5, -10, 0); fill(235, 70, 80); box(7, 4, 1); pop(); }
  push(); translate(0, 0, 19.5); door(0, 22); push(); translate(0, -37, .5); fill(255, 210, 60); rotateZ(QUARTER_PI); box(7, 7, 2); rotateZ(QUARTER_PI); box(7, 7, 2); pop(); win(-17, 30); win(17, 30); pop();
}
function fountain() {
  fill(190, 185, 175); pCyl(26, 7, 24); push(); translate(0, -7, 0); fill(110, 190, 235); pCyl(22, 2, 24); pop(); fill(210, 205, 195); pCyl(5, 24, 10);
  push(); translate(0, -24, 0); fill(190, 185, 175); pCyl(12, 4, 16); translate(0, -4, 0); fill(110, 190, 235); pCyl(10, 1.5, 16); pop();
  push(); translate(0, -31, 0); fill(190, 230, 255, 220); sphere(3, 6, 5); pop();
}
function cottage() {
  fill(...CREAM); pBox(54, 34, 40); gable(54, 34, 40, [150, 100, 200], 24);
  push(); translate(14, -50, -8); fill(200, 120, 110); pBox(8, 14, 8); pop();
  push(); translate(0, 0, 20.5); door(-12, 20); win(13, 20); pop();
  push(); translate(0, 0, 20); awning(-12, [[255, 255, 255], [240, 120, 170]]); awning(13, [[255, 255, 255], [240, 120, 170]]); pop();
  for (let k = 0; k < 5; k++) { push(); translate(8 + k * 3, -9, 23); fill(...[[255, 140, 180], [255, 220, 80], [255, 255, 255]][k % 3]); sphere(1.8, 5, 4); pop(); }
}
function lighthouse() {
  for (let k = 0; k < 6; k++) { push(); translate(0, -(k + .5) * 16, 0); fill(...(k % 2 ? [250, 248, 245] : [215, 60, 60])); cylinder(15 - k * 1.1, 16.2, 18, 1); pop(); }
  push(); translate(0, -98, 0); fill(70, 70, 80); cylinder(19, 3, 18, 1); pop();
  for (let k = 0; k < 12; k++) { const a = k * TWO_PI / 12; push(); translate(cos(a) * 18, -103, sin(a) * 18); fill(70, 70, 80); box(1.2, 8, 1.2); pop(); }
  push(); translate(0, -108, 0); if (nightK > .4) emissiveMaterial(255, 225, 120); fill(255, 240, 170); cylinder(9, 14, 14, 1); pop();
  push(); translate(0, -115, 0); fill(215, 60, 60); coneUp(13, 18, 6, 14); translate(0, -18, 0); fill(250); pCyl(.8, 8, 4); pop();
  push(); translate(0, 0, 14); door(0, 18); pop();
}
function blueHouse() { fill(...CREAM); pBox(34, 22, 28); gable(34, 22, 28, [60, 100, 200], 15); push(); translate(0, 0, 14.5); door(-7, 16); win(8, 14); pop(); }
function windmill() {
  fill(...CREAM); for (let k = 0; k < 4; k++) { push(); translate(0, -(k + .5) * 13, 0); cylinder(19 - k * 1.8, 13.2, 16, 1); pop(); }
  push(); translate(0, -52, 0); fill(205, 90, 90); coneUp(18, 22, 6, 16); pop();
  push(); translate(0, 0, 18); door(0, 18); pop();
  push(); translate(0, -44, 19); rotateZ(millis() / 2500); fill(235, 210, 170); for (let k = 0; k < 4; k++) { push(); rotateZ(k * HALF_PI); translate(0, -26, 0); box(10, 50, 1.5); pop(); } fill(150, 100, 60); sphere(3.5, 8, 6); pop();
}
function sunflowers() {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    push(); translate(i * 14 - 21, 0, j * 14 - 14); fill(70, 150, 60); pCyl(.9, 18, 5);
    push(); translate(0, -19, 2); rotateX(-.3); fill(250, 205, 40); ellipsoid(6, 6, 1.8, 10, 4); fill(110, 70, 30); translate(0, 0, 1.2); ellipsoid(3, 3, 1.6, 8, 4); pop(); pop();
  }
  fill(180, 130, 80); for (const z of [-26, 26]) { push(); translate(0, -4, z); box(60, 1.5, 1.5); pop(); }
}
function beachShop() {
  fill(205, 150, 100); pBox(46, 28, 30); push(); translate(0, -28, 0); fill(70, 120, 220); pBox(48, 3, 32); pop();
  push(); translate(0, -27, 19); rotateX(-.45); for (let k = 0; k < 9; k++) { push(); translate(-20 + k * 5, 0, 0); fill(...(k % 2 ? [255, 255, 255] : [70, 120, 220])); box(5, 1.5, 16); pop(); } pop();
  push(); translate(0, -40, 0); fill(250, 175, 190); ellipsoid(12, 10, 3, 10, 6); pop();
  push(); translate(0, -8, 20); fill(150, 100, 60); box(34, 10, 6); pop();
  for (let k = 0; k < 5; k++) { push(); translate(-12 + k * 6, -15, 20); fill(...[[255, 120, 120], [250, 220, 80], [120, 200, 120]][k % 3]); sphere(2.4, 5, 4); pop(); }
}
function sandArea() { push(); translate(0, -.5, 0); fill(236, 216, 162); cylinder(55, 2.2, 32, 1); pop(); }
function palm() {
  push(); fill(150, 110, 70); for (let k = 0; k < 5; k++) { rotateZ(.08); translate(0, -8, 0); cylinder(2.6 - k * .22, 9, 8, 1); }
  fill(60, 160, 70); for (let k = 0; k < 7; k++) { push(); rotateY(k * TWO_PI / 7); translate(8, -1, 0); rotateZ(.45); ellipsoid(11, 1.4, 3.5, 8, 4); pop(); } pop();
}
function umbrella(c) { fill(240); pCyl(.8, 26, 5); push(); translate(0, -26, 0); rotateZ(.15); fill(...c); coneUp(17, 8, 4, 14); pop(); }
function sandcastle() { fill(225, 200, 140); pBox(14, 8, 14); for (const x of [-6, 6]) for (const z of [-6, 6]) { push(); translate(x, -8, z); pCyl(2.6, 8, 8); pop(); } push(); translate(0, -8, 0); pCyl(4, 12, 10); pop(); }
function lifering() { push(); translate(0, -2.5, 0); rotateX(HALF_PI); fill(240, 70, 60); torus(6, 2.2, 14, 6); pop(); }
function trellis() { fill(235, 230, 215); for (const z of [-14, 14]) { push(); translate(0, 0, z); pBox(3, 30, 3); pop(); } push(); translate(0, -30, 0); pBox(3, 3, 34); pop(); fill(80, 170, 90); for (let k = 0; k < 6; k++) { push(); translate(0, -30 + k % 2 * 3, -13 + k * 5); sphere(3, 5, 4); pop(); } }
function greenhouse() {
  fill(215, 205, 190); pCyl(36, 5, 24);
  for (let k = 0; k < 16; k++) { push(); const an = k * 2.4, r = (k % 5) * 5 + 4; translate(cos(an) * r, -9 - k % 3 * 3, sin(an) * r); fill(...[[255, 140, 180], [255, 220, 80], [190, 140, 240], [255, 255, 255]][k % 4]); sphere(3.4, 6, 5); pop(); }
  fill(235, 240, 245); for (let k = 0; k < 4; k++) { push(); rotateY(k * PI / 4); translate(0, -6, 0); torus(34, .9, 24, 5); pop(); }
  for (const [h, r] of [[0, 34], [12, 31.8], [24, 24], [31, 14]]) { push(); translate(0, -6 - h, 0); rotateX(HALF_PI); torus(r, .9, 24, 5); pop(); }
  push(); translate(0, 0, 34); fill(230, 225, 215); pBox(18, 26, 6); translate(0, 0, 3.2); fill(120, 85, 55); pBox(9, 18, 1); pop();
}
function dock() { fill(176, 122, 76); box(22, 2.5, 54); fill(120, 80, 48); for (const x of [-9, 9]) for (const z of [-24, 0, 24]) { push(); translate(x, (WY + 6) / 2, z); cylinder(2.4, WY + 6, 6, 1); pop(); } }
function boat() { push(); translate(0, WY - 3, 0); fill(145, 100, 62); ellipsoid(10, 5, 24, 10, 6); translate(0, -1.5, 0); fill(210, 170, 115); ellipsoid(7, 3, 18, 8, 5); pop(); }
function sailboat() { boat(); push(); translate(0, 3, 0); fill(130, 90, 55); cylinder(.9, 34, 6, 1); translate(0, -2, 6); fill(250); box(1, 26, 16); pop(); }
function gate() { // 橋頭星星拱門(道路沿著local z)
  fill(225, 215, 195); push(); translate(0, -2, 0); scale(1, 1, 2.2); torus(36, 5, 28, 8); pop();
  for (const sd of [-1, 1]) { push(); translate(sd * 36, 0, 0); pBox(10, 8, 22); pop(); }
  push(); translate(0, -44, 0); fill(255, 215, 70); rotateZ(QUARTER_PI); box(9, 9, 3); rotateZ(QUARTER_PI); box(9, 9, 3); pop();
}
function hall() { // 紅磚鐘樓大廳
  fill(165, 92, 78); pBox(110, 38, 34); gable(110, 38, 34, [60, 66, 96], 14);
  for (const x of [-46, -34, -22, 22, 34, 46]) for (const y of [12, 28]) winL(x, y, 7, 9, 17.5);
  push(); translate(0, 0, 2); fill(...CREAM); pBox(28, 76, 28); for (const y of [20, 40]) winL(0, y, 8, 11, 14.5);
  push(); translate(0, -62, 14.5); fill(250); rotateX(HALF_PI); cylinder(9, 1.5, 20, 1); pop();
  push(); translate(0, -62, 16); fill(30); box(1, 7, 1); rotateZ(.9); box(1, 5, 1); pop();
  push(); translate(0, -76, 0); fill(60, 66, 96); coneUp(19, 26, 6, 10); translate(0, -26, 0); fill(240); pCyl(.8, 10, 4); pop(); pop();
  fill(205, 200, 190); for (let k = 0; k < 4; k++) { push(); translate(0, 0, 17 + k * 4 + 2.5); pBox(36, (4 - k) * 2.5, 5); pop(); }
  push(); translate(0, 0, 17.2); door(0, 20); pop();
}
function shopRow() { // 磚造商店街
  fill(215, 190, 160); pBox(100, 46, 40); gable(100, 46, 40, [140, 70, 70], 14);
  for (const k of [-1, 0, 1]) { const x = k * 32; push(); translate(0, 0, 20.5); door(x - 7, 20); winL(x + 9, 14, 12, 16); winL(x, 36, 10, 9); pop(); push(); translate(0, 0, 20); awning(x, [[255, 255, 255], [220, 70, 70]], 6); pop(); }
  push(); translate(0, -50, 22); fill(250, 240, 200); ellipsoid(7, 7, 1.5, 10, 4); pop();
}
function shopSmall() { fill(240, 220, 190); pBox(56, 30, 34); gable(56, 30, 34, [190, 80, 70], 13); push(); translate(0, 0, 17.5); door(-12, 20); winL(14, 14, 14, 12); pop(); push(); translate(0, 0, 17); awning(0, [[255, 255, 255], [70, 150, 220]], 8); pop(); }
function techHall() { // 現代玻璃科技大樓
  fill(200, 200, 205); pBox(90, 60, 50); push(); translate(0, -60, 0); fill(90, 95, 110); pBox(94, 3, 54); pop();
  for (let k = 0; k < 3; k++) { winL(0, 14 + k * 16, 84, 8, 25.5); }
  push(); translate(0, 0, 25.5); door(0, 22); pop();
  push(); translate(20, -63, 0); fill(220); pCyl(2, 10, 6); translate(0, -10, 0); rotateX(-.9); fill(240); ellipsoid(10, 2, 10, 12, 4); pop();
}
function billboard() {
  fill(70, 75, 90); for (const x of [-14, 14]) { push(); translate(x, 0, 0); pBox(3, 30, 3); pop(); }
  push(); translate(0, -42, 0); fill(50, 55, 70); box(48, 28, 4); translate(0, 0, 2.2); emissiveMaterial(90, 140, 230); fill(110, 170, 255); box(42, 22, 1);
  translate(0, 0, .8); emissiveMaterial(255, 220, 80); fill(255, 225, 90); rotateZ(QUARTER_PI); box(8, 8, 1); rotateZ(QUARTER_PI); box(8, 8, 1); pop();
}
function planetSculpture() { // 環狀行星雕塑
  fill(190, 185, 175); pCyl(12, 12, 12);
  push(); translate(0, -30, 0); fill(210, 150, 100); sphere(16, 16, 12); rotateX(1.2); rotateZ(-.3); fill(235, 205, 140); push(); scale(1, 1, .1); torus(27, 3, 32, 6); pop(); pop();
  push(); translate(30, -52, 0); fill(240, 200, 120); sphere(4, 8, 6); pop();
}
function clinic() { // 診所(紅十字)
  fill(246, 246, 248); pBox(90, 46, 44); gable(90, 46, 44, [110, 190, 150], 14);
  push(); translate(0, -34, 22.5); fill(225, 50, 55); box(5, 16, 1); box(16, 5, 1); pop();
  push(); translate(0, 0, 22.5); door(0, 20); winL(-26, 16, 14, 12); winL(26, 16, 14, 12); winL(-26, 34, 14, 9); winL(26, 34, 14, 9); pop();
  push(); translate(0, 0, 22); awning(0, [[255, 255, 255], [110, 190, 150]], 5); pop();
}
function gazebo() { // 木造涼亭
  fill(160, 110, 70); pCyl(36, 4, 8);
  for (let k = 0; k < 6; k++) { const a = k * TWO_PI / 6; push(); translate(cos(a) * 30, 0, sin(a) * 30); fill(130, 90, 55); pBox(3.5, 34, 3.5); pop(); }
  push(); translate(0, -34, 0); fill(80, 60, 110); pCyl(38, 3, 12); translate(0, -3, 0); coneUp(38, 22, 6, 12); pop();
  push(); translate(0, -26, 0); if (nightK > .4) emissiveMaterial(255, 220, 130); fill(255, 230, 150); sphere(3.5, 8, 6); pop();
  fill(120, 80, 50); push(); translate(0, -4, 18); box(24, 3, 6); pop();
}
function trafficLight(st) { // 號誌燈:紅(r)/黃(y)/綠(g)
  const ph = st === 'r' ? 0 : st === 'y' ? 1 : 2;
  fill(50); pCyl(1.3, 34, 6); push(); translate(0, -34, 0); fill(40); box(6, 15, 5);
  [[230, 60, 60], [245, 200, 50], [70, 210, 90]].forEach((c, k) => { push(); translate(0, -5 + k * 5, 3); if (ph === k) emissiveMaterial(...c); fill(...c.map(v => ph === k ? v : v * .3)); sphere(1.9, 6, 5); pop(); });
  pop();
}
function bike(ph, c) { // 腳踏車(車頭朝 +z)
  fill(35); for (const z of [-11, 11]) { push(); translate(0, -7.5, z); rotateY(HALF_PI); torus(7, .9, 14, 5); rotateZ(ph); fill(150); box(13, .5, .5); box(.5, 13, .5); pop(); fill(35); }
  fill(...c); push(); translate(0, -14, 0); box(1.3, 1.3, 16); pop(); push(); translate(0, -12, -6); rotateX(.15); box(1.3, 12, 1.3); pop();
  push(); translate(0, -11, 10); rotateX(-.25); box(1.3, 10, 1.3); pop(); push(); translate(0, -17, 9.5); fill(60); box(10, 1, 1); pop();
  push(); translate(0, -19, -6); fill(40); box(4, 1.2, 7); pop();
}
function busStop() { fill(70, 80, 100); for (const x of [-14, 14]) { push(); translate(x, 0, 0); pBox(2, 26, 2); pop(); } push(); translate(0, -26, 0); fill(90, 110, 170); pBox(34, 3, 18); pop(); fill(130, 90, 55); push(); translate(0, -8, -5); box(24, 3, 6); pop(); push(); translate(22, 0, 0); fill(60, 120, 200); pBox(1.5, 32, 10); pop(); }
function bus() {
  push(); translate(0, -14, 0); fill(90, 170, 220); box(22, 22, 60); fill(250); translate(0, 6, 0); box(22.4, 3, 60.4); pop();
  for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) winL(0, 0, 1.5, 1.5, 0) , winL(0, 0, 0, 0, 0);
  for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) { push(); translate(sd * 11.3, -17, -21 + k * 13); if (nightK > .4) { emissiveMaterial(255, 220, 130); fill(255, 225, 150); } else fill(200, 235, 250); box(1.5, 8, 9); pop(); }
  push(); translate(0, -17, 30.3); fill(200, 235, 250); box(16, 9, 1.5); pop();
  fill(30); for (const sd of [-1, 1]) for (const z of [-18, 18]) { push(); translate(sd * 11, -5, z); rotateZ(HALF_PI); cylinder(5, 4, 10, 1); pop(); }
}
function pond() { fill(150, 145, 135); pCyl(44, 3, 24); push(); translate(0, -.5, 0); fill(110, 190, 235); pCyl(40, 3.2, 24); pop(); fill(60, 150, 70); for (const [x, z] of [[-14, 8], [12, -10], [4, 18]]) { push(); translate(x, -3.4, z); cylinder(5, .6, 10, 1); pop(); } fill(130, 125, 120); for (const [x, z] of [[-30, -20], [32, 18]]) { push(); translate(x, -3, z); sphere(6, 6, 5); pop(); } }
// ---- 城市建築 ----
function glassFill() { if (nightK > .4) emissiveMaterial(255, 215, 120); fill(lerp(150, 255, nightK), lerp(205, 225, nightK), lerp(235, 140, nightK)); }
function wins(w, h, d, step = 26, sh = 9) { // 四面的窗戶帶(遠處省略以節省效能)
  if (FAR) return;
  push(); glassFill();
  for (let y = 20; y < h - 8; y += step) {
    push(); translate(0, -y, 0);
    for (const sd of [-1, 1]) { push(); translate(0, 0, sd * (d / 2 + .4)); box(w * .88, sh, .8); pop(); push(); translate(sd * (w / 2 + .4), 0, 0); box(.8, sh, d * .88); pop(); }
    pop();
  }
  pop();
}
function tower(w, h, d, col, rf) { // 通用大樓:rf 1=屋頂設備 2=直升機坪 3=天線
  fill(...col); pBox(w, h, d); wins(w, h, d, h > 200 ? 28 : 24);
  push(); translate(0, -h, 0); fill(92, 96, 108); pBox(w + 4, 5, d + 4);
  if (rf === 1) { fill(205); push(); translate(-w * .2, -5, -d * .15); pBox(w * .28, 12, d * .25); pop(); fill(120); push(); translate(w * .22, -5, d * .15); pCyl(7, 9, 10); pop(); }
  else if (rf === 2) { fill(70); push(); translate(0, -5, 0); pCyl(min(w, d) * .34, 1.2, 20); pop(); fill(255, 210, 60); push(); translate(0, -6.5, 0); pBox(min(w, d) * .2, .4, 3); pop(); }
  else { fill(220, 60, 60); push(); translate(0, -5, 0); pCyl(1.6, 60, 5); fill(255); translate(0, -30, 0); pCyl(1.9, 8, 5); pop(); }
  pop();
  if (!FAR) { push(); translate(0, -8, d / 2 + .6); fill(55, 70, 95); box(w * .9, 14, .8); pop(); }
}
function mall() { // 購物中心
  fill(214, 204, 186); pBox(300, 64, 110); wins(300, 64, 110, 22, 9);
  push(); translate(0, -64, 0); fill(92, 96, 108); pBox(304, 5, 114); pop();
  push(); translate(-100, -69, 0); fill(110, 150, 190); pBox(100, 70, 80); wins(100, 70, 80, 22, 9); push(); translate(0, -70, 0); fill(92, 96, 108); pBox(104, 4, 84); pop(); pop();
  push(); translate(70, 0, 58); fill(120, 175, 215); pBox(130, 44, 14); push(); translate(0, -44, 0); fill(210, 90, 110); pBox(136, 4, 20); pop(); pop();
  for (let k = 0; k < 5; k++) { push(); translate(10 + k * 24, 0, 72); fill(...[[255, 120, 150], [255, 220, 90], [120, 200, 150], [120, 170, 240], [250, 250, 250]][k]); pCyl(.8, 22, 5); push(); translate(0, -22, 0); coneUp(13, 6, 3, 12); pop(); pop(); }
}
function trackField(w, d) { // 操場:跑道 + 草皮 + 球場線
  push(); rotateX(HALF_PI);
  translate(0, 0, 1.8); fill(190, 95, 80); ellipse(0, 0, w, d, 48);
  translate(0, 0, .5); fill(250); ellipse(0, 0, w * .9, d * .86, 48);
  translate(0, 0, .5); fill(190, 95, 80); ellipse(0, 0, w * .88, d * .83, 48);
  translate(0, 0, .5); fill(84, 170, 80); ellipse(0, 0, w * .76, d * .68, 48);
  translate(0, 0, .3); fill(250); ellipse(0, 0, 36, 36, 24); translate(0, 0, .3); fill(84, 170, 80); ellipse(0, 0, 33, 33, 24);
  pop();
  fill(250); push(); translate(0, -4.4, 0); box(1.6, .3, d * .62); pop();
  for (const sz of [-1, 1]) { push(); translate(0, -4.4, sz * d * .31); box(w * .5, .3, 1.6); pop(); }
  for (const sx of [-1, 1]) { push(); translate(sx * w * .25, -4.4, 0); box(1.6, .3, d * .62); pop(); push(); translate(sx * w * .25, -6, 0); fill(235); box(1.5, 8, 14); pop(); }
}
function court() { // 籃球場
  push(); translate(0, -1.0, 0); fill(205, 105, 60); box(94, 1.4, 56); translate(0, -.1, 0); fill(70, 120, 200); box(88, 1.4, 50); pop();
  fill(250); push(); translate(0, -1.9, 0); box(1, .3, 50); pop();
  for (const sx of [-1, 1]) { push(); translate(sx * 44, 0, 0); fill(60); pCyl(1.1, 26, 6); push(); translate(-sx * 3, -26, 0); fill(240); box(1, 9, 11); pop(); pop(); }
}
function gym() { // 體育館
  fill(205, 208, 215); pBox(160, 44, 76); wins(160, 44, 76, 20, 8);
  push(); translate(0, -44, 0); fill(150, 165, 185); ellipsoid(82, 22, 40, 20, 10); pop();
  push(); translate(0, -8, 38.6); fill(60, 70, 90); box(34, 16, .8); pop();
  push(); translate(0, -34, 38.8); fill(240, 120, 60); box(60, 8, .8); pop();
}
function floodlight() { fill(90); pCyl(1.6, 78, 6); push(); translate(0, -80, 0); fill(60); box(16, 6, 4); if (nightK > .4) emissiveMaterial(255, 250, 200); fill(255, 250, 215); translate(0, 0, 2.2); box(14, 4.5, .6); pop(); }
function school() { // 學校
  fill(236, 216, 172); pBox(240, 56, 70); wins(240, 56, 70, 22, 9);
  push(); translate(0, -56, 0); fill(176, 82, 72); pBox(246, 5, 76); pop();
  push(); translate(0, 0, 4); fill(226, 206, 160); pBox(34, 96, 34); push(); translate(0, -78, 17.4); fill(250); rotateX(HALF_PI); cylinder(11, 2, 20, 1); pop();
  push(); translate(0, -78, 18.6); fill(30); box(1.4, 9, 1); rotateZ(.8); box(1, 6, 1); pop(); push(); translate(0, -96, 0); fill(176, 82, 72); coneUp(24, 26, 6, 12); pop(); pop();
  push(); translate(0, 0, 36); door(0, 22); pop();
}
function ferris(t) { // 摩天輪
  const th = t * .12;
  fill(235, 240, 245);
  for (const sz of [-9, 9]) { push(); translate(0, -125, sz); rotateZ(th); torus(95, 2, 36, 5); for (let k = 0; k < 6; k++) { push(); rotateZ(k * PI / 6); box(190, 1.3, 1.3); pop(); } pop(); }
  push(); translate(0, -125, 0); rotateZ(th); const cs = [[235, 80, 90], [250, 200, 60], [90, 170, 235], [120, 200, 120]];
  for (let k = 0; k < 12; k++) { push(); rotateZ(k * PI / 6); translate(95, 0, 0); rotateZ(-(k * PI / 6 + th)); translate(0, 7, 0); fill(...cs[k % 4]); box(13, 11, 14); pop(); }
  pop();
  fill(200); for (const sz of [-9, 9]) for (const sx of [-1, 1]) { push(); translate(sx * 30, -62, sz); rotateZ(-sx * .42); box(3, 138, 3); pop(); }
  push(); translate(0, -125, 0); fill(220, 60, 70); sphere(7, 10, 8); pop();
}
function carousel(t) { // 旋轉木馬
  fill(250, 170, 200); pCyl(34, 4, 20);
  push(); rotateY(t * .7);
  for (let k = 0; k < 6; k++) { const a = k * TWO_PI / 6; push(); translate(cos(a) * 22, 0, sin(a) * 22); fill(240); pCyl(.9, 34, 5); translate(0, -15 + sin(t * 3 + k) * 3, 0); fill(...[[255, 255, 255], [255, 210, 90], [250, 140, 160]][k % 3]); ellipsoid(4, 5, 7, 8, 6); pop(); }
  push(); translate(0, -36, 0); fill(235, 90, 120); coneUp(40, 22, 6, 20); pop(); pop();
}
function slide() { // 溜滑梯
  fill(240, 200, 70); pBox(16, 28, 16); push(); translate(0, -12, 27); rotateX(-.55); fill(220, 70, 70); box(12, 2, 40); pop();
  fill(150, 110, 70); for (let k = 0; k < 4; k++) { push(); translate(0, -4 - k * 6, -9); box(10, 1.2, 1.2); pop(); }
}
function swings(t) { // 盪鞦韆
  fill(70, 110, 200); for (const sx of [-22, 22]) for (const sz of [-8, 8]) { push(); translate(sx, -17, sz); box(2.6, 34, 2.6); pop(); }
  push(); translate(0, -34, 0); box(48, 3, 3); pop();
  for (const x of [-8, 8]) { push(); translate(x, -34, 0); rotateX(sin(t * 2 + x) * .35); translate(0, 13, 0); fill(60); box(.5, 26, .5); translate(0, 13, 0); fill(240, 120, 70); box(8, 1.6, 5); pop(); }
}
function seesaw(t) { // 蹺蹺板
  fill(120); pBox(4, 8, 4); push(); translate(0, -9, 0); rotateZ(sin(t * 1.5) * .3); fill(230, 90, 100); box(50, 2, 6); pop();
}
function signals() { // 每個路口、每個方向一支號誌燈(立在來車的右側停止線旁)
  for (let n = 0; n < NODES.length; n++) {
    const N = NODES[n]; if (abs(N.x - P.x) > 2000 || abs(N.z - P.z) > 2000) continue;
    for (const m of ADJ[n]) { const M = NODES[m], l = hyp(M.x - N.x, M.z - N.z), ox = (M.x - N.x) / l, oz = (M.z - N.z) / l; push(); translate(N.x + ox * 98 + oz * 60, 0, N.z + oz * 98 - ox * 60); rotateY(atan2(ox, oz)); scale(1.5); trafficLight(sigState(n, m)); pop(); }
  }
}
// ================= 駕訓班:道路安全考試(直接在城市馬路上考)=================
const DROUTE = [ // 各難度的路線:路口格座標 [i,j],路口位置 = (-1040 + 520*i, -1040 + 520*j)
  [[4, 3], [4, 2], [3, 2], [3, 3]],
  [[4, 3], [4, 2], [4, 1], [3, 1], [3, 2], [3, 3]],
  [[4, 3], [4, 2], [4, 1], [3, 1], [3, 2], [2, 2], [2, 3], [3, 3]]];
const DCFG = [{ name: '簡單', limit: 60, tol: 6, mult: .7, time: 0 }, { name: '普通', limit: 50, tol: 3, mult: 1, time: 360 }, { name: '困難', limit: 40, tol: 2, mult: 1.5, time: 240 }];
const DKIND = { car: '汽車', moto: '機車' };
const DSTART = () => ({ x: BX(3), z: BZ(2) + 284 }); // 駕訓班門口前的馬路(靠右車道),車頭朝東
let drv = null, driveRes = null, panelOpen = false, OBST = [], exams = { car: [0, 0, 0], moto: [0, 0, 0] };
function busy() { return quizOpen >= 0 || panelOpen; }
function dOffice() { fill(235, 225, 205); pBox(100, 40, 56); wins(100, 40, 56, 20, 8); push(); translate(0, -40, 0); fill(200, 70, 60); pBox(106, 5, 62); pop(); push(); translate(0, 0, 28.6); door(0, 20); pop(); }
function schoolCar() { car({ c: [250, 200, 40] }, nightK); push(); translate(-2, -34, 0); fill(255); box(12, 4, 8); pop(); }
function lotLines() { fill(245); for (let x = -150; x <= 150; x += 50) { push(); translate(x, -1.5, 0); box(1.2, .3, 50); pop(); } }
function policeStation() { // 警察局
  fill(224, 230, 240); pBox(130, 56, 80); wins(130, 56, 80, 22, 9);
  push(); translate(0, -56, 0); fill(50, 90, 170); pBox(136, 6, 86); pop();
  push(); translate(0, 0, 40.6); fill(60, 70, 90); pBox(26, 22, 1.2); pop(); push(); translate(0, 0, 46); fill(200); pBox(34, 3, 12); pop();
  push(); translate(40, -62, 0); fill(255); pCyl(1, 30, 5); translate(5, -26, 0); fill(50, 90, 170); box(9, 5, 1); pop();
}
function policeCar() { car({ c: [245, 245, 250] }, nightK); push(); translate(-2, -34, 0); fill(60, 90, 220); box(5, 4, 20); pop(); }
// ---- 老奶奶、哭哭小孩、成就 ----
const ACH = [
  { n: '駕輕就熟', ic: '🏎️', d: '完成駕訓班的所有考試(汽車、機車各三種難度)!', h: '到駕訓班找林教練,把汽車與機車的簡單、普通、困難,共 6 場考試全部考到及格(60 分以上)。' },
  { n: '有扶同享', ic: '👵', d: '扶老奶奶平安過馬路,福氣大家一起享!', h: '街上某個斑馬線旁有位老奶奶(頭上有藍色箭頭)想過馬路,去扶她走到馬路對面的人行道。' },
  { n: '警喜萬分', ic: '👶', d: '把迷路的小孩送到警察局,大人們一陣驚喜!', h: '路邊有個哭哭的小孩(頭上有粉紅箭頭)迷路了,牽著他走到警察局門口。' }];
let achDone = [false, false, false];
function unlock(i) { if (achDone[i]) return; achDone[i] = true; $('achpop').innerHTML = `🏆 成就解鎖!<b>${ACH[i].n}</b><br><small>${ACH[i].d}</small>`; show('achpop', 1); clearTimeout(unlock.h); unlock.h = setTimeout(() => show('achpop', 0), 5000); }
function openAch() {
  if (state === 'drive') { toast('考試中不能查看成就', 2500); return; }
  $('ach').innerHTML = `<div class="card" style="text-align:center"><h2 style="margin:0">🏆 成就 ${achDone.filter(Boolean).length}/3</h2><div class="achgrid">` +
    ACH.map((a, i) => `<div class="achi"><div class="ic${achDone[i] ? '' : ' lock'}">${a.ic}</div><div class="tip">${achDone[i] ? `<b>🏆 ${a.n}</b><br>${a.d}` : `💡 提示:${a.h}`}</div></div>`).join('') + `</div><button id="achOk">關閉</button></div>`;
  show('ach', 1); panelOpen = true; $('achOk').onclick = closePanel;
}
function roadside(avoid) { // 隨機挑一個路邊(人行道)位置
  for (let n = 0; n < 300; n++) {
    const e = EDGES[floor(Math.random() * EDGES.length)];
    const A = NODES[e[0]], B = NODES[e[1]], dx = (B.x - A.x) / S, dz = (B.z - A.z) / S, u = 140 + Math.random() * (S - 280), sd = Math.random() < .5 ? -1 : 1;
    const x = A.x + dx * u - dz * sd * 55, z = A.z + dz * u + dx * sd * 55;
    if (free(x, z, 12) && hyp(x - P.x, z - P.z) > 150 && !(avoid && hyp(x - avoid.x, z - avoid.z) < 400)) return { x, z, e, A, B, dx, dz, sd };
  }
  return null;
}
function crosswalkSpot() { // 隨機一個路口的斑馬線旁(人行道上,在斑馬線後面等著過馬路)
  for (let n = 0; n < 300; n++) {
    const ni = floor(Math.random() * NODES.length), N = NODES[ni], mi = ADJ[ni][floor(Math.random() * ADJ[ni].length)], M = NODES[mi], ox = (M.x - N.x) / S, oz = (M.z - N.z) / S, sd = Math.random() < .5 ? -1 : 1;
    const x = N.x + ox * 72 - oz * sd * 58, z = N.z + oz * 72 + ox * sd * 58;
    if (free(x, z, 12) && hyp(x - P.x, z - P.z) > 150) return { x, z, e: [ni, mi], A: N, B: M, dx: ox, dz: oz, sd };
  }
  return roadside();
}
function spawnRoadside() { // 每次開始遊戲:老奶奶、哭哭小孩各一位,隨機出現在路邊
  const g = crosswalkSpot(), k = roadside(g);
  GRAN = Object.assign({ f: atan2(g.dz * g.sd, -g.dx * g.sd), helping: false, done: false, ph: 0, mv: 0, wave: 0, lab: mkLabel('老奶奶', [150, 90, 170]) }, g);
  KID = Object.assign({ f: Math.random() * TWO_PI, follow: false, done: false, ph: 0, mv: 0, lab: mkLabel('哭哭小孩', [90, 140, 210]) }, k);
}
function updGran(s) {
  const G = GRAN; if (!G) return; if (G.wave > 0) G.wave -= s;
  if (!G.helping) { G.mv = 0; return; }
  if (P.fly || P.lie > 0 || hyp(P.x - G.x, P.z - G.z) > 120) { G.helping = false; toast('奶奶沒跟上或嚇到了…請再扶她一次!', 4000); return; }
  const tx = P.x - cos(P.f) * 20 - sin(P.f) * 6, tz = P.z + sin(P.f) * 20 - cos(P.f) * 6, d = hyp(tx - G.x, tz - G.z);
  G.mv = d > 3 ? 1 : 0; if (d > .5) { const m = min(d, 3.4 * s); G.x += (tx - G.x) / d * m; G.z += (tz - G.z) / d * m; } G.f = P.f; G.ph += .22 * s * G.mv; pushOut(G, 6);
  if (((G.x - G.A.x) * (-G.dz) + (G.z - G.A.z) * G.dx) * G.sd < -40) { G.helping = false; G.done = true; G.wave = 300; unlock(1); toast('奶奶說:謝謝你,乖孩子!', 4000); }
}
function updKid(s) {
  const K = KID; if (!K) return;
  if (!K.follow) { K.mv = 0; return; }
  if (P.fly || P.lie > 0 || hyp(P.x - K.x, P.z - K.z) > 130) { K.follow = false; toast('小孩走散了,又站在原地哭哭…', 4000); return; }
  const tx = P.x - sin(P.f) * 22 - cos(P.f) * 8, tz = P.z - cos(P.f) * 22 + sin(P.f) * 8, d = hyp(tx - K.x, tz - K.z);
  K.mv = d > 3 ? 1 : 0; if (d > .5) { const m = min(d, 3.6 * s); K.x += (tx - K.x) / d * m; K.z += (tz - K.z) / d * m; K.f = atan2(tx - K.x, tz - K.z); } K.ph += .3 * s * K.mv; pushOut(K, 5);
  if (POLICE && hyp(K.x - POLICE.x, K.z - POLICE.z) < 75) { K.follow = false; K.done = true; K.mv = 0; unlock(2); toast('警察叔叔接手了!小孩破涕為笑~', 5000); }
}
function granny(G) { push(); rotateX(.1); scale(.92); human([150, 100, 180], [90, 70, 110], [245, 205, 175], [235, 235, 235], G.ph, G.mv, G.wave > 0); push(); translate(0, -44, -4); fill(235); sphere(3.6, 6, 5); pop(); push(); translate(9.5, 0, 3); fill(130, 85, 50); pBox(1.3, 26, 1.3); pop(); pop(); }
function kid(K, t) { push(); scale(.62); human([250, 205, 70], [70, 100, 160], [250, 215, 185], [60, 40, 30], K.ph, K.mv, false); if (!K.done) for (const d of [-1, 1]) { push(); translate(d * 2.6, -36 + ((t * 22 + (d > 0 ? 6 : 0)) % 14), 6.3); fill(110, 175, 255); sphere(.9, 5, 4); pop(); } pop(); }
function marker(x, z, c, t) { push(); translate(x, -(88 + abs(sin(t * 4)) * 8), z); rotateY(t * 1.5); fill(...c); push(); translate(0, -11, 0); box(5, 14, 5); pop(); push(); rotateX(PI); coneUp(10, 12, 5, 12); pop(); pop(); }
// ---- 考試流程 ----
function viol(key, name, pts, cd = 150) { // 違規:警告 + 扣分(依難度加重)
  const D = drv; if (D.cool[key] > 0) return; D.cool[key] = cd; pts = round(pts * DCFG[D.d].mult); D.score = max(0, D.score - pts);
  const e = D.log.find(l => l.n === name); if (e) { e.c++; e.p += pts; } else D.log.push({ n: name, c: 1, p: pts });
  $('warn').innerHTML = `⚠ 違規警告:${name} <b>-${pts}分</b>`; show('warn', 1); clearTimeout(viol.h); viol.h = setTimeout(() => show('warn', 0), 2200);
}
function openCoach() {
  panelOpen = true; const n = [...exams.car, ...exams.moto].filter(v => v >= 60).length, first = n === 0 && !driveRes;
  $('coach').innerHTML = `<div class="card"><b style="color:#ffd37a">林教練</b><div style="margin:6px 0 12px">${first ? '歡迎來到駕訓班!我是林教練。<br>考試直接在城市的馬路上進行:遵守紅綠燈、限速、行駛在自己的車道,不要撞到車輛、行人和建築物。每次違規我都會警告並扣分,滿分 100 分,60 分及格。<br>跟著綠色光柱開完全程,最後回到駕訓班門口停車,我就給你成績單。' : `你已通過 ${n}/6 場考試,要再挑戰哪一場?`}<br><small>簡單:繞駕訓班街區一圈,限速60,扣分較輕。普通:較長路線,限速50,限時6分鐘。困難:最長路線,限速40,限時4分鐘,扣分加重。</small></div><div id="cBtns"></div></div>`;
  const add = (txt, fn, box) => { const b = document.createElement('button'); b.textContent = txt; b.onclick = fn; b.style.margin = '4px'; (box || $('cBtns')).appendChild(b); };
  for (const k of ['car', 'moto']) { const row = document.createElement('div'); $('cBtns').appendChild(row); for (let d = 0; d < 3; d++) { const sc = exams[k][d]; add(`${k === 'car' ? '🚗' : '🏍️'} ${DKIND[k]}・${DCFG[d].name}${sc >= 60 ? ' ✔' + sc : sc ? '(最高' + sc + ')' : ''}`, () => startTest(k, d), row); } }
  const row = document.createElement('div'); $('cBtns').appendChild(row); if (driveRes) add('查看上次成績單', () => { closePanel(); showCard(); }, row); add('離開', closePanel, row);
  show('coach', 1);
}
function closePanel() { show('coach', 0); show('card', 0); show('ach', 0); panelOpen = false; }
function startTest(kind, d) {
  closePanel(); const st = DSTART(), route = DROUTE[d].map(([i, j]) => NODES[j * 5 + i]), pts = [st, ...route, st];
  const turns = route.map((_, k) => { const a1 = pts[k + 1].x - pts[k].x, a2 = pts[k + 1].z - pts[k].z, b1 = pts[k + 2].x - pts[k + 1].x, b2 = pts[k + 2].z - pts[k + 1].z, ln = hyp(a1, a2) * hyp(b1, b2), cr = (a1 * b2 - a2 * b1) / ln, dt = (a1 * b1 + a2 * b2) / ln; return abs(cr) < .3 && dt > 0 ? '直行' : cr > 0 ? '右轉' : '左轉'; });
  drv = { kind, d, x: st.x, z: st.z, h: 0, v: 0, score: 100, log: [], cool: {}, prog: 0, back: 0, t0: millis(), late: false, route, turns };
  P.bike = null; P.x = drv.x; P.z = drv.z; state = 'drive'; ['hud', 'prompt', 'dlg'].forEach(i => show(i, 0)); show('drive', 1);
  toast(`${DKIND[kind]}考試(${DCFG[d].name})開始!W 加速、S 煞車/倒車、A/D 轉向、空白鍵手煞車、Esc 放棄。跟著綠色光柱走。`, 8000);
}
function leaveTest() {
  const c = talkers.find(k => k.coach); P.x = c.x; P.z = c.z + 40; P.inv = 120; state = 'play'; drv = null;
  show('drive', 0); show('warn', 0); show('hud', 1);
}
function endTest() { leaveTest(); toast('考試已中止。想再試的話,再跟林教練說話吧!'); }
function finishTest() {
  const D = drv; exams[D.kind][D.d] = max(exams[D.kind][D.d], D.score); driveRes = { score: D.score, log: D.log, kind: D.kind, d: D.d };
  leaveTest(); showCard(); if ([...exams.car, ...exams.moto].every(v => v >= 60)) unlock(0);
}
function showCard() { // 教練給的成績單
  const r = driveRes, g = r.score >= 90 ? 'A 優等' : r.score >= 80 ? 'B 良好' : r.score >= 70 ? 'C 普通' : r.score >= 60 ? 'D 及格' : 'F 不及格';
  const cm = r.score >= 90 ? '開得非常穩!你已經是模範駕駛了。' : r.score >= 70 ? '整體不錯,但還有幾處要注意,多留意號誌和行人。' : r.score >= 60 ? '勉強及格。記得:紅燈停、行駛在自己的車道、禮讓行人!' : '還需要多練習。安全第一,歡迎再來考一次!(未及格不計入成就)';
  const rows = r.log.length ? r.log.map(l => `<tr><td>${l.n}</td><td>${l.c} 次</td><td>-${l.p}</td></tr>`).join('') : '<tr><td colspan="3">沒有任何違規,太棒了!</td></tr>';
  $('card').innerHTML = `<div class="card report"><h2>${r.kind === 'car' ? '🚗' : '🏍️'} 道路安全考試成績單</h2><div>${DKIND[r.kind]}・${DCFG[r.d].name}　考生:貓星人　主考:林教練</div><table>${rows}</table><div class="total">總分 ${r.score} / 100(${g})</div><div>教練評語:${cm}</div><button id="cardOk">收下成績單</button></div>`;
  show('card', 1); panelOpen = true; $('cardOk').onclick = closePanel;
}
function updDrive(s) {
  const D = drv, cf = DCFG[D.d], moto = D.kind === 'moto';
  const up = keyIsDown(87) || keyIsDown(UP_ARROW) || JOY.y < -.3, dn = keyIsDown(83) || keyIsDown(DOWN_ARROW) || JOY.y > .3, lf = keyIsDown(65) || keyIsDown(LEFT_ARROW), rt = keyIsDown(68) || keyIsDown(RIGHT_ARROW);
  for (const k in D.cool) if (D.cool[k] > 0) D.cool[k] -= s;
  if (up) D.v += (D.v < 0 ? .22 : moto ? .1 : .07) * s; if (dn) D.v -= (D.v > 0 ? .2 : .06) * s;
  if (keyIsDown(32) || TBRAKE) D.v *= pow(.9, s);
  D.v *= pow(.992, s); D.v = constrain(D.v, -1.6, moto ? 9 : 7.5); if (abs(D.v) < .02 && !up && !dn) D.v = 0;
  D.h += constrain((rt ? 1 : 0) - (lf ? 1 : 0) + JOY.x, -1, 1) * (moto ? .06 : .045) * constrain(D.v / 2, -1, 1) * s; // 右轉 = 朝畫面右手邊轉
  const qx = D.x, qz = D.z; D.x = constrain(D.x + cos(D.h) * D.v * s, -1110, 1110); D.z = constrain(D.z + sin(D.h) * D.v * s, -1110, 1110);
  if (pushOut(D, moto ? 9 : 14)) { viol('obs', '撞到建築物或障礙物', 10, 90); D.v *= .3; }
  P.x = D.x; P.z = D.z;
  const kmh = abs(D.v) * 10;
  if (kmh > cf.limit + cf.tol) viol('spd', `超速(限速${cf.limit})`, 5, 180);
  let bd = 1e9, be = null; for (const e of EDGES) { const dd = segDist(D.x, D.z, NODES[e[0]], NODES[e[1]]); if (dd < bd) { bd = dd; be = e; } }
  if (bd > 47) viol('off', '駛離車道(開上人行道)', 10, 200);
  else { // 靠右行駛:順著道路方向要在右側車道,否則是跨越中線
    const A = NODES[be[0]], B = NODES[be[1]], dx = (B.x - A.x) / S, dz = (B.z - A.z) / S, lat = (D.x - A.x) * (-dz) + (D.z - A.z) * dx, fwd = (cos(D.h) * dx + sin(D.h) * dz) * Math.sign(D.v || 1);
    if (min(hyp(D.x - A.x, D.z - A.z), hyp(D.x - B.x, D.z - B.z)) > 90 && abs(D.v) > 1 && ((fwd > .5 && lat < -6) || (fwd < -.5 && lat > 6))) viol('lane', '跨越中線(駛入對向車道)', 10, 200);
  }
  for (let n = 0; n < NODES.length; n++) { // 闖紅燈:越過停止線(離路口中心 87)時,該方向是紅燈
    const N = NODES[n]; if (abs(N.x - D.x) > 200 || abs(N.z - D.z) > 200) continue;
    for (const m of ADJ[n]) { const M = NODES[m], ox = (M.x - N.x) / S, oz = (M.z - N.z) / S, al = (D.x - N.x) * ox + (D.z - N.z) * oz, pa = (qx - N.x) * ox + (qz - N.z) * oz;
      if (pa > 87 && al <= 87 && abs((D.x - N.x) * (-oz) + (D.z - N.z) * ox) < 46 && sigState(n, m) === 'r') viol('red' + n, '闖紅燈', 10, 300); }
  }
  for (const w of veh) if (hyp(D.x - w.x, D.z - w.z) < (w.type === 'moto' ? 16 : w.type === 'bus' ? 34 : 26) + (moto ? 9 : 13)) { viol('hit', '撞到其他車輛', 15, 150); D.v *= -.2; D.x += (D.x - w.x) * .15; D.z += (D.z - w.z) * .15; }
  for (const w of [...peds, GRAN, KID]) if (w && hyp(D.x - w.x, D.z - w.z) < 14) { viol('hitp', '撞到行人', 25, 200); D.v *= .2; }
  if (cf.time && !D.late && (millis() - D.t0) / 1000 > cf.time) { D.late = true; viol('time', '超過時限', 10, 1); }
  const st = DSTART(), nx = D.prog < D.route.length ? D.route[D.prog] : st;
  if (D.prog < D.route.length && hyp(D.x - nx.x, D.z - nx.z) < 90) D.prog++;
  if (D.prog >= D.route.length && hyp(D.x - st.x, D.z - st.z) < 75 && abs(D.v) < 1.2) { finishTest(); return; }
  if (frameCount % 6 === 0) $('drive').innerHTML = `${moto ? '🏍️' : '🚗'} 時速 <b>${floor(kmh)}</b> km/h(限速 ${cf.limit})　分數 <b>${D.score}</b>${cf.time ? `　剩餘 ${max(0, floor(cf.time - (millis() - D.t0) / 1000))} 秒` : ''}<br><small>${D.prog < D.route.length ? `前往綠色光柱的路口(${D.turns[D.prog]}),約 ${floor(hyp(D.x - nx.x, D.z - nx.z) / 10)} 公尺` : '回到駕訓班門口的綠色光圈內,減速到 12 km/h 以下就完成'}　(Esc 放棄)</small>`;
}

function sceneLit() {
  const t = millis() / 1000; signals();
  for (const b of bikes) if (b !== P.bike) { push(); translate(b.x, 0, b.z); rotateY(b.f); bike(0, b.c); pop(); }
  for (const b of BLD) { const d = hyp(b.x - P.x, b.z - P.z); if (d > 2700) continue; FAR = d > 1400; push(); translate(b.x, 0, b.z); rotateY(b.rot); if (b.sc !== 1) scale(b.sc); b.f(t); pop(); }
  FAR = false;
  for (const f of flowers) { if (abs(f.x - P.x) > 1800 || abs(f.z - P.z) > 1800) continue; push(); translate(f.x, -f.r, f.z); fill(...f.c); sphere(f.r, 5, 4); pop(); }
}
function sceneUnlit(t) {
  for (const s of SCREENS) if (hyp(s.x - P.x, s.z - P.z) < 2000) { push(); translate(s.x, -s.y, s.z); rotateY(s.rot); texture(s.tex); plane(s.w, s.h); pop(); }
  for (const k of talkers) if (hyp(k.x - P.x, k.z - P.z) < 420) { push(); translate(k.x, -68, k.z); rotateY(az); texture(k.lab); plane(52, 16); pop(); }
  if (GRAN) { if (!GRAN.done && !GRAN.helping) marker(GRAN.x, GRAN.z, [90, 170, 255], t); push(); translate(GRAN.x, -64, GRAN.z); rotateY(az); texture(GRAN.lab); plane(46, 14); pop(); }
  if (KID) { if (!KID.done && !KID.follow) marker(KID.x, KID.z, [255, 130, 170], t); push(); translate(KID.x, -46, KID.z); rotateY(az); texture(KID.lab); plane(46, 14); pop(); }
  if (state === 'drive' && drv) { const nx = drv.prog < drv.route.length ? drv.route[drv.prog] : DSTART(); push(); translate(nx.x, -130, nx.z); fill(80, 255, 120, 70); cylinder(drv.prog >= drv.route.length ? 60 : 28, 260, 24, 1); pop(); }
}

// ---- 模型 ----
function drawShip(flame) { // 飛碟 + 貓耳朵
  push(); fill(190, 198, 215); ellipsoid(46, 9, 46, 24, 10);
  push(); translate(0, 5, 0); fill(120, 90, 200); ellipsoid(30, 8, 30, 20, 8); pop();
  push(); translate(0, -6, 0); fill(130, 210, 255); ellipsoid(22, 17, 22, 20, 12); pop();
  for (const d of [-1, 1]) { push(); translate(d * 13, -22, 0); rotateZ(d * .4); fill(190, 198, 215); ellipsoid(7, 11, 4, 8, 6); translate(0, 1, 2.5); fill(255, 170, 185); ellipsoid(4, 7, 1.5, 6, 4); pop(); }
  for (let k = 0; k < 8; k++) { const a = k * TWO_PI / 8; push(); translate(cos(a) * 40, -1, sin(a) * 40); emissiveMaterial(255, 230, 120); fill(255, 230, 120); sphere(3, 6, 6); pop(); }
  if (flame) { push(); translate(0, 12 + random(-2, 2), 0); fill(255, 200, 80); ellipsoid(16, 10, 16, 8, 6); pop(); }
  pop();
}
function human(sh, pn, sk, hr, ph, mv, wv) {
  const sw = sin(ph) * .7 * mv; push(); scale(1);
  fill(...pn); for (const d of [-1, 1]) { push(); translate(d * 3, -12, 0); rotateX(sw * d); translate(0, 6, 0); box(4, 12, 4); pop(); }
  push(); translate(0, -21, 0); fill(...sh); box(12, 18, 7); pop();
  for (const d of [-1, 1]) { push(); translate(d * 8, -29, 0); if (wv && d > 0) rotateZ(-2.6 + sin(millis() / 90) * .35); else rotateX(-sw * d); translate(0, 6, 0); fill(...sh); box(3, 12, 3); pop(); }
  push(); translate(0, -37, 0); fill(...sk); sphere(6.5, 10, 8); pop();
  push(); translate(0, -39, -1.2); fill(...hr); sphere(6.9, 8, 6); pop();
  fill(20); for (const d of [-1, 1]) { push(); translate(d * 2.5, -37, 5.7); sphere(.9, 4, 4); pop(); }
  pop();
}
function cat(ph, mv, pet, t, wv) { // 參考圖:圓滾滾的萊姆綠貓、觸角、大黑眼、粉嫩嘴巴、肉球
  const sw = sin(ph) * .8 * mv, g = [178, 235, 95], dk = [160, 222, 85], pad = [225, 250, 170];
  push(); translate(0, -abs(sin(ph)) * 1.2 * mv, 0); scale(.7);
  fill(...dk); for (const d of [-1, 1]) { push(); translate(d * 4.2, -5, 1); rotateX(sw * d); translate(0, 1, 1); ellipsoid(3.8, 5.2, 4.8, 8, 6); pop(); }
  push(); translate(0, -17, 0); fill(...g); ellipsoid(10.5, 12, 8.5, 12, 10); pop();
  push(); translate(0, -35, 1); fill(...g); ellipsoid(14.5, 12.5, 12, 14, 12); pop();
  for (const d of [-1, 1]) {
    push(); translate(d * 9.5, -45, 0); rotateZ(-d * .45); fill(...g); ellipsoid(4.6, 7.5, 2.8, 8, 6); translate(0, .5, 1.8); fill(255, 170, 185); ellipsoid(2.4, 4.8, 1, 6, 4); pop();
    push(); translate(d * 5, -45, 1); rotateZ(d * .3); translate(0, -7, 0); fill(...g); cylinder(.9, 14, 6, 1); translate(0, -8.5, 0); emissiveMaterial(40 + 190 * nightK, 50 + 205 * nightK, 20 + 100 * nightK); fill(lerp(190, 235, nightK), 255, lerp(110, 150, nightK)); sphere(3.6 + nightK * .6, 10, 8); pop();
    push(); translate(d * 6.4, -35, 10.6); fill(15, 25, 20); ellipsoid(3.8, 4.6, 2, 10, 8); translate(1.3, -1.6, 1.6); fill(255); sphere(1.2, 6, 6); pop();
    for (const k of [-1, 1]) { push(); translate(d * 12, -31 + k * 2.5, 7); rotateY(d * 1.2); rotateZ(k * .12); translate(0, 0, 5.5); fill(250); box(.35, .35, 11); pop(); }
  }
  push(); translate(0, -29.5, 12.2); fill(235, 110, 120); ellipsoid(2.2, 1.5, .8, 8, 6); pop();
  for (const d of [-1, 1]) {
    push(); translate(d * 10.5, -25, 2.5);
    if (pet && d > 0) rotateX(1.35 + sin(t * 9) * .18); // 手往前伸
    else if (wv && d > 0) rotateZ(-2.5 + sin(t * 10) * .35);
    else rotateX(.5 - sw * d);
    rotateZ(d * .12); translate(0, 6, 0); fill(...g); ellipsoid(3.8, 7.5, 3.8, 8, 6); translate(0, 6, 1.8); fill(...pad); sphere(1.9, 6, 6); pop();
  }
  push(); translate(0, -10, -8); fill(...dk);
  for (let k = 0; k < 4; k++) { rotateX(-.5 - sin(t * 4) * .05); translate(0, 0, -3.6); ellipsoid(3.4, 3.4, 4.2, 8, 6); }
  pop(); pop();
}
function animal(e, t) { // 精緻版貓狗:花紋、項圈、耳朵、眼睛、鬍鬚、尾巴
  const dog = e.dog, sw = sin(e.ph) * .7 * e.mv, c = e.c, c2 = e.c2, dk = e.dk, L = dog ? 10.5 : 9;
  push(); scale(dog ? 1.45 : 1.25); translate(0, -abs(sin(e.ph * 2)) * .6 * e.mv, 0);
  for (const [x, z, d] of [[-3.4, 6, 1], [3.4, 6, -1], [-3.4, -6, -1], [3.4, -6, 1]]) {
    push(); translate(x, -7, z); rotateX(sw * d); fill(...c); translate(0, 3.2, 0); ellipsoid(1.9, 4, 2, 6, 5); translate(0, 3.6, .6); fill(...c2); ellipsoid(2.1, 1.3, 2.6, 6, 4); pop();
  }
  push(); translate(0, -10.5, 0); fill(...c); ellipsoid(5.4, 5.2, L, 10, 8); translate(0, 2.6, 2); fill(...c2); ellipsoid(4, 3, L * .6, 8, 6); pop();
  fill(...dk);
  if (e.pat === 1) for (let k = -1; k <= 1; k++) { push(); translate(0, -15.5, k * 3.8); ellipsoid(3, .7, 1, 6, 4); pop(); }
  if (e.pat === 2) for (const [x, y, z] of [[5.2, -12, 2], [-5.2, -10, -3], [5, -9, -4]]) { push(); translate(x, y, z); ellipsoid(.8, 2.4, 2.4, 5, 4); pop(); }
  push(); translate(0, -15, L + .5); rotateX(sin(t * .8 + e.x) * .06); fill(...c); ellipsoid(4.8, 4.4, 4.6, 10, 8);
  if (dog) {
    push(); translate(0, 1.3, 4.2); fill(...c2); ellipsoid(2.5, 2.1, 3.6, 8, 6); translate(0, -.8, 3.4); fill(20); sphere(1.2, 6, 5);
    if (sin(t * 3 + e.x) > 0) { translate(0, 3.2, -1.6); fill(240, 110, 130); ellipsoid(1, .35, 1.6, 6, 4); } pop();
  } else {
    for (const d of [-1, 1]) { push(); translate(d * 2.9, 1.2, 1.8); fill(...c2); sphere(2.3, 6, 5); pop(); }
    push(); translate(0, 1.3, 4); fill(...c2); ellipsoid(2, 1.5, 1.6, 6, 5); translate(0, -.8, 1.3); fill(255, 150, 170); sphere(.8, 5, 4); pop();
    fill(235); for (const d of [-1, 1]) for (const k of [-1, 1]) { push(); translate(d * 3.2, 1.6 + k * .6, 3.4); rotateY(d * 1.0); translate(0, 0, 2.4); box(.15, .15, 5); pop(); }
  }
  for (const d of [-1, 1]) {
    push(); translate(d * 2.3, -.6, 3.8);
    if (dog) { fill(40, 25, 15); sphere(1.05, 6, 5); translate(.3, -.4, .8); fill(255); sphere(.35, 4, 4); }
    else { fill(215, 200, 60); ellipsoid(1.2, 1.5, .6, 6, 5); translate(0, 0, .4); fill(15); ellipsoid(.35, 1.3, .3, 4, 4); }
    pop();
    push();
    if (dog) { translate(d * 3.9, -2.3, -.6); rotateZ(-d * .6); fill(...dk); translate(0, 2.6, 0); ellipsoid(1.3, 3.4, 2, 6, 5); }
    else { translate(d * 2.9, -3.9, 0); rotateZ(d * .3); fill(...c); ellipsoid(1.9, 3.2, .9, 6, 5); translate(0, .4, .6); fill(255, 170, 185); ellipsoid(1.1, 2.2, .4, 5, 4); }
    pop();
  }
  pop();
  if (e.col) { push(); translate(0, -13.2, L - .5); fill(...e.col); torus(3.5, .6, 10, 6); pop(); }
  if (dog) {
    push(); translate(0, -13, -L + .2); rotateX(-.7); rotateY(sin(t * 9 + e.x) * .7); fill(...c);
    for (let k = 0; k < 3; k++) { translate(0, 0, -2.6); ellipsoid(1.6 - k * .15, 1.6, 3, 6, 4); }
    fill(...c2); translate(0, 0, -2.4); ellipsoid(1.5, 1.5, 2.4, 6, 4); pop();
  } else {
    push(); translate(0, -12, -L + .5); fill(...c);
    for (let k = 0; k < 6; k++) { rotateX(-.28 - sin(t * 3 + k) * .04); translate(0, 0, -2.3); ellipsoid(1.3, 1.3, 2.5, 6, 4); } pop();
  }
  pop();
}
function car(v, k) {
  push(); translate(0, -9, 0); fill(...v.c); box(54, 12, 28); translate(-3, -11, 0); fill(150, 200, 240); box(28, 11, 24); pop();
  fill(25); for (const x of [-16, 16]) for (const z of [-14, 14]) { push(); translate(x, -6, z); rotateX(HALF_PI); cylinder(6, 4, 10, 1); pop(); }
  for (const z of [-9, 9]) { push(); translate(27.5, -10, z); if (k > .3) { emissiveMaterial(255, 250, 170); fill(255, 250, 170); } else fill(255, 250, 200); box(2, 4, 6); pop(); }
}
function moto(v) {
  fill(25); for (const x of [-12, 12]) { push(); translate(x, -6, 0); rotateX(HALF_PI); cylinder(6, 3, 10, 1); pop(); }
  push(); translate(0, -12, 0); fill(...v.c); box(30, 7, 7); pop();
  push(); translate(-2, -22, 0); fill(60, 90, 200); box(8, 13, 9); translate(0, -11, 0); fill(240, 200, 170); sphere(5, 8, 6); pop();
  push(); translate(15, -14, 0); fill(255, 250, 200); sphere(3, 6, 6); pop();
}

// ---- 太空場景(開頭/結局/選單)----
function rock(x, y, z, sc) { // 貓頭形小行星
  push(); translate(x, y, z); rotateY(millis() / 3000); scale(sc); fill(150, 140, 135); ellipsoid(16, 14, 14, 8, 6);
  for (const d of [-1, 1]) { push(); translate(d * 9, -13, 0); rotateZ(d * .4); ellipsoid(5, 8, 3, 6, 4); pop(); } pop();
}
function meowPlanet(x, y, z, sc, full) { // 貓星球:貓耳、尾巴、樹、雲
  push(); translate(x, y, z); scale(sc);
  push(); texture(planetTex); sphere(150, 32, 24); pop();
  for (const d of [-1, 1]) { push(); translate(d * 92, -122, 0); rotateZ(d * .5); fill(150, 205, 80); ellipsoid(48, 66, 30, 12, 8); translate(0, 6, 22); fill(250, 175, 185); ellipsoid(30, 48, 10, 10, 8); pop(); }
  if (full) {
    push(); translate(135, -20, -10); rotateZ(-.1); fill(150, 205, 80);
    for (let k = 0; k < 11; k++) { translate(20, 0, 0); rotateZ(-.27); ellipsoid(22 - k * .9, 15 - k * .6, 15 - k * .6, 10, 8); } pop();
    const sp = (lat, lon, r) => [r * cos(lat) * sin(lon), -r * sin(lat), r * cos(lat) * cos(lon)];
    for (const [la_, lo] of [[.9, -.2], [.75, .35], [.2, .8], [-.3, -.6], [.5, .75], [-.55, .3]]) { push(); translate(...sp(la_, lo, 152)); fill(110, 80, 50); sphere(3, 5, 4); translate(0, -9, 0); fill(60, 140, 60); sphere(11, 8, 6); pop(); }
    for (const [la_, lo] of [[.3, -.9], [0, 1.0], [-.6, .1], [-.3, .7], [.62, -.6]]) { push(); translate(...sp(la_, lo, 156)); fill(255); ellipsoid(24, 12, 16, 8, 6); translate(15, -6, 4); ellipsoid(16, 10, 12, 8, 6); translate(-30, 2, 2); ellipsoid(15, 9, 11, 8, 6); pop(); }
  }
  pop();
}
function meowPlanetFront(x, y, z, sc) { // 無光照部分:臉、肉球、光環
  push(); translate(x, y, z); scale(sc);
  push(); translate(0, -25, 148); texture(faceTex); plane(220, 165); pop();
  push(); translate(50, 62, 141); texture(pawTex); plane(60, 60); pop();
  push(); rotateX(1.2); rotateZ(-.25);
  for (const [r, tb, al] of [[215, 9, 120], [240, 6, 90], [262, 10, 70], [282, 4, 60]]) { push(); fill(255, 225, 150, al); scale(1, 1, .12); torus(r, tb, 48, 8); pop(); }
  pop(); pop();
}
function ease(x) { x = constrain(x, 0, 1); return x * x * (3 - 2 * x); }
function space(mode, t) {
  background(4, 6, 20);
  perspective(PI / 3, width / height, 10, 8000);
  const cz = mode === 'intro' ? lerp(700, 450, constrain(t / 6, 0, 1)) : 600;
  camera(0, 0, cz, 0, 0, 0, 0, 1, 0);
  stroke(255); strokeWeight(2); for (const q of stars) point(q[0], q[1], q[2]); noStroke();
  ambientLight(90); directionalLight(255, 250, 235, -.5, .3, -1);
  const E = mode === 'intro' ? [190, -10, -250, 170] : mode === 'outro' ? [-260, 40, -300, 110] : [170, 0, -150, 190];
  push(); translate(E[0], E[1], E[2]); rotateY(millis() / 7000); texture(earthTex); sphere(E[3], 32, 24); pop();
  if (mode === 'intro') {
    meowPlanet(-520, 150, -450, .3, false);
    let p, sc = 1;
    if (t < 6) { const k = ease(t / 6); p = [lerp(-420, -80, k), lerp(120, 30, k), lerp(0, -100, k)]; }
    else { const k = ease((t - 6) / 3); p = [lerp(-80, 190, k), lerp(30, -10, k), lerp(-100, -250, k)]; sc = 1 - .9 * k; }
    push(); translate(...p); rotateX(-.4); rotateZ(-.15); scale(sc * 1.3); drawShip(true); pop();
  }
  let showFace = false;
  if (mode === 'outro') {
    showFace = true;
    meowPlanet(270, -20, -450, 1, true);
    rock(-60, 170, -250, 1.5); rock(80, -190, -200, 1.2); rock(480, 180, -320, 1.6);
    const k = ease(t / 9);
    if (k < .97) { push(); translate(lerp(-130, 270, k), lerp(60, -20, k), lerp(-150, -430, k)); rotateX(-.4); rotateZ(-.15); scale(lerp(1.3, .2, k)); drawShip(true); pop(); }
  }
  noLights();
  if (showFace) meowPlanetFront(270, -20, -450, 1);
}

// ---- 結局報告 ----
function showReport(bad) {
  const total = totalScore(), mx = i => round(QS[i].length * 100 / QS.flat().length);
  const cm = bad ? `知識分數只有 ${total} 分(要 ${PASS_SCORE} 分以上才能修好飛船)。引擎冒出黑煙後就熄火了……貓星人再也無法回到喵喵星球,只好留在地球當一隻街貓。下次記得多觀察地球喔!`
    : total >= 90 ? '傑出的地球觀察家!你比地球人還了解地球!' : total >= 80 ? '優秀的研究員,地球生活難不倒你!' : '合格的地球居民,飛船順利修好,喵喵星的大家都以你為榮!';
  $('report').innerHTML = `<div class="card report"><h2>${bad ? '💥 地球研究報告(壞結局)' : '🌍 地球研究報告'}</h2><div>研究員:貓星人(喵喵星球)</div><table>` +
    AREAS.map((a, i) => `<tr><td>${a.n}</td><td>${round(res[i])} / ${mx(i)}</td></tr>`).join('') + (driveRes ? `<tr><td>駕訓班(選修)</td><td>${driveRes.score} / 100</td></tr>` : '') + `<tr><td>成就</td><td>${achDone.filter(Boolean).length} / 3</td></tr>` +
    `</table><div class="total">總分 ${total} / 100</div><div>${cm}</div><button id="bAgain">重新開始</button></div>`;
  show('report', 1); $('bAgain').onclick = () => location.reload();
}
