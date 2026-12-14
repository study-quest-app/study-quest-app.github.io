/* ===== 成長・ごほうび・タイマー ===== */
G.Prog = {
  playerNeed: (lv) => 100 + lv * 40,
  charNeed: (lv) => 50 + lv * 30,
  charMaxLv: (lb) => 40 + lb * 5,
  LB_MAX: 4,
  lbCost: (lb) => lb + 1,

  addPlayerExp(exp) {
    const p = G.state.player;
    const from = p.lv;
    p.exp += exp;
    while (p.exp >= this.playerNeed(p.lv)) { p.exp -= this.playerNeed(p.lv); p.lv++; }
    const t0 = G.titleOf(from), t1 = G.titleOf(p.lv);
    return { from, to: p.lv, newTitle: t0 !== t1 ? t1 : null };
  },

  addCharExp(id, exp) {
    const c = G.state.chars[id];
    if (!c) return null;
    const from = c.lv;
    const max = this.charMaxLv(c.lb);
    c.exp += exp;
    while (c.lv < max && c.exp >= this.charNeed(c.lv)) { c.exp -= this.charNeed(c.lv); c.lv++; }
    if (c.lv >= max) c.exp = 0;
    return { id, from, to: c.lv, evolved: G.stageOf(c.lv) > G.stageOf(from), stage: G.stageOf(c.lv) };
  },

  statGain(stat, minutes) {
    const pts = Math.floor(minutes / 10);
    return stat === 'hp' ? pts * 8 : pts;
  },

  /* 勉強1回分の記録とごほうび */
  applySession(subjectId, minutes, pomoDone, startedAt) {
    const s = G.state;
    G.rollDay();
    const today = G.dateKey();
    const subj = s.subjects.find((x) => x.id === subjectId) || s.subjects[0];
    const res = { minutes, subject: subj, pomoDone };

    // ストリーク（シールドで守る）
    const st = s.streak;
    if (st.last !== today) {
      const gap = st.last ? G.daysBetween(st.last, today) : 99;
      if (gap === 1) st.count++;
      else if (gap > 1 && st.last && gap - 1 <= s.shields) { s.shields -= gap - 1; res.shieldUsed = gap - 1; st.count++; }
      else st.count = 1;
      st.last = today;
      st.best = Math.max(st.best, st.count);
    }
    res.streak = st.count;
    res.mult = G.streakMult(st.count);

    // コンボ・フィーバー・クリティカル
    res.combo = pomoDone ? Math.min(5, s.daily.pomos) : 0;
    res.comboMult = 1 + res.combo * 0.1;
    const nowT = G.now();
    res.fever = G.isFever(nowT) || (startedAt && G.isFever(startedAt + G.dayOffset() * 864e5));
    res.feverMult = res.fever ? 1.5 : 1;
    res.crit = Math.random() < 0.1;
    res.base = minutes * 10;
    res.daily = s.daily.firstDone ? 0 : 100;
    s.daily.firstDone = true;
    res.coins = Math.round(res.base * res.mult * res.comboMult * res.feverMult * (res.crit ? 2 : 1)) + res.daily;
    s.coins += res.coins;

    // 冒険チケット（25分で1枚）
    s.ticketCarry += minutes;
    res.advTickets = Math.floor(s.ticketCarry / 25);
    s.ticketCarry %= 25;
    s.advTickets += res.advTickets;

    // ステータス
    const before = s.subjectMinutes[subj.id] || 0;
    s.subjectMinutes[subj.id] = before + minutes;
    res.statGain = this.statGain(subj.stat, before + minutes) - this.statGain(subj.stat, before);
    res.stat = subj.stat;

    // EXP
    res.exp = minutes * 10;
    res.player = this.addPlayerExp(res.exp);
    if (s.partner) res.partner = this.addCharExp(s.partner, res.exp);
    res.partyExp = s.party.filter((id) => id !== s.partner).map((id) => this.addCharExp(id, Math.floor(res.exp / 2)));

    // 記録
    s.sessions.push({ d: today, s: subj.id, m: minutes });
    const goalBefore = s.daily.minutes;
    s.daily.minutes += minutes;
    if (pomoDone) { s.daily.pomos++; s.stats.pomos++; }
    if (!s.daily.subjects.includes(subj.id)) s.daily.subjects.push(subj.id);
    ['minutes', 'pomo', 'subjects'].forEach((k) => G.missionProgress(k));
    const hr = new Date(nowT).getHours();
    if (hr >= 5 && hr < 8) s.stats.morning++;
    if (hr >= 22 || hr < 3) s.stats.night++;
    if (res.fever) s.stats.fever++;

    // 宝箱（15分以上で1個、目標達成でもう1個）
    res.chests = [];
    if (minutes >= 15) res.chests.push(G.Meta.rollChest());
    const goal = s.settings.dailyGoal;
    if (!s.daily.goalDone && goalBefore < goal && s.daily.minutes >= goal) {
      s.daily.goalDone = true;
      s.stats.goalDays++;
      res.goalDone = true;
      s.coins += 200;
      res.chests.push(G.Meta.rollChest('silver'));
    }

    res.ach = G.Meta.checkAch();
    G.save();
    return res;
  },
};

G.Meta = {
  rollChest(min) {
    const order = G.CHESTS.map((c) => c.id);
    let x = Math.random() * 100, pick = 'bronze';
    for (const c of [...G.CHESTS].reverse()) { x -= c.rate; if (x < 0) { pick = c.id; break; } }
    if (min && order.indexOf(pick) < order.indexOf(min)) pick = min;
    const s = G.state;
    const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    const rw = { id: pick };
    if (pick === 'bronze') rw.coins = rnd(5, 15) * 10;
    if (pick === 'silver') { rw.coins = rnd(15, 30) * 10; if (Math.random() < 0.3) rw.tickets = 1; }
    if (pick === 'gold') { rw.coins = rnd(30, 50) * 10; rw.tickets = 1; if (s.partner) rw.shard = 1; }
    if (pick === 'rainbow') { rw.coins = 1000; rw.tickets = 3; if (s.partner) rw.shard = 2; s.stats.rainbow++; }
    s.coins += rw.coins || 0;
    s.gachaTickets += rw.tickets || 0;
    if (rw.shard && s.chars[s.partner]) s.chars[s.partner].shards += rw.shard;
    s.stats.chests++;
    return rw;
  },

  /* 新しく達成した実績を返し、ごほうびを渡す */
  checkAch() {
    const s = G.state;
    const got = [];
    G.ACHIEVEMENTS.forEach((a) => {
      if (s.ach[a.id]) return;
      let ok = false;
      try { ok = a.test(s); } catch (e) { ok = false; }
      if (!ok) return;
      s.ach[a.id] = G.dateKey();
      s.coins += a.rw.coins || 0;
      s.gachaTickets += a.rw.tickets || 0;
      got.push(a);
    });
    if (got.length) G.save();
    return got;
  },

  claimLogin() {
    const s = G.state;
    if (s.daily.loginClaimed) return null;
    const idx = s.login.count % 7;
    const rw = G.LOGIN_REWARDS[idx];
    s.coins += rw.coins || 0;
    s.gachaTickets += rw.tickets || 0;
    s.login.count++;
    s.daily.loginClaimed = true;
    G.save();
    return { idx, rw };
  },

  claimWeekly() {
    const s = G.state;
    if (s.weekly.claimed || G.weekMinutes() < s.settings.weeklyGoal) return false;
    s.weekly.claimed = true;
    s.gachaTickets += 3;
    s.coins += 300;
    G.save();
    return true;
  },

  buy(id) {
    const s = G.state;
    const item = G.SHOP.find((x) => x.id === id);
    if (!item || s.coins < item.price) return { error: 'コインが足りません' };
    if (id === 'shield' && s.shields >= 3) return { error: 'シールドは3個までです' };
    if (id !== 'shield' && !s.partner) return { error: '先にパートナーを手に入れよう' };
    s.coins -= item.price;
    let r = {};
    if (id === 'shield') s.shields++;
    if (id === 'potion') r = G.Prog.addCharExp(s.partner, 300);
    if (id === 'bigpotion') r = G.Prog.addCharExp(s.partner, 1500);
    if (id === 'shard') s.chars[s.partner].shards++;
    G.save();
    return { ok: true, lv: r };
  },
};

G.Timer = {
  MAX_MIN: 180,
  start(subjectId, mode) { G.state.run = { subject: subjectId, mode, start: Date.now() }; G.state.brk = null; G.save(); },
  elapsedMs() { const r = G.state.run; return r ? (Date.now() - r.start) * G.TIME_SPEED : 0; },
  elapsedMin() { return Math.min(this.MAX_MIN, Math.floor(this.elapsedMs() / 60000)); },
  isDone() {
    const r = G.state.run;
    if (!r) return false;
    return this.elapsedMs() >= (r.mode || this.MAX_MIN) * 60000;
  },
  finish() {
    const r = G.state.run;
    if (!r) return null;
    const done = this.isDone();
    const min = r.mode && done ? r.mode : this.elapsedMin();
    const pomoDone = !!r.mode && done;
    G.state.run = null;
    if (min < 1) { G.save(); return { tooShort: true }; }
    return G.Prog.applySession(r.subject, min, pomoDone, r.start);
  },
  cancel() { G.state.run = null; G.save(); },

  startBreak(min = 5) { G.state.brk = { start: Date.now(), min }; G.save(); },
  breakLeftMs() { const b = G.state.brk; return b ? b.min * 60000 - (Date.now() - b.start) * G.TIME_SPEED : 0; },
};
