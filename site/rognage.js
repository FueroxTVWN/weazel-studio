// Image de l'article rognée au format écran (16:9, comme une miniature YouTube), avec les réglages de l'article.
// S'ouvre après la bannière, au moment de l'envoi sur Discord.
const ROGNAGE = (() => {
  const $ = id => document.getElementById(id), OW = 1280, OH = 720, R = OH / OW, MAXP = 1400;
  let cur = null, P = null;               // P : aperçu (image réglée, réduite), ses dimensions et son échelle

  const dims = img => [img.naturalWidth || img.width, img.naturalHeight || img.height];
  const filt = p => p.b !== 100 || p.c !== 100 || p.s !== 100 ? `brightness(${p.b}%) contrast(${p.c}%) saturate(${p.s}%)` : 'none';
  // Dessine la zone (x, y, w, h) de l'image telle qu'on la voit dans l'article (réglages et miroir appliqués) dans un rectangle de destination
  function shot(x, img, p, [sx, sy, sw, sh], dw, dh) {
    const [iw] = dims(img); x.save(); x.filter = filt(p); x.imageSmoothingQuality = 'high';
    if (p.flip) { x.translate(dw, 0); x.scale(-1, 1); sx = iw - sx - sw; }
    x.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh); x.restore();
  }
  const full = img => { const [iw, ih] = dims(img); let w = iw, h = w * R; if (h > ih) { h = ih; w = h / R; } return {x: (iw - w) / 2, y: (ih - h) / 2, w}; };
  function fix(c) {                         // garde le cadre dans l'image, au bon format
    const [iw, ih] = dims(cur.img), max = Math.min(iw, ih / R), min = Math.min(max, Math.max(160, iw * .12));
    c.w = Math.min(max, Math.max(min, c.w)); c.x = Math.min(iw - c.w, Math.max(0, c.x)); c.y = Math.min(ih - c.w * R, Math.max(0, c.y)); return c;
  }

  let raf = 0;
  const draw = () => { if (!cur || raf) return; raf = requestAnimationFrame(() => { raf = 0; if (cur) paint(); }); };
  function paint() {
    const cv = $('cut-cv'), x = cv.getContext('2d'), k = P.k, c = cur.cut, rx = c.x * k, ry = c.y * k, rw = c.w * k, rh = c.w * R * k;
    x.clearRect(0, 0, cv.width, cv.height); x.drawImage(P.c, 0, 0);
    x.save(); x.fillStyle = '#000000a6'; x.beginPath(); x.rect(0, 0, cv.width, cv.height); x.rect(rx, ry, rw, rh); x.fill('evenodd');
    const u = cv.width / 900; x.strokeStyle = '#fff'; x.lineWidth = 2 * u; x.strokeRect(rx, ry, rw, rh);
    x.strokeStyle = '#ffffff66'; x.lineWidth = u; x.beginPath(); for (const t of [1 / 3, 2 / 3]) { x.moveTo(rx + rw * t, ry); x.lineTo(rx + rw * t, ry + rh); x.moveTo(rx, ry + rh * t); x.lineTo(rx + rw, ry + rh * t); } x.stroke();
    x.fillStyle = '#fff'; const s = 14 * u; for (const [px, py] of corners(rx, ry, rw, rh)) x.fillRect(px - s / 2, py - s / 2, s, s);
    x.restore();
  }
  const corners = (x, y, w, h) => [[x, y], [x + w, y], [x, y + h], [x + w, y + h]];
  function at(e) { const r = $('cut-cv').getBoundingClientRect(); return [(e.clientX - r.left) / r.width * P.w / P.k, (e.clientY - r.top) / r.height * P.h / P.k]; }   // en pixels de l'image
  let d = null;
  $('cut-cv').addEventListener('pointerdown', e => {
    if (!cur) return; const [x, y] = at(e), c = cur.cut, h = c.w * R, r = $('cut-cv').getBoundingClientRect(), near = 22 * P.w / P.k / r.width;
    const i = corners(c.x, c.y, c.w, h).findIndex(([px, py]) => Math.abs(px - x) < near && Math.abs(py - y) < near);
    if (i >= 0) { const ox = i % 2 ? c.x : c.x + c.w, oy = i < 2 ? c.y + h : c.y; d = {mode: 'size', ox, oy, sx: i % 2 ? 1 : -1, sy: i < 2 ? -1 : 1}; }
    else if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + h) d = {mode: 'move', x, y, cx: c.x, cy: c.y};
    else return;
    $('cut-cv').setPointerCapture(e.pointerId); e.preventDefault();
  });
  $('cut-cv').addEventListener('pointermove', e => {
    if (!cur) return; const [x, y] = at(e), c = cur.cut;
    if (!d) { const h = c.w * R, r = $('cut-cv').getBoundingClientRect(), near = 22 * P.w / P.k / r.width; $('cut-cv').style.cursor = corners(c.x, c.y, c.w, h).some(([px, py]) => Math.abs(px - x) < near && Math.abs(py - y) < near) ? 'nwse-resize' : x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + h ? 'move' : ''; return; }
    if (d.mode === 'move') { c.x = d.cx + x - d.x; c.y = d.cy + y - d.y; fix(c); }
    else {                                   // coin opposé fixe, le format reste 16:9
      const [iw, ih] = dims(cur.img), room = Math.min(d.sx > 0 ? iw - d.ox : d.ox, (d.sy > 0 ? ih - d.oy : d.oy) / R);
      const w = Math.min(room, Math.max(Math.min(room, 160), Math.max((x - d.ox) * d.sx, (y - d.oy) * d.sy / R)));
      c.w = w; c.x = d.sx > 0 ? d.ox : d.ox - w; c.y = d.sy > 0 ? d.oy : d.oy - w * R; fix(c);
    }
    draw();
  });
  const end = () => { d = null; }; $('cut-cv').addEventListener('pointerup', end); $('cut-cv').addEventListener('pointercancel', end);
  $('cut-cv').addEventListener('wheel', e => {
    if (!cur) return; e.preventDefault(); const c = cur.cut, cx = c.x + c.w / 2, cy = c.y + c.w * R / 2;
    c.w *= e.deltaY < 0 ? 1 / 1.06 : 1.06; fix(c); c.x = cx - c.w / 2; c.y = cy - c.w * R / 2; fix(c); draw();
  }, {passive: false});
  $('cut-all').onclick = () => { if (!cur) return; cur.cut = full(cur.img); draw(); };

  function close(v) { if (!cur) return; const done = cur.done; cur = null; P = null; $('cut').hidden = true; done(v); }
  $('cut-no').onclick = () => close(null);
  $('cut').addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(null); } });
  $('cut').addEventListener('pointerdown', e => { if (e.target === $('cut')) close(null); });
  $('cut-ok').onclick = async () => {
    if (!cur) return; const c = cur.cut, o = document.createElement('canvas'); o.width = OW; o.height = OH;
    shot(o.getContext('2d'), cur.img, cur.photo, [c.x, c.y, c.w, c.w * R], OW, OH);
    let blob = await new Promise(ok => o.toBlob(ok, 'image/jpeg', .92));
    const [iw, ih] = dims(cur.img); close({blob, type: 'image/jpeg', cut: {x: c.x / iw, y: c.y / ih, w: c.w / iw}});
  };

  return {
    // Rend {blob, cut} (cadre en fractions de l'image) ou null si l'employé annule.
    ask({img, photo, cut}) {
      if (cur) close(null);
      return new Promise(done => {
        const [iw, ih] = dims(img), k = Math.min(1, MAXP / Math.max(iw, ih)), w = Math.round(iw * k), h = Math.round(ih * k);
        const pc = document.createElement('canvas'); pc.width = w; pc.height = h; shot(pc.getContext('2d'), img, photo, [0, 0, iw, ih], w, h);
        P = {c: pc, w, h, k}; cur = {img, photo, done, cut: full(img)};
        if (cut && [cut.x, cut.y, cut.w].every(Number.isFinite)) cur.cut = fix({x: cut.x * iw, y: cut.y * ih, w: cut.w * iw});
        const cv = $('cut-cv'); cv.width = w; cv.height = h; $('cut').hidden = false; draw(); setTimeout(() => $('cut-ok').focus(), 0);
      });
    },
    open: () => !!cur,
  };
})();
