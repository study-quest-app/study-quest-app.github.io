/* ===== データ定義：キャラ・属性・ガチャ確率・冒険エリア ===== */
window.G = window.G || {};

G.ELEMENTS = {
  fire:  { name: '火', icon: '🔥', color: '#ff6b4a', dark: '#8a2414' },
  water: { name: '水', icon: '💧', color: '#4aa8ff', dark: '#173f7a' },
  wood:  { name: '木', icon: '🌿', color: '#4cd27a', dark: '#17603a' },
  light: { name: '光', icon: '✨', color: '#ffd34a', dark: '#806010' },
  dark:  { name: '闇', icon: '🌙', color: '#a47bff', dark: '#3a2275' },
};
// 攻撃側 → 有利な相手
G.ADVANTAGE = { fire: ['wood'], wood: ['water'], water: ['fire'], light: ['dark'], dark: ['light'] };
G.affinity = (atkEl, defEl) => {
  if ((G.ADVANTAGE[atkEl] || []).includes(defEl)) return 1.5;
  if ((G.ADVANTAGE[defEl] || []).includes(atkEl) && atkEl !== 'light' && atkEl !== 'dark') return 0.75;
  return 1;
};

G.RARITY = {
  N:   { name: 'N',   color: '#9aa4b2', stars: 1, mult: 1.0, rate: 60 },
  R:   { name: 'R',   color: '#4aa8ff', stars: 2, mult: 1.3, rate: 28 },
  SR:  { name: 'SR',  color: '#c06bff', stars: 3, mult: 1.7, rate: 9 },
  SSR: { name: 'SSR', color: '#ffc83d', stars: 4, mult: 2.2, rate: 3 },
};
G.RARITY_ORDER = ['N', 'R', 'SR', 'SSR'];

// [id, 名前, レア度, 属性, [進化前, 進化1, 進化2], 限定?]
const RAW_CHARS = [
  ['n01', 'ちびトカゲ', 'N', 'fire', ['🦎', '🐊', '🐉']],
  ['n02', 'ぷるガエル', 'N', 'water', ['🐸', '🐢', '🐲']],
  ['n03', 'どんぐりス', 'N', 'wood', ['🐿️', '🦔', '🐻']],
  ['n04', 'ひよこっち', 'N', 'light', ['🐣', '🐥', '🦅']],
  ['n05', 'こうもりん', 'N', 'dark', ['🦇', '🦉', '🐺']],
  ['n06', 'もこひつじ', 'N', 'light', ['🐑', '🐏', '🦄']],
  ['n07', 'ころころ虫', 'N', 'wood', ['🐛', '🐞', '🦋']],
  ['n08', 'さかなっこ', 'N', 'water', ['🐟', '🐠', '🐬']],
  ['n09', 'ねずみ丸', 'N', 'dark', ['🐭', '🐀', '🦊']],
  ['n10', 'はたらきアリ', 'N', 'wood', ['🐜', '🦗', '🐝']],
  ['n11', 'はさみガニ', 'N', 'water', ['🦀', '🦐', '🐙']],
  ['n12', 'ひだるまネコ', 'N', 'fire', ['🐱', '🐈', '🐯']],
  ['n13', 'うりぼう', 'N', 'wood', ['🐗', '🐖', '🐃']],
  ['n14', 'ほのおウサギ', 'N', 'fire', ['🐰', '🐇', '🦊']],
  ['r01', 'ペンギン騎士', 'R', 'water', ['🐧', '🐦', '🐋']],
  ['r02', 'もりのクマ', 'R', 'wood', ['🐨', '🐻', '🐼']],
  ['r03', 'よるのフクロウ', 'R', 'dark', ['🦉', '🦇', '🐉']],
  ['r04', 'マグマガメ', 'R', 'fire', ['🐢', '🦕', '🦖']],
  ['r05', 'にじいろチョウ', 'R', 'light', ['🐛', '🦋', '🧚']],
  ['r06', 'オオカミ忍者', 'R', 'dark', ['🐕', '🐺', '👺']],
  ['r07', 'たこ博士', 'R', 'water', ['🐙', '🦑', '🐳']],
  ['r08', 'サボテン戦士', 'R', 'wood', ['🌱', '🌵', '🌳']],
  ['r09', 'ほむらドリ', 'R', 'fire', ['🐤', '🐓', '🦅']],
  ['r10', 'ゆうれいくん', 'R', 'dark', ['👻', '🎃', '💀']],
  ['r11', 'ロボまる', 'R', 'light', ['🔩', '🤖', '👾']],
  ['r12', 'しんじゅ姫', 'R', 'water', ['🐚', '🐡', '🧜']],
  ['s01', 'えんじゃドラゴン', 'SR', 'fire', ['🥚', '🐲', '🐉']],
  ['s02', 'こおりのユニコーン', 'SR', 'water', ['🐴', '🐎', '🦄']],
  ['s03', 'せかいじゅの精', 'SR', 'wood', ['🌱', '🌳', '🧝']],
  ['s04', 'ひかりの天使', 'SR', 'light', ['🐥', '😇', '👼']],
  ['s05', 'やみの魔術師', 'SR', 'dark', ['🐾', '🧙', '🧛']],
  ['s06', 'サンダー獅子', 'SR', 'light', ['🐱', '🐯', '🦁']],
  ['s07', 'うみへびリヴァ', 'SR', 'water', ['🐍', '🦈', '🐋']],
  ['s08', 'マグマゴーレム', 'SR', 'fire', ['🌑', '🗿', '🌋']],
  ['s09', 'よるのクイーン', 'SR', 'dark', ['🌑', '🌙', '👸']],
  ['x01', '太陽神ソル', 'SSR', 'fire', ['☀️', '🌞', '👑']],
  ['x02', '海の王ネプト', 'SSR', 'water', ['🌊', '🔱', '🐳']],
  ['x03', '森の王シルバ', 'SSR', 'wood', ['🍀', '🌲', '🦌']],
  ['x04', '星の女神ステラ', 'SSR', 'light', ['⭐', '🌟', '💫']],
  ['x05', '闇の帝王ノクス', 'SSR', 'dark', ['🌘', '🦇', '😈']],
  ['l01', '勇者見習いリオ', 'SSR', 'light', ['🗡️', '⚔️', '🛡️'], true],
  ['l02', '大地の守り神', 'SSR', 'wood', ['🌾', '🗻', '🏔️'], true],
  ['l03', '元魔王ちゃん', 'SSR', 'dark', ['😈', '👿', '👹'], true],
];

G.CHARS = {};
G.CHAR_LIST = RAW_CHARS.map(([id, name, rarity, el, stages, limited]) => {
  const c = { id, name, rarity, el, stages, limited: !!limited };
  G.CHARS[id] = c;
  return c;
});

G.EVOLVE_LV = [10, 25];
G.stageOf = (lv) => (lv >= G.EVOLVE_LV[1] ? 2 : lv >= G.EVOLVE_LV[0] ? 1 : 0);
G.STAGE_NAMES = ['', '進化', '最終進化'];

/* キャラの絵：属性カラーの円 + 絵文字 + レア度の枠 */
G.portrait = (id, lv = 1, opts = {}) => {
  const c = G.CHARS[id];
  const st = G.stageOf(lv);
  const e = G.ELEMENTS[c.el];
  const r = G.RARITY[c.rarity];
  const uid = 'p' + Math.random().toString(36).slice(2, 8);
  const ring = c.rarity === 'SSR'
    ? `<circle cx="50" cy="50" r="46" fill="none" stroke="url(#${uid}g)" stroke-width="5"/>`
    : `<circle cx="50" cy="50" r="46" fill="none" stroke="${r.color}" stroke-width="${c.rarity === 'N' ? 3 : 4}"/>`;
  const aura = st > 0
    ? `<circle cx="50" cy="50" r="${40 + st * 2}" fill="none" stroke="${e.color}" stroke-opacity=".5" stroke-width="2" stroke-dasharray="4 5"/>`
    : '';
  return `<svg class="portrait ${opts.silhouette ? 'silhouette' : ''}" viewBox="0 0 100 100" aria-label="${c.name}">
    <defs>
      <radialGradient id="${uid}" cx="50%" cy="40%" r="60%">
        <stop offset="0%" stop-color="${e.color}" stop-opacity=".95"/>
        <stop offset="100%" stop-color="${e.dark}"/>
      </radialGradient>
      <linearGradient id="${uid}g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fff3a0"/><stop offset="50%" stop-color="#ffb300"/><stop offset="100%" stop-color="#ff6ad5"/>
      </linearGradient>
    </defs>
    <circle cx="50" cy="50" r="44" fill="url(#${uid})"/>
    ${aura}${ring}
    <text x="50" y="55" text-anchor="middle" dominant-baseline="middle" font-size="${42 + st * 6}">${c.stages[st]}</text>
  </svg>`;
};

/* ===== ガチャ ===== */
G.GACHA_COST = 100;
G.GACHA_COST_10 = 900;
G.PITY = 50;

/* ===== 科目とステータス ===== */
G.STATS = {
  atk: { name: '攻撃力', icon: '⚔️' },
  mag: { name: '魔力', icon: '🔮' },
  def: { name: '防御力', icon: '🛡️' },
  spd: { name: '素早さ', icon: '💨' },
  hp:  { name: 'HP', icon: '❤️' },
};
G.DEFAULT_SUBJECTS = [
  { id: 'math', name: '数学', stat: 'atk', color: '#ff6b6b' },
  { id: 'eng',  name: '英語', stat: 'mag', color: '#a47bff' },
  { id: 'jpn',  name: '国語', stat: 'def', color: '#4cd27a' },
  { id: 'sci',  name: '理科', stat: 'spd', color: '#4aa8ff' },
  { id: 'soc',  name: '社会', stat: 'hp',  color: '#ffb84a' },
];
G.SUBJECT_COLORS = ['#ff6b6b', '#a47bff', '#4cd27a', '#4aa8ff', '#ffb84a', '#ff7ad9', '#3fd6c8', '#c4d34a'];

/* ===== 冒険 ===== */
G.AREAS = [
  { name: 'はじまりの草原', icon: '🌾', bg: ['#2f7a3a', '#9bd46a'],
    enemies: [['🐛', 'くさむしり虫', 'wood'], ['🐝', 'はちブーン', 'wood'], ['🐀', 'のねずみ', 'dark']],
    boss: ['🐗', '大イノシシ王', 'wood'] },
  { name: 'まよいの森', icon: '🌲', bg: ['#173f2a', '#4c8a4a'],
    enemies: [['🍄', 'おばけキノコ', 'wood'], ['🕷️', 'もりグモ', 'dark'], ['🐺', 'はぐれオオカミ', 'dark']],
    boss: ['🌳', 'トレント老', 'wood'] },
  { name: 'きらめく洞窟', icon: '💎', bg: ['#1d2550', '#4a5aa8'],
    enemies: [['🦇', 'どうくつコウモリ', 'dark'], ['💎', 'クリスタルン', 'light'], ['🦂', 'いわサソリ', 'water']],
    boss: ['🐲', 'どうくつ竜', 'water'] },
  { name: 'ほのおの火山', icon: '🌋', bg: ['#5a1410', '#d8562a'],
    enemies: [['🔥', 'ほのおの精', 'fire'], ['🦎', 'サラマンダー', 'fire'], ['☄️', 'ようがん岩', 'fire']],
    boss: ['🌋', 'ボルケーノ', 'fire'] },
  { name: '魔王城', icon: '🏰', bg: ['#1a0d2e', '#5a2a7a'],
    enemies: [['👻', 'ゴースト兵', 'dark'], ['💀', 'ほねナイト', 'dark'], ['🧛', 'ヴァンパイア', 'dark']],
    boss: ['😈', '魔王ゼロ', 'dark'] },
];
G.STAGES_PER_AREA = 6; // 5ステージ + ボス
G.LIMITED_DROPS = { 1: 'l01', 3: 'l02', 4: 'l03' }; // エリア番号 → ボスがまれに落とす限定キャラ

G.WEAPONS = [
  { name: '木の剣', atk: 5 }, { name: '鉄の剣', atk: 12 }, { name: 'はがねの剣', atk: 22 },
  { name: '炎の剣', atk: 35 }, { name: '勇者の剣', atk: 55 },
];
G.ARMORS = [
  { name: '布の服', def: 4 }, { name: '革のよろい', def: 10 }, { name: '鉄のよろい', def: 18 },
  { name: '炎のよろい', def: 28 }, { name: '光のよろい', def: 45 },
];

/* ===== デイリーミッション ===== */
G.MISSIONS = [
  { id: 'study30', text: '30分勉強する', goal: 30, kind: 'minutes', reward: 150 },
  { id: 'study60', text: '60分勉強する', goal: 60, kind: 'minutes', reward: 250 },
  { id: 'pomo2', text: 'ポモドーロを2回完了', goal: 2, kind: 'pomo', reward: 200 },
  { id: 'subj2', text: '2科目を勉強する', goal: 2, kind: 'subjects', reward: 150 },
  { id: 'gacha1', text: 'ガチャを1回引く', goal: 1, kind: 'gacha', reward: 100 },
  { id: 'win1', text: '冒険で1回勝つ', goal: 1, kind: 'win', reward: 150 },
];

/* ===== 称号（プレイヤーレベル） ===== */
G.TITLES = [
  [1, '勉強はじめました'], [3, 'かけだし冒険者'], [6, '見習い剣士'], [10, '努力の剣士'], [15, '集中の魔法使い'],
  [20, '知恵の騎士'], [25, '不屈の勇者'], [30, '学びの賢者'], [40, '叡智の大魔導士'], [50, '伝説の大賢者'], [70, '知の神'],
];
G.titleOf = (lv) => G.TITLES.filter(([l]) => lv >= l).pop()[1];

/* ===== 宝箱 ===== */
G.CHESTS = [
  { id: 'bronze', name: '銅の宝箱', color: '#d08a4a', rate: 60 },
  { id: 'silver', name: '銀の宝箱', color: '#cfd8e8', rate: 30 },
  { id: 'gold', name: '金の宝箱', color: '#ffc83d', rate: 9 },
  { id: 'rainbow', name: '虹の宝箱', color: '#ff6ad5', rate: 1 },
];

/* ===== ログインボーナス（7日で1周） ===== */
G.LOGIN_REWARDS = [
  { coins: 50 }, { coins: 100 }, { coins: 150 }, { tickets: 1 }, { coins: 200 }, { coins: 300 }, { tickets: 3 },
];

/* ===== ショップ ===== */
G.SHOP = [
  { id: 'shield', name: 'ストリークシールド', icon: '🛡️', price: 300, desc: '勉強できなかった日があっても、連続記録を1日ぶん守ってくれる（最大3個）' },
  { id: 'potion', name: 'EXPポーション', icon: '🧪', price: 200, desc: 'パートナーに +300 EXP' },
  { id: 'bigpotion', name: '特大EXPポーション', icon: '⚗️', price: 800, desc: 'パートナーに +1500 EXP' },
  { id: 'shard', name: 'パートナーのかけら', icon: '💎', price: 500, desc: 'パートナーのかけら +1（限界突破に使える）' },
];

/* ===== 実績 ===== */
const hours = (s) => s.sessions.reduce((a, x) => a + x.m, 0) / 60;
const maxLvChar = (s) => Math.max(0, ...Object.values(s.chars).map((c) => c.lv));
G.ACHIEVEMENTS = [
  { id: 'first', icon: '🌱', name: 'はじめの一歩', desc: '初めて勉強を記録する', test: (s) => s.sessions.length >= 1, rw: { coins: 100 } },
  { id: 'h1', icon: '⏳', name: '1時間の壁', desc: '累計1時間勉強する', test: (s) => hours(s) >= 1, rw: { coins: 150 } },
  { id: 'h10', icon: '📚', name: '10時間の努力', desc: '累計10時間勉強する', test: (s) => hours(s) >= 10, rw: { tickets: 2 } },
  { id: 'h50', icon: '🏅', name: '50時間の修行', desc: '累計50時間勉強する', test: (s) => hours(s) >= 50, rw: { tickets: 5 } },
  { id: 'h100', icon: '👑', name: '100時間の伝説', desc: '累計100時間勉強する', test: (s) => hours(s) >= 100, rw: { tickets: 10 } },
  { id: 'day2h', icon: '🔥', name: '本気の日', desc: '1日に2時間勉強する', test: (s) => s.daily && s.daily.minutes >= 120, rw: { coins: 300 } },
  { id: 'day4h', icon: '🌋', name: '超集中の日', desc: '1日に4時間勉強する', test: (s) => s.daily && s.daily.minutes >= 240, rw: { tickets: 2 } },
  { id: 'pomo10', icon: '🍅', name: 'ポモドーロ職人', desc: 'ポモドーロを10回完走', test: (s) => s.stats.pomos >= 10, rw: { coins: 300 } },
  { id: 'pomo50', icon: '🍅', name: 'ポモドーロ名人', desc: 'ポモドーロを50回完走', test: (s) => s.stats.pomos >= 50, rw: { tickets: 3 } },
  { id: 'combo3', icon: '⛓️', name: '3コンボ', desc: '1日にポモドーロを3回完走', test: (s) => s.daily && s.daily.pomos >= 3, rw: { coins: 200 } },
  { id: 'st3', icon: '📅', name: '3日坊主こえ', desc: '3日連続で勉強', test: (s) => s.streak.best >= 3, rw: { coins: 200 } },
  { id: 'st7', icon: '🗓️', name: '1週間つづいた', desc: '7日連続で勉強', test: (s) => s.streak.best >= 7, rw: { tickets: 3 } },
  { id: 'st30', icon: '🏆', name: '習慣マスター', desc: '30日連続で勉強', test: (s) => s.streak.best >= 30, rw: { tickets: 10 } },
  { id: 'goal7', icon: '🎯', name: '目標の達人', desc: '1日の目標を7回達成', test: (s) => s.stats.goalDays >= 7, rw: { tickets: 2 } },
  { id: 'allsub', icon: '🌈', name: 'オールラウンダー', desc: '5科目をそれぞれ1時間以上', test: (s) => s.subjects.filter((x) => (s.subjectMinutes[x.id] || 0) >= 60).length >= 5, rw: { tickets: 3 } },
  { id: 'morning', icon: '🌅', name: '朝活', desc: '朝5〜8時に勉強を記録', test: (s) => s.stats.morning > 0, rw: { coins: 200 } },
  { id: 'night', icon: '🦉', name: '夜の集中', desc: '夜22時以降に勉強を記録', test: (s) => s.stats.night > 0, rw: { coins: 200 } },
  { id: 'fever', icon: '🎉', name: 'フィーバー！', desc: 'フィーバータイムに勉強を記録', test: (s) => s.stats.fever > 0, rw: { coins: 200 } },
  { id: 'c10', icon: '🐾', name: 'なかまが10体', desc: '仲間を10体集める', test: (s) => Object.keys(s.chars).length >= 10, rw: { coins: 300 } },
  { id: 'c25', icon: '🎪', name: 'にぎやかパーティ', desc: '仲間を25体集める', test: (s) => Object.keys(s.chars).length >= 25, rw: { tickets: 3 } },
  { id: 'call', icon: '📖', name: '図鑑コンプリート', desc: '全キャラを集める', test: (s) => Object.keys(s.chars).length >= G.CHAR_LIST.length, rw: { tickets: 20 } },
  { id: 'ssr', icon: '🌟', name: 'SSRゲット！', desc: 'SSRの仲間を手に入れる', test: (s) => Object.keys(s.chars).some((id) => G.CHARS[id].rarity === 'SSR'), rw: { coins: 300 } },
  { id: 'evo1', icon: '✨', name: 'はじめての進化', desc: '仲間をLv10まで育てる', test: (s) => maxLvChar(s) >= 10, rw: { coins: 300 } },
  { id: 'evo2', icon: '💫', name: '最終進化', desc: '仲間をLv25まで育てる', test: (s) => maxLvChar(s) >= 25, rw: { tickets: 3 } },
  { id: 'lb', icon: '◆', name: '限界突破', desc: '仲間を限界突破する', test: (s) => Object.values(s.chars).some((c) => c.lb > 0), rw: { coins: 200 } },
  { id: 'win1', icon: '⚔️', name: '初勝利', desc: '冒険で1回勝つ', test: (s) => s.stats.wins >= 1, rw: { coins: 100 } },
  { id: 'boss1', icon: '🐗', name: 'ボスたおし', desc: '最初のボスを倒す', test: (s) => !!s.adv.cleared['0-5'], rw: { tickets: 2 } },
  { id: 'boss3', icon: '🐲', name: '洞窟の覇者', desc: '3つ目のエリアのボスを倒す', test: (s) => !!s.adv.cleared['2-5'], rw: { tickets: 3 } },
  { id: 'clear', icon: '🏰', name: '魔王討伐', desc: '魔王をたおす', test: (s) => !!s.adv.cleared['4-5'], rw: { tickets: 10 } },
  { id: 'rainbow', icon: '🌈', name: '虹の宝箱', desc: '虹の宝箱を開ける', test: (s) => s.stats.rainbow > 0, rw: { coins: 500 } },
  { id: 'title', icon: '🎖️', name: '努力の剣士', desc: 'プレイヤーLv10になる', test: (s) => s.player.lv >= 10, rw: { tickets: 2 } },
];

/* ===== パートナーのセリフ ===== */
G.LINES = {
  morning: ['おはよう！朝の勉強は頭に入りやすいよ', '朝からえらい！今日もいっしょにがんばろう'],
  day: ['こんにちは！ちょっとだけやってみる？', '5分だけでもいいから、始めてみよう！'],
  evening: ['おかえり！今日もいっしょに冒険しよう', '夕方の勉強タイム、はじめよっか'],
  night: ['夜おそくまでがんばるね…ムリはしないでね', '寝る前の復習は記憶に残りやすいらしいよ'],
  notYet: ['今日はまだ勉強してないよ…5分だけやってみない？', 'チケットがないと冒険に行けないよ〜！', '{streak}日連続が途切れちゃう！今日も少しだけやろう'],
  done: ['今日もえらい！もう少しやる？', 'きみが勉強すると、ぼくも強くなれるんだ', 'その調子！ガチャのコインもたまってきたね'],
  goal: ['今日の目標たっせい！えらすぎる！', '目標クリア！ここからはボーナスタイムだね'],
  run: ['いい集中だね！', 'その調子、その調子！', 'ぼくも隣でがんばってるよ', 'スマホは見ないでね、ぼくが見張ってる！', '1分ごとにコインが増えてるよ', 'わからない所は印をつけて先に進もう', '水分補給もわすれずにね'],
  fever: ['いまフィーバータイム！コイン1.5倍だよ！'],
  tap: ['なになに？', 'くすぐったいよ〜', 'いっしょにがんばろうね！', '進化したらもっと強くなるよ', 'えへへ'],
};
