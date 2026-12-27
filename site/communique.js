// Mise en page du modèle « Communiqué de presse » : mesures relevées sur le PSD et son PNG (1448 × 1086).
// Même mode d'emploi que mise-en-page.js, pour que l'éditeur traite les deux de la même façon.
const COMM = (() => {
  const W = 1448, H = 1086, X = 51.2, COL = 1344.7, R = X + COL;
  // Un seul paragraphe : sa taille s'ajuste pour remplir la zone, entre le trait rouge (haut des lettres à TOP) et la signature (dernière ligne à MAXB)
  const TOP = 427, MAXB = 944, BIG = 58, SMALL = 40, TIGHT = 1.6, LET = 50 / 34, CAPH = .727;
  const LIB = '"Liberation Sans",Arial,sans-serif', MON = 'Montserrat,sans-serif', INT = 'Inter,sans-serif';
  const S = {kicker: [400, 23.93, 2.39, LIB], date: [400, 26, 2.6, LIB], redac: [700, 25, 1, MON], author: [700, 25, 1, MON], body: [400, 47, 0, INT], lettre: [900, 50, 0, INT]};
  const C = {ghost: '#b5b5b5', red: '#f80000', kick: '#474b4d', lettre: '#ec0000', redac: '#ee1c3a', name: '#343434'};
  const GHOST = {kicker: 'RUBRIQUE', title: 'Titre du communiqué', author: 'Ton nom', p0: 'Texte du communiqué'};
  const {width, set, wrap, typo} = PAGE, img = n => { const i = new Image(); i.src = n; return i; };
  const top = img('communique-haut.png'), bottom = img('communique-bas.png');
  const ready = Promise.all([top.decode(), bottom.decode(), ...Object.values(S).concat([[800, 87, 0, MON], [700, 43, 0, INT]]).map(s => document.fonts.load(`${s[0]} ${s[1]}px ${s[3]}`, 'Aé'))]).catch(() => {});

  const bodySt = s => [400, s, 0, INT], letSt = s => [900, s * LET, 0, INT];
  const boldSt = s => [700, s, 0, INT];
  // Passages en valeur : gras = [[début, fin, 'n' (noir) ou 'r' (rouge)], …]. Découpe [a, b[ en morceaux de même style
  function runs(gras, a, b) {
    const out = []; let i = a; for (const [s, e, k] of gras) { const x = Math.max(s, a), y = Math.min(e, b); if (y <= x) continue; if (x > i) out.push([i, x, '']); out.push([x, y, k]); i = y; }
    if (i < b) out.push([i, b, '']); return out;
  }
  const span = (t, gras, s, a, b) => gras.length ? runs(gras, a, b).reduce((w, [i, j, k]) => w + width(t.slice(i, j), k ? boldSt(s) : bodySt(s)), 0) : width(t.slice(a, b), bodySt(s));
  function lines(t, s, gras, cut = 1) { const x = t ? width(t[0], letSt(s)) - span(t, gras, s, 0, 1) : 0, l = wrap(t, bodySt(s), COL * cut, x, TIGHT, gras.length ? (a, b) => span(t, gras, s, a, b) : null); if (l.length) l[0].w += x; return l; }   // x : place prise par la grande lettre rouge
  // Le texte remplit la zone, écrit le plus gros possible, sans finir sur un ou deux mots ; l'interligne prend le jeu qui reste
  let memo = {};
  function size(t, gras = []) {
    const id = t + '\n' + JSON.stringify(gras); if (memo.id === id) return {...memo.z, ls: memo.z.ls.map(l => ({...l}))};
    const c = PAGE.counter(t, (a, b) => span(t, gras, 100, a, b), TIGHT), x = t ? (width(t[0], letSt(100)) - span(t, gras, 100, 0, 1)) / 100 : 0; let best = null, big = 0;
    for (let s = BIG; s >= SMALL && t; s -= .5) for (const m of PAGE.CUTS) {
      const q = c(COL * m, s / 100, x * s), y = TOP + CAPH * LET * s, lh = (MAXB - y) / (q.n - 1); if (q.n < 2 || lh < 1.2 * s || lh > 1.42 * s) continue; big ||= s;
      const cost = 1.5 * (1 - s / big) ** 2 + .3 * (lh / s / 1.25 - 1) ** 2 + 3 * (1 - m) ** 2 + PAGE.lone(q.fill * m, .65, .08); if (!best || cost < best.cost) best = {s, m, cost};
    }
    const at = s => TOP + CAPH * LET * s, room = s => Math.floor((MAXB - at(s)) / (1.18 * s) + 1e-6) + 1; let z = null;
    if (best) { const ls = lines(t, best.s, gras, best.m); if (ls.length <= room(best.s)) z = {s: best.s, ls, y: at(best.s), cap: ls.length, lh: (MAXB - at(best.s)) / (ls.length - 1), full: true}; }
    if (!z) {                                               // trop court ou trop long pour remplir : la plus grande taille qui tient
      let s = BIG, ls, cap; for (;; s -= .5) { ls = lines(t, s, gras); cap = Math.floor((MAXB - at(s)) / (1.2 * s) + 1e-6) + 1; if (ls.length <= cap || s <= SMALL) break; }
      if (s < BIG && ls.length < cap) cap = ls.length;
      const full = ls.length === cap; z = {s, ls, y: at(s), cap, full, lh: full && cap > 1 ? Math.min(1.42 * s, (MAXB - at(s)) / (cap - 1)) : 1.2 * s};
    }
    memo = {id, z: {...z, ls: z.ls.map(l => ({...l}))}}; return z;
  }
  const date = iso => (iso || '').split('-').reverse().join('.');

  function layout(a, ghost) {
    const L = {blocks: [], over: 0, total: 0, cap: 0};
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

    // Le paragraphe, justifié
    const raw = a.p.filter(t => t.trim()).join(' '), has = !!raw, t = has ? typo(raw.replace(/\n/g, ' ')) : ghost ? GHOST.p0 : '', gras = has && a.gras || [], z = size(t, gras); L.cap = z.cap; L.base = 10; L.full = has && z.full; L.scale = z.s / S.body[1];
    if (t) {
      z.ls.forEach((l, j) => {
        l.t = t.slice(l.s, l.e).replace(/ +$/, ''); l.x = X; l.y = z.y + j * z.lh; l.big = has && j === 0; l.over = j >= z.cap; if (l.over && has) L.over++;
        const sp = l.t.split(' ').length - 1; l.gap = sp && (j < z.ls.length - 1 || l.w > COL) ? (COL - l.w) / sp : 0; if (l.gap) l.w = COL;
      });
      if (has) L.total = z.ls.length;
      L.blocks.push({key: 'p0', st: bodySt(z.s), let: letSt(z.s), text: t, gras, color: has ? '#000' : C.ghost, off: 0, lines: z.ls});
    }

    // Signature
    const w1 = width('LA RÉDACTION', S.redac), nom = a.author || (ghost ? GHOST.author : ''), w2 = nom ? width(typo(nom), S.author) : 0;
    one('redac', 'LA RÉDACTION', 1397 - w1, 993, S.redac, C.redac); if (nom) one('author', typo(nom), 1397.4 - w2, 1028, S.author, a.author ? C.name : C.ghost);
    L.bar = Math.min(1396.2 - w1, 1397.4 - w2) - 4.5;
    return L;
  }
  // Position horizontale du n-ième caractère d'une ligne (grande lettre et espaces étirés compris)
  function px(b, l, n) {
    let x = l.x, t = l.t.slice(0, n); if (l.big && n > 0) { x += width(t[0], b.let); t = t.slice(1); }
    return x + (b.gras?.length ? span(b.text, b.gras, b.st[1], l.s + (l.big && n > 0 ? 1 : 0), l.s + n) : width(t, b.st)) + (l.gap ? l.gap * (l.t.slice(0, n).split(' ').length - 1) : 0);
  }
  function paint(c, k, a, L, {ghost}) {
    c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.imageSmoothingQuality = 'high'; c.textBaseline = 'alphabetic';
    if (top.complete && top.width) c.drawImage(top, 0, 0, W, 228); if (bottom.complete && bottom.width) c.drawImage(bottom, 0, 1050, W, 36);
    c.fillStyle = C.red; c.fillRect(50, 382.6, 140, 8.8); c.fillStyle = '#b5bbc2'; c.fillRect(L.bar, 1037.9, 1399 - L.bar, 2.2);
    for (const b of L.blocks) for (const l of b.lines) {
      const col = l.over && ghost ? '#e02020' : b.color; let i = 0;
      if (l.big) { set(c, b.let); c.fillStyle = C.lettre; c.fillText(l.t[0], l.x, l.y); i = 1; }
      if (b.gras?.length) {                          // mot par mot et style par style
        for (const [p, q, g] of runs(b.gras, l.s + i, l.s + l.t.length)) for (let u = p, v; u < q; u = v + 1) {
          v = l.gap ? b.text.indexOf(' ', u) : q; if (v < 0 || v > q) v = q; if (v <= u) continue;
          const x = px(b, l, u - l.s); set(c, g ? boldSt(b.st[1]) : b.st); c.fillStyle = g === 'r' && col === b.color ? C.lettre : col; c.fillText(b.text.slice(u, v), x, l.y);
        }
        continue;
      }
      set(c, b.st); c.fillStyle = col;
      if (!l.gap) { c.fillText(l.t.slice(i), px(b, l, i), l.y); continue; }
      PAGE.spread(c, b, l, px, i);
    }
  }
  return {W, H, PH: 0, COL, S, SHORT: 300, GOAL: [10], NICE: [.89, 1.16], layout, paint, width, typo, px, at: PAGE.atWith(px), hit: PAGE.hitWith(px), box: PAGE.box, ready};
})();
