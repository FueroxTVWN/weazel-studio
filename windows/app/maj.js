// Mise à jour au lancement : cherche la dernière version sur GitHub, la télécharge, la vérifie et l'installe.
const {app, BrowserWindow, net} = require('electron');
const path = require('path'), fs = require('fs'), crypto = require('crypto'), {spawn} = require('child_process');
const DERNIERE = 'https://api.github.com/repos/FueroxTVWN/weazel-studio/releases/latest';
const SOURCE = 'https://github.com/FueroxTVWN/weazel-studio/releases/download/';
const FICHIER = 'Weazel-Studio-Setup.exe', MAX = 400e6;

const nums = v => String(v).replace(/^v/, '').split('.').map(Number);
function newer(a, b) { const x = nums(a), y = nums(b); if (x.length !== 3 || x.some(n => !Number.isInteger(n))) return false; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; }

async function latest() {                           // null : pas d'internet, réponse bizarre ou déjà à jour
  const r = await net.fetch(DERNIERE, {signal: AbortSignal.timeout(5000), headers: {accept: 'application/vnd.github+json'}}); if (!r.ok) return null;
  const j = await r.json(), f = (j.assets || []).find(a => a.name === FICHIER);
  if (!f || !newer(j.tag_name, app.getVersion()) || !String(f.browser_download_url).startsWith(SOURCE) || !/^sha256:[0-9a-f]{64}$/.test(f.digest || '') || !(f.size > 0 && f.size < MAX)) return null;
  return {version: String(j.tag_name).replace(/^v/, ''), url: f.browser_download_url, size: f.size, sha: f.digest.slice(7)};
}
async function download(m, file, ctl, progress) {
  let idle; const alive = () => { clearTimeout(idle); idle = setTimeout(() => ctl.abort(), 30000); }; alive();
  const out = fs.createWriteStream(file), hash = crypto.createHash('sha256'); let n = 0;
  try {
    const r = await net.fetch(m.url, {signal: ctl.signal}); if (!r.ok) throw new Error('HTTP ' + r.status);
    for await (const c of r.body) { alive(); n += c.length; if (n > m.size) throw new Error('Taille inattendue'); hash.update(c); if (!out.write(c)) await new Promise(ok => out.once('drain', ok)); progress(n / m.size); }
  } finally { clearTimeout(idle); await new Promise(ok => out.end(ok)); }
  if (n !== m.size || hash.digest('hex') !== m.sha) throw new Error('Fichier abîmé');
}

// Rend true si l'installation est lancée : l'app doit alors se fermer. Au moindre souci, l'app s'ouvre normalement.
module.exports = async function update() {
  if (!app.isPackaged || process.platform !== 'win32') return false;
  const dir = path.join(app.getPath('userData'), 'maj'), state = path.join(dir, 'essais.json'), file = path.join(dir, FICHIER);
  let w = null; const show = t => { if (w && !w.isDestroyed()) w.webContents.executeJavaScript(`maj(${JSON.stringify(t)})`).catch(() => {}); };
  try {
    fs.mkdirSync(dir, {recursive: true}); try { fs.rmSync(file, {force: true}); } catch {}   // encore ouvert par l'installateur juste après une mise à jour
    const m = await latest(); if (!m) return false;
    let e = {}; try { e = JSON.parse(fs.readFileSync(state, 'utf8')); } catch {}
    const tries = e.version === m.version ? e.n : 0; if (tries >= 2) return false;       // installation déjà ratée deux fois : ne pas tourner en rond
    const ctl = new AbortController();
    w = new BrowserWindow({width: 380, height: 210, resizable: false, maximizable: false, fullscreenable: false, frame: false, backgroundColor: '#201d1d', title: 'Weazel Studio', icon: path.join(__dirname, 'icon.png'), webPreferences: {sandbox: true, contextIsolation: true}});
    w.webContents.on('did-navigate-in-page', () => ctl.abort()); w.on('closed', () => ctl.abort());
    await w.loadFile(path.join(__dirname, 'maj.html')); let last = -1;
    show({version: m.version, p: 0});
    await download(m, file, ctl, p => { const k = Math.floor(p * 100); if (k !== last) { last = k; show({version: m.version, p: k}); } });
    fs.writeFileSync(state, JSON.stringify({version: m.version, n: tries + 1})); show({version: m.version, p: 100, fin: true});
    await new Promise((ok, no) => { const c = spawn(file, ['/S', '/RELANCE'], {detached: true, stdio: 'ignore'}); c.once('error', no); c.once('spawn', () => { c.unref(); ok(); }); });
    return true;
  } catch { return false; }
  finally { module.exports.close = () => { if (w && !w.isDestroyed()) w.destroy(); }; }
};
module.exports.close = () => {};
