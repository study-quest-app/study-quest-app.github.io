/* ===== サウンド（WebAudioで合成）と演出 ===== */
const NOTE = (m) => 440 * Math.pow(2, (m - 69) / 12);
// 音名 → MIDI番号（例: 'C5' → 72）
const N = (name) => {
  const m = name.match(/^([A-G])(#|b)?(-?\d)$/);
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return NOTE(base + (+m[3] + 1) * 12);
};

G.Audio = {
  ctx: null,
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const ctx = (this.ctx = new AC());
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.master = ctx.createGain(); this.master.gain.value = 1.8;
    this.comp.connect(this.master).connect(ctx.destination);
    this.sfxBus = ctx.createGain(); this.sfxBus.connect(this.comp);
    this.bgmBus = ctx.createGain(); this.bgmBus.connect(this.comp);
    this.rev = ctx.createConvolver(); this.rev.buffer = this.impulse(2.2, 3);
    this.revOut = ctx.createGain(); this.revOut.gain.value = 0.35;
    this.rev.connect(this.revOut).connect(this.comp);
    this.noiseBuf = this.makeNoise(2);
    this.applyVolume();
    return ctx;
  },
  applyVolume() {
    if (!this.ctx) return;
    const st = G.state.settings;
    this.sfxBus.gain.value = st.sound ? st.sfxVol : 0;
    this.bgmBus.gain.value = st.bgmVol * 0.9;
  },
  impulse(sec, decay) {
    const rate = this.ctx.sampleRate, len = rate * sec;
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  },
  makeNoise(sec) {
    const len = this.ctx.sampleRate * sec;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  },

  /* 1音を鳴らす */
  voice(o) {
    const ctx = this.ctx;
    const t = (o.at != null ? o.at : ctx.currentTime) + (o.t || 0);
    const d = o.d || 0.2, v = o.v == null ? 0.2 : o.v, a = o.a || 0.005;
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || d));
    if (o.detune) osc.detune.value = o.detune;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    let node = osc;
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; osc.connect(f); node = f; }
    node.connect(g);
    const dest = o.dest || this.sfxBus;
    g.connect(dest);
    if (o.rev) { const s = ctx.createGain(); s.gain.value = o.rev; g.connect(s).connect(this.rev); }
    osc.start(t); osc.stop(t + d + 0.05);
  },
  /* ベルの音（倍音を重ねる） */
  bell(f, t = 0, v = 0.12, d = 1.2, dest, at) {
    this.voice({ f, t, v, d, type: 'sine', rev: 0.5, dest, at });
    this.voice({ f: f * 2.01, t, v: v * 0.35, d: d * 0.6, type: 'sine', rev: 0.5, dest, at });
    this.voice({ f: f * 3.98, t, v: v * 0.12, d: d * 0.3, type: 'sine', rev: 0.5, dest, at });
  },
  noise(o) {
    const ctx = this.ctx;
    const t = (o.at != null ? o.at : ctx.currentTime) + (o.t || 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = o.ftype || 'bandpass';
    f.frequency.setValueAtTime(o.f || 1000, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.d);
    f.Q.value = o.q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.v || 0.2, t + (o.a || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
    src.connect(f).connect(g).connect(o.dest || this.sfxBus);
    if (o.rev) { const s = ctx.createGain(); s.gain.value = o.rev; g.connect(s).connect(this.rev); }
    src.start(t, Math.random() * 1.5); src.stop(t + o.d + 0.05);
  },
  chord(names, t, d, v, type = 'triangle', extra = {}) {
    names.forEach((n, i) => this.voice({ f: N(n), t, d, v, type, detune: (i % 2 ? 6 : -6), ...extra }));
  },

  sfx(name) {
    if (!G.state.settings.sound) return;
    if (!this.ensure()) return;
    const V = (o) => this.voice(o);
    switch (name) {
      case 'tap': V({ f: 1100, f2: 600, d: 0.06, v: 0.12 }); break;
      case 'boing': V({ f: 260, f2: 620, d: 0.18, v: 0.2, type: 'sine' }); V({ f: 620, f2: 400, t: 0.12, d: 0.15, v: 0.12 }); break;
      case 'coin':
        V({ f: N('B5'), d: 0.09, v: 0.09, type: 'square', lp: 5000 });
        V({ f: N('E6'), t: 0.08, d: 0.5, v: 0.09, type: 'square', lp: 5000, rev: 0.25 });
        break;
      case 'coins': for (let i = 0; i < 8; i++) { V({ f: N('B5') * (1 + (i % 3) * 0.12), t: i * 0.06, d: 0.08, v: 0.05, type: 'square', lp: 4000 }); V({ f: N('E6'), t: i * 0.06 + 0.05, d: 0.25, v: 0.05, type: 'square', lp: 4000, rev: 0.2 }); } break;
      case 'start':
        ['C5', 'E5', 'G5', 'B5', 'D6'].forEach((n, i) => V({ f: N(n), t: i * 0.07, d: 0.4, v: 0.1, type: 'triangle', rev: 0.4 }));
        break;
      case 'fanfare': {
        const br = { type: 'sawtooth', lp: 2200, rev: 0.3 };
        [0, 0.13, 0.26].forEach((t) => this.chord(['C4', 'E4', 'G4'], t, 0.12, 0.05, 'sawtooth', br));
        this.chord(['F4', 'A4', 'C5'], 0.42, 0.25, 0.05, 'sawtooth', br);
        this.chord(['G4', 'B4', 'D5'], 0.7, 0.2, 0.05, 'sawtooth', br);
        this.chord(['C5', 'E5', 'G5', 'C6'], 0.92, 1.0, 0.05, 'sawtooth', br);
        this.noise({ t: 0.92, d: 0.6, f: 6000, ftype: 'highpass', v: 0.05 });
        break;
      }
      case 'levelup':
        ['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'].forEach((n, i) => V({ f: N(n), t: i * 0.045, d: 0.25, v: 0.07, type: 'square', lp: 6000, rev: 0.3 }));
        this.bell(N('C7'), 0.32, 0.08, 1.5);
        break;
      case 'title': ['G4', 'C5', 'E5', 'G5', 'C6'].forEach((n, i) => this.bell(N(n), i * 0.1, 0.09, 1.6)); this.chord(['C4', 'G4', 'E5'], 0.5, 1.6, 0.04, 'triangle', { rev: 0.6 }); break;
      case 'charge':
        this.noise({ d: 1.6, f: 300, f2: 6000, q: 2, v: 0.12, a: 0.8 });
        V({ f: 150, f2: 1400, d: 1.6, glide: 1.6, v: 0.05, type: 'sawtooth', lp: 1800, a: 0.5 });
        for (let i = 0; i < 14; i++) V({ f: 400 + i * 70, t: i * 0.1, d: 0.06, v: 0.03, type: 'square' });
        break;
      case 'promote': V({ f: N('E6'), d: 0.3, v: 0.08, type: 'square', lp: 5000, rev: 0.4 }); this.noise({ d: 0.4, f: 4000, f2: 9000, v: 0.08 }); break;
      case 'N': this.bell(N('G5'), 0, 0.12); break;
      case 'R': this.bell(N('C6'), 0, 0.1); this.bell(N('E6'), 0.1, 0.1); break;
      case 'SR': ['C6', 'E6', 'G6', 'B6'].forEach((n, i) => this.bell(N(n), i * 0.08, 0.09, 1.6)); this.chord(['C4', 'G4', 'E5'], 0, 1.4, 0.04, 'triangle', { rev: 0.5 }); break;
      case 'SSR':
        this.noise({ d: 1.2, f: 8000, ftype: 'highpass', v: 0.08, rev: 0.6 });
        ['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'].forEach((n, i) => this.bell(N(n), i * 0.07, 0.08, 2));
        this.chord(['C3', 'G3', 'C4', 'E4', 'G4', 'D5'], 0.1, 2.2, 0.035, 'sawtooth', { lp: 2400, rev: 0.6, a: 0.05 });
        break;
      case 'hit': this.noise({ d: 0.09, f: 1200, ftype: 'lowpass', v: 0.25 }); V({ f: 160, f2: 55, d: 0.12, v: 0.25 }); break;
      case 'crit': this.noise({ d: 0.15, f: 3000, q: 0.7, v: 0.3 }); V({ f: 220, f2: 50, d: 0.18, v: 0.3, type: 'square', lp: 1500 }); V({ f: N('E6'), t: 0.04, d: 0.2, v: 0.06, type: 'square' }); break;
      case 'skill': this.noise({ d: 0.4, f: 500, f2: 5000, q: 3, v: 0.12 }); V({ f: N('A5'), d: 0.3, v: 0.06, type: 'triangle', rev: 0.5 }); break;
      case 'down': V({ f: 400, f2: 80, d: 0.35, v: 0.12, type: 'triangle' }); break;
      case 'win':
        ['G5', 'C6', 'E6', 'G6'].forEach((n, i) => V({ f: N(n), t: i * 0.1, d: 0.2, v: 0.08, type: 'square', lp: 5000 }));
        this.chord(['C5', 'E5', 'G5', 'C6'], 0.42, 1.2, 0.05, 'square', { lp: 3500, rev: 0.4 });
        break;
      case 'lose': ['E4', 'D#4', 'D4', 'C#4'].forEach((n, i) => V({ f: N(n), t: i * 0.25, d: 0.4, v: 0.1, type: 'triangle', rev: 0.3 })); break;
      case 'chest': V({ f: 120, f2: 60, d: 0.15, v: 0.2 }); this.noise({ d: 0.12, f: 900, v: 0.15 }); break;
      case 'chestOpen':
        this.noise({ d: 0.5, f: 2000, f2: 9000, v: 0.1, rev: 0.4 });
        [0, 0.07, 0.14, 0.21, 0.28].forEach((t) => this.bell(N(['C6', 'D6', 'E6', 'G6', 'A6', 'C7'][Math.floor(Math.random() * 6)]), t, 0.07, 1));
        break;
      case 'achieve': ['E6', 'G#6', 'B6', 'E7'].forEach((n, i) => this.bell(N(n), i * 0.09, 0.08, 1.4)); break;
      case 'tick': V({ f: 1800, d: 0.03, v: 0.06 }); break;
      case 'done':
        [0, 0.5].forEach((t) => ['C6', 'E6', 'G6'].forEach((n, i) => this.bell(N(n), t + i * 0.12, 0.12, 1.4)));
        break;
      case 'buy': V({ f: N('A5'), d: 0.08, v: 0.08, type: 'square' }); V({ f: N('D6'), t: 0.08, d: 0.3, v: 0.08, type: 'square', rev: 0.3 }); break;
      case 'error': V({ f: 180, d: 0.15, v: 0.1, type: 'square', lp: 1200 }); V({ f: 150, t: 0.12, d: 0.2, v: 0.1, type: 'square', lp: 1200 }); break;
    }
  },

  /* ===== 勉強中のBGM ===== */
  bgmType: null,
  BGMS: { off: '音なし', lofi: 'ローファイ', rain: '雨の音', wave: '波の音', forest: '森の朝' },
  startBgm(type) {
    this.stopBgm();
    if (!type || type === 'off') return;
    if (!this.ensure()) return;
    this.bgmType = type;
    this.bgmNodes = [];
    this.bgmOut = this.ctx.createGain();
    this.bgmOut.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    this.bgmOut.gain.exponentialRampToValueAtTime(1, this.ctx.currentTime + 2);
    this.bgmOut.connect(this.bgmBus);
    this['bgm_' + type]();
  },
  stopBgm() {
    if (!this.bgmType) return;
    this.bgmType = null;
    clearInterval(this.bgmTimer);
    const out = this.bgmOut, nodes = this.bgmNodes;
    const t = this.ctx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(out.gain.value || 0.001, t);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 1);
    setTimeout(() => { nodes.forEach((n) => { try { n.stop(); } catch (e) {} }); out.disconnect(); }, 1200);
  },
  loopNoise(ftype, freq, vol, q = 0.7) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = ftype; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(this.bgmOut);
    src.start();
    this.bgmNodes.push(src);
    return { src, f, g };
  },
  lfo(param, rate, depth, center) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.frequency.value = rate;
    const g = ctx.createGain(); g.gain.value = depth;
    param.value = center;
    o.connect(g).connect(param); o.start();
    this.bgmNodes.push(o);
  },
  scheduler(stepDur, fn) {
    let next = this.ctx.currentTime + 0.1, step = 0;
    const tick = () => {
      while (next < this.ctx.currentTime + 0.3) { fn(step, next); next += stepDur; step++; }
    };
    tick();
    this.bgmTimer = setInterval(tick, 80);
  },
  bgm_lofi() {
    const out = this.bgmOut;
    const crackle = this.loopNoise('highpass', 3000, 0.008);
    this.lfo(crackle.g.gain, 0.3, 0.004, 0.008);
    const prog = [['F3', 'A3', 'C4', 'E4'], ['E3', 'G3', 'B3', 'D4'], ['D3', 'F3', 'A3', 'C4'], ['C3', 'E3', 'G3', 'B3']];
    const roots = ['F2', 'E2', 'D2', 'C2'];
    const penta = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6'];
    const s16 = 60 / 72 / 4;
    this.scheduler(s16, (step, at) => {
      const bar = Math.floor(step / 16) % 4, st = step % 16;
      const sw = st % 2 ? s16 * 0.18 : 0;
      if (st === 0) prog[bar].forEach((n, i) => this.voice({ f: N(n), at, d: s16 * 16, v: 0.025, a: 0.25, type: 'triangle', lp: 900, detune: i % 2 ? 8 : -8, dest: out, rev: 0.3 }));
      if (st === 0 || st === 10) this.voice({ f: N(roots[bar]), at, d: s16 * 6, v: 0.09, a: 0.02, type: 'sine', dest: out });
      if (st === 0 || st === 7 || st === 10) this.voice({ f: 110, f2: 42, at, d: 0.25, v: 0.16, dest: out });
      if (st === 4 || st === 12) this.noise({ at, d: 0.16, f: 1800, q: 0.8, v: 0.05, dest: out, rev: 0.2 });
      if (st % 2 === 0) this.noise({ at: at + sw, d: 0.03, f: 8000, ftype: 'highpass', v: st % 4 ? 0.012 : 0.02, dest: out });
      if (st % 4 === 2 && Math.random() < 0.35) this.voice({ f: N(penta[Math.floor(Math.random() * penta.length)]), at: at + sw, d: 1.2, v: 0.028, a: 0.01, type: 'sine', dest: out, rev: 0.6 });
    });
  },
  bgm_rain() {
    this.loopNoise('lowpass', 1400, 0.22);
    const hi = this.loopNoise('bandpass', 5000, 0.05, 0.5);
    this.lfo(hi.g.gain, 0.15, 0.02, 0.05);
    this.scheduler(0.05, (step, at) => {
      if (Math.random() < 0.35) this.voice({ f: 2500 + Math.random() * 3500, f2: 1200, at, d: 0.03, v: 0.012 + Math.random() * 0.02, dest: this.bgmOut });
    });
  },
  bgm_wave() {
    const w = this.loopNoise('lowpass', 700, 0.2);
    this.lfo(w.g.gain, 0.09, 0.16, 0.2);
    this.lfo(w.f.frequency, 0.09, 450, 800);
    const foam = this.loopNoise('highpass', 4000, 0.02);
    this.lfo(foam.g.gain, 0.09, 0.018, 0.02);
  },
  bgm_forest() {
    const wind = this.loopNoise('lowpass', 500, 0.16);
    this.lfo(wind.g.gain, 0.05, 0.1, 0.16);
    this.scheduler(0.25, (step, at) => {
      if (Math.random() < 0.12) {
        const base = 2500 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4);
        for (let i = 0; i < n; i++) this.voice({ f: base, f2: base * (1.2 + Math.random() * 0.4), at: at + i * 0.11, d: 0.08, v: 0.06, dest: this.bgmOut, rev: 0.5 });
      }
      if (step % 32 === 0) this.voice({ f: N(['G4', 'C5', 'E5'][Math.floor(Math.random() * 3)]), at, d: 3, a: 1, v: 0.015, type: 'sine', dest: this.bgmOut, rev: 0.8 });
    });
  },
};

G.FX = {
  sfx: (n) => G.Audio.sfx(n),
  tone: (f, d = 0.12, type = 'sine', t = 0, v = 0.1) => { if (G.state.settings.sound && G.Audio.ensure()) G.Audio.voice({ f, d, type, t, v }); },

  confetti(amount = 120, colors) {
    const cv = document.getElementById('fx-canvas');
    const c = cv.getContext('2d');
    cv.width = innerWidth; cv.height = innerHeight;
    colors = colors || ['#ffd34a', '#ff6b6b', '#4aa8ff', '#4cd27a', '#c06bff', '#ffffff'];
    const ps = Array.from({ length: amount }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 120, y: innerHeight * 0.45,
      vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 18 - 6,
      r: Math.random() * 360, vr: (Math.random() - 0.5) * 20,
      w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, star: Math.random() < 0.25,
      col: colors[Math.floor(Math.random() * colors.length)],
    }));
    let frame = 0;
    const step = () => {
      c.clearRect(0, 0, cv.width, cv.height);
      ps.forEach((p) => {
        p.vy += 0.45; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        c.save(); c.translate(p.x, p.y); c.rotate((p.r * Math.PI) / 180); c.fillStyle = p.col;
        if (p.star) { c.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? 3 : 8; c.lineTo(Math.cos((i * Math.PI) / 4) * rr, Math.sin((i * Math.PI) / 4) * rr); } c.fill(); }
        else c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        c.restore();
      });
      if (++frame < 170) requestAnimationFrame(step); else c.clearRect(0, 0, cv.width, cv.height);
    };
    step();
  },

  /* コインが画面上部へ飛んでいく演出 */
  coinBurst(fromEl, n = 10) {
    const hud = document.querySelector('#hud .hud-item');
    if (!fromEl || !hud) return;
    const a = fromEl.getBoundingClientRect(), b = hud.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const c = document.createElement('div');
      c.className = 'fly-coin';
      c.textContent = '💰';
      c.style.left = a.left + a.width / 2 + 'px';
      c.style.top = a.top + a.height / 2 + 'px';
      document.body.appendChild(c);
      const dx = b.left + 20 - (a.left + a.width / 2), dy = b.top + 10 - (a.top + a.height / 2);
      const mx = (Math.random() - 0.5) * 160, my = -60 - Math.random() * 80;
      c.animate([
        { transform: 'translate(0,0) scale(.6)', opacity: 0 },
        { transform: `translate(${mx}px,${my}px) scale(1.2)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${dx}px,${dy}px) scale(.7)`, opacity: 1 },
      ], { duration: 900 + i * 40, easing: 'cubic-bezier(.5,0,.6,1)', delay: i * 30 }).onfinish = () => {
        c.remove();
        hud.classList.remove('bump'); void hud.offsetWidth; hud.classList.add('bump');
      };
    }
  },

  countUp(el, to, dur = 900, from = 0) {
    if (!el) return;
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))).toLocaleString();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },

  toast(msg, cls = '') {
    const box = document.getElementById('toasts');
    const t = document.createElement('div');
    t.className = 'toast ' + cls;
    t.innerHTML = msg;
    box.appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3100);
  },
};
