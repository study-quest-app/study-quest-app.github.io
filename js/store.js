/* ===== 保存・読み込み・日付処理 ===== */
G.KEY = 'studyQuestSave_v1';
G.debug = new URLSearchParams(location.search).has('debug');
G.TIME_SPEED = G.debug ? 60 : 1;

G.dayOffset = () => { if (!G.debug) return 0; try { return +(localStorage.getItem('sq_dayOffset') || 0); } catch (e) { return 0; } };
G.now = () => Date.now() + G.dayOffset() * 864e5;
G.dateKey = (t = G.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
G.keyToDate = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
G.daysBetween = (a, b) => Math.round((G.keyToDate(b) - G.keyToDate(a)) / 864e5);
G.weekKey = (t = G.now()) => { const d = new Date(t); const dow = (d.getDay() + 6) % 7; return G.dateKey(t - dow * 864e5); };

G.defaultState = () => ({
  v: 1,
  coins: 300,
  gachaTickets: 0,
  advTickets: 1,
  ticketCarry: 0,
  pity: 0,
  totalPulls: 0,
  chars: {},
  partner: null,
  party: [],
  player: { lv: 1, exp: 0 },
  subjects: G.DEFAULT_SUBJECTS.map((s) => ({ ...s })),
  subjectMinutes: {},
  sessions: [],          // { d, s, m, n(メモ) }
  streak: { count: 0, last: null, best: 0 },
  shields: 0,
  daily: null,
  weekly: null,
  login: { count: 0 },
  adv: { area: 0, cleared: {} },
  equip: { weapon: -1, armor: -1 },
  run: null,
  brk: null,
  ach: {},
  intro: false,
  settings: { sound: true, sfxVol: 0.8, bgm: 'lofi', bgmVol: 0.5, dailyGoal: 60, weeklyGoal: 300, exam: null },
  stats: { battles: 0, wins: 0, pomos: 0, goalDays: 0, morning: 0, night: 0, fever: 0, rainbow: 0, chests: 0 },
});

G.load = (given) => {
  let s = given || null;
  if (!s) { try { s = JSON.parse(localStorage.getItem(G.KEY)); } catch (e) { s = null; } }
  const def = G.defaultState();
  if (s && s.v) {
    G.state = { ...def, ...s, settings: { ...def.settings, ...s.settings }, stats: { ...def.stats, ...s.stats } };
  } else G.state = def;
  G.rollDay();
  return G.state;
};

G.save = () => {
  G.state.savedAt = Date.now();
  try { localStorage.setItem(G.KEY, JSON.stringify(G.state)); } catch (e) { /* ブラウザ保存が使えない環境 */ }
  G.Cloud.queue();
};

G.isFresh = (s) => !s || ((!s.sessions || !s.sessions.length) && (!s.chars || !Object.keys(s.chars).length));

/* ===== クラウド保存（Claudeのページ用データベース。PCとスマホで同じデータを使える） ===== */
G.Cloud = {
  ref: null, ready: false, writing: false, pending: false, timer: null,
  status: 'local', // local | connecting | synced | saving | error
  onRemote: null,
  setStatus(st) { this.status = st; const el = document.getElementById('cloud-st'); if (el) el.textContent = this.label(); },
  label() {
    return { local: '📱 この端末だけに保存中', connecting: '☁️ クラウドに接続中…', synced: '☁️ クラウドに保存ずみ（PC・スマホ共通）', saving: '☁️ クラウドに保存中…', error: '⚠️ クラウド保存に失敗（この端末には保存ずみ）' }[this.status];
  },
  async init(onRemote) {
    this.onRemote = onRemote;
    if (!window.claude || typeof window.claude.use !== 'function') return;
    this.setStatus('connecting');
    try {
      const db = await window.claude.use('db');
      const user = await window.claude.use('user');
      if (!db || !user) return this.setStatus('local');
      const id = await user.id();
      if (!id) return this.setStatus('local');
      this.ref = db.doc('data/users/' + id + '/save');
      this.ref.onSnapshot((snap) => this.receive(snap), () => this.setStatus('error'));
    } catch (e) { this.setStatus('local'); }
  },
  receive(snap) {
    if (snap.metadata && snap.metadata.fromCache && !this.ready) return; // サーバーの答えを待つ
    const local = G.state;
    if (snap.exists) {
      const d = snap.data();
      let remote = null;
      try { remote = JSON.parse(d.json); } catch (e) { remote = null; }
      const newer = remote && (d.savedAt || 0) > (local.savedAt || 0);
      const useRemote = remote && !G.isFresh(remote) && (newer || G.isFresh(local));
      if (useRemote && (d.savedAt || 0) !== (local.savedAt || 0)) {
        try { localStorage.setItem(G.KEY, JSON.stringify(remote)); } catch (e) {}
        G.load(remote);
        if (this.onRemote) this.onRemote();
      }
    }
    const firstTime = !this.ready;
    this.ready = true;
    this.setStatus('synced');
    if (firstTime && (!snap.exists || (G.state.savedAt || 0) > ((snap.exists && snap.data().savedAt) || 0))) this.queue(0);
  },
  queue(delay = 1500) {
    if (!this.ref || !this.ready) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), delay);
  },
  async flush() {
    if (this.writing) { this.pending = true; return; }
    this.writing = true;
    this.setStatus('saving');
    try {
      await this.ref.set({ savedAt: G.state.savedAt || Date.now(), json: JSON.stringify(G.state) });
      this.setStatus('synced');
    } catch (e) { this.setStatus('error'); }
    this.writing = false;
    if (this.pending) { this.pending = false; this.flush(); }
  },
};

G.seeded = (key, salt = 7) => {
  let seed = [...key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, salt);
  return () => ((seed = (seed * 1103515245 + 12345) >>> 0) % 10000) / 10000;
};

G.pickMissions = (key) => {
  const rnd = G.seeded(key);
  const study = G.MISSIONS.filter((m) => m.kind === 'minutes');
  const pool = G.MISSIONS.filter((m) => m.kind !== 'minutes');
  const picks = [study[Math.floor(rnd() * study.length)]];
  while (picks.length < 3) picks.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return picks.map((m) => ({ id: m.id, progress: 0, claimed: false }));
};

/* 今日のフィーバータイム（16〜22時のどれか1時間） */
G.feverHour = (key = G.dateKey()) => 16 + Math.floor(G.seeded(key, 99)() * 7);
G.isFever = (t = G.now()) => new Date(t).getHours() === G.feverHour(G.dateKey(t));

G.rollDay = () => {
  const s = G.state;
  const today = G.dateKey();
  if (!s.daily || s.daily.date !== today) {
    s.daily = { date: today, firstDone: false, minutes: 0, pomos: 0, subjects: [], missions: G.pickMissions(today), allBonus: false, goalDone: false, loginClaimed: false };
  }
  const wk = G.weekKey();
  if (!s.weekly || s.weekly.week !== wk) s.weekly = { week: wk, claimed: false };
};

G.weekMinutes = () => {
  const wk = G.weekKey();
  return G.state.sessions.filter((x) => x.d >= wk).reduce((a, x) => a + x.m, 0);
};

/* ストリーク：昨日まで続いていれば継続。休んだ日はシールドで守れる */
G.currentStreak = () => {
  const st = G.state.streak;
  if (!st.last) return 0;
  const gap = G.daysBetween(st.last, G.dateKey());
  if (gap <= 1) return st.count;
  return gap - 1 <= G.state.shields ? st.count : 0;
};
G.streakMult = (count) => Math.min(2, 1 + Math.max(0, count - 1) * 0.1);

G.missionProgress = (kind, amount = 1) => {
  G.rollDay();
  const d = G.state.daily;
  d.missions.forEach((m) => {
    const def = G.MISSIONS.find((x) => x.id === m.id);
    if (def.kind !== kind || m.claimed) return;
    if (kind === 'subjects') m.progress = d.subjects.length;
    else if (kind === 'minutes') m.progress = d.minutes;
    else if (kind === 'pomo') m.progress = d.pomos;
    else m.progress += amount;
  });
};

G.exportText = () => JSON.stringify(G.state);

G.importSave = (text) => {
  const s = JSON.parse(text);
  if (!s || !s.v || !s.chars) throw new Error('バックアップのデータではありません');
  G.load(s);
  G.save();
};

G.resetAll = () => {
  try { localStorage.removeItem(G.KEY); } catch (e) {}
  G.state = G.defaultState();
  G.rollDay();
  G.save();
};
