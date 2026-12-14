/* ===== ガチャ ===== */
G.Gacha = {
  pool(rarity) { return G.CHAR_LIST.filter((c) => c.rarity === rarity && !c.limited); },

  rollRarity(minR) {
    const s = G.state;
    s.pity++;
    if (s.pity >= G.PITY) return 'SSR';
    let x = Math.random() * 100;
    let r = 'N';
    for (const key of ['SSR', 'SR', 'R', 'N']) {
      x -= G.RARITY[key].rate;
      if (x < 0) { r = key; break; }
    }
    if (minR && G.RARITY_ORDER.indexOf(r) < G.RARITY_ORDER.indexOf(minR)) r = minR;
    return r;
  },

  /* キャラを入手（かぶりは「かけら」に） */
  obtain(id) {
    const s = G.state;
    const owned = s.chars[id];
    if (owned) { owned.shards++; return { id, isNew: false }; }
    s.chars[id] = { lv: 1, exp: 0, shards: 0, lb: 0 };
    if (!s.partner) s.partner = id;
    if (s.party.length < 3) s.party.push(id);
    return { id, isNew: true };
  },

  /* n回引く。pay: 'coin' | 'ticket' */
  pull(n, pay) {
    const s = G.state;
    if (pay === 'ticket') {
      if (s.gachaTickets < n) return null;
      s.gachaTickets -= n;
    } else {
      const cost = n === 10 ? G.GACHA_COST_10 : G.GACHA_COST * n;
      if (s.coins < cost) return null;
      s.coins -= cost;
    }
    const results = [];
    for (let i = 0; i < n; i++) {
      const minR = n === 10 && i === 9 && !results.some((r) => r.rarity !== 'N') ? 'R' : null;
      const rarity = this.rollRarity(minR);
      if (rarity === 'SSR') s.pity = 0;
      const pool = this.pool(rarity);
      const c = pool[Math.floor(Math.random() * pool.length)];
      results.push({ ...this.obtain(c.id), rarity });
    }
    s.totalPulls += n;
    G.missionProgress('gacha', n);
    G.save();
    return results;
  },

  limitBreak(id) {
    const c = G.state.chars[id];
    if (!c || c.lb >= G.Prog.LB_MAX) return false;
    const cost = G.Prog.lbCost(c.lb);
    if (c.shards < cost) return false;
    c.shards -= cost;
    c.lb++;
    G.save();
    return true;
  },
};
