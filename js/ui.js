/* ===== 画面の描画とイベント ===== */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Number(n).toLocaleString();
const mmss = (ms) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0');
};
const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? (m % 60) + '分' : ''}` : `${m}分`);
const bar = (v, max, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, (v / max) * 100))}%"></i></div>`;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rwText = (rw) => [rw.coins ? `💰${fmt(rw.coins)}` : '', rw.tickets ? `🎫×${rw.tickets}` : ''].filter(Boolean).join(' ');

// アプリとしてインストール（PWA）
G.Install = {
  prompt: null,
  supported() { return !window.claude && (location.protocol === 'https:' || location.hostname === 'localhost'); },
  installed() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; },
  ios() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); },
};
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); G.Install.prompt = e;
  if (G.UI && G.UI.tab === 'record') G.UI.render();
});
window.addEventListener('appinstalled', () => { G.Install.prompt = null; });

G.UI = {
  tab: 'timer',
  subject: null,
  mode: 25,
  teamView: 'mine',
  battleSpeed: 1,
  line: null,
  lastRunLine: 0,

  init() {
    G.load();
    this.subject = G.state.subjects[0].id;
    $$('#tabs button').forEach((b) => b.addEventListener('click', () => { G.FX.sfx('tap'); this.go(b.dataset.tab); }));
    // 最初のタップで音を使えるようにする
    document.addEventListener('pointerdown', () => G.Audio.ensure(), { once: true });
    this.render();
    setInterval(() => this.tick(), 250);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { G.rollDay(); if (!G.state.run) this.render(); } });
    if (!G.state.intro) this.showIntro();
    else this.maybeLogin();
    // クラウドに新しいデータがあれば読み込み直す（別の端末で勉強したときなど）
    G.Cloud.init(() => {
      const o = $('#overlay');
      if (o && !o.hidden && ($('.intro', o) || $('.login', o))) { o.hidden = true; o.innerHTML = ''; }
      if (!G.state.subjects.find((x) => x.id === this.subject)) this.subject = G.state.subjects[0].id;
      this.line = null;
      this.render();
      G.FX.toast('☁️ 別の端末のデータを読み込みました');
      if (!G.state.intro) this.showIntro(); else this.maybeLogin();
    });
  },

  /* ページ内のダイアログ（確認・入力） */
  dialog({ title, text = '', input = null, textarea = false, ok = 'OK', cancel = 'キャンセル', danger = false }) {
    return new Promise((res) => {
      const d = document.createElement('div');
      d.className = 'dlg-wrap';
      d.innerHTML = `<div class="dlg"><h3>${title}</h3>${text ? `<p>${text}</p>` : ''}
        ${input !== null ? (textarea ? '<textarea class="dlg-in" rows="6"></textarea>' : '<input class="dlg-in" maxlength="10">') : ''}
        <div class="row gap wrap">${cancel ? `<button class="btn ghost" data-r="0">${cancel}</button>` : ''}<button class="btn ${danger ? 'danger' : 'primary'}" data-r="1">${ok}</button></div></div>`;
      document.body.appendChild(d);
      const inp = $('.dlg-in', d);
      if (inp) { inp.value = input; setTimeout(() => inp.focus(), 50); }
      $$('[data-r]', d).forEach((b) => b.onclick = () => {
        const yes = b.dataset.r === '1';
        d.remove();
        res(inp ? (yes ? inp.value : null) : yes);
      });
    });
  },

  go(tab) { this.tab = tab; this.render(); window.scrollTo(0, 0); },

  render() {
    G.rollDay();
    this.renderHud();
    $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === this.tab));
    const scr = $('#screen');
    scr.innerHTML = this['view_' + this.tab]();
    scr.classList.remove('enter'); void scr.offsetWidth; scr.classList.add('enter');
    this['bind_' + this.tab] && this['bind_' + this.tab](scr);
  },

  renderHud() {
    const s = G.state;
    const st = G.currentStreak();
    $('#hud').innerHTML = `
      <div class="hud-item coin" title="コイン"><span class="hi">💰</span><b>${fmt(s.coins)}</b></div>
      <div class="hud-item" title="ガチャチケット"><span class="hi">🎫</span><b>${s.gachaTickets}</b></div>
      <div class="hud-item" title="冒険チケット"><span class="hi">⚔️</span><b>${s.advTickets}</b></div>
      <div class="hud-item streak ${st ? 'lit' : ''}" title="連続日数（シールド${s.shields}個）"><span class="hi">🔥</span><b>${st}</b>${s.shields ? `<i class="shield-n">🛡️${s.shields}</i>` : ''}</div>
      ${G.debug ? '<div class="hud-item dbg">DBG</div>' : ''}`;
  },

  overlay(html, cls = '') {
    const o = $('#overlay');
    o.className = cls;
    o.onclick = null;
    o.innerHTML = `<div class="ov-inner">${html}</div>`;
    o.hidden = false;
    return o;
  },
  close() { const o = $('#overlay'); o.hidden = true; o.innerHTML = ''; this.render(); this.flushAch(); },

  bindOverlayNav() {
    const o = $('#overlay');
    $$('[data-go]', o).forEach((b) => b.onclick = () => { o.hidden = true; o.innerHTML = ''; this.go(b.dataset.go); this.flushAch(); });
    $$('[data-close]', o).forEach((b) => b.onclick = () => this.close());
  },

  /* ---------- 実績の通知 ---------- */
  achQueue: [],
  queueAch(list) { if (list && list.length) this.achQueue.push(...list); },
  flushAch() {
    if (!this.achQueue.length) return;
    const list = this.achQueue.splice(0);
    list.forEach((a, i) => setTimeout(() => {
      G.FX.sfx('achieve');
      G.FX.toast(`<div class="ach-toast"><span class="ach-ic">${a.icon}</span><div><small>実績解除！</small><b>${a.name}</b><small>${rwText(a.rw)}</small></div></div>`, 'ach');
    }, 400 + i * 1300));
    setTimeout(() => this.renderHud(), 600);
  },
  afterAction() { this.queueAch(G.Meta.checkAch()); },

  /* ---------- はじめての説明 ---------- */
  showIntro() {
    const pages = [
      { art: '<div class="logo big">勉強<span>クエスト</span></div>', title: 'ようこそ！', text: '勉強すると、ゲームが進む。<br>きみの勉強時間が、冒険の力になる。' },
      { art: '<div class="intro-ic">⏱️ → 💰⚔️</div>', title: '① 勉強してタイマーを回す', text: '科目を選んでスタート。<br>勉強した分だけ <b>コイン</b> と <b>冒険チケット</b> がもらえて、<br>その科目の <b>能力</b> が上がる！' },
      { art: '<div class="intro-ic">🎰 → 🐉</div>', title: '② ガチャで仲間を集める', text: 'コインでガチャを引こう。<br>パートナーは勉強するほど育って <b>進化</b> する！' },
      { art: '<div class="intro-ic">⚔️ → 👑</div>', title: '③ 冒険で魔王をたおせ', text: 'チケットで冒険へ。<br>勝てないときは… <b>勉強して強くなる</b> しかない！' },
    ];
    let i = 0;
    const show = () => {
      const p = pages[i];
      this.overlay(`<div class="intro">
        <div class="intro-art">${p.art}</div><h2>${p.title}</h2><p>${p.text}</p>
        <div class="dots">${pages.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
        <button class="btn start" id="in-next">${i < pages.length - 1 ? 'つぎへ ▶' : 'はじめる！'}</button></div>`, 'center');
      $('#in-next').onclick = () => {
        G.FX.sfx(i < pages.length - 1 ? 'tap' : 'start');
        if (++i < pages.length) show();
        else { G.state.intro = true; G.save(); this.close(); this.maybeLogin(); }
      };
    };
    show();
  },

  /* ---------- ログインボーナス ---------- */
  maybeLogin() {
    const s = G.state;
    G.rollDay();
    if (s.daily.loginClaimed) return;
    const idx = s.login.count % 7;
    this.overlay(`<div class="login">
      <div class="res-title">ログインボーナス</div>
      <p class="hint center">毎日開くともらえる！7日目は豪華！</p>
      <div class="login-grid">${G.LOGIN_REWARDS.map((r, k) => `<div class="lday ${k < idx ? 'got' : k === idx ? 'today' : ''} ${k === 6 ? 'big' : ''}">
        <small>${k + 1}日目</small><div class="lic">${r.tickets ? '🎫' : '💰'}</div><b>${r.tickets ? '×' + r.tickets : r.coins}</b>${k < idx ? '<i>✓</i>' : ''}</div>`).join('')}</div>
      <button class="btn start" id="lg-claim">受け取る！</button></div>`, 'center');
    $('#lg-claim').onclick = (e) => {
      const r = G.Meta.claimLogin();
      if (!r) return this.close();
      G.FX.sfx(r.rw.tickets ? 'SR' : 'coins');
      G.FX.coinBurst(e.target, 8);
      $('.lday.today').classList.add('got', 'stamp');
      e.target.disabled = true;
      setTimeout(() => this.close(), 1100);
    };
  },

  /* ---------- パートナー ---------- */
  partnerLine() {
    const s = G.state, d = s.daily;
    if (s.run) return pick(G.LINES.run);
    if (G.isFever()) return G.LINES.fever[0];
    if (d.goalDone) return pick(G.LINES.goal);
    if (d.minutes > 0) return pick(G.LINES.done);
    const h = new Date(G.now()).getHours();
    const st = G.currentStreak();
    if (Math.random() < 0.5) return pick(G.LINES.notYet.filter((l) => st || !l.includes('{streak}'))).replace('{streak}', st);
    return pick(h < 11 ? G.LINES.morning : h < 17 ? G.LINES.day : h < 22 ? G.LINES.evening : G.LINES.night);
  },

  partnerCard() {
    const s = G.state;
    if (!s.partner) {
      return `<div class="card hero-empty">
        <div class="gift bob">🎁</div>
        <h2>まずは最初の仲間をGET！</h2>
        <p>💰300コインをプレゼント。ガチャを引いて、一緒に勉強する仲間を見つけよう。</p>
        <button class="btn gold" data-go="gacha">🎰 ガチャを引きに行く</button>
      </div>`;
    }
    const c = G.CHARS[s.partner], o = s.chars[s.partner];
    const max = G.Prog.charMaxLv(o.lb);
    const nextEvo = G.EVOLVE_LV.find((l) => o.lv < l);
    if (!this.line) this.line = this.partnerLine();
    return `<div class="card partner el-${c.el}">
      <div class="partner-pic bob" id="partner-pic">${G.portrait(c.id, o.lv)}</div>
      <div class="partner-info">
        <div class="bubble" id="bubble">${esc(this.line)}</div>
        <div class="pname"><span class="tag r-${c.rarity}">${c.rarity}</span> ${c.name}</div>
        <div class="plv">Lv.<b>${o.lv}</b>${o.lv >= max ? ' <span class="max">MAX</span>' : ''} <small>${nextEvo ? `／Lv${nextEvo}で進化` : '／最終進化'}</small></div>
        ${bar(o.exp, G.Prog.charNeed(o.lv), 'exp')}
      </div>
    </div>`;
  },

  say(text) {
    this.line = text;
    const b = $('#bubble');
    if (b) { b.textContent = text; b.classList.remove('pop-b'); void b.offsetWidth; b.classList.add('pop-b'); }
  },

  /* ---------- 勉強（タイマー） ---------- */
  goalRing() {
    const s = G.state, d = s.daily, goal = s.settings.dailyGoal;
    const frac = Math.min(1, d.minutes / goal);
    const C = 2 * Math.PI * 26;
    return `<div class="goal-ring ${d.goalDone ? 'done' : ''}">
      <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" class="gr-bg"/><circle cx="32" cy="32" r="26" class="gr-fg" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - frac)}"/></svg>
      <div class="gr-in">${d.goalDone ? '🎯' : Math.round(frac * 100) + '%'}</div></div>`;
  },

  infoStrip() {
    const s = G.state, d = s.daily;
    const fh = G.feverHour();
    const fever = G.isFever();
    const exam = s.settings.exam;
    let examHtml = '';
    if (exam && exam.date) {
      const left = G.daysBetween(G.dateKey(), exam.date);
      if (left >= 0) examHtml = `<div class="exam ${left <= 7 ? 'soon' : ''}">📅 ${esc(exam.name || 'テスト')}まで <b>${left === 0 ? '今日！' : 'あと' + left + '日'}</b></div>`;
    }
    return `<div class="card goal-card">
      ${this.goalRing()}
      <div class="goal-txt"><small>今日の目標</small><div><b>${d.minutes}</b> / ${s.settings.dailyGoal}分</div>
        <small>${d.goalDone ? '達成！ボーナス獲得ずみ ✨' : `あと${s.settings.dailyGoal - d.minutes}分で 💰200＋宝箱`}</small></div>
    </div>
    ${examHtml}
    <div class="fever ${fever ? 'on' : ''}">🎉 フィーバータイム <b>${fh}:00〜${fh + 1}:00</b> ${fever ? '<span>開催中！コイン×1.5</span>' : '<small>この時間に勉強するとコイン×1.5</small>'}</div>`;
  },

  view_timer() {
    const s = G.state;
    const run = s.run;
    let main;
    if (run) {
      const subj = s.subjects.find((x) => x.id === run.subject) || s.subjects[0];
      main = `<div class="card timer-run ${G.isFever() ? 'fever-glow' : ''}">
        <div class="run-subject" style="--c:${subj.color}">${esc(subj.name)} を勉強中</div>
        <div class="ring-wrap">
          <svg class="ring" viewBox="0 0 200 200"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${subj.color}"/><stop offset="100%" stop-color="#ffd34a"/></linearGradient></defs>
            <circle cx="100" cy="100" r="88" class="ring-bg"/>
            <circle cx="100" cy="100" r="88" class="ring-fg" id="ring-fg" stroke="url(#rg)"/></svg>
          <div class="ring-center"><div id="t-time" class="t-time num">00:00</div>
            <div class="t-earn">獲得予定 💰<b id="t-earn" class="num">0</b></div>
            <div class="t-next" id="t-next"></div></div>
        </div>
        <div class="row gap">
          <button class="btn primary" id="t-finish">✅ 終了して記録</button>
          <button class="btn ghost" id="t-cancel">やめる</button>
        </div>
        <div class="bgm-row">${this.bgmSelect()}</div>
        <p class="hint center">${run.mode ? `${run.mode}分たつと自動でごほうび！` : '最大3時間まで計測できます'}　画面は開いたままにしてね</p>
      </div>`;
    } else if (s.brk) {
      main = `<div class="card break-card">
        <div class="big-emoji">☕</div><h3>${G.Timer.breakLeftMs() > 0 ? '休憩中… 目と体を休めよう' : '休憩おわり！'}</h3>
        <div class="t-time num" id="b-time">05:00</div>
        <p class="hint center">次のポモドーロを完走すると <b>コンボ×${(1 + Math.min(5, s.daily.pomos) * 0.1).toFixed(1)}</b>！</p>
        <div class="row gap"><button class="btn start small-start" id="brk-next">▶ 次のポモドーロ</button><button class="btn ghost" id="brk-end">休憩おわり</button></div>
      </div>`;
    } else {
      const mult = G.streakMult(G.currentStreak() + (s.streak.last === G.dateKey() ? 0 : 1));
      const combo = this.mode ? 1 + Math.min(5, s.daily.pomos) * 0.1 : 1;
      const fever = G.isFever() ? 1.5 : 1;
      const m = this.mode || 25;
      main = `<div class="card">
        <h3>なにを勉強する？</h3>
        <div class="chips">${s.subjects.map((x) => {
          const st = G.STATS[x.stat];
          return `<button class="chip ${this.subject === x.id ? 'on' : ''}" data-subj="${x.id}" style="--c:${x.color}">${esc(x.name)}<small>${st.icon}${st.name}UP</small></button>`;
        }).join('')}</div>
        <h3>時間</h3>
        <div class="seg">${[[25, '🍅 25分'], [50, '🍅 50分'], [0, '⏱️ 自由']].map(([v, l]) => `<button class="${this.mode === v ? 'on' : ''}" data-mode="${v}">${l}</button>`).join('')}</div>
        <div class="preview">${this.mode ? `${m}分で` : '25分なら'} 💰<b class="num">${fmt(Math.round(m * 10 * mult * combo * fever))}</b>
          ${mult > 1 ? `<span class="mult">🔥×${mult.toFixed(1)}</span>` : ''}${combo > 1 ? `<span class="mult combo">⛓️×${combo.toFixed(1)}</span>` : ''}${fever > 1 ? '<span class="mult fev">🎉×1.5</span>' : ''}
          <div class="hint">＋ ⚔️冒険チケット　＋ 15分以上で🎁宝箱</div></div>
        <div class="bgm-row">${this.bgmSelect()}</div>
        <button class="btn start" id="t-start">▶ 勉強スタート！</button>
      </div>`;
    }
    return `${this.partnerCard()}${main}${run ? '' : this.infoStrip()}${this.missionsCard()}${this.weeklyCard()}`;
  },

  bgmSelect() {
    const cur = G.state.settings.bgm;
    return `<span class="bgm-l">🎵 BGM</span>${Object.entries(G.Audio.BGMS).map(([k, v]) => `<button class="pill ${cur === k ? 'on' : ''}" data-bgm="${k}">${v}</button>`).join('')}`;
  },

  bind_timer(scr) {
    $$('[data-go]', scr).forEach((b) => b.onclick = () => this.go(b.dataset.go));
    $$('[data-subj]', scr).forEach((b) => b.onclick = () => { G.FX.sfx('tap'); this.subject = b.dataset.subj; this.render(); });
    $$('[data-mode]', scr).forEach((b) => b.onclick = () => { G.FX.sfx('tap'); this.mode = +b.dataset.mode; this.render(); });
    $$('[data-bgm]', scr).forEach((b) => b.onclick = () => {
      G.state.settings.bgm = b.dataset.bgm; G.save();
      $$('[data-bgm]', scr).forEach((x) => x.classList.toggle('on', x === b));
      if (G.state.run) G.Audio.startBgm(b.dataset.bgm);
      else { G.Audio.startBgm(b.dataset.bgm); clearTimeout(this.bgmPreview); this.bgmPreview = setTimeout(() => { if (!G.state.run) G.Audio.stopBgm(); }, 4000); }
    });
    const pic = $('#partner-pic', scr);
    if (pic) pic.onclick = () => { G.FX.sfx('boing'); pic.classList.remove('jump'); void pic.offsetWidth; pic.classList.add('jump'); this.say(pick(G.LINES.tap)); };
    const st = $('#t-start', scr);
    if (st) st.onclick = () => {
      G.FX.sfx('start');
      G.Timer.start(this.subject, this.mode);
      G.Audio.startBgm(G.state.settings.bgm);
      this.line = pick(G.LINES.run);
      this.render();
    };
    const fin = $('#t-finish', scr);
    if (fin) fin.onclick = () => this.finishTimer();
    const can = $('#t-cancel', scr);
    if (can) can.onclick = async () => {
      const yes = await this.dialog({ title: '記録せずにやめますか？', text: 'ここまでの時間はごほうびになりません。', ok: 'やめる', cancel: 'つづける', danger: true });
      if (yes && G.state.run) { G.Timer.cancel(); G.Audio.stopBgm(); document.title = '勉強クエスト'; this.line = null; this.render(); }
    };
    const bn = $('#brk-next', scr);
    if (bn) bn.onclick = () => { G.state.brk = null; this.mode = this.mode || 25; G.FX.sfx('start'); G.Timer.start(this.subject, this.mode); G.Audio.startBgm(G.state.settings.bgm); this.render(); };
    const be = $('#brk-end', scr);
    if (be) be.onclick = () => { G.state.brk = null; G.save(); this.render(); };
    this.bindMissions(scr);
    const wk = $('#wk-claim', scr);
    if (wk) wk.onclick = (e) => { if (G.Meta.claimWeekly()) { G.FX.sfx('SR'); G.FX.confetti(160); G.FX.coinBurst(e.target); G.FX.toast('🏆 週間目標たっせい！ 🎫×3 💰300'); this.afterAction(); this.render(); this.flushAch(); } };
    this.tick();
  },

  tick() {
    const s = G.state;
    const run = s.run;
    if (!run) {
      if (s.brk) {
        const left = G.Timer.breakLeftMs();
        const el = $('#b-time');
        if (el) el.textContent = mmss(left);
        if (left <= 0 && !s.brk.rang) { s.brk.rang = true; G.save(); G.FX.sfx('done'); G.FX.toast('☕ 休憩おわり！次のポモドーロへ行こう'); document.title = '☕ 休憩おわり！ - 勉強クエスト'; }
      }
      return;
    }
    if (G.Timer.isDone() && run.mode) return this.finishTimer();
    const ms = G.Timer.elapsedMs();
    const limit = (run.mode || G.Timer.MAX_MIN) * 60000;
    const shown = run.mode ? mmss(limit - ms) : mmss(ms);
    const subj = s.subjects.find((x) => x.id === run.subject);
    document.title = `${shown} ${subj ? subj.name : ''} - 勉強クエスト`;
    if (this.tab !== 'timer' || !$('#t-time')) return;
    $('#t-time').textContent = shown;
    const ring = $('#ring-fg');
    const C = 2 * Math.PI * 88;
    const frac = run.mode ? ms / limit : (ms % 1500000) / 1500000;
    ring.style.strokeDasharray = C;
    ring.style.strokeDashoffset = C * (1 - Math.min(1, frac));
    const mins = Math.floor(ms / 60000);
    const earn = Math.round(mins * 10 * G.streakMult(Math.max(1, G.currentStreak())) * (G.isFever() ? 1.5 : 1));
    const el = $('#t-earn');
    if (el.textContent !== fmt(earn)) {
      el.textContent = fmt(earn);
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
      if (mins > 0) G.FX.sfx('tick');
    }
    const carry = (s.ticketCarry + mins) % 25;
    $('#t-next').textContent = `⚔️ チケットまで あと${25 - carry}分`;
    if (Date.now() - this.lastRunLine > 45000) { this.lastRunLine = Date.now(); this.say(pick(G.LINES.run)); }
  },

  finishTimer() {
    const res = G.Timer.finish();
    G.Audio.stopBgm();
    document.title = '勉強クエスト';
    this.line = null;
    if (!res) return;
    if (res.tooShort) { G.FX.toast('1分以上で記録されます'); this.render(); return; }
    this.queueAch(res.ach);
    this.showSessionResult(res);
  },

  /* ---------- 勉強の結果 ---------- */
  showSessionResult(r) {
    const s = G.state;
    const stat = G.STATS[r.stat];
    const p = r.partner;
    const pc = p && G.CHARS[p.id];
    const po = p && s.chars[p.id];
    const chips = [
      `<span class="rchip">基本 ${fmt(r.base)}</span>`,
      r.mult > 1 ? `<span class="rchip fire">🔥${r.streak}日連続 ×${r.mult.toFixed(1)}</span>` : `<span class="rchip">🔥${r.streak}日目</span>`,
      r.combo ? `<span class="rchip combo">⛓️${r.combo + 1}コンボ ×${r.comboMult.toFixed(1)}</span>` : '',
      r.fever ? '<span class="rchip fev">🎉フィーバー ×1.5</span>' : '',
      r.crit ? '<span class="rchip crit">⚡クリティカル ×2</span>' : '',
      r.daily ? `<span class="rchip gift">🎁今日の初勉強 +${r.daily}</span>` : '',
      r.shieldUsed ? `<span class="rchip">🛡️シールドで連続記録キープ！</span>` : '',
    ].join('');
    this.overlay(`
      <div class="result">
        ${r.crit ? '<div class="crit-banner">⚡ CRITICAL!! ⚡</div>' : ''}
        <div class="res-title">おつかれさま！</div>
        <div class="res-sub">${esc(r.subject.name)} ${r.minutes}分${r.pomoDone ? ' 🍅完走！' : ''}</div>
        <div class="res-coins" id="res-coins">💰 +<span id="rc" class="num">0</span></div>
        <div class="res-chips">${chips}</div>
        ${r.goalDone ? '<div class="goal-banner">🎯 今日の目標たっせい！ 💰+200 ＆ 宝箱</div>' : ''}
        ${r.chests.length ? `<div class="chests">${r.chests.map((c, i) => `<button class="chest" data-chest="${i}">${G.Art.chest(c.id)}<small>${G.CHESTS.find((x) => x.id === c.id).name}</small><span class="chest-tap">タップで開ける</span></button>`).join('')}</div>` : ''}
        <div class="res-list">
          ${r.advTickets ? `<div class="res-item pop-in">⚔️ 冒険チケット <b>+${r.advTickets}</b></div>` : `<div class="res-item dim">⚔️ チケットまで あと${25 - s.ticketCarry}分</div>`}
          ${r.statGain ? `<div class="res-item pop-in">${stat.icon} ${stat.name} <b>+${r.statGain}</b></div>` : `<div class="res-item dim">${stat.icon} ${stat.name}UPまで あと${10 - ((s.subjectMinutes[r.subject.id] || 0) % 10)}分</div>`}
          ${r.player.to > r.player.from ? `<div class="res-item lvup pop-in">🤺 あなたのレベル <b>${r.player.from} → ${r.player.to}</b></div>` : ''}
          ${r.player.newTitle ? `<div class="res-item title-up pop-in">🎖️ 新しい称号「<b>${r.player.newTitle}</b>」</div>` : ''}
        </div>
        ${p ? `<div class="res-partner ${p.evolved ? 'evolved' : ''}">
          <div class="rp-pic">${G.portrait(p.id, po.lv)}</div>
          <div class="rp-info"><b>${pc.name}</b> EXP +${r.exp}
            ${p.to > p.from ? `<div class="lvup-badge">LEVEL UP! ${p.from} → ${p.to}</div>` : ''}
            ${bar(po.exp, G.Prog.charNeed(po.lv), 'exp')}
            ${p.evolved ? `<div class="evo-text">✨ ${G.STAGE_NAMES[p.stage]}した！ ${pc.stages[p.stage - 1]} → ${pc.stages[p.stage]} ✨</div>` : ''}
          </div></div>` : ''}
        <input class="memo" id="memo" maxlength="40" placeholder="📝 何をやった？（例：英単語p.20-30）">
        <div class="row gap wrap">
          ${r.pomoDone ? '<button class="btn primary" id="go-break">☕ 5分休憩</button>' : ''}
          <button class="btn gold" data-go="gacha">🎰 ガチャへ</button>
          ${s.advTickets ? '<button class="btn primary" data-go="adventure">⚔️ 冒険へ</button>' : ''}
          <button class="btn ghost" data-close>閉じる</button>
        </div>
      </div>`, 'center');
    G.FX.sfx('fanfare');
    setTimeout(() => { G.FX.sfx('coins'); G.FX.coinBurst($('#res-coins'), 12); }, 600);
    G.FX.confetti(r.crit ? 240 : 140);
    G.FX.countUp($('#rc'), r.coins, 1300);
    if ((p && p.to > p.from) || r.player.to > r.player.from) setTimeout(() => G.FX.sfx('levelup'), 1300);
    if (r.player.newTitle) setTimeout(() => G.FX.sfx('title'), 2000);
    if (p && p.evolved) setTimeout(() => { G.FX.sfx('SSR'); G.FX.confetti(220, [G.ELEMENTS[pc.el].color, '#fff', '#ffd34a']); }, 1600);
    $$('[data-chest]').forEach((b) => b.onclick = () => {
      if (b.classList.contains('opened')) return;
      const c = r.chests[+b.dataset.chest];
      G.FX.sfx('chest');
      b.classList.add('shaking');
      setTimeout(() => {
        b.classList.remove('shaking'); b.classList.add('opened');
        b.innerHTML = `${G.Art.chest(c.id, true)}<div class="chest-rw">${[c.coins ? `💰${c.coins}` : '', c.tickets ? `🎫×${c.tickets}` : '', c.shard ? `💎かけら×${c.shard}` : ''].filter(Boolean).join('<br>')}</div>`;
        G.FX.sfx('chestOpen');
        if (c.id === 'gold' || c.id === 'rainbow') G.FX.confetti(c.id === 'rainbow' ? 260 : 120, c.id === 'rainbow' ? null : ['#ffd34a', '#fff3a0', '#fff']);
        G.FX.coinBurst(b, 6);
        this.renderHud();
      }, 700);
    });
    const memo = $('#memo');
    memo.onchange = () => { const last = s.sessions[s.sessions.length - 1]; if (last) { last.n = memo.value.trim(); G.save(); } };
    const gb = $('#go-break');
    if (gb) gb.onclick = () => { memo.onchange(); G.Timer.startBreak(5); $('#overlay').hidden = true; this.go('timer'); this.flushAch(); };
    $$('[data-close],[data-go]').forEach((b) => b.addEventListener('click', () => memo.onchange(), { capture: true }));
    this.bindOverlayNav();
    this.renderHud();
  },

  missionsCard() {
    const d = G.state.daily;
    const all = d.missions.every((m) => m.claimed);
    return `<div class="card missions">
      <h3>📋 今日のミッション ${all ? '<span class="done-all">コンプリート！</span>' : '<small>全部クリアで🎫+1</small>'}</h3>
      ${d.missions.map((m) => {
        const def = G.MISSIONS.find((x) => x.id === m.id);
        const done = m.progress >= def.goal;
        return `<div class="mission ${m.claimed ? 'claimed' : done ? 'ready' : ''}">
          <div class="m-text">${def.text}<small>${Math.min(m.progress, def.goal)} / ${def.goal}</small>${bar(m.progress, def.goal)}</div>
          ${m.claimed ? '<span class="m-ok">✓</span>' : done ? `<button class="btn small gold" data-claim="${m.id}">💰${def.reward} 受取</button>` : `<span class="m-rw">💰${def.reward}</span>`}
        </div>`;
      }).join('')}
    </div>`;
  },

  weeklyCard() {
    const s = G.state;
    const wm = G.weekMinutes(), goal = s.settings.weeklyGoal;
    const ok = wm >= goal;
    return `<div class="card weekly ${ok && !s.weekly.claimed ? 'ready' : ''}">
      <h3>🏆 今週の目標 <small>${hm(wm)} / ${hm(goal)}</small></h3>
      ${bar(wm, goal, 'gold')}
      <div class="row wk-row">${s.weekly.claimed ? '<span class="m-ok">✓ 受け取りずみ</span>' : ok ? '<button class="btn gold small" id="wk-claim">🎫×3 💰300 受取</button>' : `<small>達成で 🎫×3 ＋ 💰300（あと${hm(goal - wm)}）</small>`}</div>
    </div>`;
  },

  bindMissions(scr) {
    $$('[data-claim]', scr).forEach((b) => b.onclick = () => {
      const d = G.state.daily;
      const m = d.missions.find((x) => x.id === b.dataset.claim);
      const def = G.MISSIONS.find((x) => x.id === m.id);
      m.claimed = true;
      G.state.coins += def.reward;
      G.FX.sfx('coins');
      G.FX.coinBurst(b, 6);
      if (d.missions.every((x) => x.claimed) && !d.allBonus) {
        d.allBonus = true;
        G.state.gachaTickets++;
        setTimeout(() => { G.FX.sfx('fanfare'); G.FX.confetti(); G.FX.toast('🎉 ミッションコンプリート！ 🎫ガチャチケット +1'); }, 500);
      }
      G.save();
      setTimeout(() => this.render(), 300);
    });
  },

  /* ---------- ガチャ ---------- */
  view_gacha() {
    const s = G.state;
    const left = G.PITY - s.pity;
    const owned = Object.keys(s.chars).length;
    return `<div class="card gacha-machine">
      <div class="machine">
        <div class="machine-top">✨ スタディガチャ ✨</div>
        <div class="capsule-wrap bob">
          <svg viewBox="0 0 120 120" class="capsule"><defs><radialGradient id="cg" cx="40%" cy="35%" r="70%"><stop offset="0%" stop-color="#fff"/><stop offset="40%" stop-color="#ff9ae0"/><stop offset="100%" stop-color="#8a2ad0"/></radialGradient>
          <linearGradient id="cg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff"/><stop offset="100%" stop-color="#cfd8ff"/></linearGradient></defs>
          <circle cx="60" cy="60" r="52" fill="url(#cg)"/><path d="M8 60 A52 52 0 0 0 112 60Z" fill="url(#cg2)"/>
          <rect x="8" y="56" width="104" height="8" fill="#3a2a7a"/><circle cx="60" cy="60" r="12" fill="#ffd34a" stroke="#3a2a7a" stroke-width="4"/>
          <ellipse cx="40" cy="32" rx="12" ry="6" fill="#fff" opacity=".7" transform="rotate(-30 40 32)"/></svg>
        </div>
        <div class="pity">SSR確定まで あと<b>${left}</b>回 ${bar(s.pity, G.PITY, 'gold')}</div>
      </div>
      <div class="gacha-btns">
        <button class="btn gold" data-pull="1" ${s.coins < G.GACHA_COST ? 'disabled' : ''}>1回<br><small>💰${G.GACHA_COST}</small></button>
        <button class="btn rainbow" data-pull="10" ${s.coins < G.GACHA_COST_10 ? 'disabled' : ''}>10連<br><small>💰${G.GACHA_COST_10}・R以上確定</small></button>
        <button class="btn primary" data-pull="t" ${s.gachaTickets < 1 ? 'disabled' : ''}>チケット<br><small>🎫1枚で1回</small></button>
      </div>
      ${s.coins < G.GACHA_COST && !s.gachaTickets ? `<p class="hint center">コインが足りない…！ あと<b>${Math.ceil((G.GACHA_COST - s.coins) / 10)}分</b>勉強すれば引けるよ</p>` : ''}
    </div>
    <div class="card shop"><h3>🏪 ショップ</h3>
      ${G.SHOP.map((it) => `<div class="shop-item">
        <div class="si-ic">${it.icon}</div>
        <div class="si-txt"><b>${it.name}</b>${it.id === 'shield' ? ` <small>所持 ${s.shields}/3</small>` : ''}<small>${it.desc}</small></div>
        <button class="btn small gold" data-buy="${it.id}" ${s.coins < it.price ? 'disabled' : ''}>💰${it.price}</button></div>`).join('')}
    </div>
    <div class="card rates">
      <h3>出現率</h3>
      <div class="rate-row">${G.RARITY_ORDER.map((r) => `<span class="tag r-${r}">${r}</span> ${G.RARITY[r].rate}%`).join('　')}</div>
      <p class="hint">同じ仲間が出たら「かけら」に。かけらで限界突破すると最大レベルと能力が上がる！</p>
      <p class="hint">図鑑 <b>${owned}</b> / ${G.CHAR_LIST.length}（冒険でしか会えない限定キャラもいるよ）</p>
    </div>`;
  },

  bind_gacha(scr) {
    $$('[data-pull]', scr).forEach((b) => b.onclick = () => {
      const v = b.dataset.pull;
      const res = v === 't' ? G.Gacha.pull(1, 'ticket') : G.Gacha.pull(+v, 'coin');
      if (!res) { G.FX.sfx('error'); return G.FX.toast('足りません'); }
      this.afterAction();
      this.renderHud();
      this.playGacha(res);
    });
    $$('[data-buy]', scr).forEach((b) => b.onclick = () => {
      const r = G.Meta.buy(b.dataset.buy);
      if (r.error) { G.FX.sfx('error'); return G.FX.toast(r.error); }
      G.FX.sfx('buy');
      const it = G.SHOP.find((x) => x.id === b.dataset.buy);
      G.FX.toast(`${it.icon} ${it.name} を買った！${r.lv && r.lv.to > r.lv.from ? `<br>パートナー Lv${r.lv.from}→${r.lv.to}${r.lv.evolved ? ' ✨進化！' : ''}` : ''}`);
      if (r.lv && r.lv.to > r.lv.from) G.FX.sfx('levelup');
      this.afterAction();
      this.render();
      this.flushAch();
    });
  },

  playGacha(results) {
    const best = results.reduce((m, r) => (G.RARITY_ORDER.indexOf(r.rarity) > G.RARITY_ORDER.indexOf(m) ? r.rarity : m), 'N');
    const o = this.overlay(`<div class="gacha-anim">
      <div class="g-rays" id="g-rays"></div>
      <div class="g-orb" id="g-orb"><svg viewBox="0 0 120 120"><defs><radialGradient id="og" cx="40%" cy="35%" r="70%"><stop offset="0%" stop-color="#fff"/><stop offset="45%" stop-color="#bfe4ff"/><stop offset="100%" stop-color="#4a5ad8"/></radialGradient></defs>
        <circle cx="60" cy="60" r="52" fill="url(#og)" id="orb-fill"/><path d="M8 60 A52 52 0 0 0 112 60Z" fill="#fff" opacity=".6"/><rect x="8" y="56" width="104" height="8" fill="#2a2a5a"/><circle cx="60" cy="60" r="12" fill="#ffd34a" stroke="#2a2a5a" stroke-width="4"/></svg></div>
      <div class="g-msg" id="g-msg">ドキドキ…</div>
      <div class="g-tap">タップでスキップ</div>
    </div>`, 'center dark');
    const orb = $('#g-orb'), rays = $('#g-rays'), msg = $('#g-msg');
    G.FX.sfx('charge');
    const charge = best === 'SSR' ? 2600 : best === 'SR' ? 1900 : 1300;
    let skipped = false;
    const reveal = () => { if (skipped) return; skipped = true; this.showGachaResults(results, best); };
    setTimeout(() => { orb.classList.add('shake'); rays.className = 'g-rays r-R'; }, 300);
    if (best === 'SR' || best === 'SSR') setTimeout(() => { if (skipped) return; rays.className = 'g-rays r-SR'; msg.textContent = 'おっ…！？'; orb.classList.add('purple'); G.FX.sfx('promote'); }, 1000);
    if (best === 'SSR') setTimeout(() => { if (skipped) return; rays.className = 'g-rays r-SSR'; msg.textContent = '虹色に光った！！！'; orb.classList.add('rainbow'); G.FX.sfx('promote'); document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 500); }, 1800);
    setTimeout(reveal, charge);
    o.onclick = () => { o.onclick = null; reveal(); };
  },

  showGachaResults(results, best) {
    const s = G.state;
    const card = (r, i) => {
      const c = G.CHARS[r.id];
      return `<div class="g-card r-${r.rarity} ${results.length === 1 ? 'single' : ''}" style="animation-delay:${i * 0.12}s">
        ${r.isNew ? '<div class="new">NEW!</div>' : '<div class="dup">かけら+1</div>'}
        ${G.portrait(r.id, s.chars[r.id].lv)}
        <div class="tag r-${r.rarity}">${r.rarity}</div>
        <div class="g-name">${c.name}</div>
      </div>`;
    };
    const cost = results.length === 10 ? G.GACHA_COST_10 : G.GACHA_COST;
    const o = this.overlay(`<div class="gacha-result">
      <div class="g-grid ${results.length === 1 ? 'one' : ''}">${results.map(card).join('')}</div>
      <div class="row gap wrap">
        <button class="btn gold" id="g-again" ${s.coins < cost ? 'disabled' : ''}>もう一回（${results.length === 10 ? '10連' : '1回'}）</button>
        <button class="btn ghost" data-close>閉じる</button>
      </div></div>`, 'center dark');
    o.onclick = null;
    results.forEach((r, i) => setTimeout(() => G.FX.sfx(r.rarity === 'SSR' ? 'SSR' : r.rarity === 'SR' ? 'SR' : r.rarity === 'R' ? 'R' : 'N'), results.length === 1 ? 0 : i * 120));
    if (best === 'SSR') G.FX.confetti(280, ['#ffd34a', '#ff6ad5', '#fff3a0', '#ffffff', '#6ad0ff']);
    else if (best === 'SR') G.FX.confetti(150, ['#c06bff', '#ffffff', '#ff7ad9']);
    this.bindOverlayNav();
    $('#g-again').onclick = (e) => {
      e.stopPropagation();
      const res = G.Gacha.pull(results.length, 'coin');
      if (!res) return;
      this.afterAction();
      this.renderHud();
      this.playGacha(res);
    };
  },

  /* ---------- 仲間 ---------- */
  view_team() {
    const s = G.state;
    const ids = Object.keys(s.chars);
    const order = (id) => -G.RARITY_ORDER.indexOf(G.CHARS[id].rarity) * 1000 - s.chars[id].lv;
    const partySlots = [0, 1, 2].map((i) => {
      const id = s.party[i];
      return id ? `<div class="slot" data-char="${id}">${G.portrait(id, s.chars[id].lv)}<small>Lv${s.chars[id].lv}</small>${id === s.partner ? '<i class="crown">★</i>' : ''}</div>`
        : '<div class="slot empty">＋</div>';
    }).join('');
    const tabs = `<div class="seg">
      <button class="${this.teamView === 'mine' ? 'on' : ''}" data-view="mine">仲間 (${ids.length})</button>
      <button class="${this.teamView === 'dex' ? 'on' : ''}" data-view="dex">図鑑 ${ids.length}/${G.CHAR_LIST.length}</button></div>`;
    let grid;
    if (this.teamView === 'mine') {
      grid = ids.length
        ? ids.sort((a, b) => order(a) - order(b)).map((id) => this.charTile(id)).join('')
        : '<p class="hint center">まだ仲間がいません。ガチャを引いてみよう！</p>';
    } else {
      grid = G.CHAR_LIST.map((c) => (s.chars[c.id] ? this.charTile(c.id)
        : `<div class="tile locked">${G.portrait(c.id, 1, { silhouette: true })}<div class="t-name">${c.limited ? '限定・冒険で入手' : '？？？'}</div></div>`)).join('');
    }
    return `<div class="card"><h3>パーティ <small>★＝パートナー（勉強EXPを全部もらえる）</small></h3><div class="party-slots">${partySlots}</div>
      <p class="hint">他の2体は勉強EXPを半分もらえます。仲間をタップして編成しよう。</p></div>
      <div class="card">${tabs}<div class="tiles">${grid}</div></div>`;
  },

  charTile(id) {
    const s = G.state, c = G.CHARS[id], o = s.chars[id];
    const canLB = o.lb < G.Prog.LB_MAX && o.shards >= G.Prog.lbCost(o.lb);
    return `<div class="tile r-${c.rarity}" data-char="${id}">
      ${s.party.includes(id) ? '<i class="inparty">PT</i>' : ''}${canLB ? '<i class="lbok">突破可</i>' : ''}
      ${G.portrait(id, o.lv)}<div class="t-name">${c.name}</div><div class="t-lv">Lv${o.lv}${o.lb ? ` <span class="lb">${'◆'.repeat(o.lb)}</span>` : ''}</div></div>`;
  },

  bind_team(scr) {
    $$('[data-view]', scr).forEach((b) => b.onclick = () => { G.FX.sfx('tap'); this.teamView = b.dataset.view; this.render(); });
    $$('[data-char]', scr).forEach((b) => b.onclick = () => { G.FX.sfx('tap'); this.showChar(b.dataset.char); });
  },

  showChar(id) {
    const s = G.state, c = G.CHARS[id], o = s.chars[id];
    const st = G.RPG.charStats(id);
    const max = G.Prog.charMaxLv(o.lb);
    const inParty = s.party.includes(id);
    const cost = G.Prog.lbCost(o.lb);
    this.overlay(`<div class="char-detail el-${c.el}">
      <div class="cd-pic bob">${G.portrait(id, o.lv)}</div>
      <div><span class="tag r-${c.rarity}">${c.rarity}</span> <span class="el-badge">${G.ELEMENTS[c.el].icon}${G.ELEMENTS[c.el].name}属性</span></div>
      <h2>${c.name}</h2>
      <div class="evo-line">${c.stages.map((e, i) => `<span class="${G.stageOf(o.lv) >= i ? '' : 'dim'}">${G.stageOf(o.lv) >= i ? e : '？'}</span>`).join('<i>→</i>')}</div>
      <div class="plv">Lv.<b>${o.lv}</b> / ${max}</div>${bar(o.exp, G.Prog.charNeed(o.lv), 'exp')}
      <div class="stat-grid">
        ${Object.entries(st).map(([k, v]) => `<div>${G.STATS[k].icon} ${G.STATS[k].name}<b class="num">${v}</b></div>`).join('')}
        <div>💪 戦力<b class="num">${G.RPG.power(st)}</b></div>
      </div>
      <div class="lb-box">限界突破 ${'◆'.repeat(o.lb)}${'◇'.repeat(G.Prog.LB_MAX - o.lb)}　かけら <b>${o.shards}</b>
        ${o.lb < G.Prog.LB_MAX ? `<button class="btn small gold" id="cd-lb" ${o.shards < cost ? 'disabled' : ''}>突破（かけら${cost}）</button>` : '<b>MAX</b>'}</div>
      <div class="row gap wrap">
        ${s.partner === id ? '<button class="btn" disabled>★パートナー</button>' : '<button class="btn gold" id="cd-partner">★パートナーにする</button>'}
        <button class="btn primary" id="cd-party">${inParty ? 'パーティから外す' : 'パーティに入れる'}</button>
        <button class="btn ghost" data-close>閉じる</button>
      </div></div>`, 'center');
    this.bindOverlayNav();
    const p = $('#cd-partner');
    if (p) p.onclick = () => {
      s.partner = id;
      if (!s.party.includes(id)) { if (s.party.length >= 3) s.party.pop(); s.party.unshift(id); }
      this.line = null;
      G.save(); G.FX.sfx('levelup'); this.showChar(id);
    };
    $('#cd-party').onclick = () => {
      if (inParty) {
        if (id === s.partner) { G.FX.sfx('error'); return G.FX.toast('パートナーは外せません'); }
        s.party = s.party.filter((x) => x !== id);
      } else {
        if (s.party.length >= 3) { G.FX.sfx('error'); return G.FX.toast('パーティは3体までです。先に誰かを外してね'); }
        s.party.push(id);
      }
      G.save(); G.FX.sfx('tap'); this.showChar(id);
    };
    const lb = $('#cd-lb');
    if (lb) lb.onclick = () => { if (G.Gacha.limitBreak(id)) { G.FX.sfx('SR'); G.FX.confetti(100); this.afterAction(); this.showChar(id); this.flushAch(); } };
  },

  /* ---------- 冒険 ---------- */
  view_adventure() {
    const s = G.state;
    const ps = G.RPG.playerStats();
    const statRow = (k) => {
      const subj = s.subjects.filter((x) => x.stat === k).map((x) => esc(x.name)).join('・');
      return `<div>${G.STATS[k].icon} ${G.STATS[k].name}<b class="num">${ps[k]}</b><small>${subj || '-'}</small></div>`;
    };
    const w = G.WEAPONS[s.equip.weapon], a = G.ARMORS[s.equip.armor];
    const areas = G.AREAS.map((ar, ai) => {
      const locked = ai > s.adv.area;
      const cleared = Array.from({ length: G.STAGES_PER_AREA }, (_, si) => s.adv.cleared[`${ai}-${si}`]).filter(Boolean).length;
      const nodes = Array.from({ length: G.STAGES_PER_AREA }, (_, si) => {
        const key = `${ai}-${si}`;
        const cl = s.adv.cleared[key];
        const open = G.RPG.isUnlocked(ai, si);
        const boss = G.RPG.isBoss(si);
        return `<button class="node ${boss ? 'boss' : ''} ${cl ? 'cleared' : ''} ${open && !cl ? 'next' : ''}" ${open ? `data-stage="${ai}-${si}"` : 'disabled'}>
          ${!open ? '🔒' : boss ? ar.boss[0] : si + 1}${cl ? '<i>✓</i>' : ''}</button>`;
      }).join('<span class="path"></span>');
      return `<div class="area ${locked ? 'locked' : ''}">
        ${G.Art.area(ai)}
        <div class="area-body">
          <div class="area-name"><span>${ai + 1}</span>${ar.name} ${locked ? '🔒' : `<small>${cleared}/${G.STAGES_PER_AREA}</small>`}</div>
          ${locked ? '<div class="hint">前のエリアのボスを倒すと解放</div>' : `<div class="nodes">${nodes}</div>`}
        </div></div>`;
    }).join('');
    return `<div class="card player-card">
      <div class="pc-head"><div class="pc-pic">${G.Art.hero()}</div>
        <div><div class="ptitle">${G.titleOf(s.player.lv)}</div><div class="pname">あなた Lv.<b>${s.player.lv}</b></div>${bar(s.player.exp, G.Prog.playerNeed(s.player.lv), 'exp')}
        <div class="hint">チーム戦力 💪<b class="num">${fmt(G.RPG.partyPower())}</b></div></div></div>
      <div class="stat-grid">${['atk', 'mag', 'def', 'spd', 'hp'].map(statRow).join('')}
        <div>🎒 装備<b class="eq">${w ? w.name : 'なし'}</b><small>${a ? a.name : 'なし'}</small></div></div>
      <p class="hint">勉強した科目の能力が伸びる！10分ごとに+1（HPは+8）</p>
    </div>
    <div class="card adv-tickets ${s.advTickets ? '' : 'empty'}">⚔️ 冒険チケット <b class="num">${s.advTickets}</b>枚
      ${s.advTickets ? '<small>勝つと1枚使います（負けたら減りません）</small>' : `<small>あと<b>${25 - s.ticketCarry}分</b>勉強で1枚！</small>`}</div>
    ${areas}`;
  },

  bind_adventure(scr) {
    $$('[data-stage]', scr).forEach((b) => b.onclick = () => {
      G.FX.sfx('tap');
      const [a, st] = b.dataset.stage.split('-').map(Number);
      this.showStage(a, st);
    });
  },

  enemyHtml(u) {
    return `<div class="unit enemy ${u.boss ? 'boss' : ''}" data-key="${u.key}">
      <div class="u-icon">${u.icon}</div><div class="u-name">${G.ELEMENTS[u.el].icon}${u.name}</div>
      <div class="bar hp"><i style="width:${(u.hp / u.maxHp) * 100}%"></i></div></div>`;
  },
  allyHtml(u) {
    const pic = u.charId ? G.portrait(u.charId, G.state.chars[u.charId].lv) : G.Art.hero();
    return `<div class="unit ally" data-key="${u.key}">${pic}<div class="u-name">${u.name}</div>
      <div class="bar hp"><i style="width:100%"></i></div></div>`;
  },

  showStage(a, st) {
    const s = G.state;
    const ar = G.AREAS[a];
    const enemies = G.RPG.enemyUnits(a, st);
    const ep = G.RPG.enemyPower(a, st);
    const mp = G.RPG.partyPower();
    const ratio = mp / ep;
    const judge = ratio >= 1.3 ? ['楽勝', 'easy'] : ratio >= 0.95 ? ['互角', 'even'] : ['きびしい', 'hard'];
    this.overlay(`<div class="stage-prep">
      <div class="stage-bg">${G.Art.area(a)}</div>
      <div class="sp-title">${ar.name} ${G.RPG.isBoss(st) ? '<b class="bossmark">BOSS</b>' : `ステージ${st + 1}`}</div>
      <div class="units-row">${enemies.map((u) => this.enemyHtml(u)).join('')}</div>
      <div class="power-cmp">敵 💪${fmt(ep)}　vs　あなたのチーム 💪${fmt(mp)} <span class="judge ${judge[1]}">${judge[0]}</span></div>
      ${!s.party.length ? '<p class="hint center">仲間がいないとひとりで戦うことに…ガチャで仲間を集めよう</p>' : ''}
      <div class="row gap wrap">
        <button class="btn start" id="sp-go" ${s.advTickets < 1 ? 'disabled' : ''}>⚔️ 挑戦する（チケット1）</button>
        <button class="btn ghost" data-close>もどる</button>
      </div>
      ${s.advTickets < 1 ? `<p class="hint center">チケットがありません。あと<b>${25 - s.ticketCarry}分</b>勉強すると1枚もらえるよ！</p>` : ''}
    </div>`, 'center');
    this.bindOverlayNav();
    const go = $('#sp-go');
    if (go) go.onclick = () => { G.FX.sfx('start'); this.playBattle(a, st); };
  },

  playBattle(a, st) {
    const party = G.RPG.partyUnits();
    const enemies = G.RPG.enemyUnits(a, st);
    this.overlay(`<div class="battle">
      <div class="stage-bg">${G.Art.area(a)}</div>
      <div class="b-top"><span id="b-round" class="num">ROUND 1</span>
        <button class="btn small ghost" id="b-speed">×${this.battleSpeed}</button>
        <button class="btn small ghost" id="b-skip">スキップ</button></div>
      <div class="units-row enemies">${enemies.map((u) => this.enemyHtml(u)).join('')}</div>
      <div class="b-banner" id="b-banner"></div>
      <div class="units-row allies">${party.map((u) => this.allyHtml(u)).join('')}</div>
      <div id="b-result"></div></div>`, 'center dark');
    const result = G.RPG.simulate(party, enemies);
    const maxHp = {};
    [...party, ...enemies].forEach((u) => (maxHp[u.key] = u.maxHp));
    const el = (k) => document.querySelector(`.battle [data-key="${k}"]`);
    let i = 0, done = false, timer;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      [...party, ...enemies].forEach((u) => {
        const e = el(u.key); if (!e) return;
        $('.bar i', e).style.width = (u.hp / u.maxHp) * 100 + '%';
        e.classList.toggle('down', u.hp <= 0);
      });
      const rw = G.RPG.finish(a, st, result);
      this.afterAction();
      this.renderHud();
      this.showBattleResult(a, st, rw);
    };
    const step = () => {
      if (done || !$('.battle')) return;
      if (i >= result.log.length) return finish();
      const ev = result.log[i++];
      let delay = 420;
      if (ev.t === 'round') { $('#b-round').textContent = 'ROUND ' + ev.n; delay = 120; }
      if (ev.t === 'skill') {
        const b = $('#b-banner'); b.textContent = ev.name; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
        G.FX.sfx('skill'); delay = 520;
      }
      if (ev.t === 'hit') {
        const s = el(ev.src), t = el(ev.tgt);
        if (s) { s.classList.remove('act'); void s.offsetWidth; s.classList.add('act'); }
        if (t) {
          t.classList.remove('hurt'); void t.offsetWidth; t.classList.add('hurt');
          $('.bar i', t).style.width = (ev.hp / maxHp[ev.tgt]) * 100 + '%';
          const f = document.createElement('div');
          f.className = 'dmg num' + (ev.crit ? ' crit' : '') + (ev.aff > 1 ? ' weak' : ev.aff < 1 ? ' resist' : '');
          f.textContent = (ev.crit ? '会心! ' : '') + ev.dmg + (ev.aff > 1 ? ' 弱点!' : '');
          t.appendChild(f);
          setTimeout(() => f.remove(), 900);
          if (ev.crit) { const bt = $('.battle'); bt.classList.remove('quake'); void bt.offsetWidth; bt.classList.add('quake'); }
        }
        G.FX.sfx(ev.crit ? 'crit' : 'hit');
      }
      if (ev.t === 'down') { const t = el(ev.tgt); if (t) t.classList.add('down'); G.FX.sfx('down'); delay = 300; }
      timer = setTimeout(step, delay / this.battleSpeed);
    };
    $('#b-skip').onclick = finish;
    $('#b-speed').onclick = (e) => { this.battleSpeed = this.battleSpeed === 1 ? 2 : this.battleSpeed === 2 ? 4 : 1; e.target.textContent = '×' + this.battleSpeed; };
    timer = setTimeout(step, 600);
  },

  showBattleResult(a, st, rw) {
    const box = $('#b-result');
    if (!box) return;
    if (!rw.win) {
      G.FX.sfx('lose');
      box.innerHTML = `<div class="b-res lose"><div class="res-title">まけちゃった…</div>
        <p>チケットは減っていません。</p><p class="hint-box">💡 ${rw.hint}</p>
        <div class="row gap wrap"><button class="btn primary" data-go="timer">⏱️ 勉強して強くなる</button><button class="btn ghost" data-close>もどる</button></div></div>`;
      this.bindOverlayNav();
      return;
    }
    G.FX.sfx('win');
    G.FX.confetti(rw.limited || rw.allClear ? 260 : 120);
    const lvups = rw.chars.filter((c) => c.to > c.from);
    box.innerHTML = `<div class="b-res win"><div class="res-title">${rw.allClear ? '🏆 魔王をたおした！全クリア！' : 'しょうり！'}</div>
      <div class="res-list">
        <div class="res-item pop-in">💰 コイン <b>+${rw.coins}</b></div>
        <div class="res-item pop-in">⭐ EXP <b>+${rw.exp}</b>${rw.player.to > rw.player.from ? `（あなた Lv${rw.player.to}！）` : ''}</div>
        ${rw.player.newTitle ? `<div class="res-item title-up pop-in">🎖️ 新しい称号「<b>${rw.player.newTitle}</b>」</div>` : ''}
        ${lvups.map((c) => `<div class="res-item lvup pop-in">${G.CHARS[c.id].name} Lv${c.from}→${c.to}${c.evolved ? ' ✨進化！' : ''}</div>`).join('')}
        ${rw.gachaTicket ? '<div class="res-item pop-in">🎫 初クリアボーナス ガチャチケット <b>+1</b></div>' : ''}
        ${rw.equip ? `<div class="res-item pop-in">${rw.equip.slot === 'weapon' ? '🗡️' : '🛡️'} ${rw.equip.name} ${rw.equip.equipped ? '<b>を装備した！</b>' : '（売って💰+50）'}</div>` : ''}
        ${rw.unlocked ? `<div class="res-item lvup pop-in">🗺️ 新エリア「${rw.unlocked}」解放！</div>` : ''}
      </div>
      ${rw.limited ? `<div class="limited-get">${G.portrait(rw.limited.id, G.state.chars[rw.limited.id].lv)}<div>限定キャラ<br><b>${G.CHARS[rw.limited.id].name}</b>${rw.limited.isNew ? 'が仲間になった！' : 'のかけら+1'}</div></div>` : ''}
      <div class="row gap wrap"><button class="btn primary" data-close>マップへ</button></div></div>`;
    if (lvups.length || rw.player.to > rw.player.from) setTimeout(() => G.FX.sfx('levelup'), 700);
    if (rw.player.newTitle) setTimeout(() => G.FX.sfx('title'), 1400);
    this.bindOverlayNav();
  },

  /* ---------- 記録 ---------- */
  view_record() {
    const s = G.state;
    const today = G.dateKey();
    const byDay = {};
    s.sessions.forEach((x) => { byDay[x.d] = (byDay[x.d] || 0) + x.m; });
    const days = Array.from({ length: 7 }, (_, i) => G.dateKey(G.now() - (6 - i) * 864e5));
    const per = days.map((d) => {
      const by = {};
      s.sessions.filter((x) => x.d === d).forEach((x) => (by[x.s] = (by[x.s] || 0) + x.m));
      return { d, by, total: Object.values(by).reduce((a, b) => a + b, 0) };
    });
    const maxDay = Math.max(60, ...per.map((p) => p.total));
    const wd = ['日', '月', '火', '水', '木', '金', '土'];
    const chart = per.map((p) => `<div class="col ${p.d === today ? 'today' : ''}">
      <div class="col-val">${p.total || ''}</div>
      <div class="stack" style="height:${(p.total / maxDay) * 100}%">${s.subjects.map((sub) => p.by[sub.id] ? `<i style="flex:${p.by[sub.id]};background:${sub.color}"></i>` : '').join('')}</div>
      <div class="col-lbl">${wd[G.keyToDate(p.d).getDay()]}</div></div>`).join('');
    // ヒートマップ（12週間）
    const todayD = G.keyToDate(today);
    const startT = G.now() - ((todayD.getDay() + 6) % 7) * 864e5 - 11 * 7 * 864e5;
    const cells = Array.from({ length: 84 }, (_, i) => {
      const k = G.dateKey(startT + i * 864e5);
      const m = byDay[k] || 0;
      const lv = k > today ? 'future' : m === 0 ? 'l0' : m < 30 ? 'l1' : m < 60 ? 'l2' : m < 120 ? 'l3' : 'l4';
      return `<i class="${lv}" title="${k} ${m}分"></i>`;
    }).join('');
    const total = s.sessions.reduce((a, x) => a + x.m, 0);
    const week = G.weekMinutes();
    const todayMin = s.daily.minutes;
    const achDone = G.ACHIEVEMENTS.filter((a) => s.ach[a.id]).length;
    const recent = s.sessions.map((x, i) => ({ ...x, i })).sort((a, b) => (b.d === a.d ? b.i - a.i : b.d < a.d ? -1 : 1)).slice(0, 8);
    const st = s.settings;
    return `<div class="card stats-top">
      <div><small>今日</small><b class="num">${hm(todayMin)}</b></div>
      <div><small>今週</small><b class="num">${hm(week)}</b></div>
      <div><small>累計</small><b class="num">${hm(total)}</b></div>
      <div><small>連続 / 最高</small><b class="num">🔥${G.currentStreak()} / ${s.streak.best}日</b></div>
    </div>
    <div class="card"><h3>この1週間（分）</h3><div class="chart">${chart}</div>
      <div class="legend">${s.subjects.map((x) => `<span><i style="background:${x.color}"></i>${esc(x.name)}</span>`).join('')}</div></div>
    <div class="card"><h3>🗓️ 勉強カレンダー（12週間）</h3><div class="heat">${cells}</div>
      <div class="heat-leg">少ない <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> 多い</div></div>
    <div class="card"><h3>🏅 実績 <small>${achDone} / ${G.ACHIEVEMENTS.length}</small></h3>
      <div class="ach-grid">${G.ACHIEVEMENTS.map((a) => `<div class="ach ${s.ach[a.id] ? 'got' : ''}" title="${a.desc}">
        <div class="ach-ic">${s.ach[a.id] ? a.icon : '🔒'}</div><b>${a.name}</b><small>${a.desc}</small><small class="ach-rw">${rwText(a.rw)}</small></div>`).join('')}</div></div>
    ${recent.length ? `<div class="card"><h3>📝 最近の勉強</h3>${recent.map((x) => {
      const sub = s.subjects.find((y) => y.id === x.s);
      return `<div class="log-row"><i class="dot" style="background:${sub ? sub.color : '#888'}"></i><span class="lg-d">${x.d.slice(5).replace('-', '/')}</span><b>${esc(sub ? sub.name : '?')}</b><span>${x.m}分</span><small>${esc(x.n || '')}</small></div>`;
    }).join('')}</div>` : ''}
    <div class="card"><h3>🎯 目標</h3>
      <div class="set-row"><span>1日の目標</span><select id="goal-d">${[15, 30, 45, 60, 90, 120, 180, 240].map((v) => `<option value="${v}" ${st.dailyGoal === v ? 'selected' : ''}>${hm(v)}</option>`).join('')}</select></div>
      <div class="set-row"><span>1週間の目標</span><select id="goal-w">${[60, 120, 180, 300, 420, 600, 900, 1200].map((v) => `<option value="${v}" ${st.weeklyGoal === v ? 'selected' : ''}>${hm(v)}</option>`).join('')}</select></div>
      <div class="set-row"><span>テスト</span><input id="ex-name" placeholder="例：期末テスト" maxlength="12" value="${esc((st.exam && st.exam.name) || '')}"><input id="ex-date" type="date" value="${(st.exam && st.exam.date) || ''}"></div>
    </div>
    <div class="card"><h3>科目</h3>
      ${s.subjects.map((x) => `<div class="subj-row">
        <i class="dot" style="background:${x.color}"></i>
        <input value="${esc(x.name)}" data-rename="${x.id}" maxlength="10">
        <select data-stat="${x.id}">${Object.entries(G.STATS).map(([k, v]) => `<option value="${k}" ${x.stat === k ? 'selected' : ''}>${v.icon}${v.name}</option>`).join('')}</select>
        <span class="sm">${hm(s.subjectMinutes[x.id] || 0)}</span></div>`).join('')}
      <button class="btn small" id="add-subj">＋ 科目を追加</button>
    </div>
    <div class="card settings"><h3>🔊 サウンド</h3>
      <label class="sw"><input type="checkbox" id="snd" ${st.sound ? 'checked' : ''}> 効果音</label>
      <div class="set-row"><span>効果音の音量</span><input type="range" id="sfx-vol" min="0" max="1" step="0.05" value="${st.sfxVol}"></div>
      <div class="set-row"><span>BGMの音量</span><input type="range" id="bgm-vol" min="0" max="1" step="0.05" value="${st.bgmVol}"></div>
      <div class="bgm-row">${this.bgmSelect()}</div>
    </div>
    ${this.installCard()}
    <div class="card settings"><h3>💾 データ</h3>
      <div class="row gap wrap">
        <button class="btn small" id="exp">バックアップをコピー</button>
        <button class="btn small" id="imp">バックアップから復元</button>
        <button class="btn small danger" id="reset">全部消す</button>
      </div>
      <p class="hint" id="cloud-st">${G.Cloud.label()}</p>
      <p class="hint">${G.Cloud.status === 'local' ? '記録はこの端末のブラウザに保存されます。別の端末に移すときや念のための保存には、バックアップをコピーしてメモ帳などに貼っておいてね。' : '同じアカウントでログインしていれば、PCとスマホで同じデータを使えます。念のため、ときどきバックアップをコピーしてメモ帳などに貼っておくと安心です。'}</p>
    </div>
    ${G.debug ? `<div class="card"><h3>🛠 デバッグ</h3><div class="row gap wrap">
      <button class="btn small" id="d-coin">💰+1000</button><button class="btn small" id="d-tix">⚔️+10 🎫+10</button>
      <button class="btn small" id="d-day">日付を+1日（今 +${G.dayOffset()}）</button><button class="btn small" id="d-day0">日付を戻す</button></div>
      <p class="hint">タイマーは60倍速です。</p></div>` : ''}`;
  },

  installCard() {
    const I = G.Install;
    if (!I.supported()) return '';
    let body;
    if (I.installed()) body = '<p class="hint">✅ アプリとしてインストール済みです。ホーム画面のアイコンから開けます。</p>';
    else if (I.prompt) body = '<button class="btn small" id="install">📲 アプリとしてインストール</button><p class="hint">ホーム画面にアイコンができて、アプリのように全画面で開けます。ネットがなくても使えます。</p>';
    else if (I.ios()) body = '<p class="hint">iPhone・iPad：Safariの下にある <b>共有ボタン（□に↑）</b> →「<b>ホーム画面に追加</b>」でアプリになります。</p>';
    else body = '<p class="hint">ブラウザのメニュー（︙）→「<b>アプリをインストール</b>」または「<b>ホーム画面に追加</b>」でアプリになります。</p>';
    return `<div class="card settings"><h3>📲 アプリにする</h3>${body}</div>`;
  },

  bind_record(scr) {
    const s = G.state, st = s.settings;
    const ib = $('#install', scr);
    if (ib) ib.onclick = async () => {
      const p = G.Install.prompt; if (!p) return;
      G.Install.prompt = null; p.prompt();
      try { const r = await p.userChoice; if (r.outcome === 'accepted') { G.FX.sfx('fanfare'); G.FX.toast('📲 インストールしました！'); } } catch (e) {}
      this.render();
    };
    $$('[data-rename]', scr).forEach((inp) => inp.onchange = () => {
      const sub = s.subjects.find((x) => x.id === inp.dataset.rename);
      sub.name = inp.value.trim() || sub.name; G.save(); this.render();
    });
    $$('[data-stat]', scr).forEach((sel) => sel.onchange = () => {
      s.subjects.find((x) => x.id === sel.dataset.stat).stat = sel.value; G.save(); this.render();
    });
    $('#add-subj', scr).onclick = async () => {
      const name = ((await this.dialog({ title: '科目を追加', text: '科目の名前を入れてね（10文字まで）', input: '', ok: '追加' })) || '').trim();
      if (!name) return;
      s.subjects.push({ id: 's' + Date.now().toString(36), name: name.slice(0, 10), stat: 'atk', color: G.SUBJECT_COLORS[s.subjects.length % G.SUBJECT_COLORS.length] });
      G.save(); this.render();
    };
    $('#goal-d', scr).onchange = (e) => { st.dailyGoal = +e.target.value; G.save(); G.FX.sfx('tap'); };
    $('#goal-w', scr).onchange = (e) => { st.weeklyGoal = +e.target.value; G.save(); G.FX.sfx('tap'); };
    const saveExam = () => { const n = $('#ex-name').value.trim(), d = $('#ex-date').value; st.exam = d ? { name: n, date: d } : null; G.save(); };
    $('#ex-name', scr).onchange = saveExam;
    $('#ex-date', scr).onchange = saveExam;
    $('#snd', scr).onchange = (e) => { st.sound = e.target.checked; G.save(); G.Audio.applyVolume(); G.FX.sfx('coin'); };
    $('#sfx-vol', scr).onchange = (e) => { st.sfxVol = +e.target.value; G.save(); G.Audio.ensure(); G.Audio.applyVolume(); G.FX.sfx('coin'); };
    $('#bgm-vol', scr).oninput = (e) => { st.bgmVol = +e.target.value; G.save(); G.Audio.applyVolume(); };
    $$('[data-bgm]', scr).forEach((b) => b.onclick = () => {
      st.bgm = b.dataset.bgm; G.save();
      $$('[data-bgm]', scr).forEach((x) => x.classList.toggle('on', x === b));
      G.Audio.startBgm(st.bgm); clearTimeout(this.bgmPreview);
      this.bgmPreview = setTimeout(() => { if (!s.run) G.Audio.stopBgm(); }, 5000);
    });
    $('#exp', scr).onclick = async () => {
      const text = G.exportText();
      try { await navigator.clipboard.writeText(text); G.FX.sfx('buy'); G.FX.toast('📋 バックアップをコピーしました。メモ帳などに貼っておいてね'); }
      catch (e) { await this.dialog({ title: 'バックアップ', text: '下の文字を全部選んでコピーしてね', input: text, textarea: true, ok: '閉じる', cancel: '' }); }
    };
    $('#imp', scr).onclick = async () => {
      const t = await this.dialog({ title: 'バックアップから復元', text: 'コピーしておいたバックアップを貼り付けてね。今のデータは上書きされます。', input: '', textarea: true, ok: '復元する', danger: true });
      if (!t) return;
      try { G.importSave(t.trim()); G.FX.sfx('levelup'); G.FX.toast('復元しました'); this.subject = G.state.subjects[0].id; this.render(); }
      catch (err) { G.FX.sfx('error'); await this.dialog({ title: '読み込めませんでした', text: esc(err.message), ok: 'OK', cancel: '' }); }
    };
    $('#reset', scr).onclick = async () => {
      if (!(await this.dialog({ title: '本当に全部消しますか？', text: '元に戻せません。', ok: '消す', danger: true }))) return;
      if (!(await this.dialog({ title: '最終確認', text: '仲間も記録も、クラウドのデータも消えます。よろしいですか？', ok: '全部消す', danger: true }))) return;
      G.resetAll(); this.subject = G.state.subjects[0].id; this.go('timer'); this.showIntro();
    };
    if (G.debug) {
      $('#d-coin').onclick = () => { s.coins += 1000; G.save(); this.render(); };
      $('#d-tix').onclick = () => { s.advTickets += 10; s.gachaTickets += 10; G.save(); this.render(); };
      $('#d-day').onclick = () => { try { localStorage.setItem('sq_dayOffset', G.dayOffset() + 1); } catch (e) {} this.render(); this.maybeLogin(); };
      $('#d-day0').onclick = () => { try { localStorage.removeItem('sq_dayOffset'); } catch (e) {} this.render(); };
    }
  },
};

document.addEventListener('DOMContentLoaded', () => G.UI.init());
