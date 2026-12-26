// Essai sur un vrai Windows : ouvre l'app installée, écrit, enregistre et vérifie chaque onglet.
import {spawn} from 'child_process'; import {chromium} from 'playwright-core';
const exe = process.argv[2], app = spawn(exe, ['--remote-debugging-port=9444', ...process.argv.slice(3)], {stdio: 'inherit'}); let b, code = 1;
const check = (n, v) => { console.log(v ? 'OK  ' : 'KO  ', n); if (!v) throw new Error(n); };
try {
  for (let i = 0; i < 60 && !b; i++) { await new Promise(r => setTimeout(r, 1000)); b = await chromium.connectOverCDP('http://127.0.0.1:9444').catch(() => null); }
  check('la fenêtre s’ouvre', b); let p; for (let i = 0; i < 40 && !p; i++) { p = b.contexts()[0]?.pages().find(q => q.url().startsWith('app://')); if (!p) await new Promise(r => setTimeout(r, 500)); } let pret = false; for (let i = 0; i < 60 && !pret; i++) { pret = await p.evaluate('!!(window.STUDIO && STUDIO.L)').catch(() => false); if (!pret) await new Promise(r => setTimeout(r, 500)); } check('l’interface est prête', pret);
  await p.waitForTimeout(1500); console.log(await p.evaluate('navigator.userAgent'));
  await p.screenshot({path: 'essai-article.png'}); check('modèle 5/6/5 lignes', JSON.stringify(await p.evaluate('[STUDIO.L.count, STUDIO.L.over]')) === '[[5,6,5],0]');
  await p.click('#b-new'); await p.setInputFiles('#i-photo', '../site/photo-019.jpg'); await p.fill('#f-title', 'Essai Windows'); await p.waitForTimeout(3000);
  check('article et photo enregistrés', (await p.innerText('#status')) === 'Enregistré' && await p.evaluate('!!STUDIO.art.photo.asset'));
  await p.selectOption('#f-kicker', 'Blaine County'); await p.fill('#f-ed', '20'); await p.press('#f-ed', 'Tab'); await p.waitForTimeout(300); check('rubrique et édition', await p.evaluate("STUDIO.L.blocks.find(b => b.key === 'kicker').lines[0].t + STUDIO.art.ed") === 'BLAINE COUNTY020');
  await p.click('#b-ia'); await p.fill('#ia-key', 'sk-ant-essai'); await p.click('#ia-save'); await p.waitForTimeout(800); check('clé chiffrée enregistrée', /enregistrée/.test(await p.innerText('#ia-msg'))); await p.click('#ia-del'); await p.waitForTimeout(300); await p.click('#ia-x');
  { const lit = () => p.evaluate('getComputedStyle(document.body).backgroundColor'), a = await lit(); await p.click('#b-mode'); await p.waitForTimeout(400); const z = await lit(); await p.click('#b-mode'); await p.waitForTimeout(400); check('bouton clair / sombre', a !== z && a === await lit()); }
  console.log('bouton Discord visible :', await p.isVisible('#b-discord'));
  await p.click('#t-communique'); await p.waitForTimeout(800); await p.fill('#f-title', 'Essai communiqué'); await p.waitForTimeout(300); await p.screenshot({path: 'essai-communique.png'}); check('communiqué', await p.evaluate("STUDIO.art.type === 'communique' && STUDIO.art.p.length === 1"));
  await p.click('#t-annonce'); await p.waitForTimeout(800); await p.click('#ed'); await p.keyboard.type('Été 24'); await p.waitForTimeout(300); await p.screenshot({path: 'essai-annonce.png'}); check('annonce sans accent, en gras', (await p.innerText('#code')) === '𝗘𝗧𝗘 𝟮𝟰');
  await p.click('#t-direction'); await p.waitForTimeout(500); check('direction verrouillée', !(await p.isVisible('#cc')));
  await p.fill('#dir-code', '480'); await p.press('#dir-code', 'Enter'); await p.waitForTimeout(1500); await p.fill('#c-nom', 'Essai'); await p.waitForTimeout(400); await p.screenshot({path: 'essai-direction.png'});
  check('carte de presse', await p.isVisible('#cc') && await p.evaluate("CARTE.state().nom === 'Essai' && document.getElementById('cc').getContext('2d').getImageData(1000, 640, 1, 1).data[3] === 255"));
  await p.click('#dt-annonces'); await p.fill('#s-text', '## Essai\n**gras**'); await p.waitForTimeout(200); check('annonces de la direction', await p.evaluate("document.querySelector('#s-body b')?.textContent === 'gras'")); console.log('envoi des annonces :', await p.evaluate("!!window.WEAZEL_ANNONCES")); await p.click('#s-clear');
  await p.click('#dt-liens'); await p.fill('#s-text', '- [Site](https://example.com)'); await p.waitForTimeout(900); check('page liens', await p.evaluate("document.querySelector('#s-body a')?.textContent === 'Site'")); console.log('envoi des liens :', await p.evaluate("!!window.WEAZEL_LIENS"));
  code = 0;
} catch (e) { console.error(String(e)); }
app.kill(); setTimeout(() => process.exit(code), 1500);
