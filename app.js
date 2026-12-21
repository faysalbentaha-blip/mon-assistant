/* Mon Assistant — app personnelle. Données 100 % locales (localStorage). */
'use strict';
const VERSION = '1.16.2';
const LAUNCH = '2026-11-29'; // démarrage officiel (dimanche)
const KEY = 'fa_data_v1', PKEY = 'fa_pack';
const $ = s => document.querySelector(s);
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => iso(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const diffDays = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; };
const fmt = (n, d = 0) => n == null ? '—' : Number(n).toLocaleString('fr-FR', {maximumFractionDigits: d, minimumFractionDigits: d});
const monthKey = s => s.slice(0, 7);
const frDate = s => new Date(s + 'T12:00:00').toLocaleDateString('fr-FR', {day: 'numeric', month: 'short'});
const dayIndex = () => Math.floor(Date.now() / 864e5);
const pick = (arr, seed) => arr.length ? arr[((seed % arr.length) + arr.length) % arr.length] : null;
const monthsOld = b => { const d = new Date(b + 'T12:00:00'), n = new Date(); return (n.getFullYear() - d.getFullYear()) * 12 + n.getMonth() - d.getMonth() - (n.getDate() < d.getDate() ? 1 : 0); };
const ageLabel = m => m < 24 ? m + ' mois' : Math.floor(m / 12) + ' ans' + (m % 12 ? ' ' + (m % 12) + ' mois' : '');

const CATS = ['Logement', 'Courses', 'Restaurants', 'Voiture/Transport', 'Enfants/École', 'Nounou', 'Santé', 'Shopping', 'Loisirs', 'Voyages', 'Abonnements', 'Famille/Envois', 'Autre'];
const WTYPES = ['Musculation', 'Marche', 'Course', 'Natation', 'Padel', 'Vélo', 'HIIT', 'Étirements', 'Autre'];
const LEITNER = [0, 1, 3, 7, 14, 30, 60];

/* ---------- Données ---------- */
function defaults() {
  return {
    v: 1, start: LAUNCH,
    settings: {protein: 160, kcal: null, sugar: 25, water: 3000, steps: 10000, weightGoal: 100, newCards: 8, currency: 'SAR'},
    kids: [],
    days: {}, expenses: [], budget: {}, savings: [], projects: [], ideas: [],
    famDone: [], milestones: {}, coupleDone: [],
    cards: {}, myWords: [], skills: [],
    surah: {cur: null, learned: [], known: []},
    admin: [], jobs: [], myFoods: [], lifts: {}, supps: ['Créatine', 'Collagène', 'Glycine', 'Pré-workout', 'Vitamine D'], favMeals: [{n: '3 œufs', p: 19}, {n: 'Poulet 150 g', p: 45}, {n: 'Whey', p: 25}, {n: 'Yaourt grec', p: 15}, {n: 'Thon boîte', p: 25}],
    usage: {}, flags: {}, packVersion: null
  };
}
let S;
try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch (e) { S = defaults(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('⚠️ Stockage plein ou indisponible'); } };
const day = (d = today()) => (S.days[d] ||= {water: 0, meals: [], workouts: []});
function track(k) { if (today() < S.start) return; const u = S.usage[k] ||= {n: 0, first: today(), last: null}; u.n++; u.last = today(); save(); }

/* ---------- Contenu ---------- */
let P = null;
try { P = JSON.parse(localStorage.getItem(PKEY) || 'null'); } catch (e) {}
async function loadPack() {
  try {
    const r = await fetch('pack.json?t=' + Date.now(), {cache: 'no-store'});
    if (!r.ok) throw 0;
    const np = await r.json();
    const isNew = P && P.version !== np.version;
    P = np; localStorage.setItem(PKEY, JSON.stringify(P));
    if (isNew) toast('✨ Nouveau contenu : ' + P.version);
    S.packVersion = P.version; S.famDone.forEach(f => { f.x ||= P.activities.find(a => a.id === f.a)?.x; }); save();
  } catch (e) { if (!P) toast('Contenu indisponible hors ligne (1er lancement)'); }
  render();
}
const norm = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe');
const foods = () => S.myFoods.concat(P?.foods || []);
const STOP = new Set('un une des du de d le la les l mon ma mes ton avec et au aux en pour ce cet cette matin midi soir ai j pris mange mangee manger bu boire petit dej dejeuner diner gros grand grande moyen tasse verre bol assiette portion plat a'.split(' '));
const tokens = q => norm(q).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 1 && !STOP.has(w));
function searchFoods(q, max = 12, partial = false) {
  const t = tokens(q); if (!t.length) return [];
  const scored = foods().map(f => { const hay = norm(f.n + ' ' + (f.a || '') + ' ' + f.c); const m = t.filter(w => hay.includes(w)); return {f, n: m.length, long: m.some(w => w.length >= 4)}; });
  const full = scored.filter(x => x.n === t.length);
  if (full.length || !partial) return full.slice(0, max).map(x => x.f);
  return scored.filter(x => x.long && x.n / t.length >= .5).sort((a, b) => b.n - a.n).slice(0, max).map(x => x.f);
}
function recentMeals(n = 8) { const out = [], seen = new Set(); Object.keys(S.days).sort().reverse().forEach(k => (S.days[k].meals || []).slice().reverse().forEach(m => { if (!seen.has(m.n) && out.length < n) { seen.add(m.n); out.push(m); } })); return out; }
const sugarOf = d => (d?.meals || []).reduce((a, m) => a + (m.s || 0), 0);
const kcalOf = d => (d?.meals || []).reduce((a, m) => a + (m.k || 0), 0);
const foodRow = (f, i, src) => `<div class="item" data-act="foodPick" data-src="${src}" data-i="${i}" style="cursor:pointer"><div class="grow"><b>${h(f.n)}</b><div class="mut small">${h(f.q || '')} · ${f.k ?? '?'} kcal · ${f.p} g prot.${f.s ? ' · ' + f.s + ' g sucre' : ''}</div></div><span class="ok">+</span></div>`;
let lastResults = [];
function renderFoodResults(q) {
  const el = $('#foodRes'); if (!el) return;
  lastResults = searchFoods(q);
  el.innerHTML = q.trim() ? (lastResults.map((f, i) => foodRow(f, i, 'res')).join('') || `<div class="mut small" style="padding:6px 0">Pas trouvé. <a href="#" data-act="newFood">Créer « ${h(q)} »</a> ou <a href="#" data-act="offSheet">chercher un produit emballé</a>.</div>`) : '';
}
const allTips = () => P ? Object.entries(P.tips).flatMap(([k, a]) => a.map(t => ({k, t}))) : [];
const words = () => (P ? P.arabic : []).concat(S.myWords).map(w => ({...w, id: w.id || w.ar}));

/* ---------- UI de base ---------- */
let tab = 'home', sub = {sante: 'jour', argent: 'idees', famille: 'jour', apprendre: 'arabe', plus: null};
let flash = null, famSeed = 0;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), m.length > 60 ? 5000 : 3000); }
function openSheet(html) { $('#sheet').innerHTML = html; $('#modal').classList.add('on'); }
function closeSheet() { $('#modal').classList.remove('on'); }
const seg = (key, opts) => `<div class="seg">${opts.map(([k, l]) => `<button class="${sub[key] === k ? 'on' : ''}" data-act="sub" data-k="${key}" data-v="${k}">${l}</button>`).join('')}</div>`;
const bar = (v, max) => `<div class="bar"><i style="width:${Math.min(100, max ? v / max * 100 : 0)}%"></i></div>`;
function spark(vals, color = 'var(--acc)') {
  const pts = vals.map((v, i) => [i, v]).filter(p => p[1] != null);
  if (pts.length < 2) return '<div class="mut small">Pas encore assez de données.</div>';
  const xs = vals.length - 1, ys = pts.map(p => p[1]), mn = Math.min(...ys), mx = Math.max(...ys), rg = mx - mn || 1;
  const d = pts.map((p, i) => (i ? 'L' : 'M') + (p[0] / xs * 300).toFixed(1) + ' ' + (55 - (p[1] - mn) / rg * 50).toFixed(1)).join(' ');
  return `<svg class="spark" viewBox="0 0 300 60" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg><div class="row mut small"><span>min ${fmt(mn, 1)}</span><span style="text-align:right">max ${fmt(mx, 1)}</span></div>`;
}
/* Trajectoire : où j'en suis par rapport à la ligne droite vers l'objectif */
function trajCard(st) {
  const ws = Object.keys(S.days).filter(k => S.days[k].weight).sort(), lw = latestWeight();
  if (!ws.length || !lw || !st.weightGoal || !st.weightGoalDate) return '';
  const d0 = ws[0], w0 = S.days[d0].weight, tot = Math.max(1, diffDays(d0, st.weightGoalDate));
  const exp = d => w0 + (st.weightGoal - w0) * Math.min(1, Math.max(0, diffDays(d0, d) / tot));
  const gap = lw.w - exp(lw.d), dow = new Date(today() + 'T12:00:00').getDay(), sat = addDays(today(), (6 - dow + 7) % 7 || 7);
  const status = Math.abs(gap) <= 0.5 ? '✅ Dans les temps' : gap > 0 ? `⚠️ En retard de ${fmt(gap, 1)} kg` : `🚀 En avance de ${fmt(-gap, 1)} kg`;
  const md = lastN(7, x => x).filter(x => x?.meals?.length), avg = f => md.length ? md.reduce((a, x) => a + f(x), 0) / md.length : null;
  const inK = st.kcal ? md.filter(x => kcalOf(x) <= st.kcal).length : null;
  const wa = Object.keys(S.days).filter(k => S.days[k].waist).sort(), wFirst = wa.length ? S.days[wa[0]].waist : null, wLast = wa.length ? S.days[wa.at(-1)].waist : null;
  return `<div class="card"><h3>🎯 Trajectoire</h3>
    <div><b>${status}</b></div>
    <div class="mut small">Départ ${fmt(w0, 1)} kg (${frDate(d0)}) · aujourd'hui ${fmt(lw.w, 1)} kg · prévu ${fmt(exp(lw.d), 1)} kg</div>
    <div class="mut small">Cible pesée du ${frDate(sat)} : <b>${fmt(exp(sat), 1)} kg</b></div>
    ${md.length ? `<div class="mut small" style="margin-top:6px">7 derniers jours : moy. ${fmt(avg(kcalOf))} kcal${st.kcal ? ' / ' + fmt(st.kcal) : ''}${inK != null ? ` · ${inK}/${md.length} jours dans l'objectif` : ''} · moy. ${fmt(avg(protein))} g prot.</div>` : ''}
    ${wLast ? `<div class="mut small">Tour de taille : ${fmt(wLast, 1)} cm${wa.length > 1 ? ` (${wLast - wFirst <= 0 ? '' : '+'}${fmt(wLast - wFirst, 1)} cm depuis le ${frDate(wa[0])})` : ''}</div>${spark(lastN(90, x => x?.waist ?? null), 'var(--blue)')}` : '<div class="mut small">Ajoute ton tour de taille chaque samedi (Aujourd\'hui › Mesures).</div>'}
  </div>`;
}
const lastN = (n, f) => Array.from({length: n}, (_, i) => { const d = addDays(today(), i - n + 1); return f(S.days[d], d); });
const protein = d => (d?.meals || []).reduce((a, m) => a + (m.p || 0), 0);
function latestWeight(before = today()) { const ks = Object.keys(S.days).filter(k => k <= before && S.days[k].weight).sort(); return ks.length ? {d: ks.at(-1), w: S.days[ks.at(-1)].weight} : null; }

function render() {
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === (tab === 'argent' ? 'plus' : tab)));
  const dt = new Date().toLocaleDateString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long'});
  $('#subtitle').textContent = dt.charAt(0).toUpperCase() + dt.slice(1);
  const titles = {home: 'Salam Faysal', sante: 'Santé & sport', argent: 'Projets & idées', famille: 'Famille', apprendre: 'Apprendre', plus: 'Plus'};
  $('#title').textContent = titles[tab];
  $('#main').innerHTML = ({home: vHome, sante: vSante, argent: vProjets, famille: vFamille, apprendre: vApprendre, plus: vPlus})[tab]();
}

/* ---------- Accueil ---------- */
/* Plafond de sucre ajouté : 36 g tous les jours (cible 25 g) — prédiabète */
function sugarCap() { return 36; }
/* Ma semaine : une ligne par jour (sport + alimentation) et le minimum hebdo (4 séances, 4 jours alimentation tenus) */
function weekCard(st) {
  const t = today(), sun = addDays(t, -new Date(t + 'T12:00:00').getDay()), plan = st.trainDays || [0, 1, 2, 3, 4];
  const kMax = st.kcal || 2300, pMin = (st.protein || 160) * .9, minT = st.minTrain || 4, minN = st.minFood || 4, stepGoal = st.steps || 10000, sleepGoal = 7;
  const ico = (e, ok, has) => `<span style="font-size:18px;text-align:center;${has ? (ok ? '' : 'opacity:.2;filter:grayscale(1)') : 'opacity:0'}">${e}</span>`;
  const PILL = {ok: 'background:var(--acc2);color:var(--acc)', mid: 'background:var(--warnbg);color:var(--warn)', ko: 'background:#fde8e8;color:var(--bad)', grey: 'background:var(--bg);color:var(--mut)'};
  const pill = (k, txt) => `<span style="padding:6px 8px;border-radius:10px;font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${PILL[k]}">${txt}</span>`;
  let nT = 0, nN = 0;
  const rows = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'].map((l, i) => {
    const dt = addDays(sun, i), x = S.days[dt], fut = dt > t, now = dt === t, w = (x?.workouts || []).filter(w => !w.auto);
    if (w.length) nT++;
    const tr = w.length ? pill("ok", "✓ " + h(w.map(z => z.type).filter((v, j, a) => a.indexOf(v) === j).join(' + '))) : fut ? pill('grey', '—') : now ? pill('grey', 'À faire') : plan.includes(i) ? pill('ko', '✕ Pas de sport') : pill('grey', 'Repos');
    const k = kcalOf(x), s = sugarOf(x), p = protein(x), cap = sugarCap(x), good = k <= kMax && s <= cap && p >= pMin;
    let nu;
    if (!x?.meals?.length) nu = pill('grey', fut || now ? '—' : '? Non noté');
    else if (now) nu = pill(k > kMax ? 'ko' : 'grey', `⏳ ${fmt(k)} kcal`);
    else { if (good) nN++; nu = good ? pill('ok', `✓ ${fmt(k)} kcal`) : k <= kMax * 1.1 && s <= cap + 10 ? pill('mid', `~ ${fmt(k)} kcal`) : pill('ko', `✕ ${fmt(k)} kcal`); }
    return `<div style="display:grid;grid-template-columns:52px 1fr 1fr 22px 22px;gap:5px;align-items:center;padding:7px 0;border-top:1px solid var(--line);${fut ? 'opacity:.45' : ''}"><b style="white-space:nowrap;font-size:14px;${now ? "color:var(--acc)" : ""}">${l} ${+dt.slice(8)}</b>${tr}${nu}${ico('👟', (x?.steps || 0) >= stepGoal, !fut && x?.steps != null)}${ico('😴', (x?.sleep || 0) >= sleepGoal, !fut && x?.sleep != null)}</div>`;
  }).join('');
  // aujourd'hui compte s'il est déjà dans l'objectif à la fin de la journée : on ne le compte qu'une fois la journée passée
  const okT = nT >= minT, okN = nN >= minN, left = [!okT && `${minT - nT} séance${minT - nT > 1 ? 's' : ''}`, !okN && `${minN - nN} jour${minN - nN > 1 ? 's' : ''} d'alimentation`].filter(Boolean);
  const daysLeft = 6 - new Date(t + 'T12:00:00').getDay();
  const score = `💪 ${nT}/${minT} séances · 🍽 ${nN}/${minN} jours OK`;
  const head = okT && okN ? `<div style="padding:10px 12px;border-radius:12px;background:var(--acc2);color:var(--acc)"><b style="font-size:16px">✅ Minimum de la semaine atteint</b><div style="font-size:13px">${score}</div></div>`
    : `<div style="padding:10px 12px;border-radius:12px;background:var(--warnbg);color:var(--warn)"><b style="font-size:16px">🎯 Minimum : ${score}</b><div style="font-size:13px">Encore ${left.join(' + ')} · ${daysLeft ? `${daysLeft + 1} jours restants, aujourd'hui compris` : 'dernier jour de la semaine'}</div></div>`;
  return `<div class="card"><h3 style="margin:0">Ma semaine</h3>
    <div style="margin:10px 0 4px">${head}</div>
    <div style="display:grid;grid-template-columns:52px 1fr 1fr 22px 22px;gap:5px;margin-top:8px" class="mut small"><span></span><span>💪 Sport</span><span>🍽 Alimentation</span><span></span><span></span></div>${rows}</div>`;
}
function vHome() {
  const d = day(), st = S.settings, t = today(), out = [];
  if (P && t >= P.nextUpdate) out.push(`<div class="banner">🔄 <b>Contenu à rafraîchir</b> (version ${h(P.version)}). Demande à Claude : « mets à jour le contenu de mon assistant ».</div>`);
  if (diffDays(S.start, t) >= 6 && !S.flags.review7) out.push(`<div class="banner">📊 <b>Une semaine d'utilisation !</b> Envoie tes statistiques à Claude pour savoir quels modules garder.<br><button class="sm" data-act="copyUsage">Copier mes stats</button> <button class="sm sec" data-act="flag" data-k="review7">Déjà fait</button></div>`);
  if (new Date().getDay() === 6 && !S.flags['revDone_' + t]) out.push(`<div class="banner">🗓️ C'est samedi : <b>revue de la semaine</b> (2 min).<br><button class="sm" data-act="goPlus" data-v="revue">Faire ma revue</button></div>`);
  if ((d.workouts || []).some(w => !w.auto || w.min >= 20) && !d.postProt) out.push(`<div class="banner">💪 Séance faite aujourd'hui : <b>prends ta dose de protéines</b> (25-40 g dans les 2 h).<br><button class="sm" data-act="postProt" data-v="whey">+ Shake whey</button> <button class="sm sec" data-act="postProt" data-v="ok">Déjà pris</button></div>`);
  const p = protein(d), lw = latestWeight(), lw7 = latestWeight(addDays(t, -7)), kc = kcalOf(d), wd = new Date().getDay();
  const workday = wd <= 4, mobDay = (P?.mobility?.days || [0, 2, 4, 6]).includes(wd);
  out.push(weekCard(st));
  // ---- Ma journée ----
  const pr = d.prios || [], prDone = pr.filter(x => x.done).length;
  const famToday = S.famDone.some(f => f.date === t), revToday = Object.values(S.cards).some(c => c.last === t), sr = surahStatus();
  const moved = (d.workouts || []).some(w => !w.auto) || d.mobility, dueN = dueCards().length;
  const items = [
    workday && {ok: pr.length && prDone === pr.length, t: '🎯 3 priorités pro', s: pr.length ? `${prDone}/${pr.length} faites` : 'à écrire avant 9 h', act: 'prioSheet'},
    {ok: p >= st.protein * .9 && (!st.kcal || kc <= st.kcal) && sugarOf(d) <= sugarCap(d), t: '🍗 Nutrition', s: `${fmt(p)}/${st.protein} g prot.${st.kcal ? ` · ${fmt(kc)}/${fmt(st.kcal)} kcal` : ''} · sucres ajoutés ${fmt(sugarOf(d))} g (cible ${st.sugar || 25}, max ${sugarCap(d)})${sugarOf(d) > sugarCap(d) ? ' 🔴' : ''}`, act: 'goSante'},
    {ok: d.water >= st.water, t: '💧 Eau', s: `${fmt(d.water / 1000, 1)}/${fmt(st.water / 1000, 1)} L`, act: 'water', v: 500, btn: '+500'},
    {ok: !!moved, t: mobDay ? '🧘 Mobilité & core (12 min)' : '🏋️ Sport ou marche', s: d.mobility ? `raideur ${d.mobility.stiff}/10` : (d.steps ? fmt(d.steps) + ' pas' : ''), act: mobDay ? 'goMob' : 'goSport'},
    {ok: (d.supps || []).length > 0, t: '💊 Compléments', s: (d.supps || []).join(', '), act: 'goSante'},
    S.kids.length && {ok: famToday, t: '👨‍👩‍👧‍👦 Activité enfants', s: '', act: 'goFam'},
    {ok: revToday && dueN === 0, t: '📚 Arabe' + (sr ? ' + sourate' : ''), s: `${dueN} carte(s)${sr ? ` · ${sr.s.name} ${sr.learned}/${sr.s.v}` : ''}`, act: 'startFlash'}
  ].filter(Boolean);
  const nOk = items.filter(x => x.ok).length;
  out.push(`<div class="card"><div class="row"><h3 style="margin:0" class="grow">Ma journée</h3><b>${nOk}/${items.length}</b></div>${bar(nOk, items.length)}
    ${items.map(x => `<div class="item" data-act="${x.act}" ${x.v ? `data-v="${x.v}"` : ''} style="cursor:pointer"><span style="font-size:20px;flex:0 0 auto">${x.ok ? '✅' : '⬜'}</span><div class="grow"><b style="${x.ok ? 'opacity:.6' : ''}">${x.t}</b>${x.s ? `<div class="mut small">${h(x.s)}</div>` : ''}</div>${x.btn && !x.ok ? `<span class="chip">${x.btn}</span>` : '<span class="mut">›</span>'}</div>`).join('')}</div>`);
  // Priorités (saisie rapide si vides)
  if (workday && !pr.length) out.push(`<div class="card"><h3>🎯 Mes 3 priorités pro du jour</h3>${[0, 1, 2].map(i => `<input id="pr${i}" placeholder="Priorité ${i + 1}" style="margin-top:6px">`).join('')}<div class="row" style="margin-top:8px"><button data-act="prioSave" data-send="1">Enregistrer + Rappels</button><button class="sec" data-act="prioSave">Enregistrer</button></div></div>`);
  else if (pr.length) out.push(`<div class="card"><h3>🎯 Priorités pro</h3>${pr.map((x, i) => `<div class="item" data-act="prioToggle" data-i="${i}" style="cursor:pointer"><span style="flex:0 0 auto">${x.done ? '✅' : '⬜'}</span><div class="grow" style="${x.done ? 'text-decoration:line-through;opacity:.6' : ''}">${h(x.t)}</div></div>`).join('')}</div>`);
  out.push(`<div class="grid2">
    <div class="stat"><div class="l">👟 Pas</div><div class="v">${fmt(d.steps)}</div>${bar(d.steps || 0, st.steps)}</div>
    <div class="stat"><div class="l">⚖️ Poids</div><div class="v">${lw ? fmt(lw.w, 1) + ' kg' : '—'}</div><div class="l">${lw && lw7 && lw7.d !== lw.d ? (lw.w - lw7.w > 0 ? '+' : '') + fmt(lw.w - lw7.w, 1) + ' kg / 7 j' : (lw ? 'Pèse-toi chaque samedi' : 'Ajoute ton poids')}</div>${lw && st.weightGoal && st.weightGoalDate ? `<div class="l">🎯 ${st.weightGoal} kg · ${fmt((lw.w - st.weightGoal) / Math.max(1, diffDays(t, st.weightGoalDate) / 7), 2)} kg/sem</div>` : ''}</div>
  </div>`);
  // Famille
  const acts = P ? kidGroups().map(g => { const pk = todaysPick(g); return pk?.a ? `<div class="item"><div class="grow"><b>${h(g.label)}</b> · ${h(pk.a.t)} <span class="tag">${h(axName(pk.a.x))}</span><div class="mut small">${h(pk.a.d)}</div></div><button class="sm sec" data-act="famDone" data-kid="${g.ids.join(',')}" data-a="${pk.a.id}" data-x="${pk.a.x}">Fait</button></div>` : ''; }).join('') : '';
  if (acts && !famToday) out.push(`<div class="card"><h3>👨‍👩‍👧‍👦 Avec les enfants aujourd'hui</h3>${acts}</div>`);
  const na = nextActions().slice(0, 3);
  if (na.length) out.push(`<div class="card"><h3>➜ Prochaines actions</h3>${na.map(x => `<div class="item"><div class="grow">${h(x.next)}<div class="mut small">${h(x.name)}${x.nextDate ? ' · ' + frDate(x.nextDate) : ''}</div></div><button class="sm sec" data-act="nextDone" data-kind="${x.kind}" data-id="${x.id}">✓</button></div>`).join('')}</div>`);
  const tip = pick(allTips(), dayIndex());
  if (tip && P) out.push(`<div class="card"><details><summary>💡 Conseil du jour & défi de la semaine</summary><div class="item">${h(tip.t)}</div><div class="item">🎯 ${h(pick(P.challenges, Math.floor(dayIndex() / 7)))}</div></details></div>`);
  const lastC = S.coupleDone.at(-1);
  if (P && wd >= 4 && (!lastC || diffDays(lastC, t) >= 7)) out.push(`<div class="card"><h3>❤️ Ce week-end, pour ta femme</h3>${h(pick(P.couple, Math.floor(dayIndex() / 7)))}<div style="margin-top:8px"><button class="sm sec" data-act="coupleDone">C'est fait</button></div></div>`);
  return out.join('');
}

/* ---------- Santé ---------- */
function vSante() {
  const out = [seg('sante', [['jour', "Aujourd'hui"], ['mobilite', 'Mobilité'], ['sport', 'Sport'], ['histo', 'Évolution'], ['conseils', 'Conseils']])];
  const d = day(), st = S.settings;
  if (sub.sante === 'jour') {
    const p = protein(d);
    out.push(`<div class="card"><h3>💧 Eau — ${fmt(d.water)} / ${st.water} ml</h3>${bar(d.water, st.water)}
      <div class="row" style="margin-top:10px"><button class="sec" data-act="water" data-v="250">+250</button><button class="sec" data-act="water" data-v="500">+500</button><button class="sec" data-act="water" data-v="1000">+1 L</button><button class="ghost" data-act="water" data-v="-250">−250</button></div></div>`);
    const kc = kcalOf(d), rec = recentMeals();
    out.push(`<div class="card"><h3>🍽️ Repas</h3>
      <div class="grid2"><div><div class="mut small">Protéines</div><b>${fmt(p)} / ${st.protein} g</b>${bar(p, st.protein)}</div><div><div class="mut small">Calories</div><b>${fmt(kc)}${st.kcal ? ' / ' + fmt(st.kcal) : ''} kcal</b>${st.kcal ? bar(kc, st.kcal) : ''}</div><div><div class="mut small">Sucres ajoutés</div><b style="${sugarOf(d) > (st.sugar || 25) ? 'color:var(--bad)' : ''}">${fmt(sugarOf(d))} / ${st.sugar || 25} g</b>${bar(sugarOf(d), st.sugar || 25)}</div></div>
      <input id="foodQ" placeholder="🔎 Chercher : french toast, latte, kabsa…" autocomplete="off" style="margin-top:12px"><div id="foodRes"></div>
      ${rec.length ? '<h4>Récents</h4><div class="chips">' + rec.map((m, i) => `<button class="chip" data-act="addRecent" data-i="${i}">${h(m.n)}</button>`).join('') + '</div>' : ''}
      <h4>Favoris</h4><div class="chips">${S.favMeals.map((f, i) => `<button class="chip" data-act="addFav" data-i="${i}">${h(f.n)}</button>`).join('')}</div>
      <div class="row" style="margin-top:10px"><button class="sm sec" data-act="newFood">+ Créer un aliment</button><button class="sm sec" data-act="offSheet">📦 Produit emballé</button><button class="sm ghost" data-act="browseFoods">Bibliothèque</button></div>
      ${d.meals.length ? '<h4>Aujourd\'hui</h4>' + d.meals.map((m, i) => `<div class="item"><div class="grow">${h(m.n)}<div class="mut small">${m.k != null ? fmt(m.k) + ' kcal · ' : ''}${fmt(m.p)} g prot.${m.s ? ' · ' + m.s + ' g sucre' : ''}</div></div><button class="del" data-act="delMeal" data-i="${i}">×</button></div>`).join('') : ''}</div>`);
    out.push(`<div class="card"><h3>💊 Compléments</h3><div class="chips">${S.supps.map(x => `<button class="chip" style="${(d.supps || []).includes(x) ? 'background:var(--acc);color:#fff' : ''}" data-act="supp" data-v="${h(x)}">${(d.supps || []).includes(x) ? '✓ ' : ''}${h(x)}</button>`).join('')}<button class="chip" data-act="suppNew">+</button></div></div>`);
    out.push(`<div class="card"><h3>⌚ Mesures du jour</h3>
      <div class="grid2"><div><label class="f">Pas</label><input id="iSteps" type="number" inputmode="numeric" value="${d.steps ?? ''}"></div>
      <div><label class="f">Poids (kg)</label><input id="iWeight" type="number" inputmode="decimal" step="0.1" value="${d.weight ?? ''}"></div>
      <div><label class="f">Sommeil (h)</label><input id="iSleep" type="number" inputmode="decimal" step="0.1" value="${d.sleep ?? ''}"></div>
      <div><label class="f">Calories actives</label><input id="iKcal" type="number" inputmode="numeric" value="${d.kcal ?? ''}"></div>
      <div><label class="f">Tour de taille (cm)</label><input id="iWaist" type="number" inputmode="decimal" step="0.5" value="${d.waist ?? ''}"></div></div>
      <div class="row" style="margin-top:10px"><button data-act="saveMeasures">Enregistrer</button><button class="sec" data-act="importHealth">⌚ Importer Apple Santé</button></div>
      <div class="mut small" style="margin-top:6px">Import : lance ton raccourci « Santé → Assistant », puis touche « Importer ». Configuration dans Plus › Apple Watch.</div></div>`);
  }
  if (sub.sante === 'sport') {
    const wk = lastN(7, x => x?.workouts?.length || 0).reduce((a, b) => a + b, 0);
    const list = Object.keys(S.days).sort().reverse().slice(0, 30).flatMap(k => (S.days[k].workouts || []).map((w, i) => ({...w, d: k, i})));
    out.push(`<div class="card"><h3>🏋️ Nouvelle séance</h3>
      <div class="row"><select id="wT">${WTYPES.map(t => `<option>${t}</option>`).join('')}</select><input id="wM" type="number" inputmode="numeric" placeholder="minutes"></div>
      <input id="wN" placeholder="Détails (ex : squat 4×8 80 kg, pompes 3×15)" style="margin-top:8px">
      <button style="margin-top:8px;width:100%" data-act="addWorkout">Enregistrer la séance</button></div>
      <div class="card"><h3>📈 Mes exercices & progression</h3>
        <input id="lfE" list="lfL" placeholder="Exercice (ex : Tirage vertical)"><datalist id="lfL">${Object.keys(S.lifts).map(x => `<option value="${h(x)}">`).join('')}</datalist>
        <div class="row" style="margin-top:8px"><input id="lfS" placeholder="Séries : 2x35, 2x45x10, 1x55" style="flex:3"><select id="lfF" style="flex:1"><option value="facile">Facile</option><option value="ok" selected>OK</option><option value="dur">Dur</option></select></div>
        <button class="sec" style="width:100%;margin-top:8px" data-act="liftAdd">Enregistrer l'exercice</button>
        ${Object.entries(S.lifts).sort((a, b) => b[1].at(-1).date.localeCompare(a[1].at(-1).date)).map(([ex, L]) => { const l = L.at(-1), prev = L.at(-2); return `<details><summary>${h(ex)} <span class="mut small">· ${frDate(l.date)} · max ${Math.max(...l.sets.map(x => x.kg))} kg${prev ? ` (avant ${Math.max(...prev.sets.map(x => x.kg))})` : ''}</span></summary><div class="small" style="margin:4px 0"><b>${h(liftSuggest(ex))}</b></div>${L.slice(-6).reverse().map(x => `<div class="item small"><div class="grow">${frDate(x.date)} · ${setsTxt(x.sets)}${x.note ? ' · ' + h(x.note) : ''}</div><span class="tag ${x.feel === 'dur' ? 'w' : ''}">${x.feel}</span></div>`).join('')}</details>`; }).join('') || '<div class="mut small" style="margin-top:6px">Aucun exercice encore.</div>'}</div>
      <div class="card"><h3>7 derniers jours : ${wk} séance(s)</h3>${bar(wk, 4)}<div class="mut small">Objectif conseillé : 3-4 séances / semaine</div></div>
      <div class="card"><h3>Historique</h3>${list.length ? list.slice(0, 25).map(w => `<div class="item"><div class="grow"><b>${h(w.type)}</b> · ${w.min || '?'} min <span class="mut small">${frDate(w.d)}</span>${w.note ? `<div class="mut small">${h(w.note)}</div>` : ''}</div><button class="del" data-act="delWorkout" data-d="${w.d}" data-i="${w.i}">×</button></div>`).join('') : '<div class="mut">Aucune séance enregistrée.</div>'}</div>`);
  }
  if (sub.sante === 'histo') {
    const wts = lastN(60, x => x?.weight ?? null), lw = latestWeight();
    out.push(trajCard(st));
    out.push(`<div class="card"><h3>⚖️ Poids (60 j)</h3>${spark(wts)}${st.weightGoal && lw ? `<div class="mut small">Objectif ${st.weightGoal} kg · reste ${fmt(lw.w - st.weightGoal, 1)} kg</div>` : '<div class="mut small">Définis ton objectif de poids dans Réglages.</div>'}</div>
      <div class="card"><h3>👟 Pas (30 j)</h3>${spark(lastN(30, x => x?.steps ?? null), 'var(--blue)')}</div>
      <div class="card"><h3>🍗 Protéines (30 j)</h3>${spark(lastN(30, x => x && x.meals?.length ? protein(x) : null))}</div>
      <div class="card"><h3>💧 Eau (30 j)</h3>${spark(lastN(30, x => x && x.water ? x.water : null), 'var(--blue)')}</div>
      <div class="card"><h3>😴 Sommeil (30 j)</h3>${spark(lastN(30, x => x?.sleep ?? null))}</div>`);
  }
  if (sub.sante === 'mobilite' && P?.mobility) {
    const M = P.mobility, m = d.mobility || {}, first = Object.keys(S.days).filter(k => S.days[k].mobility).sort()[0], wk = first ? Math.floor(diffDays(first, today()) / 14) : 0;
    const stiff = m.stiff ?? S.flags.lastStiff ?? 5, pain = m.pain ?? S.flags.lastPain ?? 4, lvl = m.level || ((stiff >= 6 || pain >= 5) ? 'doux' : 'normal');
    out.push(`<div class="card"><h3>🧘 Mobilité & core — ${(M.days || []).includes(new Date().getDay()) ? "jour prévu" : 'jour libre'}</h3>
      <div class="row small"><span style="flex:0 0 90px">Raideur</span><input type="range" min="0" max="10" value="${stiff}" data-act="mobVal" data-k="stiff"><b style="flex:0 0 30px">${stiff}/10</b></div>
      <div class="row small"><span style="flex:0 0 90px">Douleur dos</span><input type="range" min="0" max="10" value="${pain}" data-act="mobVal" data-k="pain"><b style="flex:0 0 30px">${pain}/10</b></div>
      <div class="seg" style="margin-top:8px"><button class="${lvl === 'doux' ? 'on' : ''}" data-act="mobLvl" data-v="doux">Dos raide (doux)</button><button class="${lvl === 'normal' ? 'on' : ''}" data-act="mobLvl" data-v="normal">Ça va (core)</button></div>
      ${wk && lvl === 'normal' ? `<div class="mut small">Progression : +${wk} répétition(s) ou +${wk * 5} s par exercice (cycle de 2 semaines n°${wk + 1}).</div>` : ''}
      ${M[lvl].map((x, i) => `<div class="item" data-act="mobEx" data-i="${i}" style="cursor:pointer"><span style="flex:0 0 auto">${(m.ex || []).includes(i) ? '✅' : '⬜'}</span><div class="grow"><b>${h(x.n)}</b> · ${h(x.d)}<div class="mut small">${h(x.c)}</div></div></div>`).join('')}
      <button style="width:100%;margin-top:10px" data-act="mobDone">${d.mobility?.done ? '✅ Séance faite' : 'Séance terminée'}</button>
      <div class="mut small" style="margin-top:8px">⚠️ ${h(M.warn)}</div></div>
      <div class="card"><h3>Raideur & douleur (30 j)</h3>${spark(lastN(30, x => x?.mobility?.stiff ?? null))}${spark(lastN(30, x => x?.mobility?.pain ?? null), 'var(--bad)')}<div class="mut small">Vert : raideur · Rouge : douleur</div></div>`);
  }
  if (sub.sante === 'conseils' && P) {
    const names = {nutrition: '🍗 Nutrition', hydratation: '💧 Hydratation', sport: '🏋️ Sport', vitamines: '💊 Vitamines', sommeil: '😴 Sommeil'};
    out.push(Object.entries(P.tips).map(([k, a]) => `<div class="card"><details><summary>${names[k] || k} (${a.length})</summary>${a.map(t => `<div class="item">${h(t)}</div>`).join('')}</details></div>`).join('') + `<div class="mut small" style="padding:4px">Contenu ${h(P.version)} · prochaine mise à jour ${frDate(P.nextUpdate)}. Informations générales, pas un avis médical.</div>`);
  }
  return out.join('');
}

/* ---------- Projets & idées ---------- */
const nextBlock = (kind, x) => `<div class="row" style="margin-top:8px"><input placeholder="➜ Prochaine action" value="${h(x.next || '')}" data-next="${kind}" data-id="${x.id}" style="flex:3"><input type="date" value="${x.nextDate || ''}" data-nextdate="${kind}" data-id="${x.id}" style="flex:2"></div>`;
function nextActions() {
  return [...S.ideas.filter(i => i.next && !['Écartée', 'Lancée'].includes(i.status)).map(i => ({...i, name: i.title, kind: 'Idée'})), ...S.projects.filter(p => p.next && !['Fait', 'Abandonné'].includes(p.status)).map(p => ({...p, kind: 'Projet'}))]
    .sort((a, b) => (a.nextDate || '9999').localeCompare(b.nextDate || '9999'));
}
function vProjets() {
  const out = [seg('argent', [['idees', 'Idées business'], ['projets', 'Projets'], ['actions', 'Prochaines actions']])], t = today();
  if (!['idees', 'projets', 'actions'].includes(sub.argent)) sub.argent = 'idees';
  if (sub.argent === 'actions') {
    const na = nextActions();
    out.push(`<div class="card"><h3>➜ Prochaines actions</h3>${na.map(x => { const n = x.nextDate ? diffDays(t, x.nextDate) : null; return `<div class="item"><div class="grow"><b>${h(x.next)}</b><div class="mut small">${x.kind} · ${h(x.name)}</div></div>${n != null ? `<span class="tag ${n < 0 ? 'b' : n <= 3 ? 'w' : ''}">${n < 0 ? 'en retard' : n === 0 ? "aujourd'hui" : 'J-' + n}</span>` : ''}<button class="sm sec" data-act="nextDone" data-kind="${x.kind}" data-id="${x.id}">✓</button></div>`; }).join('') || '<div class="mut">Aucune prochaine action. Ajoute-en une sur chaque idée ou projet.</div>'}</div>`);
  }
  if (sub.argent === 'projets') {
    const ST = ['Idée', 'En étude', 'En cours', 'Fait', 'Abandonné'];
    out.push(`<div class="card"><h3>📈 Nouveau projet</h3><input id="pN" placeholder="Ex : achat appartement, investissement Tanger"><textarea id="pT" placeholder="Notes" style="margin-top:8px;min-height:60px"></textarea><input id="pX" placeholder="➜ Prochaine action" style="margin-top:8px"><button style="width:100%;margin-top:8px" data-act="addProject">Ajouter</button></div>`);
    out.push(S.projects.map(p => `<div class="card"><div class="row"><h3 class="grow" style="margin:0">${h(p.name)}</h3><button class="del" data-act="delProject" data-id="${p.id}">×</button></div>${p.notes ? `<div style="margin:6px 0;white-space:pre-wrap">${h(p.notes)}</div>` : ''}<select data-act="projStatus" data-id="${p.id}">${ST.map(x => `<option ${x === p.status ? 'selected' : ''}>${x}</option>`).join('')}</select>${nextBlock('p', p)}</div>`).join('') || '<div class="card mut">Aucun projet.</div>');
  }
  if (sub.argent === 'idees') {
    const ST = ['Nouvelle', 'À creuser', 'En test', 'Lancée', 'Écartée'];
    const sorted = [...S.ideas].sort((a, b) => (b.status === 'Écartée' ? -99 : score(b)) - (a.status === 'Écartée' ? -99 : score(a)));
    out.push(`<div class="card"><h3>💡 Nouvelle idée</h3><input id="iT" placeholder="Titre de l'idée"><textarea id="iN" placeholder="Description, cible, comment gagner de l'argent" style="margin-top:8px;min-height:60px"></textarea><input id="iX" placeholder="➜ Prochaine action" style="margin-top:8px"><button style="width:100%;margin-top:8px" data-act="addIdea">Ajouter</button></div>`);
    out.push(sorted.map(i => `<div class="card"><div class="row"><h3 class="grow" style="margin:0">${h(i.title)}</h3><span class="tag">score ${score(i)}</span><button class="del" data-act="delIdea" data-id="${i.id}">×</button></div><div class="mut small">${frDate(i.date)}</div>${i.notes ? `<div style="margin:6px 0;white-space:pre-wrap">${h(i.notes)}</div>` : ''}
      ${[['pot', 'Potentiel'], ['eff', 'Effort'], ['cap', 'Capital']].map(([k, l]) => `<div class="row small"><span style="flex:0 0 80px">${l}</span><input type="range" min="1" max="5" value="${i[k] || 3}" data-act="ideaScore" data-id="${i.id}" data-k="${k}"><b style="flex:0 0 14px">${i[k] || 3}</b></div>`).join('')}
      <select data-act="ideaStatus" data-id="${i.id}">${ST.map(x => `<option ${x === i.status ? 'selected' : ''}>${x}</option>`).join('')}</select>${nextBlock('i', i)}</div>`).join('') || '<div class="card mut">Note ici chaque idée dès qu\'elle te vient (bouton 🎤 : « idée … »).</div>');
    if (S.ideas.length) out.push(`<button class="sec" style="width:100%" data-act="copyIdeas">Copier mes idées pour une analyse Claude</button>`);
  }
  return out.join('');
}
const score = i => (i.pot || 3) * 2 - (i.eff || 3) - (i.cap || 3) + 5;

/* ---------- Développement des enfants ---------- */
const AXES = () => P?.axes || [];
const axName = x => { const a = AXES().find(a => a.k === x); return a ? a.e + ' ' + a.n : x; };
const kidGroups = () => { const g = []; S.kids.forEach(k => { const tw = g.find(x => x.k.birth === k.birth); if (tw) { tw.label += ' & ' + k.name; tw.ids.push(k.id); } else g.push({k, label: k.name, ids: [k.id]}); }); return g; };
const forAge = (list, k) => { const m = monthsOld(k.birth); return list.filter(x => m >= x.a[0] && m <= x.a[1]); };
function axisLast(ids, x) { const f = S.famDone.filter(f => ids.includes(f.kid) && f.x === x).map(f => f.date).sort(); return f.at(-1) || null; }
function actsFor(k, axis, ids = [k.id]) {
  if (!P) return [];
  let a = forAge(P.activities, k).filter(x => !axis || x.x === axis);
  const recent = new Set(S.famDone.filter(f => ids.includes(f.kid) && diffDays(f.date, today()) < 7).map(f => f.a));
  const off = (dayIndex() + famSeed + k.id.length * 3) % (a.length || 1);
  a = a.slice(off).concat(a.slice(0, off));
  return a.filter(x => !recent.has(x.id)).concat(a.filter(x => recent.has(x.id)));
}
function todaysPick(g) { // axe le moins travaillé récemment, parmi ceux qui ont des activités pour son âge
  const axes = AXES().filter(ax => forAge(P.activities, g.k).some(a => a.x === ax.k));
  axes.sort((a, b) => (axisLast(g.ids, a.k) || '0').localeCompare(axisLast(g.ids, b.k) || '0') || ((a.k.length + dayIndex() + famSeed) % 3) - ((b.k.length + dayIndex() + famSeed) % 3));
  const ax = axes[0]; return ax ? {ax, a: actsFor(g.k, ax.k, g.ids)[0]} : null;
}
const goalKey = () => monthKey(today());
function vFamille() {
  const out = [seg('famille', [['jour', "Aujourd'hui"], ['axes', 'Axes & objectifs'], ['etapes', 'Étapes'], ['couple', 'Couple'], ['suivi', 'Suivi']])], t = today();
  if (!S.kids.length) return out.join('') + `<div class="card mut">Ajoute tes enfants dans Plus › Réglages.</div>`;
  if (!P) return out.join('');
  if (!['jour', 'axes', 'etapes', 'couple', 'suivi'].includes(sub.famille)) sub.famille = 'jour';
  out.push(`<div class="card"><div class="row">${S.kids.map(k => `<div><b>${h(k.name)}</b><div class="mut small">${ageLabel(monthsOld(k.birth))}</div></div>`).join('')}</div></div>`);
  const groups = kidGroups();
  if (sub.famille === 'jour') {
    groups.forEach(g => {
      const pk = todaysPick(g); if (!pk) return;
      const more = AXES().filter(ax => ax.k !== pk.ax.k).map(ax => actsFor(g.k, ax.k, g.ids)[0]).filter(Boolean).slice((dayIndex() + famSeed) % 3, (dayIndex() + famSeed) % 3 + 2);
      const row = (a, main) => `<div class="item"><div class="grow">${main ? '' : '<span class="tag">' + h(axName(a.x)) + '</span> '}<b>${h(a.t)}</b><div class="mut small">${h(a.d)}</div></div><button class="sm ${main ? '' : 'sec'}" data-act="famDone" data-kid="${g.ids.join(',')}" data-a="${a.id}" data-x="${a.x}">Fait</button></div>`;
      out.push(`<div class="card"><h3>${h(g.label)} <span class="mut small">· ${ageLabel(monthsOld(g.k.birth))}</span></h3><div class="mut small">Axe du jour (le moins travaillé) : <b>${h(axName(pk.ax.k))}</b></div>${pk.a ? row(pk.a, true) : ''}<h4>Autres idées</h4>${more.map(a => row(a)).join('')}</div>`);
    });
    out.push(`<button class="sec" style="width:100%" data-act="famShuffle">🔀 Autres idées</button>`);
    out.push(`<div class="card"><h3>✍️ Noter une autre activité</h3><input id="fcT" placeholder="Ex : piscine avec Elina, lecture au lit, parc…"><div class="row" style="margin-top:8px"><select id="fcK">${groups.map(g => `<option value="${g.ids.join(',')}">${h(g.label)}</option>`).join('')}<option value="${S.kids.map(k => k.id).join(',')}">Tous les enfants</option></select><select id="fcX">${AXES().map(ax => `<option value="${ax.k}">${ax.e} ${h(ax.n)}</option>`).join('')}</select></div><button style="width:100%;margin-top:8px" data-act="famCustom">Enregistrer</button></div>`);
  }
  if (sub.famille === 'axes') {
    groups.forEach(g => {
      const G = (S.goals ||= {}), gk = g.ids.join(','), mon = goalKey(), wk = S.famDone.filter(f => g.ids.includes(f.kid) && diffDays(f.date, t) < 7);
      out.push(`<div class="card"><h3>${h(g.label)}</h3>${AXES().map(ax => {
        const n = wk.filter(f => f.x === ax.k).length, last = axisLast(g.ids, ax.k), goal = G[gk]?.[mon]?.[ax.k] || {}, sugg = forAge(P.goals || [], g.k).filter(x => x.x === ax.k);
        return `<details><summary>${ax.e} ${h(ax.n)} <span class="mut small">· ${n} cette semaine${last ? '' : ' · jamais'}</span>${goal.done ? ' ✅' : ''}</summary>
          <div class="row" style="margin:6px 0"><input placeholder="Objectif du mois" value="${h(goal.t || '')}" data-goal="${gk}" data-x="${ax.k}" style="flex:3"><button class="sm ${goal.done ? '' : 'sec'}" data-act="goalDone" data-g="${gk}" data-x="${ax.k}">${goal.done ? '✅' : 'Atteint'}</button></div>
          ${sugg.length && !goal.t ? `<div class="chips">${sugg.map(x => `<button class="chip" data-act="goalSugg" data-g="${gk}" data-x="${ax.k}" data-t="${h(x.t)}">${h(x.t)}</button>`).join('')}</div>` : ''}
          ${actsFor(g.k, ax.k, g.ids).slice(0, 4).map(a => `<div class="item"><div class="grow"><b>${h(a.t)}</b><div class="mut small">${h(a.d)}</div></div><button class="sm sec" data-act="famDone" data-kid="${g.ids.join(',')}" data-a="${a.id}" data-x="${a.x}">Fait</button></div>`).join('') || '<div class="mut small">Pas encore d\'activité pour son âge sur cet axe.</div>'}</details>`;
      }).join('')}</div>`);
    });
  }
  if (sub.famille === 'etapes') {
    S.kids.forEach(k => {
      const m = monthsOld(k.birth), got = S.milestones[k.id] || {};
      const rel = P.milestones.filter(x => got[x.k] || (m >= x.a[0] - 3 && m <= x.a[1] + 6));
      out.push(`<div class="card"><h3>${h(k.name)} <span class="mut small">· ${ageLabel(m)}</span></h3>${AXES().map(ax => { const r = rel.filter(x => x.x === ax.k); return r.length ? `<h4>${ax.e} ${h(ax.n)}</h4>` + r.map(x => `<div class="item"><div class="grow">${h(x.t)}<div class="mut small">${got[x.k] ? '✅ ' + frDate(got[x.k]) : 'habituellement ' + ageLabel(x.a[0]) + ' – ' + ageLabel(x.a[1])}</div></div><button class="sm ${got[x.k] ? 'ghost' : 'sec'}" data-act="milestone" data-kid="${k.id}" data-k="${x.k}">${got[x.k] ? 'Annuler' : 'Acquis'}</button></div>`).join('') : ''; }).join('')}</div>`);
    });
    out.push(`<div class="mut small" style="padding:4px">Repères indicatifs : chaque enfant avance à son rythme. En cas de doute, parles-en au pédiatre.</div>`);
  }
  if (sub.famille === 'couple') {
    const last = S.coupleDone.at(-1);
    out.push(`<div class="card"><h3>❤️ Idée de la semaine</h3><div>${h(pick(P.couple, Math.floor(dayIndex() / 7)))}</div><div class="mut small" style="margin-top:6px">Dernier moment à deux noté : ${last ? frDate(last) + ' (il y a ' + diffDays(last, t) + ' j)' : 'jamais'}</div><button style="margin-top:8px" data-act="coupleDone">C'est fait</button></div>
      <div class="card"><details><summary>Toutes les idées</summary>${P.couple.map(c => `<div class="item">${h(c)}</div>`).join('')}</details></div>`);
  }
  if (sub.famille === 'suivi') {
    groups.forEach(g => {
      const wk = S.famDone.filter(f => g.ids.includes(f.kid) && diffDays(f.date, t) < 7);
      out.push(`<div class="card"><h3>${h(g.label)} · 7 derniers jours : ${wk.length} activité(s)</h3>${AXES().map(ax => { const n = wk.filter(f => f.x === ax.k).length; return `<div class="item"><div class="grow">${ax.e} ${h(ax.n)}</div>${n ? `<b>${n}</b>` : '<span class="tag w">oublié</span>'}</div>`; }).join('')}</div>`);
    });
    out.push(`<div class="card"><h3>Historique</h3>${S.famDone.slice(-30).reverse().map(f => `<div class="item"><div class="grow">${h(f.kid.split(',').map(id => S.kids.find(k => k.id === id)?.name).filter(Boolean).join(' & '))} · ${h(f.t || P.activities.find(a => a.id === f.a)?.t || f.a)}</div><span class="mut small">${frDate(f.date)}</span></div>`).join('') || '<div class="mut">Rien encore.</div>'}</div>`);
  }
  return out.join('');
}
/* ---------- Apprendre ---------- */
function dueCards() {
  const t = today(), ws = words(), due = ws.filter(w => S.cards[w.id] && S.cards[w.id].due <= t);
  const introducedToday = Object.values(S.cards).filter(c => c.intro === t).length;
  const fresh = ws.filter(w => !S.cards[w.id]).slice(0, Math.max(0, S.settings.newCards + (S.days[t]?.bonus || 0) - introducedToday));
  return due.concat(fresh);
}
function surahStatus() {
  const c = S.surah.cur; if (!c || !P) return null;
  const s = P.surahs.find(x => x.n === c.n); if (!s) return null;
  const now = new Date(), last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(); let left = last - now.getDate() + 1; if (left < 7) left += new Date(now.getFullYear(), now.getMonth() + 2, 0).getDate();
  const lv = c.vs ? c.vs.length : (c.v || 0);
  return {s, learned: lv, perDay: Math.max(1, Math.ceil((s.v - lv) / left)), left};
}
function vApprendre() {
  const out = [seg('apprendre', [['arabe', 'Arabe'], ['sourate', 'Sourate du mois'], ['skills', 'Compétences']])];
  if (sub.apprendre === 'arabe') {
    const ws = words(), known = ws.filter(w => (S.cards[w.id]?.box || 0) >= 3).length, started = ws.filter(w => S.cards[w.id]).length;
    if (flash) out.push(flashView());
    else {
      const t = today(), intro = Object.values(S.cards).filter(c => c.intro === t).length, goal = S.settings.newCards + (S.days[t]?.bonus || 0);
      let streak = 0; for (let i = 0; i < 400; i++) { const dd = addDays(t, -i); if (Object.values(S.cards).some(c => c.last === dd)) streak++; else if (i) break; }
      out.push(`<div class="card"><h3>🎯 Objectif du jour</h3><div class="row"><div><b>${intro} / ${S.settings.newCards}</b> nouveaux mots${S.days[t]?.bonus ? ` <span class="tag">+${S.days[t].bonus} bonus</span>` : ''}</div><div style="text-align:right">🔥 ${streak} jour(s) d'affilée</div></div>${bar(intro, S.settings.newCards)}
        ${intro >= S.settings.newCards ? `<div class="ok" style="margin-top:6px">✅ Objectif atteint !</div>` : ''}<button class="sec" style="width:100%;margin-top:8px" data-act="arBonus">💪 +5 mots en plus aujourd'hui</button>
        <div class="mut small" style="margin-top:6px">Objectif conversation dans 6 mois : ~10 mots/jour + révisions (15 min) + 1 conversation par semaine avec Claude.</div>
        <button class="ghost" style="width:100%" data-act="arConvo">🗣️ Copier le lancement d'une conversation avec Claude</button></div>`);
      out.push(`<div class="card"><h3>🇸🇦 Arabe standard</h3><div class="grid2"><div class="stat"><div class="v">${dueCards().length}</div><div class="l">à réviser aujourd'hui</div></div><div class="stat"><div class="v">${known}/${ws.length}</div><div class="l">mots maîtrisés</div></div></div>${bar(known, ws.length)}<button style="width:100%;margin-top:10px" data-act="startFlash">Commencer la révision</button><div class="mut small" style="margin-top:6px">${started} mots commencés sur ${ws.length}.</div></div>`); }
    out.push(`<div class="card"><h3>➕ Ajouter mon mot</h3><input id="wAr" placeholder="Arabe (ex : مناقصة)" dir="auto"><div class="row" style="margin-top:8px"><input id="wTr" placeholder="Translittération"><input id="wFr" placeholder="Français"></div><button class="sec" style="width:100%;margin-top:8px" data-act="addWord">Ajouter</button></div>
      <div class="card"><details><summary>Tout le vocabulaire (${ws.length})</summary>${ws.map(w => `<div class="item"><div class="grow"><span class="ar" style="font-size:20px">${h(w.ar)}</span> <span class="mut small">${h(w.tr || '')}</span><div>${h(w.fr)}</div></div><button class="ghost" data-act="speak" data-t="${h(w.ar)}">🔊</button></div>`).join('')}</details></div>`);
  }
  if (sub.apprendre === 'sourate' && P) {
    const sr = surahStatus(), learned = new Set(S.surah.learned.map(x => x.n)), known = new Set(S.surah.known);
    if (sr) out.push(`<div class="card"><h3>📖 ${h(sr.s.name)} <span class="ar" style="font-size:22px">${h(sr.s.ar)}</span></h3><div>${sr.learned} / ${sr.s.v} versets mémorisés</div>${bar(sr.learned, sr.s.v)}
      <div class="mut small" style="margin-top:6px">Il reste ${sr.left} jour(s) → <b>${sr.perDay} verset(s) par jour</b>.</div>
      <div class="row" style="margin-top:10px"><a class="btn sec" style="text-align:center;text-decoration:none" href="https://quran.com/${sr.s.n}" target="_blank" rel="noopener">Lire + écouter</a></div>
      ${sr.learned >= sr.s.v ? `<button style="width:100%;margin-top:10px" data-act="surahDone">✅ Sourate mémorisée !</button>` : ''}
      <div class="mut small" style="margin-top:8px">Méthode : écoute le verset 5 fois (🔁), récite-le 5 fois sans regarder, puis enchaîne avec les précédents.</div>
      <div class="row" style="margin-top:8px"><label class="small" style="flex:1"><input type="checkbox" data-act="qOpt" data-k="tr" ${S.flags.qTr !== false ? 'checked' : ''} style="width:auto"> Phonétique</label><label class="small" style="flex:1"><input type="checkbox" data-act="qOpt" data-k="fr" ${S.flags.qFr !== false ? 'checked' : ''} style="width:auto"> Traduction</label><label class="small" style="flex:1"><input type="checkbox" data-act="qOpt" data-k="hide" ${S.flags.qHide ? 'checked' : ''} style="width:auto"> Mode test</label></div></div>
      <div class="card" id="verses">${versesHtml(sr.s)}</div>`);
    out.push(`<div class="card">${sr ? '<details><summary>Changer de sourate</summary>' : '<h3>Choisis ta sourate du mois</h3>'}<div class="mut small">Ordre conseillé : des plus courtes aux plus longues. Marque celles que tu connais déjà.</div>${P.surahs.map(s => { const st = learned.has(s.n) ? '✅' : known.has(s.n) ? '✓ connue' : ''; return `<div class="item"><div class="grow">${s.n}. ${h(s.name)} <span class="ar" style="font-size:18px">${h(s.ar)}</span><div class="mut small">${s.v} versets ${st ? '· ' + st : ''}</div></div>${!st ? `<button class="sm sec" data-act="surahPick" data-n="${s.n}">Choisir</button><button class="sm ghost" data-act="surahKnown" data-n="${s.n}">Connue</button>` : `<button class="sm ghost" data-act="surahUnknown" data-n="${s.n}">↺</button>`}</div>`; }).join('')}${sr ? '</details>' : ''}</div>`);
    if (S.surah.learned.length) out.push(`<div class="card"><h3>🏆 Mémorisées avec l'app : ${S.surah.learned.length}</h3>${S.surah.learned.map(x => `<div class="item">${h(P.surahs.find(s => s.n === x.n)?.name || x.n)} <span class="mut small">· ${frDate(x.date)}</span></div>`).join('')}</div>`);
  }
  if (sub.apprendre === 'skills') {
    out.push(`<div class="card"><h3>🚀 Mes compétences en cours</h3>${S.skills.map(s => `<div class="item" style="flex-wrap:wrap"><div class="grow"><b>${h(s.name)}</b><div class="mut small">${fmt(s.min || 0)} min au total · ${s.prog || 0} %</div>${bar(s.prog || 0, 100)}</div><button class="del" data-act="delSkill" data-id="${s.id}">×</button><div class="row" style="width:100%;margin-top:6px"><button class="sm sec" data-act="skillMin" data-id="${s.id}" data-v="15">+15 min</button><button class="sm sec" data-act="skillMin" data-id="${s.id}" data-v="30">+30 min</button><input type="range" min="0" max="100" step="5" value="${s.prog || 0}" data-act="skillProg" data-id="${s.id}"></div></div>`).join('') || '<div class="mut">Ajoute une compétence ci-dessous.</div>'}
      <div class="row" style="margin-top:10px"><input id="skN" placeholder="Nouvelle compétence"><button class="sm" data-act="addSkill">Ajouter</button></div></div>`);
    if (P) out.push(`<div class="card"><h3>Suggestions pour ton objectif Sales Director</h3>${P.skills.map(s => `<div class="item"><div class="grow"><b>${h(s.n)}</b><div class="mut small">${h(s.d)}</div></div>${S.skills.some(x => x.name === s.n) ? '<span class="ok">✓</span>' : `<button class="sm sec" data-act="addSkill" data-n="${h(s.n)}">+</button>`}</div>`).join('')}</div>`);
  }
  return out.join('');
}
function flashView() {
  const w = flash.list[flash.i];
  if (!w) { const r = `<div class="card flash"><div class="q">🎉 Révision terminée</div><div class="mut">${flash.ok} / ${flash.list.length} réussies</div><button style="margin-top:12px" data-act="endFlash">Fermer</button></div>`; return r; }
  const arFirst = (flash.i % 2 === 1) && S.cards[w.id];
  return `<div class="card flash"><div class="mut small">${flash.i + 1} / ${flash.list.length} ${S.cards[w.id] ? '' : '· <span class="tag">nouveau</span>'}</div>
    <div class="q ${arFirst ? 'ar' : ''}">${h(arFirst ? w.ar : w.fr)}</div>
    ${flash.show ? `<div class="${arFirst ? '' : 'ar'}" style="margin:8px 0">${h(arFirst ? w.fr : w.ar)}</div><div class="mut">${h(w.tr || '')}</div>
      <div class="row" style="margin-top:14px"><button class="sec" data-act="speak" data-t="${h(w.ar)}">🔊</button></div>
      <div class="row" style="margin-top:10px"><button style="background:var(--bad)" data-act="answer" data-v="0">Pas su</button><button data-act="answer" data-v="1">Je savais</button></div>`
      : `<button style="margin-top:14px;width:100%" data-act="reveal">Voir la réponse</button>`}
    <button class="ghost" style="margin-top:8px" data-act="endFlash">Arrêter</button></div>`;
}

/* ---------- Plus ---------- */
function vPlus() {
  const p = sub.plus;
  if (!p) return `<div class="card">${[['projets', '💡 Projets & idées'], ['revue', '🗓️ Revue de la semaine'], ['pro', '💼 Carrière & candidatures'], ['journal', '📝 Journal'], ['watch', '⌚ Apple Watch / Santé'], ['reglages', '⚙️ Réglages & sauvegarde']].map(([k, l]) => `<div class="item" data-act="goPlus" data-v="${k}" style="cursor:pointer"><div class="grow">${l}</div><span class="mut">›</span></div>`).join('')}</div><div class="mut small" style="text-align:center">Mon Assistant v${VERSION} · contenu ${h(P?.version || '—')}</div>`;
  const back = `<button class="ghost" data-act="goPlus" data-v="">‹ Retour</button>`, t = today();
  if (p === 'pro') {
    const ST = ['À postuler', 'Postulé', 'Entretien', 'Offre', 'Refus', 'Abandonné'];
    return back + `<div class="card"><h3>➕ Candidature / opportunité</h3><div class="row"><input id="jC" placeholder="Entreprise"><input id="jR" placeholder="Poste"></div><input id="jX" placeholder="Prochaine action (ex : relancer le recruteur)" style="margin-top:8px"><div class="row" style="margin-top:8px"><input id="jD" type="date" value="${t}"><button data-act="addJob">Ajouter</button></div></div>` +
      (S.jobs.map(j => `<div class="card"><div class="row"><h3 class="grow" style="margin:0">${h(j.company)}</h3><button class="del" data-act="delJob" data-id="${j.id}">×</button></div><div>${h(j.role)}</div><div class="mut small">Depuis ${frDate(j.date)}${j.next ? ' · ➜ ' + h(j.next) : ''}</div><select data-act="jobStatus" data-id="${j.id}" style="margin-top:6px">${ST.map(s => `<option ${s === j.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div>`).join('') || '<div class="card mut">Suis ici tes candidatures (Sales Manager / Director, KSA et Émirats).</div>');
  }
  if (p === 'admin') {
    const sugg = ['Iqama (moi)', 'Iqama famille', 'Passeport', 'Passeports enfants', 'Permis de conduire', 'Assurance voiture', 'Istimara', 'Bail logement', 'Visa / iqama nounou', 'Assurance santé', 'Contrat nounou'];
    return back + `<div class="card"><h3>➕ Échéance</h3><input id="aN" placeholder="Nom" list="aL"><datalist id="aL">${sugg.map(s => `<option value="${s}">`).join('')}</datalist><div class="row" style="margin-top:8px"><input id="aD" type="date"><button data-act="addAdmin">Ajouter</button></div><div class="mut small" style="margin-top:6px">Apparaît sur l'accueil 45 jours avant.</div></div><div class="card">` +
      ([...S.admin].sort((a, b) => a.date.localeCompare(b.date)).map(a => { const n = diffDays(t, a.date); return `<div class="item"><div class="grow">${h(a.name)}<div class="mut small">${new Date(a.date + 'T12:00').toLocaleDateString('fr-FR')}</div></div><span class="tag ${n < 0 ? 'b' : n < 30 ? 'w' : ''}">${n < 0 ? 'dépassé' : 'J-' + n}</span><button class="del" data-act="delAdmin" data-id="${a.id}">×</button></div>`; }).join('') || '<div class="mut">Aucune échéance.</div>') + '</div>';
  }
  if (p === 'journal') {
    const ents = Object.keys(S.days).filter(k => S.days[k].journal).sort().reverse().slice(0, 30);
    return back + `<div class="card"><h3>Aujourd'hui</h3><textarea id="jrn" placeholder="Une ligne : ce qui s'est passé, une victoire, une leçon…">${h(day().journal || '')}</textarea><button style="width:100%;margin-top:8px" data-act="saveJournal">Enregistrer</button></div><div class="card">${ents.map(k => `<div class="item"><div class="grow"><div class="mut small">${frDate(k)}</div><div style="white-space:pre-wrap">${h(S.days[k].journal)}</div></div></div>`).join('') || '<div class="mut">Pas encore d\'entrées.</div>'}</div>`;
  }
  if (p === 'revue') {
    const r = weekReport();
    return back + `<div class="card"><h3>🗓️ Les 7 derniers jours</h3><div style="white-space:pre-wrap;font-size:15px">${h(r)}</div></div><div class="card"><label class="f">Ce qui a marché / à améliorer la semaine prochaine</label><textarea id="revN">${h(S.flags['rev_' + t] || '')}</textarea><div class="row" style="margin-top:8px"><button data-act="saveRev">Enregistrer</button><button class="sec" data-act="copyRev">Copier pour Claude</button></div></div>`;
  }
  if (p === 'watch') {
    return back + `<div class="card"><h3>⌚ Synchro Apple Watch automatique</h3><ol style="padding-left:18px;font-size:15px">
      <li>Colle ta clé GitHub dans <b>Plus › Réglages › Synchro</b> → Enregistrer et tester.</li>
      <li>Crée le raccourci « Santé → Assistant » avec l'aide de Claude.</li>
      <li>Automatisation quotidienne à 23 h, « Exécuter immédiatement ».</li></ol>
      <div class="mut small">Ensuite tout arrive seul à l'ouverture de l'app.</div><button class="sec" style="width:100%;margin-top:8px" data-act="goPlus" data-v="reglages">Aller aux Réglages</button></div>
      <div class="card"><h3>Import manuel (secours)</h3><input id="hTxt" placeholder="pas=8500;poids=99.5;kcal=520;exo=35"><button class="sec" style="width:100%;margin-top:8px" data-act="importTxt">Importer ce texte</button></div>`;
  }
  if (p === 'reglages') {
    const st = S.settings;
    return back + `<div class="card"><h3>🎯 Objectifs</h3><div class="grid2"><div><label class="f">Protéines / jour (g)</label><input id="sP" type="number" value="${st.protein}"></div><div><label class="f">Calories / jour (option)</label><input id="sK" type="number" value="${st.kcal ?? ''}"></div><div><label class="f">Eau / jour (ml)</label><input id="sW" type="number" value="${st.water}"></div><div><label class="f">Pas / jour</label><input id="sS" type="number" value="${st.steps}"></div><div><label class="f">Poids cible (kg)</label><input id="sG" type="number" step="0.1" value="${st.weightGoal ?? ''}"></div><div><label class="f">Date objectif</label><input id="sGD" type="date" value="${st.weightGoalDate || ''}"></div><div><label class="f">Nouveaux mots / jour</label><input id="sNc" type="number" value="${st.newCards}"></div><div><label class="f">Devise</label><input id="sCu" value="${h(st.currency)}"></div></div>
      <h4>Enfants <button class="sm ghost" data-act="addKid">+ Ajouter</button></h4>${S.kids.map((k, i) => `<div class="row" style="margin:4px 0"><input data-kidn="${i}" value="${h(k.name)}"><input type="date" data-kidb="${i}" value="${k.birth}"></div>`).join('')}
      <button style="width:100%;margin-top:10px" data-act="saveSettings">Enregistrer</button></div>
      <div class="card"><h3>⌚ Synchro Apple Watch & sauvegarde cloud</h3><div class="mut small">Repo GitHub <b>privé</b> + clé d'accès. Tes données santé arrivent seules et l'app se sauvegarde chaque jour.</div>
      <label class="f">Repo privé</label><input id="ghR" value="${h(st.ghRepo || 'faysalbentaha-blip/mes-donnees')}" autocapitalize="off">
      <label class="f">Clé GitHub</label><input id="ghT" type="password" value="${h(st.ghToken || '')}" placeholder="github_pat_…" autocapitalize="off" autocomplete="off">
      <div class="row" style="margin-top:8px"><button data-act="ghSave">Enregistrer et tester</button><button class="sec" data-act="ghRestore">Restaurer</button></div>
      <div class="mut small" style="margin-top:6px">Dernière sauvegarde cloud : ${S.flags.cloudBackup ? frDate(S.flags.cloudBackup) : 'jamais'}</div></div>
      <div class="card"><h3>💾 Sauvegarde</h3><div class="mut small">Tes données sont uniquement sur ce téléphone. Exporte une sauvegarde chaque semaine (vers Fichiers / iCloud).</div><div class="row" style="margin-top:8px"><button data-act="export">Exporter</button><button class="sec" data-act="importFile">Importer</button></div><input type="file" id="fileIn" accept=".json,application/json" style="display:none"><div class="mut small" style="margin-top:6px">Dernier export : ${S.flags.lastExport ? frDate(S.flags.lastExport) : 'jamais'}</div></div>
      <div class="card"><h3>📊 Statistiques d'utilisation</h3>${usageTable()}<button class="sec" style="width:100%;margin-top:8px" data-act="copyUsage">Copier pour Claude</button></div>
      <div class="card"><h3>Contenu</h3><div class="mut small">Version ${h(P?.version || '—')} · publiée ${P ? frDate(P.published) : '—'} · prochaine ${P ? frDate(P.nextUpdate) : '—'}</div><button class="sec" style="width:100%;margin-top:8px" data-act="reloadPack">Vérifier les mises à jour</button></div>
      <div class="card"><button class="ghost" style="color:var(--bad)" data-act="reset">Tout effacer…</button></div>`;
  }
  return back;
}
function usageTable() {
  const e = Object.entries(S.usage).sort((a, b) => b[1].n - a[1].n);
  return e.length ? e.map(([k, u]) => `<div class="item"><div class="grow">${h(k)}</div><b>${u.n}</b><span class="mut small">${u.last ? frDate(u.last) : ''}</span></div>`).join('') : '<div class="mut">Pas encore de données.</div>';
}
function weekReport() {
  const t = today(), ds = Array.from({length: 7}, (_, i) => addDays(t, i - 6)), D = ds.map(d => S.days[d]);
  const avg = a => { const v = a.filter(x => x != null); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
  const st = S.settings, w0 = latestWeight(addDays(t, -7)), w1 = latestWeight();
  const wo = D.reduce((a, d) => a + (d?.workouts?.length || 0), 0);
  return [
    `Sport : ${wo} séance(s)`,
    `Pas : moyenne ${fmt(avg(D.map(d => d?.steps ?? null)))} / jour`,
    `Protéines : moyenne ${fmt(avg(D.map(d => d?.meals?.length ? protein(d) : null)))} g (objectif ${st.protein})`,
    `Calories : moyenne ${fmt(avg(D.map(d => d?.meals?.length ? kcalOf(d) : null)))} kcal / jour${st.kcal ? ' (objectif ' + st.kcal + ')' : ''} · jours dans l'objectif : ${D.filter(d => d?.meals?.length && st.kcal && kcalOf(d) <= st.kcal).length}/7`,
    `Mobilité : ${D.filter(d => d?.mobility?.done).length} séance(s) · raideur moy. ${fmt(avg(D.map(d => d?.mobility?.stiff ?? null)), 1)}/10 · douleur moy. ${fmt(avg(D.map(d => d?.mobility?.pain ?? null)), 1)}/10`,
    `Priorités pro : ${D.reduce((a, d) => a + (d?.prios || []).filter(x => x.done).length, 0)}/${D.reduce((a, d) => a + (d?.prios || []).length, 0)} faites`,
    `Sucres ajoutés : moyenne ${fmt(avg(D.map(d => d?.meals?.length ? sugarOf(d) : null)))} g / jour (objectif ≤ ${st.sugar || 25})`,
    `Compléments : ${D.filter(d => d?.supps?.length).length}/7 jours`,
    `Eau : objectif atteint ${D.filter(d => (d?.water || 0) >= st.water).length}/7 jours`,
    `Sommeil : moyenne ${fmt(avg(D.map(d => d?.sleep ?? null)), 1)} h`,
    `Poids : ${w1 ? fmt(w1.w, 1) + ' kg' : '—'}${w0 && w1 && w0.d !== w1.d ? ' (' + (w1.w - w0.w > 0 ? '+' : '') + fmt(w1.w - w0.w, 1) + ' kg)' : ''}`,
    `Activités enfants : ${S.famDone.filter(f => ds.includes(f.date)).length} · axes oubliés : ${AXES().filter(ax => !S.famDone.some(f => ds.includes(f.date) && f.x === ax.k)).map(ax => ax.n).join(', ') || 'aucun'}`,
    `Moments à deux : ${S.coupleDone.filter(d => ds.includes(d)).length}`,
    `Arabe : ${Object.values(S.cards).filter(c => ds.includes(c.last)).length} mots révisés`,
    `Sourate : ${surahStatus() ? surahStatus().s.name + ' ' + surahStatus().learned + '/' + surahStatus().s.v : '—'}`,
    `Nouvelles idées business : ${S.ideas.filter(i => ds.includes(i.date)).length}`
  ].join('\n');
}

/* ---------- Saisie rapide / vocale ---------- */
function captureSheet() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  openSheet(`<h3 style="margin-top:0">🎤 Saisie rapide <span class="mut small">v${VERSION}</span></h3><div class="mut small">Parle ou écris naturellement. Exemples :<br>« eau 500 » · « poulet 40 g » · « dépense 85 restaurant » · « poids 84,2 » · « pas 9000 » · « muscu 45 min » · « idée … » · « journal … »</div>
    <textarea id="capT" style="margin-top:10px" placeholder="Touche le micro du clavier pour dicter"></textarea>
    <div class="mut small" style="margin-top:6px">🎙️ Pour parler : touche le <b>micro du clavier</b> (en bas à droite du clavier).</div>
    <div class="row" style="margin-top:8px">${SR && !navigator.standalone ? '<button class="sec" data-act="listen">🎙️ Écouter</button>' : ''}<button data-act="capSave">Enregistrer</button><button class="ghost" data-act="close">Annuler</button></div>`);
  setTimeout(() => $('#capT')?.focus(), 150);
}
function listen() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return;
  const r = new SR(); r.lang = 'fr-FR'; r.interimResults = false;
  r.onresult = e => { $('#capT').value = (($('#capT').value + ' ') + e.results[0][0].transcript).trim(); };
  r.onerror = () => toast('Micro indisponible : utilise la dictée du clavier');
  r.start(); toast('Je t\'écoute…');
}
function guessCat(s) {
  const m = [[/resto|restaurant|café|cafe|starbucks|mcdo|shawarma|déj|dîner|livraison|hungerstation|jahez/, 'Restaurants'], [/course|tamimi|danube|panda|carrefour|lulu|supermarch/, 'Courses'], [/essence|carbu|uber|careem|parking|voiture|garage|péage/, 'Voiture/Transport'], [/école|nursery|crèche|couche|lait|jouet|enfant/, 'Enfants/École'], [/pharma|médecin|docteur|hôpital|dentiste/, 'Santé'], [/loyer|electric|électricité|internet|eau facture/, 'Logement'], [/vol|hôtel|hotel|billet|voyage/, 'Voyages'], [/netflix|abonnement|spotify|icloud|salle|gym/, 'Abonnements'], [/vêtement|zara|amazon|noon|shopping/, 'Shopping'], [/nounou|rochelle/, 'Nounou']];
  for (const [re, c] of m) if (re.test(s)) return c; return 'Autre';
}
function parseCapture(raw) {
  const s = raw.trim(), l = s.toLowerCase(), n = num((l.match(/-?\d+(?:[.,]\d+)?/) || [])[0]), d = day(), done = [];
  if (!s) return 'Rien à enregistrer';
  if (/^(id[ée]e)\b/.test(l)) { S.ideas.push({id: uid(), date: today(), title: s.replace(/^id[ée]e\s*:?\s*/i, '').slice(0, 80), notes: s.length > 80 ? s : '', status: 'Nouvelle'}); return '💡 Idée ajoutée'; }
  if (/^(journal|note)\b/.test(l)) { d.journal = ((d.journal ? d.journal + '\n' : '') + s.replace(/^(journal|note)\s*:?\s*/i, '')); return '📝 Ajouté au journal'; }
  if (/^sanTE;/i.test(s) || /pas=|poids=/.test(l)) return importHealthText(s);
  if (/poids|p[ée]s[ée]|kg\b/.test(l) && n != null && n > 30 && n < 250) { d.weight = n; return `⚖️ Poids ${fmt(n, 1)} kg`; }
  if (/\bpas\b/.test(l) && n != null) { d.steps = n; return `👟 ${fmt(n)} pas`; }
  if (/dormi|sommeil/.test(l) && n != null) { d.sleep = n; return `😴 Sommeil ${n} h`; }
  if (/(^|\s)eau\b|(^|\s)bu |verre d'eau|bouteille/.test(l)) { const ml = /verre/.test(l) && !n ? 250 : /bouteille/.test(l) && !n ? 500 : n != null ? (n < 10 ? n * 1000 : n) : 250; d.water += ml; return `💧 +${fmt(ml)} ml d'eau`; }
  const wt = WTYPES.find(t => l.includes(t.toLowerCase())) || (/muscu|salle|sport|séance|seance|run|footing|nag/.test(l) ? (/muscu|salle/.test(l) ? 'Musculation' : /nag/.test(l) ? 'Natation' : /run|footing/.test(l) ? 'Course' : 'Autre') : null);
  if (wt && /min|h\b|séance|seance|muscu|sport/.test(l)) { d.workouts.push({type: wt, min: n || null, note: s}); return `🏋️ Séance ${wt}${n ? ' ' + n + ' min' : ''}`; }
  const parts = l.split(/,| et | avec |\+| puis /).map(x => x.trim()).filter(x => tokens(x).length);
  const hits = parts.map(pt => searchFoods(pt.replace(/\d+/g, ''), 1, true)[0]), found = hits.filter(Boolean), miss = parts.filter((_, i) => !hits[i]);
  if (!/\d+\s*g\b/.test(l) && found.length) { found.forEach(f => d.meals.push({n: f.n, p: f.p, k: f.k, s: f.s || 0})); return '🍽️ ' + found.map(f => f.n).join(' + ') + ` (${found.reduce((a, f) => a + f.p, 0)} g prot. · ${found.reduce((a, f) => a + f.k, 0)} kcal)` + (miss.length ? ' — non reconnu : ' + miss.join(', ') + ' (ajoute-le dans Santé › Créer)' : ''); }
  if (/prot|\d+\s*g\b|mang|repas|poulet|œuf|oeuf|whey|viande|poisson|thon/.test(l)) { const g = num((l.match(/(\d+(?:[.,]\d+)?)\s*g\b/) || [])[1]) ?? n; d.meals.push({n: s.replace(/(\d+(?:[.,]\d+)?)\s*g(rammes?)?\b/i, '').replace(/^(mang[ée]|repas)\s*/i, '').trim() || 'Repas', p: g || 0}); return `🍗 Repas ajouté (${g || 0} g prot.)`; }
  d.journal = ((d.journal ? d.journal + '\n' : '') + s); return '📝 Pas reconnu → noté dans le journal. Cherche-le dans Santé › Repas.';
}
function importHealthText(txt) {
  const kv = {}; String(txt).split(/[;&\n]/).forEach(p => { const [k, v] = p.split('='); if (k && v != null) kv[k.trim().toLowerCase()] = v.trim(); });
  const d = day(kv.date && /^\d{4}-\d\d-\d\d$/.test(kv.date) ? kv.date : today()), got = [];
  const set = (key, field, lbl) => { const v = num(kv[key]); if (v != null && v > 0) { d[field] = Math.round(v * 10) / 10; got.push(lbl); } };
  set('pas', 'steps', 'pas'); set('steps', 'steps', 'pas'); set('poids', 'weight', 'poids'); set('weight', 'weight', 'poids'); set('kcal', 'kcal', 'calories'); set('sommeil', 'sleep', 'sommeil'); set('sleep', 'sleep', 'sommeil');
  const exo = num(kv.exo); if (exo != null) { d.exo = Math.round(exo); got.push('exercice'); const aw = d.workouts.find(w => w.auto), manual = d.workouts.some(w => !w.auto); if (manual) { if (aw) d.workouts = d.workouts.filter(w => !w.auto); } else if (exo >= 20) { if (aw) aw.min = d.exo; else d.workouts.push({type: 'Apple Watch', min: d.exo, note: 'Temps d\'exercice (montre)', auto: true}); } }
  save(); return got.length ? '⌚ Importé : ' + got.join(', ') : 'Aucune donnée reconnue';
}

/* ---------- Actions ---------- */
const val = id => ($('#' + id)?.value || '').trim();
function copy(txt, msg = 'Copié ! Colle-le dans Claude') { (navigator.clipboard?.writeText(txt) || Promise.reject()).then(() => toast(msg)).catch(() => openSheet(`<h3>Copie manuelle</h3><textarea style="min-height:200px">${h(txt)}</textarea><button data-act="close">Fermer</button>`)); }
const A = {
  sub: e => { sub[e.dataset.k] = e.dataset.v; flash = null; track(e.dataset.k + '/' + e.dataset.v); },
  planVer: e => { S.planVer = e.dataset.v; },
  goPlus: e => { if (e.dataset.v === 'projets') { tab = 'argent'; return; } tab = 'plus'; sub.plus = e.dataset.v || null; if (sub.plus) track('plus/' + sub.plus); },
  goLearn: e => { tab = 'apprendre'; sub.apprendre = e.dataset.v; },
  water: e => { const d = day(); d.water = Math.max(0, d.water + +e.dataset.v); track('action/eau'); if (d.water >= S.settings.water && d.water - +e.dataset.v < S.settings.water) toast('💧 Objectif d\'eau atteint !'); },
  mealSheet: () => { tab = 'sante'; sub.sante = 'jour'; },
  addKid: () => { S.kids.push({id: 'k' + uid(), name: 'Enfant ' + (S.kids.length + 1), birth: today()}); },
  liftAdd: () => { const ex = val('lfE'), sets = parseSets(val('lfS')); if (!ex || !sets.length) return toast('Exercice + séries (ex : 3x40)'); addLift(ex, sets, $('#lfF').value); track('action/exercice'); toast('📈 ' + liftSuggest(ex).replace('➜ ', '')); },
  supp: e => { const d = day(), v = e.dataset.v; d.supps ||= []; d.supps = d.supps.includes(v) ? d.supps.filter(x => x !== v) : d.supps.concat(v); track('action/complement'); },
  suppNew: () => { const n = prompt('Nom du complément'); if (n && !S.supps.includes(n.trim())) S.supps.push(n.trim()); },
  postProt: e => { const d = day(); if (e.dataset.v === 'whey') d.meals.push({n: 'Shake whey (eau)', p: 24, k: 120}); d.postProt = true; toast('💪 Protéines post-séance notées'); },
  goSante: () => { tab = 'sante'; sub.sante = 'jour'; },
  goMob: () => { tab = 'sante'; sub.sante = 'mobilite'; },
  goSport: () => { tab = 'sante'; sub.sante = 'sport'; },
  goFam: () => { tab = 'famille'; sub.famille = 'jour'; },
  prioSheet: () => { if (!(day().prios || []).length) { setTimeout(() => $('#pr0')?.focus(), 100); return 'noRender'; } },
  prioSave: e => { const l = [0, 1, 2].map(i => val('pr' + i)).filter(Boolean); if (!l.length) return toast('Écris au moins une priorité'); day().prios = l.map(t => ({t, done: false})); track('action/priorites'); if (e.dataset.send) { save(); location.href = 'shortcuts://run-shortcut?name=' + encodeURIComponent('Priorités') + '&input=text&text=' + encodeURIComponent(l.join('\n')); } },
  prioToggle: e => { const x = day().prios[+e.dataset.i]; x.done = !x.done; if (day().prios.every(y => y.done)) toast('🎯 3/3 — belle journée !'); },
  mobLvl: e => { (day().mobility ||= {}).level = e.dataset.v; },
  mobEx: e => { const m = day().mobility ||= {}; m.ex ||= []; const i = +e.dataset.i; m.ex = m.ex.includes(i) ? m.ex.filter(x => x !== i) : m.ex.concat(i); },
  mobDone: () => { const d = day(), m = d.mobility ||= {}; m.stiff ??= S.flags.lastStiff ?? 5; m.pain ??= S.flags.lastPain ?? 4; m.done = true; if (!d.workouts.some(w => w.type === 'Mobilité')) d.workouts.push({type: 'Mobilité', min: 12, note: 'Mobilité & core (' + (m.level || 'normal') + ')'}); track('action/mobilite'); toast('🧘 Bravo ! Ton dos te remercie'); },
  addRecent: e => { const m = recentMeals()[+e.dataset.i]; day().meals.push({n: m.n, p: m.p, k: m.k, s: m.s || 0}); track('action/repas'); toast(`+${m.p} g prot.`); },
  foodPick: e => { const f = e.dataset.src === 'res' ? lastResults[+e.dataset.i] : e.dataset.src === 'off' ? offResults[+e.dataset.i] : foods()[+e.dataset.i]; foodSheet(f); return 'noRender'; },
  foodAdd: e => { const f = pending, m = num(e.dataset.m) || num(val('fGr')) / (f.per100 ? 100 : 1); if (!f || !m) return; const n = f.n + (m !== 1 && !f.per100 ? ' ×' + m : f.per100 ? ' ' + Math.round(m * 100) + ' g' : ''); day().meals.push({n, p: Math.round(f.p * m), k: Math.round(f.k * m), s: Math.round((f.s || 0) * m)}); if (f.per100 && !S.myFoods.some(x => x.n === f.n)) S.myFoods.unshift({id: 'u_' + uid(), n: f.n, q: '100 g', k: f.k, p: f.p, s: f.s || 0, c: 'Mes aliments'}); closeSheet(); track('action/repas'); toast(`+${Math.round(f.p * m)} g prot. · ${Math.round(f.k * m)} kcal`); },
  foodFav: () => { const f = pending; if (f && !S.favMeals.some(x => x.n === f.n)) S.favMeals.push({n: f.n, p: f.p, k: f.k}); toast('⭐ Ajouté aux favoris'); return 'noRender'; },
  newFood: () => { const q = val('foodQ'); openSheet(`<h3 style="margin-top:0">Créer un aliment</h3><input id="nfN" placeholder="Nom (ex : French toast du café X)" value="${h(q)}"><input id="nfQ" placeholder="Portion (ex : 1 assiette)" style="margin-top:8px"><div class="row" style="margin-top:8px"><input id="nfK" type="number" inputmode="numeric" placeholder="kcal"><input id="nfP" type="number" inputmode="decimal" placeholder="g protéines"><input id="nfS" type="number" inputmode="decimal" placeholder="g sucre ajouté"></div><div class="mut small" style="margin-top:6px">Astuce : demande les valeurs à Claude si tu ne les connais pas.</div><div class="row" style="margin-top:10px"><button data-act="saveFood">Créer et ajouter</button><button class="ghost" data-act="close">Annuler</button></div>`); return 'noRender'; },
  saveFood: () => { const n = val('nfN'), k = num(val('nfK')), p = num(val('nfP')); if (!n || p == null) return toast('Nom et protéines au minimum'); const sg = num(val('nfS')) || 0, f = {id: 'u_' + uid(), n, q: val('nfQ') || 'portion', k: k || 0, p, s: sg, c: 'Mes aliments'}; S.myFoods.unshift(f); day().meals.push({n, p, k: k || 0, s: sg}); closeSheet(); toast('Aliment créé et ajouté'); },
  offSheet: () => { openSheet(`<h3 style="margin-top:0">📦 Produit emballé</h3><div class="mut small">Base Open Food Facts (gratuite, mondiale) : Almarai, Nadec, barres, boissons… Valeurs pour 100 g.</div><div class="row" style="margin-top:8px"><input id="offQ" placeholder="ex : almarai laban, protein bar" value="${h(val('foodQ'))}"><button class="sm" data-act="offSearch">Chercher</button></div><div id="offRes" style="margin-top:8px"></div><button class="ghost" data-act="close">Fermer</button>`); return 'noRender'; },
  offSearch: () => { offSearch(val('offQ')); return 'noRender'; },
  browseFoods: () => { const all = foods(), cats = [...new Set(all.map(f => f.c))]; openSheet(`<h3 style="margin-top:0">📚 Bibliothèque (${all.length})</h3>${cats.map(c => `<details><summary>${h(c)}</summary>${all.map((f, i) => f.c === c ? foodRow(f, i, 'all') : '').join('')}</details>`).join('')}<button class="ghost" data-act="close">Fermer</button>`); return 'noRender'; },
  addFav: e => { const f = S.favMeals[+e.dataset.i]; day().meals.push({n: f.n, p: f.p, k: f.k}); track('action/repas'); toast(`+${f.p} g`); },
  addMeal: e => { const n = val('mN'), p = num(val('mP')); if (!n || p == null) return toast('Nom et grammes de protéines'); day().meals.push({n, p}); if (e.dataset.fav) S.favMeals.push({n, p}); track('action/repas'); },
  delMeal: e => day().meals.splice(+e.dataset.i, 1),
  saveMeasures: () => { const d = day(); [['iSteps', 'steps'], ['iWeight', 'weight'], ['iSleep', 'sleep'], ['iKcal', 'kcal'], ['iWaist', 'waist']].forEach(([i, f]) => { const v = num(val(i)); if (v != null) d[f] = v; else delete d[f]; }); track('action/mesures'); toast('Enregistré'); },
  importHealth: async () => { try { const t = await navigator.clipboard.readText(); toast(importHealthText(t)); track('action/import-sante'); } catch (e) { tab = 'plus'; sub.plus = 'watch'; toast('Colle le texte manuellement ici'); } },
  importTxt: () => toast(importHealthText(val('hTxt'))),
  addWorkout: () => { const m = num(val('wM')); day().workouts.push({type: $('#wT').value, min: m, note: val('wN')}); track('action/seance'); toast('💪 Séance enregistrée — pense à ta dose de protéines'); },
  delWorkout: e => S.days[e.dataset.d].workouts.splice(+e.dataset.i, 1),
  addExpense: () => { const a = num(val('eA')); if (!a) return toast('Montant ?'); S.expenses.push({id: uid(), date: val('eD') || today(), amount: a, cat: $('#eC').value, note: val('eN')}); track('action/depense'); toast('Ajouté'); },
  delExpense: e => S.expenses = S.expenses.filter(x => x.id !== e.dataset.id),
  saveBudget: () => { document.querySelectorAll('[data-budget]').forEach(i => { const v = num(i.value); if (v) S.budget[i.dataset.budget] = v; else delete S.budget[i.dataset.budget]; }); toast('Budgets enregistrés'); },
  copyMonth: () => { const m = monthKey(today()); copy(`Mes dépenses ${m} (${S.settings.currency}) :\n` + S.expenses.filter(e => monthKey(e.date) === m).map(e => `${e.date};${e.cat};${e.amount};${e.note || ''}`).join('\n') + `\nBudgets : ${JSON.stringify(S.budget)}\nAnalyse-les et dis-moi où je peux économiser.`); },
  addSaving: () => { const n = val('sN'), t = num(val('sT')); if (!n || !t) return toast('Nom et objectif'); S.savings.push({id: uid(), name: n, target: t, cur: num(val('sC')) || 0}); },
  addToSaving: e => { const s = S.savings.find(x => x.id === e.dataset.id), v = num(val('sv_' + e.dataset.id)); if (s && v) { s.cur += v; track('action/epargne'); toast('Bravo 👏'); } },
  delSaving: e => { if (confirm('Supprimer cet objectif ?')) S.savings = S.savings.filter(x => x.id !== e.dataset.id); },
  addProject: () => { const n = val('pN'); if (!n) return; S.projects.push({id: uid(), name: n, notes: val('pT'), next: val('pX'), status: 'Idée'}); },
  delProject: e => { if (confirm('Supprimer ?')) S.projects = S.projects.filter(x => x.id !== e.dataset.id); },
  addIdea: () => { const t = val('iT'); if (!t) return; S.ideas.push({id: uid(), date: today(), title: t, notes: val('iN'), next: val('iX'), status: 'Nouvelle'}); track('action/idee'); },
  delIdea: e => { if (confirm('Supprimer ?')) S.ideas = S.ideas.filter(x => x.id !== e.dataset.id); },
  copyIdeas: () => copy('Mes idées business :\n' + S.ideas.map(i => `- ${i.title} [${i.status}, potentiel ${i.pot || 3}/5, effort ${i.eff || 3}/5, capital ${i.cap || 3}/5] ${i.notes || ''}`).join('\n') + '\nAide-moi à les prioriser et propose un premier test pour la meilleure.'),
  famDone: e => { e.dataset.kid.split(',').forEach(kid => S.famDone.push({kid, a: e.dataset.a, x: e.dataset.x || P?.activities.find(a => a.id === e.dataset.a)?.x, date: today()})); track('action/famille'); toast('👏 Bravo papa !'); },
  famShuffle: () => famSeed++,
  famCustom: () => { const t = val('fcT'); if (!t) return toast('Décris l\'activité'); $('#fcK').value.split(',').forEach(kid => S.famDone.push({kid, a: 'custom', t, x: $('#fcX').value, date: today()})); track('action/famille-libre'); toast('👏 Noté !'); },
  goalDone: e => { const g = ((S.goals ||= {})[e.dataset.g] ||= {})[goalKey()] ||= {}; const o = g[e.dataset.x] ||= {}; o.done = !o.done; if (o.done) toast('🎉 Objectif atteint !'); },
  goalSugg: e => { const g = ((S.goals ||= {})[e.dataset.g] ||= {})[goalKey()] ||= {}; g[e.dataset.x] = {t: e.dataset.t}; },
  nextDone: e => { const L = e.dataset.kind === 'Idée' ? S.ideas : S.projects, x = L.find(y => y.id === e.dataset.id); if (x) { x.log = (x.log || []).concat({d: today(), t: x.next}); x.next = ''; x.nextDate = ''; toast('✓ Fait — ajoute la suivante'); } },
  milestone: e => { const m = S.milestones[e.dataset.kid] ||= {}; if (m[e.dataset.k]) delete m[e.dataset.k]; else { m[e.dataset.k] = today(); toast('🎉 Bravo !'); } },
  coupleDone: () => { S.coupleDone.push(today()); track('action/couple'); toast('❤️'); },
  startFlash: () => { tab = 'apprendre'; sub.apprendre = 'arabe'; const l = dueCards(); if (!l.length) return toast('Rien à réviser aujourd\'hui 👌'); flash = {list: l.sort(() => Math.random() - .5), i: 0, show: false, ok: 0}; track('action/arabe'); },
  reveal: () => { flash.show = true; speak(flash.list[flash.i].ar); },
  answer: e => { const w = flash.list[flash.i], t = today(), c = S.cards[w.id] ||= {box: 0, intro: t}; const ok = e.dataset.v === '1'; c.box = ok ? Math.min(LEITNER.length - 1, c.box + 1) : 0; c.due = addDays(t, ok ? LEITNER[c.box] : 0) ; if (!ok) c.due = t; c.last = t; if (ok) flash.ok++; else flash.list.push(w); flash.i++; flash.show = false; if (flash.i > 60) flash.list.length = flash.i; },
  endFlash: () => flash = null,
  speak: e => speak(e.dataset.t),
  arBonus: () => { const d = day(); d.bonus = (d.bonus || 0) + 5; track('action/arabe-bonus'); A.startFlash(); },
  arConvo: () => { copy("Parlons en arabe (dialecte saoudien simple, avec l'arabe standard si besoin). Je suis débutant-intermédiaire et je parle couramment la darija marocaine. Pose-moi des questions courtes sur ma journée, mon travail (ventes, chantiers) et ma famille. Corrige mes erreurs en douceur et donne la translittération + la traduction française de chaque phrase."); return 'noRender'; },
  addWord: () => { const ar = val('wAr'), fr = val('wFr'); if (!ar || !fr) return toast('Arabe et français'); S.myWords.push({id: 'u_' + uid(), ar, tr: val('wTr'), fr, c: 'Mes mots'}); toast('Ajouté'); },
  surahPick: e => { S.surah.cur = {n: +e.dataset.n, v: 0, vs: [], start: today()}; track('action/sourate'); },
  surahKnown: e => { S.surah.known.push(+e.dataset.n); },
  surahUnknown: e => { const n = +e.dataset.n; S.surah.known = S.surah.known.filter(x => x !== n); S.surah.learned = S.surah.learned.filter(x => x.n !== n); },
  qPlay: e => { qPlay([+e.dataset.i], +e.dataset.r || 1); return 'noRender'; },
  qPlayAll: () => { const v = getSurah(S.surah.cur?.n); if (v) qPlay(v.map(x => x.n)); return 'noRender'; },
  qStop: () => { qStop(); return 'noRender'; },
  qReveal: e => { if (S.flags.qHide) e.style.filter = e.style.filter ? '' : 'blur(7px)'; return 'noRender'; },
  qLearn: e => { const c = S.surah.cur; c.vs ||= []; const n = +e.dataset.i; c.vs = c.vs.includes(n) ? c.vs.filter(x => x !== n) : c.vs.concat(n); c.v = c.vs.length; track('action/sourate'); },
  surahV: e => { const sr = surahStatus(); if (!sr) return; S.surah.cur.v = Math.max(0, Math.min(sr.s.v, (S.surah.cur.v || 0) + +e.dataset.v)); track('action/sourate'); },
  surahDone: () => { S.surah.learned.push({n: S.surah.cur.n, date: today()}); S.surah.cur = null; toast('🌟 Macha Allah ! Choisis la prochaine.'); },
  addSkill: e => { const n = e.dataset.n || val('skN'); if (!n) return; S.skills.push({id: uid(), name: n, prog: 0, min: 0}); },
  delSkill: e => { if (confirm('Supprimer ?')) S.skills = S.skills.filter(x => x.id !== e.dataset.id); },
  skillMin: e => { const s = S.skills.find(x => x.id === e.dataset.id); s.min = (s.min || 0) + +e.dataset.v; track('action/competence'); toast('+' + e.dataset.v + ' min'); },
  addJob: () => { const c = val('jC'); if (!c) return; S.jobs.push({id: uid(), company: c, role: val('jR'), next: val('jX'), date: val('jD') || today(), status: 'À postuler'}); track('action/candidature'); },
  delJob: e => { if (confirm('Supprimer ?')) S.jobs = S.jobs.filter(x => x.id !== e.dataset.id); },
  addAdmin: () => { const n = val('aN'), d = val('aD'); if (!n || !d) return toast('Nom et date'); S.admin.push({id: uid(), name: n, date: d}); },
  delAdmin: e => S.admin = S.admin.filter(x => x.id !== e.dataset.id),
  saveJournal: () => { day().journal = val('jrn'); track('action/journal'); toast('Enregistré'); },
  saveRev: () => { S.flags['rev_' + today()] = val('revN'); S.flags['revDone_' + today()] = true; track('action/revue'); toast('Enregistré'); },
  copyRev: () => copy('Ma revue de la semaine :\n' + weekReport() + '\n\nMes notes : ' + (val('revN') || '—') + '\n\nDonne-moi 3 priorités pour la semaine prochaine.'),
  copyUsage: () => copy(`Stats d'utilisation de mon assistant depuis le ${S.start} (${diffDays(S.start, today())} jours) :\n` + Object.entries(S.usage).sort((a, b) => b[1].n - a[1].n).map(([k, u]) => `${k}: ${u.n} (dernier ${u.last})`).join('\n') + '\n\nDis-moi objectivement quels modules garder, simplifier ou supprimer.'),
  flag: e => S.flags[e.dataset.k] = true,
  saveSettings: () => { const st = S.settings; st.protein = num(val('sP')) || st.protein; st.kcal = num(val('sK')); st.water = num(val('sW')) || st.water; st.steps = num(val('sS')) || st.steps; st.weightGoal = num(val('sG')); st.weightGoalDate = val('sGD'); st.newCards = num(val('sNc')) || 8; st.currency = val('sCu') || 'SAR'; document.querySelectorAll('[data-kidn]').forEach(i => S.kids[+i.dataset.kidn].name = i.value); document.querySelectorAll('[data-kidb]').forEach(i => { if (i.value) S.kids[+i.dataset.kidb].birth = i.value; }); toast('Réglages enregistrés'); },
  export: async () => {
    const blob = new Blob([JSON.stringify(S)], {type: 'application/json'}), name = 'assistant-sauvegarde-' + today() + '.json';
    S.flags.lastExport = today(); save();
    try { const f = new File([blob], name, {type: 'application/json'}); if (navigator.canShare?.({files: [f]})) { await navigator.share({files: [f], title: name}); return; } } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  },
  ghSave: () => { S.settings.ghToken = val('ghT'); S.settings.ghRepo = val('ghR'); save(); ghSync(true); return 'noRender'; },
  ghRestore: () => { restoreCloud(); return 'noRender'; },
  importFile: () => $('#fileIn').click(),
  reloadPack: () => { loadPack(); toast('Vérification…'); },
  reset: () => { if (confirm('Effacer TOUTES tes données ? (exporte d\'abord)') && confirm('Vraiment sûr ?')) { localStorage.removeItem(KEY); location.reload(); } },
  capture: () => { captureSheet(); return 'noRender'; },
  listen: () => { listen(); return 'noRender'; },
  capSave: () => { const r = parseCapture(val('capT')); track('action/vocal'); closeSheet(); toast(r); },
  close: () => { closeSheet(); return 'noRender'; }
};
let pending = null, offResults = [];
function foodSheet(f) {
  pending = f;
  openSheet(`<h3 style="margin-top:0">${h(f.n)}</h3><div class="mut">${f.per100 ? 'Pour 100 g' : h(f.q || 'portion')} : <b>${f.k} kcal · ${f.p} g protéines</b></div>
    ${f.per100 ? `<label class="f">Quantité (g)</label><input id="fGr" type="number" inputmode="numeric" value="100"><button style="width:100%;margin-top:10px" data-act="foodAdd">Ajouter</button>`
    : `<h4>Quantité</h4><div class="row">${[0.5, 1, 1.5, 2].map(m => `<button class="${m === 1 ? '' : 'sec'}" data-act="foodAdd" data-m="${m}">${m === 0.5 ? '½' : m === 1.5 ? '1½' : m}</button>`).join('')}</div>`}
    <div class="row" style="margin-top:10px"><button class="sm sec" data-act="foodFav">⭐ Favori</button><button class="ghost" data-act="close">Annuler</button></div>
    <div class="mut small" style="margin-top:8px">Valeurs moyennes estimées : les portions réelles varient selon le restaurant.</div>`);
}
async function offSearch(q) {
  const el = $('#offRes'); if (!q) return; el.innerHTML = '<div class="mut">Recherche…</div>';
  try {
    const r = await fetch('https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&json=1&page_size=15&fields=product_name,brands,nutriments&search_terms=' + encodeURIComponent(q));
    const j = await r.json();
    offResults = (j.products || []).filter(x => x.product_name && x.nutriments && x.nutriments['proteins_100g'] != null).map(x => ({n: x.product_name + (x.brands ? ' (' + x.brands.split(',')[0] + ')' : ''), k: Math.round(x.nutriments['energy-kcal_100g'] || 0), p: Math.round((x.nutriments['proteins_100g'] || 0) * 10) / 10, s: Math.round(x.nutriments['sugars_100g'] || 0), per100: true}));
    el.innerHTML = offResults.map((f, i) => `<div class="item" data-act="foodPick" data-src="off" data-i="${i}" style="cursor:pointer"><div class="grow"><b>${h(f.n)}</b><div class="mut small">100 g · ${f.k} kcal · ${f.p} g prot.</div></div><span class="ok">+</span></div>`).join('') || '<div class="mut">Aucun résultat.</div>';
  } catch (e) { el.innerHTML = '<div class="mut">Connexion impossible. Réessaie plus tard ou crée l\'aliment à la main.</div>'; }
}
/* ---------- Versets (arabe + phonétique + traduction + audio) ---------- */
const QK = n => 'fa_q_' + n;
let qLoading = {};
function getSurah(n) { try { return JSON.parse(localStorage.getItem(QK(n)) || 'null'); } catch (e) { return null; } }
async function loadSurah(n) {
  if (qLoading[n]) return; qLoading[n] = true;
  try {
    const r = await fetch(`https://api.alquran.cloud/v1/surah/${n}/editions/quran-uthmani,en.transliteration,fr.hamidullah,ar.alafasy`);
    const j = await r.json(); const ed = id => j.data.find(d => d.edition.identifier === id);
    const ar = ed('quran-uthmani'), tr = ed('en.transliteration'), fr = ed('fr.hamidullah'), au = ed('ar.alafasy');
    const v = ar.ayahs.map((a, i) => ({n: a.numberInSurah, ar: a.text, tr: tr?.ayahs[i]?.text || '', fr: fr?.ayahs[i]?.text || '', au: au?.ayahs[i]?.audio || ''}));
    localStorage.setItem(QK(n), JSON.stringify(v));
  } catch (e) { toast('Versets indisponibles hors ligne (1er chargement)'); }
  qLoading[n] = false; if (tab === 'apprendre') render();
}
function versesHtml(s) {
  const v = getSurah(s.n);
  if (!v) { loadSurah(s.n); return '<div class="mut">Chargement des versets…</div>'; }
  const got = new Set(S.surah.cur?.vs || []), hide = S.flags.qHide;
  return `<div class="row" style="margin-bottom:6px"><button class="sm sec" data-act="qPlayAll">▶︎ Toute la sourate</button><button class="sm ghost" data-act="qStop">■ Stop</button></div>` + v.map(x => `<div class="item" style="display:block;padding:12px 0">
    <div class="row" style="align-items:flex-start;flex-wrap:nowrap"><span class="tag" style="flex:0 0 auto">${x.n}</span><div class="ar" style="font-size:26px;line-height:1.9;text-align:right;flex:1;${hide && !got.has(x.n) ? 'filter:blur(7px)' : ''}" data-act="qReveal">${h(x.ar)}</div></div>
    ${S.flags.qTr !== false ? `<div style="font-style:italic;margin-top:4px">${h(x.tr)}</div>` : ''}
    ${S.flags.qFr !== false ? `<div class="mut small" style="margin-top:4px">${h(x.fr)}</div>` : ''}
    <div class="row" style="margin-top:8px"><button class="sm sec" data-act="qPlay" data-i="${x.n}">▶︎</button><button class="sm sec" data-act="qPlay" data-i="${x.n}" data-r="5">🔁 ×5</button><button class="sm ${got.has(x.n) ? '' : 'sec'}" data-act="qLearn" data-i="${x.n}">${got.has(x.n) ? '✅ Mémorisé' : 'Je le connais'}</button></div></div>`).join('') + '<div class="mut small" style="margin-top:6px">Texte : Mushaf Uthmani · Phonétique : translittération · Traduction : Hamidullah · Récitation : Mishary Alafasy (alquran.cloud). La phonétique aide au début ; vérifie la prononciation à l\'écoute.</div>';
}
let qAudio = null;
function qPlay(list, rep = 1) {
  const v = getSurah(S.surah.cur?.n); if (!v) return;
  qStop(); const seq = []; list.forEach(n => { for (let i = 0; i < rep; i++) seq.push(v.find(x => x.n === n)?.au); });
  let i = 0; const next = () => { if (i >= seq.length || !seq[i]) return; qAudio = new Audio(seq[i++]); qAudio.onended = next; qAudio.play().catch(() => toast('Audio bloqué : touche à nouveau ▶︎')); };
  next();
}
function qStop() { if (qAudio) { qAudio.onended = null; qAudio.pause(); qAudio = null; } }
/* ---------- Progression musculation ---------- */
function parseSets(str) { // "2x35, 2x45x10, 1x55" -> [{n,kg,r}]
  return String(str).split(/[,;+]/).map(x => x.trim().toLowerCase().replace(/kg/g, '').replace(/×/g, 'x')).filter(Boolean).map(x => { const m = x.split('x').map(v => num(v)); return m.length >= 2 ? {n: m[0], kg: m[1], r: m[2] ?? null} : null; }).filter(Boolean);
}
const setsTxt = sets => sets.map(x => `${x.n}×${x.kg} kg${x.r ? '×' + x.r : ''}`).join(', ');
function liftSuggest(ex) {
  const L = S.lifts[ex]; if (!L?.length) return '';
  const last = L.at(-1), top = Math.max(...last.sets.map(x => x.kg || 0)), inc = top >= 40 ? 5 : 2.5;
  if (last.feel === 'facile') return `➜ Prochaine fois : ${top} kg en séries de travail, puis essaie ${top + inc} kg`;
  if (last.feel === 'dur') return `➜ Garde ${top} kg et vise +1 à 2 répétitions par série avant de monter`;
  return `➜ Reste à ${top} kg : 3 séries complètes, puis passe à ${top + inc} kg`;
}
function addLift(ex, sets, feel, note, date = today()) {
  ex = ex.trim(); if (!ex || !sets.length) return; const L = S.lifts[ex] ||= [];
  const i = L.findIndex(x => x.date === date); const e = {date, sets, feel: feel || 'ok', note: note || ''};
  if (i >= 0) L[i] = e; else L.push(e); L.sort((a, b) => a.date.localeCompare(b.date));
}
/* ---------- Synchro GitHub privée (Apple Santé + sauvegarde) ---------- */
const GH = () => ({tok: S.settings.ghToken, repo: S.settings.ghRepo || 'faysalbentaha-blip/mes-donnees'});
async function gh(path, opt = {}) {
  const {tok, repo} = GH();
  return fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {...opt, cache: 'no-store', headers: {Authorization: 'Bearer ' + tok, Accept: opt.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', ...(opt.body ? {'Content-Type': 'application/json'} : {})}});
}
let syncing = false;
async function ghSync(manual) {
  if (!S.settings.ghToken || syncing) { if (manual) toast('Ajoute ta clé GitHub d\'abord'); return; }
  syncing = true; let n = 0;
  try {
    const r = await gh('sante');
    if (r.status === 401) throw new Error('Clé GitHub invalide ou expirée');
    if (r.status === 404) { if (manual) toast('Connexion OK ✅ (pas encore de données santé)'); }
    else if (r.ok) {
      const files = (await r.json()).filter(f => /^\d{4}-\d\d-\d\d.*\.json$/.test(f.name)).sort((a, b) => a.name.localeCompare(b.name)), done = S.flags.synced ||= [], recent = addDays(today(), -2);
      for (const f of files) {
        const dt = f.name.slice(0, 10);
        if (done.includes(f.name) || (done.includes(dt) && dt < recent)) continue;
        const fr = await gh('sante/' + f.name, {raw: true}); if (!fr.ok) continue;
        const raw = await fr.text(); let o; try { o = JSON.parse(raw); } catch (e) { o = {}; raw.replace(/[“”«»„]/g, '"').replace(/([a-z]+)"?\s*[:=]\s*"?\s*([\d\s.,]+)/gi, (m, k, v) => { o[k.toLowerCase()] = v; }); if (!Object.keys(o).length) continue; }
        importHealthText(Object.entries(o).filter(([k]) => k !== 'date').map(([k, v]) => k + '=' + String(v).replace(/[^0-9.,]/g, '').replace(',', '.')).join(';') + ';date=' + dt);
        if (f.name.length > 15) done.push(f.name); else if (!done.includes(dt)) done.push(dt); n++;
      }
      if (n) toast('⌚ Apple Santé synchronisée'); else if (manual) toast('Connexion OK ✅ Rien de nouveau');
    }
    // Boîte de réception : mises à jour préparées par Claude
    const ib = await gh('inbox');
    if (ib.ok) {
      const done = S.flags.inboxDone ||= [];
      for (const f of (await ib.json()).filter(f => f.name.endsWith('.json')).sort((a, b) => a.name.localeCompare(b.name))) {
        if (done.includes(f.name) && f.name.slice(0, 10) < addDays(today(), -2)) continue; // ré-appliqué 3 jours (idempotent)
        const isNew = !done.includes(f.name);
        const fr = await gh('inbox/' + f.name, {raw: true}); if (!fr.ok) continue;
        try { applyInbox(JSON.parse(await fr.text()), f.name); if (isNew) { done.push(f.name); n++; } } catch (e) {}
      }
      if (n) toast('🤖 Mises à jour de Claude importées');
    }
    // Sauvegarde automatique une fois par jour
    if (S.flags.cloudBackup !== today() || manual) {
      const cur = await gh('backup.json'); const sha = cur.ok ? (await cur.json()).sha : undefined;
      const content = btoa(unescape(encodeURIComponent(JSON.stringify({...S, settings: {...S.settings, ghToken: undefined}}))));
      const w = await gh('backup.json', {method: 'PUT', body: JSON.stringify({message: 'sauvegarde ' + today(), content, ...(sha ? {sha} : {})})});
      if (w.ok) { S.flags.cloudBackup = today(); S.flags.lastExport = today(); }
    }
    save(); render();
  } catch (e) { toast('⚠️ Synchro : ' + (e.message || 'hors ligne')); }
  syncing = false;
}
function applyInbox(o, fname = '') {
  const d = day(o.date || today());
  if (o.removeMeals) d.meals = d.meals.filter(m => !o.removeMeals.some(r => norm(m.n) === norm(r)));
  if (o.removeWorkouts) d.workouts = d.workouts.filter(w => !o.removeWorkouts.some(r => w.note === r));
  if (o.removeMyFoods) S.myFoods = S.myFoods.filter(f => !o.removeMyFoods.includes(f.n));
  (o.meals || []).forEach(m => { const ex = d.meals.find(x => norm(x.n) === norm(m.n)); if (ex) { if (m.s != null) ex.s = m.s; } else d.meals.push({n: m.n, p: m.p || 0, k: m.k || 0, s: m.s || 0}); });
  if (o.water) d.water = Math.max(d.water || 0, o.water);
  if (o.waterAdd && !(d.wAdd ||= []).includes(fname)) { d.water = (d.water || 0) + o.waterAdd; d.wAdd.push(fname); }
  (o.workouts || []).forEach(w => { if (!d.workouts.some(x => x.note === w.note)) d.workouts.push({type: w.type || 'Autre', min: w.min || null, note: w.note || ''}); });
  if (o.renameSupp) { const [a, b] = o.renameSupp; S.supps = S.supps.map(x => x === a ? b : x); Object.values(S.days).forEach(x => { if (x.supps) x.supps = x.supps.map(y => y === a ? b : y); }); }
  if (o.supps) d.supps = [...new Set((d.supps || []).concat(o.supps))];
  ['steps', 'weight', 'sleep', 'waist'].forEach(k => { if (o[k] != null) d[k] = o[k]; });
  if (o.postProt != null) d.postProt = o.postProt;
  (o.family || []).forEach(f => { const ids = f.kids || S.kids.map(k => k.id); ids.forEach(kid => { if (!S.famDone.some(x => x.kid === kid && x.t === f.t && x.date === (o.date || today()))) S.famDone.push({kid, a: 'custom', t: f.t, x: f.x || 'soc', date: o.date || today()}); }); });
  (o.lifts || []).forEach(l => addLift(l.ex, l.sets.map(x => Array.isArray(x) ? {n: x[0], kg: x[1], r: x[2] ?? null} : x), l.feel, l.note, o.date || today()));
  if (o.prios) d.prios = o.prios.map(t => { const tt = typeof t === 'string' ? t : t.t, ex = (d.prios || []).find(x => x.t === tt); return ex || (typeof t === 'string' ? {t, done: false} : t); }); // garde les cases cochées
  if (o.mobility) d.mobility = {...(d.mobility || {}), ...o.mobility};
  if (o.settings) ['kcal', 'protein', 'water', 'steps', 'weightGoal', 'weightGoalDate', 'sugar'].forEach(k => { if (o.settings[k] !== undefined) S.settings[k] = o.settings[k]; });
  if (o.journal && !(d.journal || '').includes(o.journal)) d.journal = (d.journal ? d.journal + '\n' : '') + o.journal;
  (o.myFoods || []).forEach(f => { const ex = S.myFoods.find(x => x.n === f.n); if (ex && f.s != null) ex.s = f.s; if (!ex) S.myFoods.unshift({id: 'u_' + uid(), c: 'Mes aliments', ...f}); });
}
async function restoreCloud() {
  const r = await gh('backup.json', {raw: true}); if (!r.ok) return toast('Aucune sauvegarde trouvée');
  try { const d = JSON.parse(await r.text()); if (confirm('Remplacer les données de ce téléphone par la sauvegarde cloud ?')) { const tok = S.settings.ghToken, repo = S.settings.ghRepo; S = Object.assign(defaults(), d); S.settings.ghToken = tok; S.settings.ghRepo = repo; save(); render(); toast('Sauvegarde restaurée'); } } catch (e) { toast('Sauvegarde illisible'); }
}
function arVoice() { const v = (speechSynthesis.getVoices?.() || []).filter(v => /^ar/i.test(v.lang)); return v.find(v => /SA/i.test(v.lang)) || v[0] || null; }
function speak(t) {
  try {
    if (!('speechSynthesis' in window)) return toast('Audio non disponible sur cet appareil');
    const v = arVoice();
    if (!v && !S.flags.voiceTip) { S.flags.voiceTip = true; save(); openSheet(`<h3 style="margin-top:0">🔊 Activer la voix arabe</h3><ol style="padding-left:18px"><li>Désactive le <b>mode silencieux</b> (bouton sur le côté de l'iPhone).</li><li>Réglages › Accessibilité › <b>Contenu énoncé</b> › Voix › <b>Arabe</b> → télécharge <b>Maged</b> ou <b>Majed</b>.</li><li>Ferme et rouvre l'app.</li></ol><button data-act="close">OK</button>`); }
    if (speechSynthesis.speaking) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t); u.lang = v?.lang || 'ar-SA'; if (v) u.voice = v; u.rate = .8;
    setTimeout(() => speechSynthesis.speak(u), 50);
  } catch (e) { toast('Audio indisponible'); }
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => {};

document.addEventListener('click', e => {
  const n = e.target.closest('[data-tab]');
  if (n) { tab = n.dataset.tab; flash = null; if (tab === 'plus') sub.plus = null; track(tab); render(); scrollTo(0, 0); return; }
  if (e.target.id === 'modal') return closeSheet();
  const a = e.target.closest('[data-act]'); if (!a || a.tagName === 'SELECT' || a.type === 'range') return;
  if (a.tagName === 'A') e.preventDefault();
  const f = A[a.dataset.act]; if (!f) return;
  const r = f(a); save(); if (r !== 'noRender') render();
});
document.addEventListener('input', e => { if (e.target.id === 'foodQ') renderFoodResults(e.target.value); });
document.addEventListener('keydown', e => { if (e.target.id === 'offQ' && e.key === 'Enter') offSearch(e.target.value); });
document.addEventListener('change', e => {
  const a = e.target, id = a.dataset.id;
  if (a.id === 'fileIn' && a.files[0]) { const rd = new FileReader(); rd.onload = () => { try { const d = JSON.parse(rd.result); if (!d.days) throw 0; if (confirm('Remplacer les données actuelles par cette sauvegarde ?')) { S = Object.assign(defaults(), d); save(); render(); toast('Sauvegarde restaurée'); } } catch (x) { toast('Fichier invalide'); } }; rd.readAsText(a.files[0]); return; }
  const map = {projStatus: S.projects, ideaStatus: S.ideas, jobStatus: S.jobs};
  if (map[a.dataset.act]) { map[a.dataset.act].find(x => x.id === id).status = a.value; save(); render(); }
  if (a.dataset.next || a.dataset.nextdate) { const L = (a.dataset.next || a.dataset.nextdate) === 'i' ? S.ideas : S.projects, x = L.find(y => y.id === id); if (x) { if (a.dataset.next) x.next = a.value.trim(); else x.nextDate = a.value; save(); } }
  if (a.dataset.goal) { const g = ((S.goals ||= {})[a.dataset.goal] ||= {})[goalKey()] ||= {}; (g[a.dataset.x] ||= {}).t = a.value.trim(); save(); }
  if (a.dataset.act === 'mobVal') { const m = day().mobility ||= {}; m[a.dataset.k] = +a.value; S.flags[a.dataset.k === 'stiff' ? 'lastStiff' : 'lastPain'] = +a.value; save(); render(); }
  if (a.dataset.act === 'qOpt') { const k = {tr: 'qTr', fr: 'qFr', hide: 'qHide'}[a.dataset.k]; S.flags[k] = a.checked; save(); render(); }
  if (a.dataset.act === 'ideaScore') { S.ideas.find(x => x.id === id)[a.dataset.k] = +a.value; save(); render(); }
  if (a.dataset.act === 'skillProg') { S.skills.find(x => x.id === id).prog = +a.value; save(); render(); }
});

/* ---------- Démarrage ---------- */
(function init() {
  S.myFoods ||= []; S.lifts ||= {}; S.supps ||= ['Créatine', 'Collagène', 'Glycine', 'Pré-workout', 'Vitamine D']; if (!('kcal' in S.settings)) S.settings.kcal = null; if (!('sugar' in S.settings)) S.settings.sugar = 25; if (S.settings.newCards === 8 && !S.flags.nc10) { S.settings.newCards = 10; S.flags.nc10 = true; }
  if (!S.flags.launch) { S.start = LAUNCH; S.usage = {}; if (S.settings.weightGoal == null) S.settings.weightGoal = 100; S.flags.launch = true; save(); }
  if (today() >= LAUNCH && !S.flags.usageClean) { S.usage = {}; S.flags.usageClean = true; save(); }
  const hs = location.hash;
  if (hs.startsWith('#import')) { setTimeout(() => toast(importHealthText(decodeURIComponent(hs.split('?')[1] || '').replace(/&/g, ';'))), 300); history.replaceState(null, '', location.pathname); }
  if (hs === '#capture') setTimeout(captureSheet, 300);
  track('ouverture');
  render(); loadPack(); setTimeout(() => ghSync(false), 1200);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') ghSync(false); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (S.flags.lastExport && diffDays(S.flags.lastExport, today()) > 14) setTimeout(() => toast('💾 Pense à exporter une sauvegarde (Plus › Réglages)'), 1500);
})();
