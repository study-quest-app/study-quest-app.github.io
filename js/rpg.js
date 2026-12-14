/* ===== RPG：ステータス・敵・オートバトル・ドロップ ===== */
G.RPG = {
  statBonus() {
    const s = G.state;
    const b = { atk: 0, mag: 0, def: 0, spd: 0, hp: 0 };
    s.subjects.forEach((sub) => { b[sub.stat] += G.Prog.statGain(sub.stat, s.subjectMinutes[sub.id] || 0); });
    return b;
  },

  playerStats() {
    const s = G.state;
    const lv = s.player.lv;
    const b = this.statBonus();
    const w = G.WEAPONS[s.equip.weapon];
    const a = G.ARMORS[s.equip.armor];
    return {
      hp: 100 + lv * 10 + b.hp,
      atk: 10 + lv + b.atk + (w ? w.atk : 0),
      mag: 10 + lv + b.mag,
      def: 5 + Math.floor(lv / 2) + b.def + (a ? a.def : 0),
      spd: 10 + Math.floor(lv / 3) + b.spd,
    };
  },

  charStats(id) {
    const c = G.CHARS[id];
    const o = G.state.chars[id];
    const m = G.RARITY[c.rarity].mult;
    const g = (1 + 0.08 * (o.lv - 1)) * (1 + 0.1 * o.lb);
    return {
      hp: Math.round(80 * m * g),
      atk: Math.round(10 * m * g),
      mag: Math.round(8 * m * g),
      def: Math.round(5 * m * g),
      spd: Math.round(10 * m * (1 + 0.02 * (o.lv - 1))),
    };
  },

  power: (st) => Math.round(st.hp / 4 + st.atk * 2 + st.mag + st.def * 1.5 + st.spd),

  partyUnits() {
    const s = G.state;
    const units = [{ key: 'p', side: 'party', isPlayer: true, name: 'あなた', icon: '🤺', el: 'light', ...this.playerStats() }];
    s.party.filter((id) => s.chars[id]).forEach((id, i) => {
      units.push({ key: 'c' + i, side: 'party', charId: id, name: G.CHARS[id].name, el: G.CHARS[id].el, ...this.charStats(id) });
    });
    units.forEach((u) => { u.maxHp = u.hp; u.acts = 0; });
    return units;
  },

  partyPower() { return this.partyUnits().reduce((a, u) => a + this.power(u), 0); },

  stageIndex: (a, st) => a * G.STAGES_PER_AREA + st,
  isBoss: (st) => st === G.STAGES_PER_AREA - 1,

  enemyUnits(a, st) {
    const area = G.AREAS[a];
    const g = this.stageIndex(a, st);
    const base = { hp: 60 + g * 30, atk: 8 + g * 3, mag: 0, def: 2 + g * 2, spd: 8 + g * 1.5 };
    if (this.isBoss(st)) {
      const [icon, name, el] = area.boss;
      return [{ key: 'e0', side: 'enemy', boss: true, icon, name, el,
        hp: Math.round(base.hp * 2.5), atk: Math.round(base.atk * 1.2), mag: 0,
        def: Math.round(base.def * 1.1), spd: Math.round(base.spd + 2) }].map((u) => ({ ...u, maxHp: u.hp, acts: 0 }));
    }
    const count = [1, 2, 2, 3, 3][st];
    const list = [];
    for (let i = 0; i < count; i++) {
      const [icon, name, el] = area.enemies[(st + i) % area.enemies.length];
      const hp = Math.round(base.hp * (count === 1 ? 1 : 0.65));
      list.push({ key: 'e' + i, side: 'enemy', icon, name, el, hp, maxHp: hp, atk: base.atk, mag: 0, def: base.def, spd: Math.round(base.spd), acts: 0 });
    }
    return list;
  },

  enemyPower(a, st) { return this.enemyUnits(a, st).reduce((x, u) => x + this.power(u), 0); },

  isUnlocked(a, st) {
    const s = G.state;
    if (a > s.adv.area) return false;
    return st === 0 || !!s.adv.cleared[`${a}-${st - 1}`];
  },

  /* バトルを最後まで計算して、再生用のログを返す */
  simulate(party, enemies) {
    const all = [...party, ...enemies];
    const alive = (side) => all.filter((u) => u.side === side && u.hp > 0);
    const log = [];
    const hit = (src, tgt, power, el, skill) => {
      const aff = G.affinity(el, tgt.el);
      const crit = Math.random() < 0.1;
      const dmg = Math.max(1, Math.round(power * (0.9 + Math.random() * 0.2) * aff * (crit ? 1.5 : 1) - tgt.def * 0.5));
      tgt.hp = Math.max(0, tgt.hp - dmg);
      log.push({ t: 'hit', src: src.key, tgt: tgt.key, dmg, crit, aff, skill, hp: tgt.hp });
      if (tgt.hp <= 0) log.push({ t: 'down', tgt: tgt.key });
    };
    let round = 0;
    while (round < 30 && alive('party').length && alive('enemy').length) {
      round++;
      log.push({ t: 'round', n: round });
      const order = all.filter((u) => u.hp > 0).sort((a, b) => b.spd * (0.9 + Math.random() * 0.2) - a.spd * (0.9 + Math.random() * 0.2));
      for (const u of order) {
        if (u.hp <= 0) continue;
        const foes = alive(u.side === 'party' ? 'enemy' : 'party');
        if (!foes.length) break;
        u.acts++;
        if (u.isPlayer && u.acts % 3 === 0) {
          log.push({ t: 'skill', src: u.key, name: 'ひらめきバースト！' });
          foes.forEach((f) => hit(u, f, u.mag, 'light', true));
        } else if (u.side === 'party') {
          const tgt = foes.reduce((m, f) => (f.hp < m.hp ? f : m));
          if (u.charId && u.acts % 4 === 0) {
            log.push({ t: 'skill', src: u.key, name: `${G.ELEMENTS[u.el].icon} ${G.ELEMENTS[u.el].name}のスキル！` });
            hit(u, tgt, Math.max(u.atk, u.mag) * 1.8, u.el, true);
          } else hit(u, tgt, u.atk, u.el, false);
        } else {
          const tgt = foes[Math.floor(Math.random() * foes.length)];
          if (u.boss && u.acts % 3 === 0) {
            log.push({ t: 'skill', src: u.key, name: 'ボスの大技！' });
            foes.forEach((f) => hit(u, f, u.atk * 0.8, u.el, true));
          } else hit(u, tgt, u.atk, u.el, false);
        }
      }
    }
    const win = alive('enemy').length === 0;
    const eMax = enemies.reduce((a, e) => a + e.maxHp, 0);
    const eLeft = enemies.reduce((a, e) => a + e.hp, 0);
    return { win, log, enemyLeft: eLeft / eMax };
  },

  equipDrop(slot, tier) {
    const s = G.state;
    const list = slot === 'weapon' ? G.WEAPONS : G.ARMORS;
    const item = list[tier];
    if (tier > s.equip[slot]) { s.equip[slot] = tier; return { name: item.name, slot, equipped: true }; }
    s.coins += 50;
    return { name: item.name, slot, sold: true };
  },

  /* バトル結果を反映。勝ったときだけチケットを消費 */
  finish(a, st, result) {
    const s = G.state;
    const g = this.stageIndex(a, st);
    const key = `${a}-${st}`;
    const rw = { win: result.win };
    s.stats.battles++;
    if (!result.win) {
      rw.hint = result.enemyLeft > 0.5
        ? '敵の体力がたくさん残っています。数学（攻撃力）か英語（魔力）を勉強して火力を上げよう！'
        : 'あと少し！ 国語（防御力）か社会（HP）を勉強して、倒れにくくなろう！';
      G.save();
      return rw;
    }
    s.stats.wins++;
    s.advTickets--;
    const first = !s.adv.cleared[key];
    s.adv.cleared[key] = true;
    rw.first = first;
    rw.coins = 30 + g * 15;
    s.coins += rw.coins;
    rw.exp = 20 + g * 5;
    rw.player = G.Prog.addPlayerExp(rw.exp);
    rw.chars = s.party.map((id) => G.Prog.addCharExp(id, rw.exp)).filter(Boolean);
    if (first) { s.gachaTickets++; rw.gachaTicket = 1; }
    if (this.isBoss(st)) {
      if (first && a + 1 < G.AREAS.length) { s.adv.area = Math.max(s.adv.area, a + 1); rw.unlocked = G.AREAS[a + 1].name; }
      if (first && a === G.AREAS.length - 1) rw.allClear = true;
      rw.equip = this.equipDrop(Math.random() < 0.5 ? 'weapon' : 'armor', a);
      const lim = G.LIMITED_DROPS[a];
      if (lim && (Math.random() < 0.25 || (first && a === G.AREAS.length - 1))) rw.limited = G.Gacha.obtain(lim);
    } else if (Math.random() < 0.25) {
      rw.equip = this.equipDrop(Math.random() < 0.5 ? 'weapon' : 'armor', a);
    }
    G.missionProgress('win', 1);
    G.save();
    return rw;
  },
};
