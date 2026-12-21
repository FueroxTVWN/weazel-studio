// Annonces : on écrit dans l'aperçu en jeu, le texte codé à copier se met à jour dessous.
const ANNONCE = (() => {
  const $ = id => document.getElementById(id), KEY = 'weazel:annonce';
  const COL = [['', 'BLANC', '#f2f2f3', '#16181d'], ['r', 'ROUGE', '#fa4745', '#fff'], ['g', 'VERT', '#42d647', '#0d2a0e'], ['b', 'BLEU', '#4990ff', '#fff'], ['y', 'JAUNE', '#fdde40', '#2e2703'], ['p', 'VIOLET', '#a860ff', '#fff'], ['o', 'ORANGE', '#fb9136', '#2f1703']];
  const HEX = Object.fromEntries(COL.map(c => [c[0], c[2]]));
  // Polices : début des alphabets Unicode [A, a, 0]
  const FONT = [null, [0x1D5D4, 0x1D5EE, 0x1D7EC], [0x1D400, 0x1D41A, 0x1D7CE]], NAMES = [null, 'GRAS', 'SPECIAL'];   // GRAS par défaut, plus de texte normal

  /* ---------- Texte : une liste de caractères {t, c: couleur, f: police} ---------- */
  let T = [], sel = [0, 0], pin = null, past = [], future = [], last = '', lastT = 0, composing = false;
  const styled = (t, f) => { const g = FONT[f]; if (!g || t.length > 1) return t; const n = t.charCodeAt(0); return n >= 65 && n <= 90 ? String.fromCodePoint(g[0] + n - 65) : n >= 48 && n <= 57 ? String.fromCodePoint(g[2] + n - 48) : t; };
  const show = k => styled(k.t, k.f);
  const seg = window.Intl?.Segmenter ? new Intl.Segmenter('fr', {granularity: 'grapheme'}) : null;
  const split = s => seg ? [...seg.segment(s)].map(x => x.segment) : [...s];
  const LIG = {'Œ': 'OE', 'Æ': 'AE', 'Ø': 'O', 'Ł': 'L', 'Đ': 'D', 'ẞ': 'SS', '’': "'", '‘': "'", '\u00a0': ' ', '\u202f': ' ', '\t': ' '};

  // Lit un texte tapé, collé ou déjà codé : majuscules, sans accents, codes couleur et polices reconnus
  function read(s, base) {
    const out = []; let c = base.c;
    s = s.replace(/\r\n?/g, '\n').replace(/[\u200b\ufeff]/g, '');
    for (const part of s.split(/(~[a-z]~)/i)) {
      const m = /^~([a-z])~$/i.exec(part);
      if (m) { const k = m[1].toLowerCase(); if (k === 'n') out.push({t: '\n', c: '', f: 1}); else if (k in HEX) c = k; else if (k === 's' || k === 'w') c = ''; continue; }
      for (let g of split(part)) {
        let f = base.f || 1; const n = g.codePointAt(0);
        for (const i of [1, 2]) for (const [st, len, to] of [[FONT[i][0], 26, 65], [FONT[i][1], 26, 65], [FONT[i][2], 10, 48]]) if (n >= st && n < st + len) { g = String.fromCharCode(to + n - st); f = i; }
        if (g === '~') continue;
        if (/^\p{L}/u.test(g)) g = g.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
        g = LIG[g] ?? g;
        if (/^[\x00-\x7f]{2,}$/.test(g)) for (const x of g) out.push({t: x, c, f}); else if (g) out.push({t: g, c, f});
      }
    }
    return out;
  }
  const blank = k => k.t === ' ' || /\p{Extended_Pictographic}/u.test(k.t);
  // Texte codé : ~r~ROUGE~s~
  function code(list = T, nl = '\n') {
    let out = '', cur = '';
    list.forEach((k, i) => {
      let c = k.c; if (k.t === '\n') c = '';
      else if (blank(k)) { let j = i; while (list[j] && blank(list[j])) j++; c = list[j] && list[j].t !== '\n' && list[j].c === cur ? cur : ''; }   // espaces et émojis ne coûtent pas de code
      if (c !== cur) { if (cur) out += '~s~'; if (c) out += `~${c}~`; cur = c; }
      out += k.t === '\n' ? nl : show(k);
    });
    return out + (cur ? '~s~' : '');
  }

  /* ---------- Affichage dans l'aperçu ---------- */
  const ed = $('ed');
  function render(focus) {
    ed.textContent = ''; let sp = null, key = '';
    for (const k of T) { const id = k.t === '\n' ? key : k.c + k.f; if (!sp || id !== key) { sp = document.createElement('span'); sp.style.color = HEX[k.c]; sp.append(''); ed.append(sp); key = id; } sp.firstChild ? sp.firstChild.data += show(k) : sp.append(show(k)); }
    if (T.length && T[T.length - 1].t === '\n') ed.append(document.createElement('br'));
    if (focus) place();
    const nl = T.some(k => k.t === '\n'), txt = code(T, nl && $('nl').checked ? '~n~' : '\n');
    $('nl-row').hidden = !nl; $('code').textContent = txt; $('code').classList.toggle('vide', !txt); if (!txt) $('code').textContent = 'Le texte à copier apparaîtra ici.';
    $('copy').disabled = !txt; $('len').textContent = txt ? [...txt].length + ' caractères' : ''; $('copy').textContent = 'Copier';
    $('a-undo').disabled = !past.length; $('a-clear').disabled = !T.length; bar();
    try { localStorage.setItem(KEY, code()); } catch {}
  }
  const off = i => { let n = 0; for (let j = 0; j < i; j++) n += show(T[j]).length; return n; };
  function spot(n) { const w = document.createTreeWalker(ed, 4); let x, l = null; while (x = w.nextNode()) { l = x; if (n <= x.length) return [x, n]; n -= x.length; } return l ? [l, l.length] : [ed, 0]; }
  function place() { const s = getSelection(), a = spot(off(sel[0])), b = spot(off(sel[1])); s.setBaseAndExtent(a[0], a[1], b[0], b[1]); }
  function index(node, o) { const r = document.createRange(); r.selectNodeContents(ed); try { r.setEnd(node, o); } catch { return T.length; } let n = r.toString().length, i = 0; while (i < T.length && n > 0) n -= show(T[i++]).length; return i; }
  function grab() { const s = getSelection(); if (!s.rangeCount || !ed.contains(s.anchorNode)) return; const r = s.getRangeAt(0); sel = [index(r.startContainer, r.startOffset), index(r.endContainer, r.endOffset)]; }

  /* ---------- Modifications ---------- */
  function mark(kind) { const t = Date.now(); if (kind && kind === last && t - lastT < 800) { lastT = t; return; } last = kind; lastT = t; past.push(JSON.stringify([T, sel])); if (past.length > 200) past.shift(); future = []; }
  const step = (a, b) => { if (!a.length) return; b.push(JSON.stringify([T, sel])); [T, sel] = JSON.parse(a.pop()); last = ''; render(true); };
  const undo = () => step(past, future), redo = () => step(future, past);
  function swap(i, j, add, kind) { if (i === j && !add.length) return; mark(kind); pin = null; T.splice(i, j - i, ...add); sel = [i + add.length, i + add.length]; render(true); }
  function at(i, j = i) {                           // style de la prochaine lettre : celui choisi, sinon celui du texte voisin
    if (pin && pin.at === i) return {c: pin.c, f: pin.f};
    let k = j > i ? T[i] : null; for (let n = i - 1; !k && n >= 0; n--) if (T[n].t !== '\n') k = T[n];
    k ||= T[0]; return k ? {c: k.c, f: k.f} : {c: '', f: 1};
  }
  function setStyle(p) {
    const [i, j] = sel;
    if (i < j) { mark(); for (let n = i; n < j; n++) Object.assign(T[n], p); render(true); } else { pin = {...at(i), ...p, at: i}; ed.focus({preventScroll: true}); place(); bar(); }
  }
  function bar() {                                  // les boutons reflètent la sélection, ou le style de la prochaine lettre
    const part = T.slice(...sel).filter(k => k.t !== ' ' && k.t !== '\n'), all = k => part.length ? part.every(q => q[k] === part[0][k]) ? part[0][k] : null : at(sel[0])[k];
    const c = all('c'), f = all('f');
    document.querySelectorAll('#cols button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === c)); document.querySelectorAll('#fonts button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.f === f));
  }
  document.addEventListener('selectionchange', () => {
    if (composing || document.activeElement !== ed) return; grab(); if (pin && pin.at !== sel[0]) pin = null; bar();
  });
  ed.addEventListener('beforeinput', e => {
    const y = e.inputType; if (e.isComposing || y === 'insertCompositionText') return;
    if (y.startsWith('history')) return;            // géré par app.js
    e.preventDefault(); grab(); let [i, j] = sel; const r = e.getTargetRanges?.()[0];
    if (r && ed.contains(r.startContainer) && y !== 'insertFromPaste') { i = index(r.startContainer, r.startOffset); j = index(r.endContainer, r.endOffset); }
    if (y.startsWith('delete')) { if (i === j) { if (/Forward/.test(y)) j = Math.min(T.length, i + 1); else i = Math.max(0, i - 1); } return swap(i, j, [], 'sup'); }
    if (y === 'insertParagraph' || y === 'insertLineBreak') return swap(i, j, [{t: '\n', c: '', f: 1}]);
    const d = e.data ?? e.dataTransfer?.getData('text/plain'); if (d) swap(i, j, read(d, at(i, j)), y === 'insertText' ? 'txt' : '');
  });
  ed.addEventListener('compositionstart', () => { grab(); composing = true; });
  ed.addEventListener('compositionend', () => { composing = false; reconcile(); });
  ed.addEventListener('input', e => { if (!composing && !e.isComposing) reconcile(); });
  function reconcile() {                            // accents tapés avec ^ ou ¨, claviers de téléphone : compare la page au modèle
    const now = ed.textContent, was = T.map(show).join(''); if (now === was) return;
    const pre = T.map(show); let a = 0, x = 0; while (a < T.length && now.startsWith(pre[a], x)) x += pre[a++].length;
    let z = T.length, y = now.length; while (z > a && y - pre[z - 1].length >= x && now.endsWith(pre[z - 1], y)) y -= pre[--z].length;
    swap(a, z, read(now.slice(x, y), at(a, z)), 'txt'); if (now !== T.map(show).join('')) render(true);
  }
  const clip = e => { grab(); const l = T.slice(...sel); if (!l.length) return false; e.preventDefault(); e.clipboardData.setData('text/plain', code(l)); return true; };
  ed.addEventListener('copy', clip); ed.addEventListener('cut', e => { if (clip(e)) swap(sel[0], sel[1], []); });
  ed.addEventListener('paste', e => { e.preventDefault(); e.stopPropagation(); grab(); swap(sel[0], sel[1], read(e.clipboardData.getData('text/plain'), at(...sel))); });
  ed.addEventListener('dragstart', e => e.preventDefault());
  ed.addEventListener('drop', e => e.preventDefault());

  /* ---------- Boutons ---------- */
  $('fonts').innerHTML = NAMES.map((n, f) => n && `<button data-f="${f}">${[...n].map(c => styled(c, f)).join('')}</button>`).filter(Boolean).join('');
  $('cols').innerHTML = COL.map(([c, n, bg, fg]) => `<button data-c="${c}" style="background:${bg};color:${fg}">${n}</button>`).join('');
  for (const id of ['fonts', 'cols', 'emos', 'a-undo', 'a-clear']) $(id).addEventListener('mousedown', e => e.preventDefault());
  $('fonts').onclick = e => { const b = e.target.closest('button'); if (b) setStyle({f: +b.dataset.f}); };
  $('cols').onclick = e => { const b = e.target.closest('button'); if (b) setStyle({c: b.dataset.c}); };
  $('a-undo').onclick = undo; $('a-clear').onclick = () => { swap(0, T.length, []); ed.focus(); };
  $('nl').onchange = () => render();
  let ct = 0;
  $('copy').onclick = async () => {
    const t = $('code').textContent;
    try { await navigator.clipboard.writeText(t); $('copy').textContent = 'Copié'; }
    catch { getSelection().selectAllChildren($('code')); $('copy').textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Appuie sur ⌘C' : 'Appuie sur Ctrl+C'; }
    clearTimeout(ct); ct = setTimeout(() => { $('copy').textContent = 'Copier'; }, 2500);
  };

  /* ---------- Émojis ---------- */
  const TABS = ['Visages', 'Personnes', 'Nature', 'Nourriture', 'Lieux et transports', 'Loisirs', 'Objets', 'Symboles'];
  const USEFUL = [...split('📢🚨📰🎙️🚓🚑🚒🚁🚗🏍️🔧⛽🍔🍕🌮☕🍺🍷🎉🎵🎰🎁💰💵💎💼🏠🏢🏥🏖️📍📞📅⏰✅❌⚠️⛔🔥⭐✨❤️👉➡️🔴🟢🔵🟡')];
  let all = null, tab = -1, recent = []; try { recent = JSON.parse(localStorage.getItem('weazel:emojis')) || []; } catch {}
  const plain = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  function emojis() {
    const q = plain($('emo-q').value).trim().split(/\s+/).filter(Boolean), name = e => all?.find(x => x[0] === e)?.[3] || 'émoji';
    const near = e => { const l = ' ' + plain(e[3]) + ' '; return q.every(w => l.includes(' ' + w + ' ')) ? 2 : q.every(w => l.includes(' ' + w)) ? 1 : 0; };   // le nom exact d'abord
    let list = q.length ? (all || []).filter(e => q.every(w => (' ' + e[1]).includes(' ' + w))).sort((x, y) => near(y) - near(x)) : tab < 0 ? [...new Set([...recent, ...USEFUL])].map(e => [e, '', 0, name(e)]) : (all || []).filter(e => e[2] === tab);
    $('emos').textContent = ''; for (const e of list) { const b = document.createElement('button'); b.textContent = e[0]; b.title = b.ariaLabel = e[3]; $('emos').append(b); }
    if (!list.length) $('emos').textContent = all ? 'Aucun émoji trouvé.' : 'Chargement…';
  }
  $('emo-tab').innerHTML = '<option value="-1">Utiles et récents</option>' + TABS.map((t, i) => `<option value="${i}">${t}</option>`).join('');
  $('emo-tab').onchange = e => { tab = +e.target.value; $('emo-q').value = ''; emojis(); };
  $('emo-q').oninput = emojis;
  $('emos').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const t = b.textContent;
    recent = [t, ...recent.filter(x => x !== t)].slice(0, 12); try { localStorage.setItem('weazel:emojis', JSON.stringify(recent)); } catch {}
    swap(sel[0], sel[1], [{t, ...at(...sel)}]);
  };
  let ready = false;
  function open() {                                 // premier affichage de l'onglet
    if (!ready) { ready = true; fetch('emojis.json').then(r => r.json()).then(d => { all = d; emojis(); }).catch(() => { $('emo-q').disabled = $('emo-tab').disabled = true; }); emojis(); }
    if (!matchMedia('(pointer:coarse)').matches) { ed.focus({preventScroll: true}); place(); }
  }
  try { T = read(localStorage.getItem(KEY) || '', {c: '', f: 1}); } catch {}
  sel = [T.length, T.length]; render();
  return {open, undo, redo, read, code, get text() { return code(); }, get list() { return T; }};
})();
