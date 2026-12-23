// Bannière « Life » (LIFE-ARTICLE.psd, 2141 × 734) : la photo de l'article en haut, le bandeau Weazel News et le numéro d'édition en bas.
// Elle s'ouvre au moment de l'envoi sur Discord : l'employé ne règle que le placement de la photo, les réglages de l'image viennent de l'article.
const BANNIERE = (() => {
  const $ = id => document.getElementById(id), W = 2141, H = 734, PY = 563, STRIP = 554;
  const ED = {x: 2019.6, base: 702.5, top: 588, w: 214};          // numéro d'édition, centré, blanc (Impact dans le PSD)
  let A = null, ready = null, cur = null;

  const pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  function load() {
    if (ready) return ready;
    const f = new FontFace('Anton Weazel', 'url(anton-latin-400-normal.woff2)'); document.fonts.add(f);
    return ready = Promise.all([pic('banniere-bandeau.png'), f.load().catch(() => null)]).then(([strip]) => { A = {strip}; });
  }

  function paint(x, {img, photo: p, place: q, ed}) {
    x.clearRect(0, 0, W, H);
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.max(W / iw, PY / ih) * q.z, w = iw * k, h = ih * k;
    x.save(); x.beginPath(); x.rect(0, 0, W, PY); x.clip();
    if (p.b !== 100 || p.c !== 100 || p.s !== 100) x.filter = `brightness(${p.b}%) contrast(${p.c}%) saturate(${p.s}%)`;
    x.imageSmoothingQuality = 'high';
    if (p.flip) { x.translate(W, 0); x.scale(-1, 1); }
    x.drawImage(img, (W - w) * q.x, (PY - h) * q.y, w, h);
    x.restore();
    x.drawImage(A.strip, 0, STRIP);
    // numéro : même hauteur et même largeur que dans le PSD, quelle que soit la police trouvée
    x.save(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = '141px Impact, "Anton Weazel", sans-serif';
    const m = x.measureText(ed), up = m.actualBoundingBoxAscent || 116, s = (ED.base - ED.top) / up, wide = m.width * s, sx = wide > ED.w ? ED.w / wide : 1;
    x.translate(ED.x, ED.base); x.scale(s * sx, s); x.fillText(ed, 0, 0); x.restore();
  }

  let raf = 0;
  const draw = () => { if (!cur || raf) return; raf = requestAnimationFrame(() => { raf = 0; if (cur) paint($('ban-cv').getContext('2d'), cur); }); };
  function close(v) { if (!cur) return; const done = cur.done; cur = null; $('ban').hidden = true; done(v); }

  function at(e) { const r = $('ban-cv').getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
  let d = null;
  $('ban-cv').addEventListener('pointerdown', e => {
    const [x, y] = at(e); if (!cur || y > PY) return;
    const iw = cur.img.naturalWidth || cur.img.width, ih = cur.img.naturalHeight || cur.img.height, k = Math.max(W / iw, PY / ih) * cur.place.z;
    d = {x, y, px: cur.place.x, py: cur.place.y, sx: W - iw * k, sy: PY - ih * k}; $('ban-cv').setPointerCapture(e.pointerId); $('ban-cv').classList.add('drag');
  });
  $('ban-cv').addEventListener('pointermove', e => {
    if (!d || !cur) return; const [x, y] = at(e), f = cur.photo.flip ? -1 : 1, cl = v => Math.min(1, Math.max(0, v));
    cur.place.x = d.sx < -1 ? cl(d.px + f * (x - d.x) / d.sx) : .5; cur.place.y = d.sy < -1 ? cl(d.py + (y - d.y) / d.sy) : .5; draw();
  });
  const end = () => { d = null; $('ban-cv').classList.remove('drag'); };
  $('ban-cv').addEventListener('pointerup', end); $('ban-cv').addEventListener('pointercancel', end);
  $('ban-z').oninput = e => { if (!cur) return; cur.place.z = e.target.value / 100; $('ban-oz').value = e.target.value + ' %'; draw(); };
  $('ban-cv').addEventListener('wheel', e => { if (!cur) return; e.preventDefault(); cur.place.z = Math.min(3, Math.max(1, cur.place.z * (e.deltaY < 0 ? 1.06 : 1 / 1.06))); $('ban-z').value = Math.round(cur.place.z * 100); $('ban-oz').value = $('ban-z').value + ' %'; draw(); }, {passive: false});
  $('ban-reset').onclick = () => { if (!cur) return; cur.place = {x: .5, y: .5, z: 1}; $('ban-z').value = 100; $('ban-oz').value = '100 %'; draw(); };
  $('ban-no').onclick = () => close(null);
  $('ban').addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(null); } });
  $('ban').addEventListener('pointerdown', e => { if (e.target === $('ban')) close(null); });
  $('ban-ok').onclick = async () => {
    if (!cur) return; const c = document.createElement('canvas'); c.width = W; c.height = H; paint(c.getContext('2d'), cur);
    let blob = await new Promise(ok => c.toBlob(ok, 'image/png'));
    if (!blob || blob.size > 7.5e6) blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .92));
    close({blob, type: blob.type, place: {...cur.place}});
  };

  return {
    // Ouvre la fenêtre de validation ; rend {blob, place} ou null si l'employé annule.
    async ask({img, photo, place, ed}) {
      await load(); if (cur) close(null);
      return new Promise(done => {
        cur = {img, photo, ed, done, place: {x: .5, y: .5, z: 1, ...place}};
        $('ban-z').value = Math.round(cur.place.z * 100); $('ban-oz').value = $('ban-z').value + ' %'; $('ban-ed').textContent = ed;
        const cv = $('ban-cv'); cv.width = W; cv.height = H; $('ban').hidden = false; draw(); setTimeout(() => $('ban-ok').focus(), 0);
      });
    },
    paint, ready: load, open: () => !!cur,
  };
})();
