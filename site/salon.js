// Espace Direction, pages « Annonces » et « Liens » : même éditeur en markdown Discord, deux salons.
// Annonces : deux messages, la mention du rôle seule puis l'encadré ; le texte est vidé après l'envoi.
// Liens : un encadré enregistré, qu'on modifie quand on veut ; « Publier » en envoie un nouveau, sans mention.
const SALON = (() => {
  const $ = id => document.getElementById(id), ROLE = '1568208757362528326', MAX = 4096, MAXT = 256, RED = 0xCC201B;
  const ta = $('s-text'), ti = $('s-title');
  let sending = false, sure = 0, pinged = 0, all = null, env = {}, cur = 'annonces';
  const PAGES = {
    annonces: {key: 'weazel:salon', titre: 'Annonce Discord', vide: 'Ton annonce s’affiche ici.', aide: 'Écris ton annonce ici. Sélectionne un mot et clique sur un bouton pour le mettre en forme.', bouton: 'Envoyer l’annonce', effacer: 'Effacer', pied: 'Weazel News · La Direction', salon: 'le lien du salon des annonces'},
    liens: {key: 'weazel:liens', titre: 'Liens', vide: 'Tes liens s’affichent ici.', aide: '- [Nom du lien](https://…)\nPour ajouter un lien, écris son nom, sélectionne-le et clique sur « Lien ».', bouton: 'Publier', effacer: 'Revenir à la version publiée', pied: 'Weazel News', salon: 'le lien du salon des liens'}
  };
  const st = {annonces: {h: '', t: ''}, liens: {h: '', t: '', updated: 0, pub: null}};         // pub : dernière version publiée {h, t, at}
  const toast = (...a) => env.toast?.(...a);

  /* ---------- Markdown de Discord, pour l'aperçu ---------- */
  const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function inline(s) {
    const hold = [], put = h => `\uE000${hold.push(h) - 1}\uE001`;          // morceaux déjà traités, mis de côté
    s = s.replace(/[\uE000\uE001]/g, '').replace(/(`+)([^`](?:.*?[^`])?)\1(?!`)/gs, (m, q, t) => put(`<code>${esc(t.trim())}</code>`)).replace(/\\([*_~`|>#\\[\]()-])/g, (m, c) => put(esc(c)));
    s = esc(s).replace(/\[([^\[\]\n]+)\]\((?:&lt;)?(https?:\/\/[^\s()]+?)(?:&gt;)?\)/g, (m, t, u) => put(`<a title="${u}">`) + t + put('</a>')).replace(/https?:\/\/[^\s\uE000]+/g, u => put(`<a>${u}</a>`));
    s = s.replace(/\*\*\*(.+?)\*\*\*/gs, '<b><i>$1</i></b>').replace(/\*\*(.+?)\*\*(?!\*)/gs, '<b>$1</b>').replace(/__(.+?)__(?!_)/gs, '<u>$1</u>').replace(/~~(.+?)~~/gs, '<s>$1</s>').replace(/\|\|(.+?)\|\|/gs, '<span class="sp">$1</span>')
      .replace(/\*(?=\S)([^*]+?)\*/gs, '<i>$1</i>').replace(/(^|[^\w])_(?=\S)([^_]+?)_(?!\w)/gs, '$1<i>$2</i>');
    for (let i = 0; i < 4 && s.includes('\uE000'); i++) s = s.replace(/\uE000(\d+)\uE001/g, (m, n) => hold[n]);
    return s;
  }
  function lines(t) {
    let h = '', buf = []; const flush = () => { if (buf.length) h += `<div class="p">${inline(buf.join('\n')) || '<br>'}</div>`; buf = []; }, L = t.split('\n');
    for (let i = 0; i < L.length; i++) {
      const l = L[i]; let m;
      if (m = /^>>> ([\s\S]*)/.exec(l)) { flush(); h += `<blockquote>${lines([m[1], ...L.slice(i + 1)].join('\n'))}</blockquote>`; return h; }
      if (/^> /.test(l)) { flush(); const q = []; while (i < L.length && /^> /.test(L[i])) q.push(L[i++].slice(2)); i--; h += `<blockquote>${lines(q.join('\n'))}</blockquote>`; continue; }
      if (m = /^(#{1,3}) +(\S.*)/.exec(l)) { flush(); h += `<div class="h${m[1].length}">${inline(m[2])}</div>`; continue; }
      if (m = /^-# +(\S.*)/.exec(l)) { flush(); h += `<div class="sub">${inline(m[1])}</div>`; continue; }
      if (m = /^( *)([-*]|\d{1,3}\.) +(\S.*)/.exec(l)) { flush(); const d = Math.min(4, m[1].length >> 1); h += `<div class="li" style="margin-left:${d * 20}px"><span>${/\d/.test(m[2]) ? m[2] : d ? '◦' : '•'}</span><div>${inline(m[3])}</div></div>`; continue; }
      buf.push(l);
    }
    flush(); return h;
  }
  const html = md => md.split(/(```[\s\S]+?```)/).map(b => { const m = /^```(?:[\w+-]+\n)?\n?([\s\S]+?)\n?```$/.exec(b); return m ? `<pre>${esc(m[1])}</pre>` : b ? lines(b.replace(/^\n|\n$/g, '')) : ''; }).join('');

  /* ---------- Édition ---------- */
  function insert(a, b, t) {                                  // passe par le navigateur : Annuler (Ctrl+Z) continue de marcher
    ta.focus(); ta.setSelectionRange(a, b);
    if (t === '' ? a !== b && !document.execCommand('delete') : !document.execCommand('insertText', false, t)) { ta.setRangeText(t, a, b, 'end'); draw(); }
  }
  function around(m, sample) {
    let a = ta.selectionStart, b = ta.selectionEnd; const v = ta.value, n = m.length; while (a < b && /\s/.test(v[a])) a++; while (b > a && /\s/.test(v[b - 1])) b--;
    const t = v.slice(a, b);
    if (t.length > 2 * n && t.startsWith(m) && t.endsWith(m)) { insert(a, b, t.slice(n, -n)); return ta.setSelectionRange(a, b - 2 * n); }
    if (t && v.slice(a - n, a) === m && v.slice(b, b + n) === m && !(m === '*' && v[a - 2] === '*' && v[a - 3] !== '*')) { insert(a - n, b + n, t); return ta.setSelectionRange(a - n, b - n); }
    const x = t || sample; insert(a, b, m + x + m); ta.setSelectionRange(a + n, a + n + x.length);
  }
  const PRE = /^(?:#{1,3} +|-# +|> |[-*] +|\d{1,3}\. +)/;
  function before(p) {                                        // début de ligne : titre, liste, citation… un second clic l'enlève
    const v = ta.value, a = v.lastIndexOf('\n', ta.selectionStart - 1) + 1, e = v.indexOf('\n', Math.max(a, ta.selectionEnd - (ta.selectionEnd > ta.selectionStart && v[ta.selectionEnd - 1] === '\n' ? 1 : 0))), b = e < 0 ? v.length : e;
    const L = v.slice(a, b).split('\n'), has = l => p === '1. ' ? /^\d{1,3}\. /.test(l) : l.startsWith(p), off = L.filter(l => l.trim()).length > 0 && L.every(l => !l.trim() || has(l)); let n = 0;
    const out = L.map(l => !l.trim() && L.length > 1 ? l : (off ? '' : p === '1. ' ? ++n + '. ' : p) + l.replace(PRE, '')).join('\n'); insert(a, b, out); ta.setSelectionRange(L.length > 1 ? a : a + out.length, a + out.length);
  }
  const ACT = {
    gras: () => around('**', 'texte en gras'), italique: () => around('*', 'texte en italique'), souligne: () => around('__', 'texte souligné'), barre: () => around('~~', 'texte barré'), cache: () => around('||', 'texte masqué'), code: () => around('`', 'code'),
    h1: () => before('# '), h2: () => before('## '), h3: () => before('### '), petit: () => before('-# '), liste: () => before('- '), num: () => before('1. '), cite: () => before('> '),
    bloc: () => { const a = ta.selectionStart, b = ta.selectionEnd, v = ta.value, t = v.slice(a, b) || 'texte', p = a && v[a - 1] !== '\n' ? '\n' : ''; insert(a, b, `${p}\`\`\`\n${t}\n\`\`\`\n`); ta.setSelectionRange(a + p.length + 4, a + p.length + 4 + t.length); },
    lien: () => { const a = ta.selectionStart, b = ta.selectionEnd, t = ta.value.slice(a, b) || 'texte du lien'; insert(a, b, `[${t}](https://)`); ta.setSelectionRange(a + t.length + 3, a + t.length + 11); },
    emoji: () => { const e = $('s-emo'); e.hidden = !e.hidden; $('s-emo-b').setAttribute('aria-expanded', !e.hidden); if (!e.hidden) { emojis(); $('s-emo-q').focus(); } }
  };
  $('s-tools').addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });      // garde la sélection du texte
  $('s-tools').addEventListener('click', e => { const b = e.target.closest('button'); if (b) ACT[b.dataset.a](); });
  ta.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && !e.altKey) { const f = {b: 'gras', i: 'italique', u: 'souligne'}[k]; if (f) { e.preventDefault(); ACT[f](); } return; }
    if (k === 'enter' && !e.shiftKey && !e.isComposing && ta.selectionStart === ta.selectionEnd) {               // une liste continue toute seule
      const c = ta.selectionStart, a = ta.value.lastIndexOf('\n', c - 1) + 1, m = /^( *)([-*]|\d{1,3}\.) (.*)$/.exec(ta.value.slice(a, c)); if (!m) return; e.preventDefault();
      m[3].trim() ? insert(c, c, '\n' + m[1] + (/\d/.test(m[2]) ? parseInt(m[2], 10) + 1 + '.' : m[2]) + ' ') : insert(a, c, '');
    }
  });
  const flat = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), USEFUL = '📢 📣 🚨 ⚠️ ✅ ❌ ℹ️ 📌 📅 🕒 📍 📰 🎥 📸 🎙️ 🎉 🎄 🎁 🏆 💼 💰 📈 👥 🤝 👏 🙏 ❤️ 🔥 ⭐ 👉'.split(' ');
  function emojis() {
    if (!all) { all = []; fetch('emojis.json').then(r => r.json()).then(d => { all = d; emojis(); }).catch(() => {}); }
    const q = flat($('s-emo-q').value).trim().split(/\s+/).filter(Boolean), l = q.length ? all.filter(e => q.every(w => (' ' + e[1]).includes(' ' + w))).slice(0, 80).map(e => [e[0], e[3]]) : USEFUL.map(e => [e, all.find(x => x[0] === e)?.[3] || 'émoji']), box = $('s-emos');
    box.textContent = l.length ? '' : 'Aucun émoji trouvé.'; for (const [e, n] of l) { const b = document.createElement('button'); b.textContent = e; b.title = b.ariaLabel = n; box.append(b); }
  }
  $('s-emo-q').oninput = emojis;
  $('s-emos').onclick = e => { const b = e.target.closest('button'); if (b) insert(ta.selectionStart, ta.selectionEnd, b.textContent); };
  $('s-emo').addEventListener('keydown', e => { if (e.key === 'Escape') { ACT.emoji(); ta.focus(); } });

  /* ---------- Aperçu, brouillon ---------- */
  const same = () => { const {h, t, pub} = st.liens; return !!pub && pub.h === h.trim() && pub.t === t.trim(); };
  const when = at => { const d = new Date(at); return d.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long'}) + ' à ' + d.toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'}); };
  function draw() {
    const p = PAGES[cur], t = ta.value, h = ti.value.trim(), n = t.trim().length, L = cur === 'liens'; $('s-h').innerHTML = inline(h); $('s-h').hidden = !h; $('s-body').innerHTML = n ? html(t.trim()) : h ? '' : `<div class="vide">${p.vide}</div>`;
    $('s-len').textContent = `${n} / ${MAX}`; $('s-len').className = 'cnt' + (n > MAX ? ' no' : ''); $('s-send').disabled = sending || !n && !h || n > MAX;
    $('s-clear').disabled = sending || (L ? !st.liens.pub || same() : !ta.value && !ti.value);
    const pub = st.liens.pub; $('s-state').hidden = !L; $('s-state').textContent = !L ? '' : !pub ? 'Jamais publié.' : `Publié le ${when(pub.at)}.` + (same() ? '' : ' Modifications enregistrées, pas encore publiées.');
  }
  const local = m => { try { localStorage.setItem(PAGES[m].key, JSON.stringify(st[m])); } catch {} };
  function edited(m = cur) { if (m === 'liens') { st.liens.updated = Date.now(); keep(); } local(m); if (m === cur) draw(); }
  function set(h, t, m = cur) { st[m].h = h; st[m].t = t; if (m === cur) { ti.value = h; ta.value = t; } edited(m); }
  function calm() { sure = 0; $('s-send').classList.remove('sure'); $('s-send').textContent = sending ? 'Envoi…' : PAGES[cur].bouton; }
  for (const e of [ta, ti]) e.addEventListener('input', () => { if (sure) calm(); st[cur].h = ti.value; st[cur].t = ta.value; edited(); });
  $('s-clear').onclick = () => {
    const m = cur, o = [ti.value, ta.value], pub = st.liens.pub; if (sure) calm();
    if (m === 'liens') { if (!pub) return; set(pub.h, pub.t); toast('Version publiée remise en place.', [['Annuler', () => set(...o, m)]]); }
    else { set('', ''); toast('Annonce effacée.', [['Annuler', () => set(...o, m)]]); }
  };

  /* ---------- Liens : sauvegarde durable (base de l'app sur Mac, fichier sur Windows) ---------- */
  let store = null, seen = false, timer = 0;
  const okDoc = o => o && typeof o === 'object' && typeof o.h === 'string' && typeof o.t === 'string';
  async function pull() {                                    // reprend la version enregistrée si elle est plus récente
    if (!store) return; let o; try { o = await store.get(); } catch { return; } seen = true;
    if (okDoc(o) && (o.updated || 0) > st.liens.updated) {
      st.liens = {h: o.h.slice(0, MAXT), t: o.t, updated: o.updated, pub: okDoc(o.pub) ? {h: o.pub.h, t: o.pub.t, at: +o.pub.at || 0} : null}; local('liens');
      if (cur === 'liens' && !sending) { ti.value = st.liens.h; ta.value = st.liens.t; draw(); }
    } else if (st.liens.updated > (o?.updated || 0)) keep();
  }
  function keep() { clearTimeout(timer); timer = setTimeout(push, 500); }
  let chain = Promise.resolve();
  function push() { clearTimeout(timer); if (!store || !seen) return chain; const o = JSON.parse(JSON.stringify(st.liens)); return chain = chain.then(() => store.set(o)).catch(() => {}); }
  addEventListener('pagehide', () => push()); document.addEventListener('visibilitychange', () => { if (document.hidden) push(); });

  /* ---------- Envoi ---------- */
  const WHY = {limite: 'Discord demande d’attendre un peu.', lien: 'Le lien Discord ne marche plus. Le webhook a peut-être été supprimé.', reseau: 'Pas de connexion à internet.'};
  function confirm(text) { sure = Date.now(); $('s-send').classList.add('sure'); $('s-send').textContent = text; const s = sure; setTimeout(() => { if (sure === s) calm(); }, 5000); }
  async function send() {
    const m = cur, p = PAGES[m], L = m === 'liens', go = env.sender?.(m), h = ti.value.trim().slice(0, MAXT), t = ta.value.trim(); if (sending || !h && !t || t.length > MAX) return;
    if (!go) return toast(`L’envoi ne marche que dans l’app installée, une fois ${p.salon} ajouté.`);
    if (!sure && !L) return confirm('Confirmer : le rôle sera notifié');
    if (!sure && same()) return confirm('Rien n’a changé : publier quand même');
    sending = true; calm(); draw(); ta.readOnly = ti.readOnly = true;
    try {
      if (!L && Date.now() - pinged > 600000) { await go('mention', ROLE); pinged = Date.now(); }               // après un échec, le rôle n'est pas notifié une seconde fois
      await go('embed', {...(h && {title: h}), ...(t && {description: t}), color: RED, footer: {text: p.pied}, timestamp: new Date().toISOString()});
      if (L) { st.liens.pub = {h, t, at: Date.now()}; edited('liens'); push(); toast('Liens publiés sur Discord.'); }
      else { pinged = 0; set('', '', m); toast('Annonce envoyée sur Discord.', [['Reprendre le texte', () => set(h, t, m)]]); }
    } catch (e) { const w = WHY[e?.code] || 'Discord a refusé l’envoi.'; toast(!L && pinged ? `La mention est partie, mais pas l’annonce. ${w} Renvoie-la : le rôle ne sera pas notifié une seconde fois.` : `Rien n’est parti. ${w}`); }
    finally { sending = false; ta.readOnly = ti.readOnly = false; calm(); draw(); }
  }
  $('s-send').onclick = send;

  /* ---------- Pages de l'espace Direction ---------- */
  const isOn = () => $('dir').classList.contains('p-annonces');
  function show(n) {
    const a = n in PAGES; $('dir').classList.toggle('p-annonces', a); $('dir').classList.toggle('p-liens', n === 'liens'); for (const k of ['carte', 'annonces', 'liens']) $('dt-' + k).setAttribute('aria-pressed', k === n); if (!a) return;
    cur = n; const p = PAGES[n]; $('s-t').textContent = p.titre; ta.placeholder = p.aide; $('s-clear').textContent = p.effacer; $('s-foot').textContent = p.pied; ti.value = st[n].h; ta.value = st[n].t; calm(); draw(); if (n === 'liens') pull();
  }
  function page(n) { if (sending) return; show(n); try { sessionStorage.setItem('weazel:direction:page', n); } catch {} if (n in PAGES) ta.focus(); }
  for (const k of ['carte', 'annonces', 'liens']) $('dt-' + k).onclick = () => page(k);
  for (const m in PAGES) try { const o = JSON.parse(localStorage.getItem(PAGES[m].key) || 'null'); if (okDoc(o)) { st[m].h = o.h.slice(0, MAXT); st[m].t = o.t; if (m === 'liens') { st.liens.updated = +o.updated || 0; st.liens.pub = okDoc(o.pub) ? o.pub : null; } } } catch {}
  let first = 'carte'; try { first = sessionStorage.getItem('weazel:direction:page') || first; } catch {} show(first in PAGES ? first : 'carte');
  return {isOn, page, use: e => { env = e; }, store: x => { store = x; pull(); }};
})();
