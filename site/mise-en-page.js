// Mise en page du modèle « Reportage » : mesures relevées sur le PSD et le PNG de l'édition 019.
// Tout est exprimé en pixels du PNG final (2480 × 3508).
const PAGE = (() => {
  const W = 2480, H = 3508, PH = 1097;            // page, hauteur de la photo
  const X = 143.6, XT = 137, R = 2335.6;          // marge texte, marge titre, bord droit
  const COL = 2184, JUST = R - X;                 // longueur maximale avant de couper, largeur justifiée (jusqu'au bord du filet)
  const LH = 82.25, GAP = 43.9, MAXB = 3182;      // interligne, espace entre paragraphes, dernière ligne possible
  const C = {bg:'#faf3e8', ink:'#201d1d', red:'#cc201b', kick:'#e91a16', soft:'#59534e', rule:'#c8beb3', ghost:'#b9aea1'};
  // Sur Mac : Helvetica Neue. Ailleurs (Windows) : « Weazel Sans », police libre au dessin très proche, fournie avec l'app
  const FF = '"Helvetica Neue","Weazel Sans",Helvetica,Arial,sans-serif';
  const S = {                                     // graisse, corps, interlettrage
    kicker:[700,36.7,2.93], by:[700,42,0], date:[400,42.1,.1], body:[400,58.7,0], section:[500,28,2.55], ed:[700,36.5,.73]
  };
  const GHOST = {kicker:'RUBRIQUE', title:'Ton titre ici\nsur deux lignes', author:'Par ton nom', p0:'Premier paragraphe', p1:'Deuxième paragraphe', p2:'Troisième paragraphe'};
  const m = document.createElement('canvas').getContext('2d');
  const set = (c, [w, s, l, f]) => { c.font = `${w} ${s}px ${f || FF}`; c.letterSpacing = l + 'px'; c.fontKerning = 'normal'; };
  const width = (t, st) => { set(m, st); return m.measureText(t).width; };

  // Typographie française, sans jamais changer la longueur du texte (les positions du curseur restent justes)
  const typo = t => t.replace(/'/g, '’').replace(/ (?=[?!:;»%€$])/g, '\u00a0').replace(/« /g, '«\u00a0').replace(/(\d) (?=h\b|\d{3}\b)/g, '$1\u00a0');

  // Coupe un texte en lignes ; chaque ligne garde ses positions dans le texte d'origine
  function wrap(text, st, max, first = 0, tight = 0, mes = null) {     // mes : mesure à part (texte en partie gras) ; first : place déjà prise sur la première ligne ; tight : espaces resserrables (texte justifié)
    set(m, st);
    const out = []; let s = 0;
    const w = (a, b) => { const t = text.slice(a, b).replace(/[ \n]+$/, ''); return mes ? mes(a, a + t.length) : m.measureText(t).width; };
    while (s <= text.length) {
      let nl = text.indexOf('\n', s); if (nl < 0) nl = text.length;
      let a = s;
      do {
        let e = a, k = a;
        while (k < nl) {
          let j = k; while (j < nl && text[j] !== ' ' && !(text[j] === '-' && j > k && j + 1 < nl && text[j + 1] !== ' ')) j++;
          if (j < nl) j++;                         // l'espace ou le trait d'union reste sur la ligne
          if (w(a, j) > max - (out.length ? 0 : first) + (tight ? tight * (text.slice(a, j).trimEnd().split(' ').length - 1) : 0) && e > a) break;
          e = j; k = j;
        }
        if (e === a && a < nl) e = nl;
        out.push({s: a, e, w: w(a, e)}); a = e;
      } while (a < nl);
      s = nl + 1;
    }
    return out;
  }
  // Remplit la page jusqu'en bas : la taille des lettres et l'interligne varient un peu, au plus près du modèle.
  // r : taille (1 = modèle), f : interligne en plus. Trop court pour remplir proprement : taille normale. Trop long : la plus petite taille.
  // La fin compte aussi : pas de dernière ligne avec un ou deux mots. On joue sur la taille, puis sur la largeur de coupe
  // d'un paragraphe (m : lignes un peu moins remplies, donc plus de mots sur la dernière).
  const RMIN = .92, RMAX = 1.32, FMAX = 1.36, CUTS = [1, .985, .97, .955, .94, .925]; let memo = {};
  // Mesure une fois chaque mot ; ensuite, compter les lignes à une autre taille ne coûte presque rien (tout est proportionnel)
  function counter(text, mes, tight = 0) {
    const end = [], bare = [], gaps = []; let sp = 0;
    for (let k = 0; k < text.length;) {
      let j = k; while (j < text.length && text[j] !== ' ' && !(text[j] === '-' && j > k && j + 1 < text.length && text[j + 1] !== ' ')) j++; if (j < text.length) j++;
      bare.push(mes(0, text.slice(0, j).trimEnd().length)); end.push(mes(0, j)); gaps.push(sp); if (text[j - 1] === ' ') sp++; k = j;
    }
    return (max, r = 1, first = 0) => { let n = 1, i = 0; for (let j = 0; j < end.length; j++) if (j > i && (bare[j] - (i ? end[i - 1] : 0)) * r > max - (n === 1 ? first : 0) + tight * (gaps[j] - gaps[i])) { n++; i = j; } return {n, fill: (bare[bare.length - 1] - (i ? end[i - 1] : 0)) * r / max}; };
  }
  const lone = (fill, want, w) => w * (Math.max(0, want - fill) / want) ** 2;                  // pénalité d'une dernière ligne trop courte
  function stretch(T, room) {
    const id = room + '\n' + T.join('\n'); if (memo.id === id) return memo.z; let best = null, small = false;
    const C = T.map(t => counter(t, (a, b) => width(t.slice(a, b), S.body)));
    for (let k = Math.round(RMIN * 100); k <= Math.round(RMAX * 100); k++) {
      const r = k / 100, size = 1.5 * (r - 1) ** 2; if (best && size >= best.cost) continue;
      const O = C.map((c, i) => { const by = {}; for (const m of CUTS) { const q = c(COL * m, r), cost = 3 * (1 - m) ** 2 + (i === 2 ? lone(q.fill * m, .65, .08) : lone(q.fill * m, .4, .04)); if (!by[q.n] || cost < by[q.n].cost) by[q.n] = {n: q.n, m, cost}; } return Object.values(by); });
      let fits = false;
      for (const x of O[0]) for (const y of O[1]) for (const z of O[2]) {
        const f = room / (((x.n + y.n + z.n - 1) * LH + 2 * GAP) * r); if (f < 1) continue; fits = true; if (f > FMAX) continue;
        const cost = size + (f - 1) ** 2 + x.cost + y.cost + z.cost; if (!best || cost < best.cost) best = {r, f, m: [x.m, y.m, z.m], cost, full: true};
      }
      if (!fits && r === RMIN) small = true;
    }
    if (best) best.f = room / ((T.reduce((s, t, i) => s + wrap(t, [400, S.body[1] * best.r, 0], COL * best.m[i]).length, 0) - 1) * LH + 2 * GAP) / best.r;      // d'après les vraies lignes
    const z = best || {r: small ? RMIN : 1, f: 1, full: false}; memo = {id, z}; return z;
  }

  function dateFr(iso) {
    const d = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); if (!d) return '';
    const t = new Date(+d[1], d[2] - 1, +d[3]).toLocaleDateString('fr-FR', {day:'2-digit', month:'long', year:'numeric'});
    return t;
  }

  // Numéro d'édition sur 3 chiffres : 20 devient 020, 115 reste 115
  const ed3 = v => { v = String(v ?? '').trim(); return /^\d+$/.test(v) ? String(+v).padStart(3, '0') : v; };

  // Calcule toutes les positions. ghost : montre les textes d'aide pour les champs vides
  function layout(a, ghost) {
    const L = {blocks: [], over: 0};
    const add = (key, lines, st, color, off = 0) => { const b = {key, st, color, off, lines}; L.blocks.push(b); return b; };
    const one = (key, txt, x, base, st, color, off) => add(key, [{s: 0, e: txt.length, t: txt, x, y: base, w: width(txt, st)}], st, color, off);
    const g = (v, k) => v || (ghost ? GHOST[k] : '');
    const gc = (v, c) => v ? c : C.ghost;
    one('kicker', g(a.kicker.toUpperCase(), 'kicker'), X - .3, 1195, S.kicker, gc(a.kicker, C.kick));

    // Titre : 2 lignes à pleine taille, le corps diminue seulement si le texte ne tient pas
    const tt = typo(g(a.title, 'title')), hard = tt.split('\n').length;
    let size = 198, ls;
    for (;; size -= 3) { ls = wrap(tt, [700, size, -.047 * size], R - XT); if ((ls.length <= Math.max(2, hard) && ls.every(l => l.w <= R - XT)) || size <= 120) break; }
    ls = ls.slice(0, 4);
    const st = [700, size, -.047 * size], t0 = 1259 + .717 * size;
    ls.forEach((l, i) => { l.t = tt.slice(l.s, l.e).replace(/[ \n]+$/, ''); l.x = XT; l.y = t0 + i * .93 * size; });
    add('title', ls, st, gc(a.title, C.ink)).red = a.title ? a.red : [];
    const tb = ls[ls.length - 1].y, by = tb + 110;

    // Signature et date
    let x = X;
    const au = a.author ? 'Par ' + typo(a.author) : (ghost ? GHOST.author : ''), da = dateFr(a.date);
    if (au) { const b = one('author', au, X, by, S.by, gc(a.author, C.ink), a.author ? 4 : 0); x += b.lines[0].w; }
    if (au && da) { L.sep = {x: x + 41, y: by - 34, h: 36}; x += 82; }
    if (da) one('date', da, x, by, S.date, C.soft);

    // Paragraphes
    const y0 = by + 160; let y = y0, n = 0;
    L.count = [0, 0, 0]; L.fill = [0, 0, 0];
    L.base = Math.floor((MAXB - y0 - 2 * GAP) / LH + 1e-6) + 1;      // lignes disponibles à la taille normale, avec 3 paragraphes
    const T = a.p.map(raw => raw.trim() ? typo(raw.replace(/\n/g, ' ')) : ''), z = !a.brut && T.length === 3 && T.every(Boolean) ? stretch(T, MAXB - y0) : {r: 1, f: 1, full: false}, bst = [400, S.body[1] * z.r, 0], lh = LH * z.r * z.f, gap = GAP * z.r * z.f;
    a.p.forEach((raw, i) => {
      const has = !!T[i]; if (!has && !ghost) return;
      const t = has ? T[i] : GHOST['p' + i];
      if (n++) y += gap;
      const lines = wrap(t, bst, COL * (z.m ? z.m[i] : 1));
      if (has) { L.count[i] = lines.length; L.fill[i] = lines[lines.length - 1].w / COL; }
      lines.forEach((l, j) => { l.t = t.slice(l.s, l.e).replace(/ +$/, ''); l.x = X; l.y = y; const sp = l.t.split(' ').length - 1; if (sp && j < lines.length - 1) { l.gap = (JUST - l.w) / sp; l.w = JUST; } l.over = y > MAXB + .5; if (l.over && has) L.over++; y += lh; });
      add('p' + i, lines, bst, has ? C.ink : C.ghost);
    });
    L.total = L.count[0] + L.count[1] + L.count[2]; L.filled = T.filter(Boolean).length; L.full = z.full; L.scale = z.r;
    L.cap = z.full ? L.total : z.r < 1 ? L.total - L.over : L.base;

    // Pied de page
    const no = ed3(a.ed), ed = no ? 'ÉDITION ' + no.toUpperCase() : '', ew = ed ? width(ed, S.ed) - .73 : 0;
    if (ed) one('ed', ed, R - ew, 3382, S.ed, C.ink, 8 + no.length - a.ed.length);
    const se = 'PRESSE ÉCRITE';                    // mention fixe du modèle
    if (se) one('section', se, R - ew - (ed ? 96.5 : 0) - width(se, S.section) + 2.55, 3382, S.section, C.soft);
    return L;
  }

  function photo(c, img, p) {                      // recadrage « couvrir » + zoom + miroir + réglages
    const k = Math.max(W / img.width, PH / img.height) * p.z, w = img.width * k, h = img.height * k;
    c.save(); c.beginPath(); c.rect(0, 0, W, PH); c.clip();
    if (p.b !== 100 || p.c !== 100 || p.s !== 100) c.filter = `brightness(${p.b}%) contrast(${p.c}%) saturate(${p.s}%)`;
    c.imageSmoothingQuality = 'high';
    if (p.flip) { c.translate(W, 0); c.scale(-1, 1); }
    c.drawImage(img, (W - w) * p.x, (PH - h) * p.y, w, h);
    c.restore();
  }

  function paint(c, k, a, L, {img, logo, ghost}) {
    c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = C.bg; c.fillRect(0, 0, W, H);
    if (img) photo(c, img, a.photo);
    else { c.fillStyle = '#d8cdbd'; c.fillRect(0, 0, W, PH); if (ghost) { c.fillStyle = '#6d635a'; set(c, [700, 64, 0]); c.textAlign = 'center'; c.fillText('Dépose ta photo ici', W / 2, PH / 2 + 20); c.textAlign = 'left'; } }
    c.textBaseline = 'alphabetic';
    for (const b of L.blocks) {
      set(c, b.st);
      for (const l of b.lines) {
        const base = l.over && ghost ? C.kick : b.color, cuts = (b.red || []).map(([s, e]) => [Math.max(s, l.s) - l.s, Math.min(e, l.e) - l.s]).filter(([i, j]) => j > i);
        if (!cuts.length) { c.fillStyle = base; l.gap ? spread(c, b, l, px) : c.fillText(l.t, l.x, l.y); continue; }
        // Passages en couleur : la ligne entière est dessinée à travers des fenêtres, l'espacement ne bouge pas
        const at = i => i <= 0 ? -50 : i >= l.t.length ? W : l.x + width(l.t.slice(0, i), b.st);
        const part = (i, j, col) => { if (j <= i) return; const x = at(i); c.save(); c.beginPath(); c.rect(x, l.y - 2 * b.st[1], at(j) - x, 3 * b.st[1]); c.clip(); set(c, b.st); c.fillStyle = col; c.fillText(l.t, l.x, l.y); c.restore(); };
        let k0 = 0; for (const [i, j] of cuts) { part(k0, i, base); part(i, j, C.red); k0 = j; } part(k0, l.t.length, base);
      }
    }
    c.fillStyle = C.rule; if (L.sep) c.fillRect(L.sep.x, L.sep.y, 2.4, L.sep.h);
    c.fillRect(144, 3262, 2192, 2);
    if (logo) { c.imageSmoothingQuality = 'high'; c.drawImage(logo, 145, 3323, 529, 87.6); }
  }

  // Position d'un caractère sur la page, et caractère sous un point
  const px = (b, l, n) => l.x + width(l.t.slice(0, n), b.st) + (l.gap ? l.gap * (l.t.slice(0, n).split(' ').length - 1) : 0);
  // Dessine une ligne justifiée mot par mot, avec des espaces élargis
  function spread(c, b, l, px, i = 0) { while (i < l.t.length) { let j = l.t.indexOf(' ', i); if (j < 0) j = l.t.length; if (j > i) { const x = px(b, l, i); set(c, b.st); c.fillText(l.t.slice(i, j), x, l.y); } i = j + 1; } }
  const atWith = px => (b, i) => { i += b.off; let l = b.lines[0]; for (const q of b.lines) if (i >= q.s) l = q; return {l, x: px(b, l, Math.min(i - l.s, l.t.length))}; };
  const hitWith = px => (b, x, y) => {
    let l = b.lines[0]; for (const q of b.lines) if (y > q.y - b.st[1] * .95) l = q;
    let lo = 0; while (lo < l.t.length && (px(b, l, lo) + px(b, l, lo + 1)) / 2 < x) lo++;
    return Math.max(0, l.s + lo - b.off);
  };
  const at = atWith(px), hit = hitWith(px);
  const box = b => { const f = b.lines[0], z = b.lines[b.lines.length - 1], s = b.st[1]; return {x: f.x, y: f.y - s * .9, w: Math.max(...b.lines.map(l => l.w)), h: z.y - f.y + s * 1.15}; };
  const hasFont = () => { m.letterSpacing = '0px'; m.font = '400 100px "Helvetica Neue",monospace'; const a = m.measureText('iiiWWW').width; m.font = '400 100px monospace'; return a !== m.measureText('iiiWWW').width; };
  const ready = hasFont() ? Promise.resolve() : Promise.all(['400', '700'].map(w => document.fonts.load(w + ' 20px "Weazel Sans"', 'Aé'))).catch(() => {});
  return {W, H, PH, COL, S, SHORT: 650, GOAL: [5, 6, 5], NICE: [.93, 1.1], ready, set, px, spread, atWith, hitWith, layout, paint, wrap, counter, lone, CUTS, width, typo, at, hit, box, hasFont, ed3, dateFr};
})();
