// Essai de la mise à jour automatique : vieillit l'app installée, lui sert ce setup en local et vérifie qu'elle se met à jour et se rouvre.
import http from 'http'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import {spawn, execSync} from 'child_process';
const setup = fs.readFileSync(process.argv[2]), app = path.join(process.env.LOCALAPPDATA, 'Programs', 'Weazel Studio'), exe = path.join(app, 'Weazel Studio.exe'), res = path.join(app, 'resources', 'app');
const V = JSON.parse(fs.readFileSync('app/package.json')).version, data = path.join(process.env.APPDATA, 'Weazel Studio'), arts = () => fs.readdirSync(path.join(data, 'donnees', 'articles')).length;
const sleep = s => new Promise(r => setTimeout(r, s * 1000)), check = (n, v) => { console.log(v ? 'OK  ' : 'KO  ', n); if (!v) process.exit(1); };
const version = () => { try { return JSON.parse(fs.readFileSync(path.join(res, 'package.json'))).version; } catch { return ''; } };
const running = () => execSync('tasklist /FI "IMAGENAME eq Weazel Studio.exe" /NH').toString().includes('Weazel Studio.exe'), kill = () => { try { execSync('taskkill /F /IM "Weazel Studio.exe"', {stdio: 'ignore'}); } catch {} };
let sha = '', got = 0;
http.createServer((q, r) => {
  if (q.url === '/latest') return r.end(JSON.stringify({tag_name: 'v' + V, assets: [{name: 'Weazel-Studio-Setup.exe', size: setup.length, digest: 'sha256:' + sha, browser_download_url: 'http://127.0.0.1:8777/Weazel-Studio-Setup.exe'}]}));
  got++; r.end(setup);
}).listen(8777, '127.0.0.1');
function age() {
  kill(); const p = path.join(res, 'package.json'), m = path.join(res, 'maj.js'); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(`"${V}"`, '"0.9.0"'));
  fs.writeFileSync(m, fs.readFileSync(m, 'utf8').replace(/const DERNIERE = .*/, "const DERNIERE = 'http://127.0.0.1:8777/latest';").replace(/const SOURCE = .*/, "const SOURCE = 'http://127.0.0.1:8777/';")); fs.rmSync(path.join(data, 'maj'), {recursive: true, force: true});
}
const start = () => spawn(exe, [], {detached: true, stdio: 'ignore'}).unref();
const before = arts();
await sleep(2); age(); sha = '0'.repeat(64); start(); await sleep(25);
check('fichier abîmé refusé, l’app s’ouvre quand même', got === 1 && version() === '0.9.0' && running());
kill(); await sleep(2); sha = crypto.createHash('sha256').update(setup).digest('hex'); fs.rmSync(path.join(data, 'maj'), {recursive: true, force: true}); start();
for (let i = 0; i < 90 && version() !== V; i++) await sleep(1); check('nouvelle version installée', version() === V && got === 2);
for (let i = 0; i < 60 && !(running() && !fs.existsSync(path.join(data, 'maj', 'Weazel-Studio-Setup.exe'))); i++) await sleep(1); await sleep(8);
check('l’app se rouvre toute seule', running()); check('les articles sont toujours là', arts() === before && before > 0); check('vraies adresses remises', fs.readFileSync(path.join(res, 'maj.js'), 'utf8').includes('https://api.github.com/repos/FueroxTVWN/'));
kill(); process.exit(0);
