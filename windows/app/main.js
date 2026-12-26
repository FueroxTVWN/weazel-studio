// Weazel Studio pour Windows : ouvre l'interface de web/ et garde tout sur ce PC.
const {app, BrowserWindow, Menu, dialog, ipcMain, nativeTheme, net, protocol, safeStorage, shell} = require('electron');
const path = require('path'), fs = require('fs/promises'), {pathToFileURL} = require('url'), crypto = require('crypto'), update = require('./maj.js');

app.setName('Weazel Studio');
if (!app.requestSingleInstanceLock()) app.quit();
protocol.registerSchemesAsPrivileged([{scheme: 'app', privileges: {standard: true, secure: true, supportFetchAPI: true}}]);

const WEB = path.join(__dirname, 'web'), dir = (...p) => path.join(app.getPath('userData'), 'donnees', ...p);
const LINKS = {claude: 'https://claude.ai/new', cles: 'https://platform.claude.com/settings/keys'};
const okId = id => { if (typeof id !== 'string' || !/^[a-z0-9-]{1,80}$/i.test(id)) throw new Error('Identifiant invalide'); return id; };
let win = null;

async function write(file, data) {                  // écrit à côté puis remplace : un arrêt brutal n'abîme pas l'article
  await fs.mkdir(path.dirname(file), {recursive: true}); const tmp = file + '.' + crypto.randomUUID() + '.tmp';
  await fs.writeFile(tmp, data); await fs.rename(tmp, file);
}
const readJson = f => fs.readFile(f, 'utf8').then(JSON.parse).catch(() => null);

/* ---------- Clé API : chiffrée par Windows, jamais renvoyée à l'interface ---------- */
let memKey = '';
async function getKey() {
  if (memKey) return memKey; const c = await readJson(dir('reglages.json')); if (!c?.cle) return '';
  try { return memKey = safeStorage.decryptString(Buffer.from(c.cle, 'base64')); } catch { return ''; }
}
async function setKey(k) {
  memKey = String(k || '').trim();
  const safe = memKey && safeStorage.isEncryptionAvailable();
  await write(dir('reglages.json'), JSON.stringify(safe ? {cle: safeStorage.encryptString(memKey).toString('base64')} : {}));
  return !!memKey;
}
// Envoi sur Discord : le lien du webhook est ajouté au moment de la fabrication (secret GitHub), jamais dans le code public
const lien = k => { try { const u = require('./discord.json')[k]; return /^https:\/\/(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(u) ? u : ''; } catch { return ''; } }, HOOK = lien('url'), SALONS = {annonces: lien('annonces'), liens: lien('liens')};
const hook = () => !app.isPackaged && process.env.STUDIO_TEST_DISCORD || HOOK;
// Direction : annonces (la mention du rôle, seule, puis l'encadré) et liens (l'encadré)
const salon = n => Object.hasOwn(SALONS, n) ? !app.isPackaged && process.env['STUDIO_TEST_' + n.toUpperCase()] || SALONS[n] : '';
const etat = r => r.ok ? 'ok' : r.status === 400 ? 'format' : r.status === 413 ? 'lourd' : r.status === 429 ? 'limite' : r.status === 404 || r.status === 401 ? 'lien' : 'discord';
async function annonce(n, kind, x) {
  const url = salon(n); if (!url) return 'absent'; const txt = (v, n) => String(v || '').slice(0, n);
  const body = kind === 'mention' ? n === 'annonces' && /^\d{15,21}$/.test(x) && {content: `<@&${x}>`, allowed_mentions: {parse: [], roles: [x]}}
    : kind === 'embed' && x && {embeds: [{...(x.title && {title: txt(x.title, 256)}), ...(x.description && {description: txt(x.description, 4096)}), color: x.color >>> 0 & 0xffffff, footer: {text: txt(x.footer?.text, 200)}, timestamp: new Date().toISOString()}], allowed_mentions: {parse: []}};
  if (!body) return 'discord';
  try { return etat(await fetch(url + '?wait=true', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body), signal: AbortSignal.timeout(60000)})); } catch { return 'reseau'; }
}
async function discord(payload, files) {
  const url = hook(); if (!url) return 'absent'; if (!Array.isArray(files) || !files.length || files.length > 4) return 'discord';
  const fd = new FormData(); const v2 = Array.isArray(payload?.components), body = JSON.stringify({...(v2 ? {flags: 1 << 15, components: payload.components.slice(0, 1)} : {embeds: Array.isArray(payload?.embeds) ? payload.embeds.slice(0, 1) : []}), allowed_mentions: {parse: []}}); if (body.length > 12000) return 'discord'; fd.append('payload_json', body);
  files.forEach((f, i) => fd.append(`files[${i}]`, new Blob([Buffer.from(f.data)], {type: /^[\w.+/-]+$/.test(f.type) ? f.type : 'application/octet-stream'}), String(f.name).replace(/[^\w.-]/g, '-').slice(0, 100)));
  try { const r = await fetch(url + '?wait=true&with_components=true', {method: 'POST', body: fd, signal: AbortSignal.timeout(120000)}); return etat(r); }
  catch { return 'reseau'; }
}
const API = !app.isPackaged && process.env.STUDIO_TEST_API || 'https://api.anthropic.com/v1/messages';
const running = new Map();
async function ask(id, prompt, e) {
  const key = await getKey(); if (!key) return {erreur: 'cle'};
  const ctl = new AbortController(); running.set(id, ctl);
  try {
    const r = await net.fetch(API, {method: 'POST', signal: ctl.signal, headers: {'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01'},
      body: JSON.stringify({model: 'claude-haiku-5-5', max_tokens: 6000, stream: true, thinking: {type: 'disabled'},      // le modèle le moins cher, sans réflexion facturée
        messages: [{role: 'user', content: String(prompt)}]})});
    if (r.ok) {                                     // la réponse arrive morceau par morceau et s'affiche en direct
      const rd = r.body.getReader(), td = new TextDecoder(); let buf = '', texte = '', last = 0;
      for (;;) {
        const {done, value} = await rd.read(); if (done) break; buf += td.decode(value, {stream: true}); let n;
        while ((n = buf.indexOf('\n')) >= 0) {
          const l = buf.slice(0, n).trim(); buf = buf.slice(n + 1); if (!l.startsWith('data:')) continue; let d; try { d = JSON.parse(l.slice(5)); } catch { continue; }
          if (d.type === 'error') return {erreur: 'service'}; if (d.type === 'content_block_delta' && d.delta?.type === 'text_delta') texte += d.delta.text;
        }
        if (texte && Date.now() - last > 80 && !e.sender.isDestroyed()) { last = Date.now(); e.sender.send('studio:flux', id, texte); }
      }
      return {texte};
    }
    const j = await r.json().catch(() => ({}));
    const m = String(j.error?.message || '');
    return {erreur: r.status === 401 || r.status === 403 ? 'refusee' : /credit|billing/i.test(m) ? 'credit' : r.status === 429 ? 'limite' : 'service'};
  } catch { return {erreur: ctl.signal.aborted ? 'arret' : 'reseau'}; } finally { running.delete(id); }
}

/* ---------- Ce que l'interface peut demander ---------- */
const api = {
  async articles() {
    const names = await fs.readdir(dir('articles')).catch(() => []), out = [];
    for (const n of names) if (n.endsWith('.json')) { const a = await readJson(dir('articles', n)); if (a) out.push({...a, id: n.slice(0, -5)}); }
    return out;
  },
  save: (id, a) => write(dir('articles', okId(id) + '.json'), JSON.stringify(a)),
  remove: id => fs.rm(dir('articles', okId(id) + '.json'), {force: true}),
  async photo(data, type) { const id = crypto.randomUUID() + ({'image/png': '-png', 'image/webp': '-webp'}[type] || '-jpg'); await write(dir('photos', id), Buffer.from(data)); return id; },
  removePhoto: id => fs.rm(dir('photos', okId(id)), {force: true}),
  async exportPng(name, data) {
    const c = await readJson(dir('dossier.json')), base = String(name).replace(/[^\p{L}\p{N}._ -]/gu, '-');
    const r = await dialog.showSaveDialog(win, {title: 'Enregistrer l’article', defaultPath: path.join(c?.dossier || app.getPath('downloads'), base), filters: [{name: 'Image PNG', extensions: ['png']}]});
    if (r.canceled || !r.filePath) return false;
    await fs.writeFile(r.filePath, Buffer.from(data)); await write(dir('dossier.json'), JSON.stringify({dossier: path.dirname(r.filePath)})); return true;
  },
  hasKey: async () => !!(await getKey()), setKey, ask,
  stop: id => { running.get(id)?.abort(); },
  hasDiscord: async () => !!hook(), discord, hasAnnonce: async n => !!salon(n), annonce,
  liens: () => readJson(dir('liens.json')).then(o => o || null),
  saveLiens: o => { const t = JSON.stringify(o); if (t.length > 200000) throw new Error('Trop long'); return write(dir('liens.json'), t); },
  theme: m => { if (m === 'light' || m === 'dark') nativeTheme.themeSource = m; },
  link: n => { if (LINKS[n]) return shell.openExternal(LINKS[n]); }
};
for (const n in api) ipcMain.handle('studio:' + n, (e, ...a) => { if (!e.senderFrame?.url.startsWith('app://studio/')) throw new Error('Refusé'); return n === 'ask' ? ask(a[0], a[1], e) : api[n](...a); });

function serve(req) {
  const p = decodeURIComponent(new URL(req.url).pathname);
  if (p.startsWith('/_blob/')) { const id = p.slice(7); if (!/^[a-z0-9-]{1,80}$/i.test(id)) return new Response('', {status: 404});
    return fs.readFile(dir('photos', id)).then(b => new Response(b, {headers: {'content-type': id.endsWith('-png') ? 'image/png' : id.endsWith('-webp') ? 'image/webp' : 'image/jpeg'}}), () => new Response('', {status: 404})); }
  const f = path.join(WEB, p === '/' ? 'index.html' : p); if (!f.startsWith(WEB + path.sep)) return new Response('', {status: 404});
  return net.fetch(pathToFileURL(f).toString()).catch(() => new Response('', {status: 404}));
}
function open() {
  win = new BrowserWindow({width: 1360, height: 860, minWidth: 820, minHeight: 560, show: false, backgroundColor: '#201d1d', title: 'Weazel Studio', icon: path.join(__dirname, 'icon.png'),
    webPreferences: {preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: !app.isPackaged, spellcheck: true}});
  win.once('ready-to-show', () => win.show()); win.on('closed', () => { win = null; });
  win.webContents.setWindowOpenHandler(() => ({action: 'deny'}));
  win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('app://studio/')) e.preventDefault(); });
  win.webContents.on('context-menu', (e, p) => {     // clic droit : corrections d'orthographe et copier-coller
    const t = [...p.dictionarySuggestions.slice(0, 5).map(s => ({label: s, click: () => win.webContents.replaceMisspelling(s)}))]; if (t.length) t.push({type: 'separator'});
    if (p.isEditable) t.push({role: 'cut', label: 'Couper'}); if (p.isEditable || p.selectionText) t.push({role: 'copy', label: 'Copier'}); if (p.isEditable) t.push({role: 'paste', label: 'Coller'});
    if (t.length) Menu.buildFromTemplate(t).popup({window: win});
  });
  win.webContents.session.setPermissionRequestHandler((w, p, cb) => cb(p === 'clipboard-sanitized-write'));
  win.on('page-title-updated', e => e.preventDefault()); win.setTitle('Weazel Studio ' + app.getVersion());
  win.loadURL('app://studio/');
}
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
let starting = true; app.on('window-all-closed', () => { if (!starting) app.quit(); });
app.whenReady().then(async () => {
  Menu.setApplicationMenu(null); protocol.handle('app', serve);
  if (await update()) return app.exit(0);            // la nouvelle version s'installe et rouvre l'app
  open(); update.close(); starting = false; try { win.webContents.session.setSpellCheckerLanguages(['fr']); } catch {} });
