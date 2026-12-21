// Mise en page du modèle « Communiqué de presse » : mesures relevées sur le PSD et son PNG (1448 × 1086).
// Même mode d'emploi que mise-en-page.js, pour que l'éditeur traite les deux de la même façon.
const COMM = (() => {
  const W = 1448, H = 1086, X = 51.2, COL = 1344.7, R = X + COL;
  const Y0 = 458, LH = 40.8, MAXB = 950, SLOTS = 13, TIGHT = 1.6;      // première ligne, interligne, dernière ligne possible
  const LIB = '"Liberation Sans",Arial,sans-serif', MON = 'Montserrat,sans-serif', INT = 'Inter,sans-serif';
  const S = {kicker: [400, 23.93, 2.39, LIB], date: [400, 26, 2.6, LIB], redac: [700, 25, 1, MON], author: [700, 25, 1, MON], body: [400, 34, 0, INT], lettre: [900, 50, 0, INT]};
  const C = {ghost: '#b5b5b5', red: '#f80000', kick: '#474b4d', lettre: '#ec0000', redac: '#ee1c3a', name: '#343434'};
  const GHOST = {kicker: 'RUBRIQUE', title: 'Titre du communiqué', author: 'Ton nom', p0: 'Premier paragraphe', p1: 'Deuxième paragraphe'};
  const {width, set, wrap, typo} = PAGE, img = n => { const i = new Image(); i.src = n; return i; };
  const top = img('communique-haut.png'), bottom = img('communique-bas.png');
  const ready = Promise.all([top.decode(), bottom.decode(), ...Object.values(S).concat([[800, 87, 0, MON]]).map(s => document.fonts.load(`${s[0]} ${s[1]}px ${s[3]}`, 'Aé'))]).catch(() => {});

  const extra = t => t ? width(t[0], S.lettre) - width(t[0], S.body) : 0;    // place prise par la grande lettre rouge
  const lines = (t, first) => { const l = wrap(t, S.body, COL, first ? extra(t) : 0, TIGHT); if (first && l.length) l[0].w += extra(t); return l; };
  const bodyLines = (t, i) => lines(typo(t.replace(/\n/g, ' ')), i === 0);
  const date = iso => (iso || '').split('-').reverse().join('.');

  function layout(a, ghost) {
    const L = {blocks: [], over: 0, count: [0, 0], fill: [0, 0], cap: SLOTS - 1};
    const one = (key, t, x, y, st, color, off = 0) => { const b = {key, st, color, off, lines: [{s: 0, e: t.length, t, x, y, w: width(t, st)}]}; L.blocks.push(b); return b; };
    const k = (a.kicker || (ghost ? GHOST.kicker : '')).toUpperCase(); if (k) one('kicker', k, 50.8, 266.2, S.kicker, a.kicker ? C.kick : C.ghost);
    if (a.date) { const d = `[${date(a.date)}]`; one('date', d, 1400.3 - width(d, S.date), 267, S.date, C.kick); }

    // Titre : une ligne, qui rétrécit si besoin, puis deux lignes plus petites
    const tt = typo(a.title || (ghost ? GHOST.title : ''));
    if (tt) {
      const st = s => [800, s, -.02 * s, MON], ok = (l, n) => l.length <= n && l.every(q => q.w <= COL);
      let s = 87, ls = wrap(tt, st(s), COL); while (!ok(ls, 1) && s > 58) ls = wrap(tt, st(--s), COL);
      if (!ok(ls, 1)) for (s = 43; ls = wrap(tt, st(s), COL), !ok(ls, 2) && s > 24; s--);
      ls.forEach((l, i) => { l.t = tt.slice(l.s, l.e).replace(/[ \n]+$/, ''); l.x = 51; l.y = 364 - (ls.length - 1 - i) * 1.08 * s; });
      L.blocks.push({key: 'title', st: st(s), color: a.title ? '#000' : C.ghost, off: 0, lines: ls});
    }

    // Paragraphes justifiés, séparés d'une ligne vide
    let y = Y0, n = 0;
    a.p.forEach((raw, i) => {
      const has = raw.trim(); if (!has && !ghost) return; const t = has ? typo(raw.replace(/\n/g, ' ')) : GHOST['p' + i]; if (n) y += LH;
      const first = !n++ && has, ls = lines(t, first); if (has) { L.count[i] = ls.length; L.fill[i] = ls[ls.length - 1].w / COL; }
      ls.forEach((l, j) => {
        l.t = t.slice(l.s, l.e).replace(/ +$/, ''); l.x = X; l.y = y; l.big = first && j === 0; l.over = y > MAXB; if (l.over && has) L.over++; y += LH;
        const sp = l.t.split(' ').length - 1; l.gap = sp && (j < ls.length - 1 || l.w > COL) ? (COL - l.w) / sp : 0; if (l.gap) l.w = COL;
      });
      L.blocks.push({key: 'p' + i, st: S.body, color: has ? '#000' : C.ghost, off: 0, lines: ls});
    });
    L.total = L.count[0] + L.count[1];

    // Signature
    const w1 = width('LA RÉDACTION', S.redac), nom = a.author || (ghost ? GHOST.author : ''), w2 = nom ? width(typo(nom), S.author) : 0;
    one('redac', 'LA RÉDACTION', 1397 - w1, 993, S.redac, C.redac); if (nom) one('author', typo(nom), 1397.4 - w2, 1028, S.author, a.author ? C.name : C.ghost);
    L.bar = Math.min(1396.2 - w1, 1397.4 - w2) - 4.5;
    return L;
  }
  // Position horizontale du n-ième caractère d'une ligne (grande lettre et espaces étirés compris)
  function px(b, l, n) {
    let x = l.x, t = l.t.slice(0, n); if (l.big && n > 0) { x += width(t[0], S.lettre); t = t.slice(1); }
    return x + width(t, b.st) + (l.gap ? l.gap * (l.t.slice(0, n).split(' ').length - 1) : 0);
  }
  function paint(c, k, a, L, {ghost}) {
    c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.imageSmoothingQuality = 'high'; c.textBaseline = 'alphabetic';
    if (top.complete && top.width) c.drawImage(top, 0, 0, W, 228); if (bottom.complete && bottom.width) c.drawImage(bottom, 0, 1050, W, 36);
    c.fillStyle = C.red; c.fillRect(50, 382.6, 140, 8.8); c.fillStyle = '#b5bbc2'; c.fillRect(L.bar, 1037.9, 1399 - L.bar, 2.2);
    for (const b of L.blocks) for (const l of b.lines) {
      const col = l.over && ghost ? '#e02020' : b.color; let i = 0;
      if (l.big) { set(c, S.lettre); c.fillStyle = C.lettre; c.fillText(l.t[0], l.x, l.y); i = 1; }
      set(c, b.st); c.fillStyle = col;
      if (!l.gap) { c.fillText(l.t.slice(i), px(b, l, i), l.y); continue; }
      while (i < l.t.length) { let j = l.t.indexOf(' ', i); if (j < 0) j = l.t.length; if (j > i) { const x = px(b, l, i); set(c, b.st); c.fillText(l.t.slice(i, j), x, l.y); } i = j + 1; }
    }
  }
  return {W, H, PH: 0, COL, S, SHORT: 480, GOAL: [7, 5], layout, paint, bodyLines, width, typo, px, at: PAGE.atWith(px), hit: PAGE.hitWith(px), box: PAGE.box, ready};
})();
