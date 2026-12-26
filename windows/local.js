// Version Windows : remplace les services de Claude par ceux du PC (articles, photos, export, IA avec clé ou copier-coller).
{
const S = window.studio, $ = id => document.getElementById(id);
const docs = new Map(), subs = [];
for (const n of ['annonces', 'liens']) S.hasAnnonce?.(n).then(ok => { if (ok) window['WEAZEL_' + n.toUpperCase()] = async (kind, x) => { const r = await S.annonce(n, kind, x); if (r !== 'ok') throw {code: r}; }; });
window.WEAZEL_STORE = {get: () => S.liens(), set: o => S.saveLiens(o)};
S.hasDiscord?.().then(ok => { if (!ok) return; window.WEAZEL_SEND = async ({payload, files}) => { const r = await S.discord(payload, await Promise.all(files.map(async f => ({name: f.name, type: f.blob.type, data: await f.blob.arrayBuffer()})))); if (r !== 'ok') throw {code: r}; }; dispatchEvent(new Event('weazel:discord')); });
addEventListener('weazel:mode', e => S.theme?.(e.detail));                // la barre de la fenêtre et les menus suivent
const emit = () => { const s = {docs: [...docs].map(([id, a]) => ({id, exists: true, data: () => a})), metadata: {fromCache: false}}; subs.forEach(f => f(s)); };
const db = {
  collection: () => ({onSnapshot(f) { subs.push(f); S.articles().then(l => { for (const a of l) docs.set(a.id, a); emit(); }); return () => {}; }}),
  doc: p => { const id = p.split('/')[1]; return {async set(a) { await S.save(id, a); docs.set(id, a); emit(); }, async delete() { await S.remove(id); docs.delete(id); emit(); }}; }
};
const assets = {upload: async b => ({id: await S.photo(await b.arrayBuffer(), b.type)}), delete: id => S.removePhoto(id)};
const downloads = {save: async ({filename, data}) => { if (!await S.exportPng(filename, await data.arrayBuffer())) throw {code: 'declined'}; }};

/* ---------- IA ---------- */
const SAY = {refusee: 'Clé API refusée. Vérifie-la dans « Réglages IA ».', credit: 'Plus de crédit sur ce compte API. Recharge-le ou utilise le copier-coller.', limite: 'Trop de demandes d’un coup. Réessaie dans une minute.', reseau: 'Pas de connexion à internet.', service: 'Claude ne répond pas pour le moment. Réessaie.'};
const parse = t => { const a = t.indexOf('{'), z = t.lastIndexOf('}'); try { return JSON.parse(t.slice(a, z + 1)); } catch { throw {code: 'invalid_json'}; } };
let manual = null, skip = false;                     // skip : garder le résultat sans nouvel aller-retour
const live = new Map(); S.onFlux?.((id, texte) => live.get(id)?.({text: texte}));
async function json(prompt, {signal, onText} = {}) {
  const first = !prompt.includes('Ta composition actuelle'); if (first) skip = false; if (skip) return {};
  if (await S.hasKey()) {
    const id = crypto.randomUUID(), stop = () => S.stop(id); signal?.addEventListener('abort', stop);
    if (onText) live.set(id, onText); const r = await S.ask(id, prompt); live.delete(id); signal?.removeEventListener('abort', stop);
    if (signal?.aborted || r.erreur === 'arret') throw {code: 'cancelled'}; if (r.erreur) throw {code: r.erreur, say: SAY[r.erreur]};
    return parse(r.texte);
  }
  return new Promise((ok, no) => { manual = {prompt, first, ok, no}; signal?.addEventListener('abort', () => finish(() => no({code: 'cancelled'})), {once: true}); show(); });
}
const sample = async () => ({text: ''}); sample.json = json; sample.patient = async () => !await S.hasKey();   // en copier-coller, on prend le temps qu'il faut

const dlg = document.createElement('dialog'); dlg.id = 'ia'; dlg.innerHTML = `<form method="dialog"><h2>Réglages IA</h2>
<section id="ia-main"><h3>Sans clé, gratuit</h3><p id="ia-how">Claude prépare le texte sur son site, tu fais l’aller-retour.</p>
<ol><li><button type="button" id="ia-copy">Copier la demande</button></li><li><button type="button" id="ia-go">Ouvrir claude.ai</button> et colle la demande dans une discussion.</li><li><label for="ia-back">Colle ici la réponse de Claude</label><textarea id="ia-back" rows="3" spellcheck="false"></textarea></li></ol>
<div class="bar"><button type="button" id="ia-use" class="main">Mettre dans l’article</button><button type="button" id="ia-keep">Garder tel quel</button></div></section>
<section><h3>Avec une clé API, automatique</h3><p>L’adaptation se fait toute seule. La clé vient de ton compte développeur Claude et une adaptation coûte en général bien moins d’un centime.</p>
<label for="ia-key">Clé API</label><input id="ia-key" type="password" placeholder="sk-ant-…" autocomplete="off"><div class="bar"><button type="button" id="ia-save">Enregistrer la clé</button><button type="button" id="ia-del">Supprimer la clé</button><button type="button" id="ia-get">Obtenir une clé</button></div></section>
<p id="ia-msg" role="status"></p><div class="bar end"><button type="button" id="ia-x">Fermer</button></div></form>`;
const css = document.createElement('style'); css.textContent = `#ia{width:min(560px,94vw);max-height:92vh;overflow:auto;border:1px solid var(--line);border-radius:14px;padding:22px 24px;background:var(--panel);color:var(--ink)}#ia::backdrop{background:#131111b3}#ia h2{font-size:21px;margin:0 0 6px}#ia h3{margin:16px 0 4px;font-size:15px}#ia p{margin:0 0 10px;font-size:14px;color:var(--soft)}#ia ol{margin:0;padding-left:20px}#ia li{margin:0 0 10px}#ia li button{min-height:34px}#ia textarea{min-height:76px;max-height:160px;font-size:13px}#ia section+section{border-top:1px solid var(--line);margin-top:16px}#ia #ia-msg{margin:14px 0 0;color:var(--ink);font-weight:500}#ia .end{justify-content:flex-end}`;
document.head.append(css); document.body.append(dlg);
const say = t => { $('ia-msg').textContent = t || ''; };
async function show() {
  const k = await S.hasKey(); $('ia-main').hidden = !manual; $('ia-del').hidden = !k; $('ia-key').value = ''; $('ia-back').value = ''; $('ia-keep').hidden = !manual || manual.first;
  $('ia-how').textContent = manual && !manual.first ? 'Presque : la longueur ne tombe pas encore juste. Refais un aller-retour, ou garde le texte tel quel.' : 'Claude prépare le texte sur son site, tu fais l’aller-retour.';
  say(k ? 'Une clé est enregistrée sur ce PC.' : ''); if (!dlg.open) dlg.showModal();
}
const finish = f => { manual = null; if (dlg.open) dlg.close(); f(); };
const leave = () => { const m = manual; finish(() => m?.no({code: 'cancelled'})); };
dlg.addEventListener('cancel', e => { e.preventDefault(); leave(); }); dlg.addEventListener('submit', e => e.preventDefault());
$('ia-x').onclick = leave; $('ia-key').addEventListener('keydown', e => { if (e.key === 'Enter') $('ia-save').click(); });
dlg.addEventListener('paste', e => e.stopPropagation());
$('ia-copy').onclick = async () => { try { await navigator.clipboard.writeText(manual.prompt); say('Demande copiée.'); } catch { say('La copie a échoué. Réessaie.'); } };
$('ia-go').onclick = () => S.link('claude'); $('ia-get').onclick = () => S.link('cles');
$('ia-use').onclick = () => { const m = manual; let r; try { r = parse($('ia-back').value); if (!Array.isArray(r.versions) || !r.versions.length) throw 0; } catch { return say('Cette réponse n’est pas complète. Copie tout le message de Claude, accolades comprises.'); } finish(() => m.ok(r)); };
$('ia-keep').onclick = () => { const m = manual; skip = true; finish(() => m.ok({})); };
$('ia-save').onclick = async () => { const k = $('ia-key').value.trim(); if (!/^sk-ant-/.test(k)) return say('Une clé API commence par sk-ant-.'); await S.setKey(k); if (manual) { const m = manual; finish(() => json(m.prompt).then(m.ok, m.no)); } else show(); };
$('ia-del').onclick = async () => { await S.setKey(''); show(); };
$('b-ia').onclick = () => show();

const fonts = Promise.all(['400', '700'].map(w => document.fonts.load(w + ' 20px "Helvetica Neue"', 'Aé'))).catch(() => {});
window.claude = {use: async n => ({db, assets, downloads, sample})[n] || null, hot: {ready: f => fonts.then(() => f({}))}};
}
