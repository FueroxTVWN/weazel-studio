// Espace Direction (protégé par un code) : générateur de cartes de presse Weazel News.
// La carte vient de Carte_de_presse_Weazel_News.psd (2022 × 1276) : le fond est figé, on dessine par-dessus la photo et les champs.
const CARTE = (() => {
  const $ = id => document.getElementById(id), W = 2022, H = 1276, R = 72, KEY = 'weazel:carte', LAST = 'weazel:carte:dernier', OPEN = 'weazel:direction';
  const PH = {x: 90, y: 352, w: 510, h: 660}, GH = {x: 1662, y: 352, w: 270, h: 349}, HO = {x: 413, y: 815};
  // champ, x, ligne de base, taille, largeur maximale, texte d'exemple (comme dans le PSD)
  const F = [['nom', 674, 522, 132, 960, 'NOM'], ['prenom', 674, 728, 132, 960, 'PRÉNOM'], ['fonction', 675, 882, 84, 470, 'REPORTER'], ['numero', 1189, 882, 84, 740, 'WN-0001'], ['zone', 675, 1034, 76, 520, 'LSC / BC']];
  const INK = '#141820', FONT = 'Barlow Carte';
  const blank = n => ({nom: '', prenom: '', fonction: 'REPORTER', numero: n || 1, zone: 'LSC / BC', photo: {x: .5, y: .5, z: 1, flip: false}});
  let s = blank(), img = null, A = null, env = {}, ready = null, started = false, tries = 0, wait = 0, busy = false;

  /* ---------- Accès : un simple verrou, pas une vraie sécurité ---------- */
  const sum = t => [...'weazel/' + t].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const isOpen = () => { try { return sessionStorage.getItem(OPEN) === '1'; } catch { return false; } };
  function lock(on) { $('dir').classList.toggle('locked', on); $('t-direction').classList.toggle('ouvert', !on); try { on ? sessionStorage.removeItem(OPEN) : sessionStorage.setItem(OPEN, '1'); } catch {} if (on) { $('dir-code').value = ''; $('dir-err').textContent = ''; setTimeout(() => $('dir-code').focus(), 0); } else start(); }
  function tryCode() {
    const c = $('dir-code').value.trim(), err = $('dir-err');
    if (Date.now() < wait) return; if (!c) return $('dir-code').focus();
    if (sum(c) === 2730808084) { tries = 0; lock(false); return; }
    tries++; $('dir-code').value = ''; $('dir-code').focus();
    if (tries >= 3) { wait = Date.now() + 10000; $('dir-go').disabled = true; err.textContent = 'Code incorrect. Réessaie dans 10 secondes.'; setTimeout(() => { $('dir-go').disabled = false; if (Date.now() >= wait) err.textContent = ''; }, 10000); tries = 0; }
    else err.textContent = 'Code incorrect.';
  }

  /* ---------- Images et police ---------- */
  const pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  function load() {
    if (ready) return ready;
    const f = new FontFace(FONT, 'url(barlow-condensed-latin-800-normal.woff2)', {weight: '800'}); document.fonts.add(f);
    return ready = Promise.all([pic('carte-fond.jpg'), pic('carte-vide-photo.png'), pic('carte-vide-fantome.png'), pic('carte-holo.png'), pic('carte-masque-photo.png'), pic('carte-masque-fantome.png'), f.load().catch(() => null)])
      .then(([fond, vp, vf, holo, mp, mf]) => { A = {fond, vp, vf, holo, mp, mf}; });
  }

  /* ---------- Dessin ---------- */
  const up = t => String(t || '').toLocaleUpperCase('fr-FR').replace(/\s+/g, ' ').trim();
  const num = n => /^\d+$/.test(String(n)) ? 'WN-' + String(+n).padStart(4, '0') : up(n);
  const value = k => k === 'numero' ? num(s.numero) : up(s[k]);
  function framed(w, h, mask) {                     // la photo recadrée dans une forme (cadre ou fantôme)
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), iw = img.naturalWidth, ih = img.naturalHeight;
    const k = Math.max(w / iw, h / ih) * s.photo.z, dw = iw * k, dh = ih * k;
    x.imageSmoothingQuality = 'high';
    if (s.photo.flip) { x.translate(w, 0); x.scale(-1, 1); }
    x.drawImage(img, (w - dw) * s.photo.x, (h - dh) * s.photo.y, dw, dh);
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-in'; x.drawImage(mask, 0, 0, w, h);
    return c;
  }
  function fitText(x, t, size, max) { let z = size; x.font = `800 ${z}px "${FONT}"`; const w = x.measureText(t).width; if (w > max) { z = Math.max(size * .45, size * max / w); x.font = `800 ${z}px "${FONT}"`; } return z; }
  function paint(x, preview) {
    x.clearRect(0, 0, W, H); x.save(); x.beginPath(); x.roundRect(0, 0, W, H, R); x.clip();
    x.drawImage(A.fond, 0, 0);
    if (img) {
      x.drawImage(framed(PH.w, PH.h, A.mp), PH.x, PH.y);
      x.save(); x.globalAlpha = .6; x.globalCompositeOperation = 'luminosity'; x.drawImage(framed(GH.w, GH.h, A.mf), GH.x, GH.y); x.restore();
    } else { x.drawImage(A.vp, PH.x, PH.y); x.drawImage(A.vf, GH.x, GH.y); }
    x.drawImage(A.holo, HO.x, HO.y);
    x.textBaseline = 'alphabetic';
    for (const [k, fx, fy, size, max, ex] of F) {
      let t = value(k); x.fillStyle = INK;
      if (!t) { if (!preview) continue; t = ex; x.fillStyle = '#14182038'; }
      fitText(x, t, size, max); x.fillText(t, fx, fy);
    }
    x.restore();
  }
  let raf = 0;
  const draw = () => { if (!A || raf) return; raf = requestAnimationFrame(() => { raf = 0; paint($('cc').getContext('2d'), true); }); };

  /* ---------- Formulaire ---------- */
  const keep = () => { try { const {photo, ...o} = s; localStorage.setItem(KEY, JSON.stringify(o)); } catch {} };
  function fill() {
    for (const k of ['nom', 'prenom', 'fonction', 'zone']) $('c-' + k).value = s[k];
    $('c-numero').value = /^\d+$/.test(String(s.numero)) ? String(s.numero).padStart(4, '0') : s.numero; $('c-z').value = Math.round(s.photo.z * 100); $('c-oz').value = Math.round(s.photo.z * 100) + ' %';
    $('c-flip').setAttribute('aria-pressed', s.photo.flip); $('c-recenter').disabled = $('c-flip').disabled = $('c-z').disabled = !img;
    draw();
  }
  async function photo(file) {
    if (!file || !/^image\//.test(file.type)) return env.toast?.('Ce fichier n’est pas une image.');
    const u = URL.createObjectURL(file);
    try { const i = await pic(u); img = i; s.photo = {x: .5, y: .5, z: 1, flip: false}; fill(); } catch { env.toast?.('Cette image ne s’ouvre pas. Essaie en JPEG ou en PNG.'); URL.revokeObjectURL(u); }
  }
  const slug = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  async function exportPng() {
    if (busy || !A) return;
    if (!up(s.nom) && !up(s.prenom)) { env.toast?.('Écris au moins un nom ou un prénom.'); return $('c-nom').focus(); }
    busy = $('c-export').disabled = true;
    try {
      await load(); const c = document.createElement('canvas'); c.width = W; c.height = H; paint(c.getContext('2d'), false);
      const blob = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no({}), 'image/png'));
      const name = 'Carte-de-presse-' + ([slug(up(s.nom)), slug(s.prenom.trim())].filter(Boolean).join('-') || 'Weazel-News') + '.png';
      const done = await env.save(name, blob);
      if (/^\d+$/.test(String(s.numero))) try { localStorage.setItem(LAST, String(Math.max(+s.numero, +localStorage.getItem(LAST) || 0))); } catch {}
      if (done) env.toast?.('Carte exportée : ' + name);
    } catch (e) { if (e?.code !== 'declined') env.toast?.(e?.code === 'rate_limited' ? 'Une fenêtre d’enregistrement est déjà ouverte.' : 'L’export a échoué. Réessaie.'); }
    finally { busy = $('c-export').disabled = false; }
  }
  function fresh() { let n = 1; try { n = (+localStorage.getItem(LAST) || 0) + 1; } catch {} s = blank(n); img = null; keep(); fill(); $('c-nom').focus(); env.toast?.('Nouvelle carte, numéro ' + num(n) + '.'); }

  /* ---------- Recadrage dans l'aperçu ---------- */
  function at(e) { const r = $('cc').getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
  const inside = ([x, y], b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  function drag() {
    const cv = $('cc'); let d = null;
    cv.addEventListener('pointermove', e => { if (d) return; const p = at(e); cv.style.cursor = img && inside(p, PH) ? 'grab' : F.some(f => hit(p, f)) || inside(p, PH) ? 'pointer' : ''; });
    cv.addEventListener('pointerdown', e => {
      const p = at(e);
      if (!inside(p, PH)) { const f = F.find(f => hit(p, f)); if (f) $('c-' + f[0]).focus(); return; }
      if (!img) return $('c-file').click();
      const iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(PH.w / iw, PH.h / ih) * s.photo.z;
      d = {p, x: s.photo.x, y: s.photo.y, sx: PH.w - iw * k, sy: PH.h - ih * k}; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
    });
    cv.addEventListener('pointermove', e => {
      if (!d) return; const [x, y] = at(e), f = s.photo.flip ? -1 : 1, cl = v => Math.min(1, Math.max(0, v));
      s.photo.x = d.sx < -1 ? cl(d.x + f * (x - d.p[0]) / d.sx) : .5; s.photo.y = d.sy < -1 ? cl(d.y + (y - d.p[1]) / d.sy) : .5; draw();
    });
    const end = () => { if (d) { d = null; $('cc').style.cursor = ''; } }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('wheel', e => { if (!img || !inside(at(e), PH)) return; e.preventDefault(); s.photo.z = Math.min(3, Math.max(1, s.photo.z * (e.deltaY < 0 ? 1.06 : 1 / 1.06))); fill(); }, {passive: false});
  }
  const hit = ([x, y], [, fx, fy, size, max]) => x >= fx && x <= fx + max && y >= fy - size * .8 && y <= fy + size * .15;

  function start() {
    if (started) return draw(); started = true;
    try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && typeof o === 'object') for (const k of ['nom', 'prenom', 'fonction', 'zone', 'numero']) if (typeof o[k] === 'string' || typeof o[k] === 'number') s[k] = String(o[k]).slice(0, 40); } catch {}
    for (const k of ['nom', 'prenom', 'fonction', 'numero']) $('c-' + k).addEventListener('input', e => { s[k] = e.target.value; keep(); draw(); });
    $('c-zone').onchange = e => { s.zone = e.target.value; keep(); draw(); };
    $('c-numero').addEventListener('change', e => { const v = e.target.value.trim(); if (/^(WN-?)?\d+$/i.test(v)) { s.numero = String(+v.replace(/\D/g, '') || 1); e.target.value = s.numero.padStart(4, '0'); keep(); draw(); } });
    $('c-photo').onclick = () => $('c-file').click();
    $('c-file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) photo(f); };
    $('c-flip').onclick = () => { s.photo.flip = !s.photo.flip; fill(); };
    $('c-recenter').onclick = () => { s.photo = {...s.photo, x: .5, y: .5, z: 1}; fill(); };
    $('c-z').oninput = e => { s.photo.z = e.target.value / 100; $('c-oz').value = e.target.value + ' %'; draw(); };
    $('c-export').onclick = exportPng; $('c-new').onclick = fresh; $('c-lock').onclick = () => lock(true);
    drag(); fill();
    load().then(() => { const cv = $('cc'); cv.width = W; cv.height = H; draw(); }, () => env.toast?.('Le modèle de la carte n’a pas pu se charger.'));
  }

  $('dir-form').addEventListener('submit', e => { e.preventDefault(); tryCode(); });

  return {
    open(e) { env = e || env; const locked = !isOpen(); $('dir').classList.toggle('locked', locked); $('t-direction').classList.toggle('ouvert', !locked); if (locked) setTimeout(() => $('dir-code').focus(), 0); else start(); },
    drop(files) { if ($('dir').classList.contains('locked')) return; const f = [...files].find(f => /^image\//.test(f.type)); f ? photo(f) : env.toast?.('Dépose une image pour la photo de la carte.'); },
    paint: (x, preview) => paint(x, preview), state: () => s, ready: () => load(),
  };
})();
