/* ===== イラスト（SVGで描く） ===== */
G.Art = {
  uid: () => 'a' + Math.random().toString(36).slice(2, 9),

  /* 属性ごとの背景シーン（100x100の円の中） */
  scene(el, u) {
    const star = (x, y, r, op = 0.9, fill = '#fff') => `<path d="M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28}L${x + r} ${y}L${x + r * 0.28} ${y + r * 0.28}L${x} ${y + r}L${x - r * 0.28} ${y + r * 0.28}L${x - r} ${y}L${x - r * 0.28} ${y - r * 0.28}Z" fill="${fill}" opacity="${op}"/>`;
    switch (el) {
      case 'fire': return `
        <rect width="100" height="100" fill="url(#${u}bg)"/>
        <path d="M0 100 L0 74 Q8 60 14 72 Q18 54 26 68 Q34 50 40 70 Q48 58 54 72 Q62 52 68 70 Q76 56 82 72 Q90 60 100 70 L100 100Z" fill="#ff9a3d" opacity=".75"/>
        <path d="M0 100 L0 84 Q10 74 18 84 Q26 70 34 84 Q44 74 52 86 Q60 72 70 84 Q80 74 88 84 Q94 78 100 82 L100 100Z" fill="#ffd34a" opacity=".8"/>
        <circle cx="22" cy="30" r="1.6" fill="#ffd34a"/><circle cx="78" cy="24" r="1.2" fill="#fff3a0"/><circle cx="70" cy="44" r="1" fill="#ffd34a"/><circle cx="30" cy="50" r="1" fill="#fff3a0"/>`;
      case 'water': return `
        <rect width="100" height="100" fill="url(#${u}bg)"/>
        <path d="M0 76 Q12 70 25 76 T50 76 T75 76 T100 76 L100 100 L0 100Z" fill="#9ee0ff" opacity=".45"/>
        <path d="M0 84 Q12 78 25 84 T50 84 T75 84 T100 84 L100 100 L0 100Z" fill="#dff6ff" opacity=".5"/>
        <circle cx="20" cy="40" r="4" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.2"/>
        <circle cx="26" cy="28" r="2.2" fill="none" stroke="#fff" stroke-opacity=".6"/>
        <circle cx="80" cy="34" r="3" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.2"/>
        <circle cx="74" cy="52" r="1.6" fill="none" stroke="#fff" stroke-opacity=".5"/>`;
      case 'wood': return `
        <rect width="100" height="100" fill="url(#${u}bg)"/>
        <ellipse cx="18" cy="24" rx="9" ry="4" transform="rotate(-35 18 24)" fill="#c4f06a" opacity=".55"/>
        <ellipse cx="84" cy="30" rx="8" ry="3.5" transform="rotate(30 84 30)" fill="#c4f06a" opacity=".5"/>
        <ellipse cx="76" cy="14" rx="6" ry="2.6" transform="rotate(-20 76 14)" fill="#e8ffb0" opacity=".45"/>
        <path d="M0 100 L0 80 Q25 70 50 78 Q75 86 100 76 L100 100Z" fill="#2f8a4a" opacity=".8"/>
        <path d="M8 82 l2 -10 l2 10 M20 80 l2 -12 l2 12 M74 82 l2 -11 l2 11 M88 80 l2 -9 l2 9" stroke="#8be07a" stroke-width="2" fill="none" stroke-linecap="round"/>`;
      case 'light': return `
        <rect width="100" height="100" fill="url(#${u}bg)"/>
        <g opacity=".28" fill="#fff">${Array.from({ length: 12 }, (_, i) => `<path d="M50 50 L${50 + 70 * Math.cos((i * 30 - 4) * Math.PI / 180)} ${50 + 70 * Math.sin((i * 30 - 4) * Math.PI / 180)} L${50 + 70 * Math.cos((i * 30 + 4) * Math.PI / 180)} ${50 + 70 * Math.sin((i * 30 + 4) * Math.PI / 180)}Z"/>`).join('')}</g>
        ${star(20, 24, 5)}${star(82, 30, 4)}${star(76, 76, 3, 0.7)}${star(22, 70, 3, 0.7)}`;
      case 'dark': return `
        <rect width="100" height="100" fill="url(#${u}bg)"/>
        <circle cx="76" cy="24" r="10" fill="#fff6c8"/><circle cx="81" cy="20" r="9" fill="url(#${u}bgc)"/>
        ${star(20, 22, 3)}${star(30, 40, 1.8, 0.7)}${star(16, 60, 2.2, 0.8)}${star(86, 56, 2, 0.7)}
        <path d="M0 100 L0 84 Q20 78 40 86 Q60 92 80 82 Q90 78 100 82 L100 100Z" fill="#120826" opacity=".7"/>`;
    }
    return '';
  },
  palette: {
    fire: ['#ffb36a', '#c2321a', '#7a1a0a'], water: ['#8ad8ff', '#2a78d0', '#123a70'], wood: ['#a8ec8a', '#2f9a52', '#134a2a'],
    light: ['#fff4b8', '#f0b830', '#8a5a10'], dark: ['#a68cff', '#4a2a9a', '#1a0d3e'],
  },

  /* キャラの絵：背景シーン + 地面の影 + 絵文字 + レア度の枠 */
  portrait(id, lv = 1, opts = {}) {
    const c = G.CHARS[id];
    const st = G.stageOf(lv);
    const u = this.uid();
    const p = this.palette[c.el];
    const r = c.rarity;
    const ringCol = G.RARITY[r].color;
    const gems = r === 'N' ? '' : [0, 90, 180, 270].slice(0, r === 'R' ? 2 : 4).map((deg) => {
      const a = ((deg - 90) * Math.PI) / 180, x = 50 + 46 * Math.cos(a), y = 50 + 46 * Math.sin(a);
      return `<path d="M${x} ${y - 4.5}L${x + 3.5} ${y}L${x} ${y + 4.5}L${x - 3.5} ${y}Z" fill="${r === 'SSR' ? '#fff3a0' : ringCol}" stroke="#fff" stroke-width=".8"/>`;
    }).join('');
    const ring = r === 'SSR'
      ? `<circle cx="50" cy="50" r="46" fill="none" stroke="url(#${u}g)" stroke-width="5.5"/><circle cx="50" cy="50" r="49" fill="none" stroke="#fff3a0" stroke-opacity=".5" stroke-width="1"/>`
      : `<circle cx="50" cy="50" r="46" fill="none" stroke="${ringCol}" stroke-width="${r === 'N' ? 3 : 4.5}"/>`;
    const aura = st > 0
      ? `<g class="aura"><circle cx="50" cy="50" r="${38 + st * 2}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="3 6"/></g>`
      : '';
    const crown = st === 2 ? `<path d="M40 14 L43 6 L47 11 L50 3 L53 11 L57 6 L60 14Z" fill="#ffd34a" stroke="#8a5a10" stroke-width="1"/>` : '';
    const sparkle = (r === 'SR' || r === 'SSR')
      ? `<g class="sparkles"><path d="M86 14 l2 -6 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2Z" fill="#fff"/><path d="M10 80 l1.4 -4 l1.4 4 l4 1.4 l-4 1.4 l-1.4 4 l-1.4 -4 l-4 -1.4Z" fill="#fff"/></g>` : '';
    return `<svg class="portrait r-${r} ${opts.silhouette ? 'silhouette' : ''} ${opts.cls || ''}" viewBox="0 0 100 100" aria-label="${c.name}">
      <defs>
        <radialGradient id="${u}bg" cx="50%" cy="38%" r="70%"><stop offset="0%" stop-color="${p[0]}"/><stop offset="60%" stop-color="${p[1]}"/><stop offset="100%" stop-color="${p[2]}"/></radialGradient>
        <radialGradient id="${u}bgc" cx="50%" cy="38%" r="70%"><stop offset="0%" stop-color="${p[1]}"/><stop offset="100%" stop-color="${p[1]}"/></radialGradient>
        <linearGradient id="${u}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff3a0"/><stop offset="35%" stop-color="#ffb300"/><stop offset="70%" stop-color="#ff6ad5"/><stop offset="100%" stop-color="#6ad0ff"/></linearGradient>
        <clipPath id="${u}c"><circle cx="50" cy="50" r="44"/></clipPath>
        <filter id="${u}s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2.5" stdDeviation="1.6" flood-color="#000" flood-opacity=".45"/></filter>
      </defs>
      <g clip-path="url(#${u}c)">${this.scene(c.el, u)}
        <ellipse cx="50" cy="${80 - st}" rx="${20 + st * 3}" ry="4.5" fill="#000" opacity=".28"/></g>
      ${aura}${ring}${gems}${sparkle}
      <text x="50" y="${52 - st}" text-anchor="middle" dominant-baseline="middle" font-size="${40 + st * 7}" filter="url(#${u}s)" class="p-emoji">${c.stages[st]}</text>
      ${crown}
    </svg>`;
  },

  hero(size = '') {
    const u = this.uid();
    return `<svg class="portrait hero ${size}" viewBox="0 0 100 100">
      <defs><radialGradient id="${u}bg" cx="50%" cy="38%" r="70%"><stop offset="0%" stop-color="#cfe8ff"/><stop offset="60%" stop-color="#4a7ad8"/><stop offset="100%" stop-color="#1a2a6a"/></radialGradient>
      <clipPath id="${u}c"><circle cx="50" cy="50" r="44"/></clipPath>
      <linearGradient id="${u}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#9ee0ff"/><stop offset="100%" stop-color="#6a6bff"/></linearGradient></defs>
      <g clip-path="url(#${u}c)"><rect width="100" height="100" fill="url(#${u}bg)"/>
        <path d="M0 100 L0 80 L20 70 L35 78 L55 64 L75 76 L100 68 L100 100Z" fill="#1a2a6a" opacity=".6"/>
        <ellipse cx="50" cy="80" rx="22" ry="4.5" fill="#000" opacity=".3"/></g>
      <circle cx="50" cy="50" r="46" fill="none" stroke="url(#${u}g)" stroke-width="4.5"/>
      <text x="50" y="52" text-anchor="middle" dominant-baseline="middle" font-size="46">🤺</text></svg>`;
  },

  /* エリアの風景（横長） */
  area(i) {
    const u = this.uid();
    const sky = [['#7ad0ff', '#d8f4ff'], ['#1a4a3a', '#5a9a6a'], ['#0a0f2a', '#2a3a7a'], ['#3a0a0a', '#c84a2a'], ['#0d0618', '#4a1a6a']][i];
    const body = [
      `<circle cx="340" cy="30" r="16" fill="#fff6b0"/><path d="M0 120 L0 80 Q60 50 130 78 Q200 100 260 70 Q330 44 400 74 L400 120Z" fill="#6ac85a"/>
       <path d="M0 120 L0 96 Q80 76 170 98 Q260 116 400 92 L400 120Z" fill="#3a9a4a"/>
       ${[30, 90, 150, 220, 290, 360].map((x, k) => `<circle cx="${x}" cy="${104 + (k % 2) * 6}" r="2.5" fill="${['#fff', '#ffd34a', '#ff8ad0'][k % 3]}"/>`).join('')}
       <path d="M60 30 q8 -8 16 0 q8 -6 14 2 z M200 22 q10 -10 20 0 q10 -8 18 2z" fill="#fff" opacity=".85"/>`,
      `${[0, 40, 80, 130, 170, 220, 260, 310, 350, 390].map((x, k) => `<path d="M${x} ${120} L${x + 22} ${50 + (k % 3) * 12} L${x + 44} 120Z" fill="${k % 2 ? '#1f5a3a' : '#2a7a4a'}"/>`).join('')}
       ${[20, 110, 200, 290, 370].map((x) => `<path d="M${x} 120 L${x + 26} 70 L${x + 52} 120Z" fill="#164a2e"/>`).join('')}
       <circle cx="70" cy="40" r="2" fill="#e8ffb0"/><circle cx="250" cy="30" r="2" fill="#e8ffb0"/><circle cx="330" cy="50" r="1.6" fill="#e8ffb0"/>`,
      `${[10, 60, 120, 200, 260, 330, 380].map((x, k) => `<path d="M${x} 0 L${x + 12} ${26 + (k % 3) * 10} L${x + 24} 0Z" fill="#141a3a"/>`).join('')}
       <path d="M0 120 L0 100 Q100 90 200 102 Q300 112 400 98 L400 120Z" fill="#141a3a"/>
       ${[[60, 100], [150, 96], [250, 104], [340, 96]].map(([x, y], k) => `<path d="M${x} ${y} L${x + 8} ${y - 26 - k * 4} L${x + 16} ${y}Z" fill="${['#6ad0ff', '#c06bff', '#6affd0', '#ff8ad0'][k]}" opacity=".85"/>`).join('')}`,
      `<path d="M120 120 L190 40 L230 40 L300 120Z" fill="#3a1410"/><path d="M190 40 L230 40 L222 52 L198 52Z" fill="#ff6a2a"/>
       <path d="M205 52 Q200 80 210 120 L216 120 Q224 80 214 52Z" fill="#ff8a3a" opacity=".85"/>
       <circle cx="200" cy="24" r="10" fill="#5a3a3a" opacity=".6"/><circle cx="220" cy="14" r="13" fill="#5a3a3a" opacity=".5"/><circle cx="244" cy="8" r="9" fill="#5a3a3a" opacity=".4"/>
       <path d="M0 120 L0 100 L80 90 L120 120Z M300 120 L340 92 L400 100 L400 120Z" fill="#2a0a08"/>`,
      `<circle cx="330" cy="28" r="14" fill="#f4e8ff"/><circle cx="336" cy="24" r="12" fill="${sky[0]}"/>
       <path d="M120 120 L120 60 L135 60 L135 50 L145 50 L145 60 L165 60 L165 36 L175 20 L185 36 L185 60 L215 60 L215 30 L230 10 L245 30 L245 60 L265 60 L265 50 L275 50 L275 60 L290 60 L290 120Z" fill="#0a0414"/>
       ${[[200, 80], [170, 70], [250, 76], [230, 96]].map(([x, y]) => `<rect x="${x}" y="${y}" width="6" height="9" fill="#ffd34a" opacity=".85"/>`).join('')}
       <path d="M60 40 q6 -6 12 0 q6 -6 12 0 q-6 2 -12 6 q-6 -4 -12 -6z M300 70 q5 -5 10 0 q5 -5 10 0 q-5 2 -10 5 q-5 -3 -10 -5z" fill="#000"/>`,
    ][i];
    return `<svg class="area-art" viewBox="0 0 400 120" preserveAspectRatio="xMidYMax slice">
      <defs><linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${sky[0]}"/><stop offset="100%" stop-color="${sky[1]}"/></linearGradient></defs>
      <rect width="400" height="120" fill="url(#${u})"/>${body}</svg>`;
  },

  chest(id, open = false) {
    const c = G.CHESTS.find((x) => x.id === id);
    const u = this.uid();
    const rainbow = id === 'rainbow';
    return `<svg class="chest-svg ${open ? 'open' : ''}" viewBox="0 0 100 90">
      <defs><linearGradient id="${u}" x1="0" y1="0" x2="1" y2="1">${rainbow
        ? '<stop offset="0%" stop-color="#ffd34a"/><stop offset="33%" stop-color="#ff6ad5"/><stop offset="66%" stop-color="#6ad0ff"/><stop offset="100%" stop-color="#6aff9a"/>'
        : `<stop offset="0%" stop-color="#fff" stop-opacity=".6"/><stop offset="40%" stop-color="${c.color}"/><stop offset="100%" stop-color="${c.color}"/>`}</linearGradient></defs>
      <ellipse cx="50" cy="84" rx="38" ry="5" fill="#000" opacity=".35"/>
      <rect x="14" y="44" width="72" height="38" rx="5" fill="#6a3a1a"/>
      <rect x="14" y="44" width="72" height="38" rx="5" fill="url(#${u})" opacity=".85"/>
      <rect x="44" y="44" width="12" height="38" fill="#3a2010" opacity=".5"/>
      <g class="lid"><path d="M14 46 L14 30 Q14 14 50 14 Q86 14 86 30 L86 46Z" fill="#7a4a20"/>
        <path d="M14 46 L14 30 Q14 14 50 14 Q86 14 86 30 L86 46Z" fill="url(#${u})" opacity=".9"/>
        <rect x="44" y="16" width="12" height="30" fill="#3a2010" opacity=".5"/></g>
      <rect x="44" y="40" width="12" height="14" rx="2" fill="#ffd34a" stroke="#8a5a10" stroke-width="1.5"/>
      <circle cx="50" cy="47" r="2" fill="#3a2010"/>
    </svg>`;
  },
};
G.portrait = (id, lv, opts) => G.Art.portrait(id, lv, opts);
