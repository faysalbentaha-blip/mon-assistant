/* Mon Assistant — app personnelle. Données 100 % locales (localStorage). */
'use strict';
const VERSION = '1.5.3';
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
    settings: {protein: 160, kcal: null, water: 3000, steps: 10000, weightGoal: 100, newCards: 8, currency: 'SAR'},
    kids: [],
    days: {}, expenses: [], budget: {}, savings: [], projects: [], ideas: [],
    famDone: [], milestones: {}, coupleDone: [],
    cards: {}, myWords: [], skills: [],
    surah: {cur: null, learned: [], known: []},
    admin: [], jobs: [], myFoods: [], supps: ['Créatine', 'Collagène', 'Glycine', 'Pré-workout', 'Vitamine D'], favMeals: [{n: '3 œufs', p: 19}, {n: 'Poulet 150 g', p: 45}, {n: 'Whey', p: 25}, {n: 'Yaourt grec', p: 15}, {n: 'Thon boîte', p: 25}],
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
    S.packVersion = P.version; save();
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
const kcalOf = d => (d?.meals || []).reduce((a, m) => a + (m.k || 0), 0);
const foodRow = (f, i, src) => `<div class="item" data-act="foodPick" data-src="${src}" data-i="${i}" style="cursor:pointer"><div class="grow"><b>${h(f.n)}</b><div class="mut small">${h(f.q || '')} · ${f.k ?? '?'} kcal · ${f.p} g prot.</div></div><span class="ok">+</span></div>`;
let lastResults = [];
function renderFoodResults(q) {
  const el = $('#foodRes'); if (!el) return;
  lastResults = searchFoods(q);
  el.innerHTML = q.trim() ? (lastResults.map((f, i) => foodRow(f, i, 'res')).join('') || `<div class="mut small" style="padding:6px 0">Pas trouvé. <a href="#" data-act="newFood">Créer « ${h(q)} »</a> ou <a href="#" data-act="offSheet">chercher un produit emballé</a>.</div>`) : '';
}
const allTips = () => P ? Object.entries(P.tips).flatMap(([k, a]) => a.map(t => ({k, t}))) : [];
const words = () => (P ? P.arabic : []).concat(S.myWords).map(w => ({...w, id: w.id || w.ar}));

/* ---------- UI de base ---------- */
let tab = 'home', sub = {sante: 'jour', argent: 'depenses', famille: 'activites', apprendre: 'arabe', plus: null};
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
const lastN = (n, f) => Array.from({length: n}, (_, i) => { const d = addDays(today(), i - n + 1); return f(S.days[d], d); });
const protein = d => (d?.meals || []).reduce((a, m) => a + (m.p || 0), 0);
function latestWeight(before = today()) { const ks = Object.keys(S.days).filter(k => k <= before && S.days[k].weight).sort(); return ks.length ? {d: ks.at(-1), w: S.days[ks.at(-1)].weight} : null; }

function render() {
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const dt = new Date().toLocaleDateString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long'});
  $('#subtitle').textContent = dt.charAt(0).toUpperCase() + dt.slice(1);
  const titles = {home: 'Salam Faysal', sante: 'Santé & sport', argent: 'Argent & idées', famille: 'Famille', apprendre: 'Apprendre', plus: 'Plus'};
  $('#title').textContent = titles[tab];
  $('#main').innerHTML = ({home: vHome, sante: vSante, argent: vArgent, famille: vFamille, apprendre: vApprendre, plus: vPlus})[tab]();
}

/* ---------- Accueil ---------- */
function vHome() {
  const d = day(), st = S.settings, t = today(), out = [];
  if (P && t >= P.nextUpdate) out.push(`<div class="banner">🔄 <b>Contenu à rafraîchir</b> (version ${h(P.version)}). Demande à Claude : « mets à jour le contenu de mon assistant ».</div>`);
  if (diffDays(S.start, t) >= 6 && !S.flags.review7) out.push(`<div class="banner">📊 <b>Une semaine d'utilisation !</b> Envoie tes statistiques à Claude pour savoir quels modules garder.<br><button class="sm" data-act="copyUsage">Copier mes stats</button> <button class="sm sec" data-act="flag" data-k="review7">Déjà fait</button></div>`);
  if (new Date().getDay() === 6) out.push(`<div class="banner">🗓️ C'est samedi : <b>revue de la semaine</b> (2 min).<br><button class="sm" data-act="goPlus" data-v="revue">Faire ma revue</button></div>`);
  if ((d.workouts || []).some(w => !w.auto || w.min >= 20) && !d.postProt) out.push(`<div class="banner">💪 Séance faite aujourd'hui : <b>prends ta dose de protéines</b> (25-40 g dans les 2 h).<br><button class="sm" data-act="postProt" data-v="whey">+ Shake whey</button> <button class="sm sec" data-act="postProt" data-v="ok">Déjà pris</button></div>`);
  const p = protein(d), lw = latestWeight(), lw7 = latestWeight(addDays(t, -7));
  out.push(`<div class="grid2">
    <div class="stat"><div class="l">💧 Eau</div><div class="v">${fmt(d.water / 1000, 1)} / ${fmt(st.water / 1000, 1)} L</div>${bar(d.water, st.water)}<div class="row" style="margin-top:8px"><button class="sm sec" data-act="water" data-v="250">+250</button><button class="sm sec" data-act="water" data-v="500">+500</button></div></div>
    <div class="stat"><div class="l">🍗 Protéines · ${fmt(kcalOf(d))} kcal</div><div class="v">${fmt(p)} / ${st.protein} g</div>${bar(p, st.protein)}<div class="row" style="margin-top:8px"><button class="sm sec" data-act="mealSheet">+ Repas</button></div></div>
    <div class="stat"><div class="l">👟 Pas</div><div class="v">${fmt(d.steps)}</div>${bar(d.steps || 0, st.steps)}</div>
    <div class="stat"><div class="l">⚖️ Poids</div><div class="v">${lw ? fmt(lw.w, 1) + ' kg' : '—'}</div><div class="l">${lw && lw7 && lw7.d !== lw.d ? (lw.w - lw7.w > 0 ? '+' : '') + fmt(lw.w - lw7.w, 1) + ' kg / 7 j' : (lw ? 'Tendance dès 2 pesées' : 'Ajoute ton poids')}</div></div>
  </div>`);
  const tips = allTips(), tip = pick(tips, dayIndex());
  if (tip) out.push(`<div class="card"><h3>💡 Conseil du jour <span class="tag">${h(tip.k)}</span></h3><div>${h(tip.t)}</div></div>`);
  if (P) out.push(`<div class="card"><h3>🎯 Défi de la semaine</h3>${h(pick(P.challenges, Math.floor(dayIndex() / 7)))}</div>`);
  // Famille
  const acts = kidGroups().map(({k, label}) => { const a = actsFor(k)[0]; return a ? `<div class="item"><div class="grow"><b>${h(label)}</b> · ${h(a.t)}<div class="mut small">${h(a.d)}</div></div><button class="sm sec" data-act="famDone" data-kid="${k.id}" data-a="${a.id}">Fait</button></div>` : ''; }).join('');
  if (acts) out.push(`<div class="card"><h3>👨‍👩‍👧‍👦 Avec les enfants aujourd'hui</h3>${acts}</div>`);
  // Apprentissage
  const due = dueCards().length, sr = surahStatus();
  out.push(`<div class="card"><h3>📚 Apprentissage</h3>
    <div class="item"><div class="grow">Arabe : <b>${due}</b> carte(s) à réviser</div><button class="sm" data-act="startFlash">Réviser</button></div>
    ${sr ? `<div class="item"><div class="grow">Sourate ${h(sr.s.name)} <span class="ar" style="font-size:18px">${h(sr.s.ar)}</span><div class="mut small">${sr.learned}/${sr.s.v} versets · objectif : ${sr.perDay} verset(s)/jour</div>${bar(sr.learned, sr.s.v)}</div></div>` : `<div class="item"><div class="grow mut">Choisis ta sourate du mois</div><button class="sm sec" data-act="goLearn" data-v="sourate">Choisir</button></div>`}
  </div>`);
  // Budget
  const m = monthKey(t), spent = S.expenses.filter(e => monthKey(e.date) === m).reduce((a, e) => a + e.amount, 0), tot = Object.values(S.budget).reduce((a, b) => a + (+b || 0), 0);
  out.push(`<div class="card"><h3>💰 Budget du mois</h3><div class="row"><div><b>${fmt(spent)}</b> ${S.settings.currency} dépensés</div><div class="mut" style="text-align:right">${tot ? 'sur ' + fmt(tot) : 'budget non défini'}</div></div>${tot ? bar(spent, tot) : ''}</div>`);
  // Couple
  const lastC = S.coupleDone.at(-1);
  if (P && (!lastC || diffDays(lastC, t) >= 10)) out.push(`<div class="card"><h3>❤️ Idée pour ta femme</h3>${h(pick(P.couple, Math.floor(dayIndex() / 3)))}<div style="margin-top:8px"><button class="sm sec" data-act="coupleDone">C'est fait</button></div></div>`);
  return out.join('');
}

/* ---------- Santé ---------- */
function vSante() {
  const out = [seg('sante', [['jour', "Aujourd'hui"], ['sport', 'Sport'], ['histo', 'Évolution'], ['conseils', 'Conseils']])];
  const d = day(), st = S.settings;
  if (sub.sante === 'jour') {
    const p = protein(d);
    out.push(`<div class="card"><h3>💧 Eau — ${fmt(d.water)} / ${st.water} ml</h3>${bar(d.water, st.water)}
      <div class="row" style="margin-top:10px"><button class="sec" data-act="water" data-v="250">+250</button><button class="sec" data-act="water" data-v="500">+500</button><button class="sec" data-act="water" data-v="1000">+1 L</button><button class="ghost" data-act="water" data-v="-250">−250</button></div></div>`);
    const kc = kcalOf(d), rec = recentMeals();
    out.push(`<div class="card"><h3>🍽️ Repas</h3>
      <div class="grid2"><div><div class="mut small">Protéines</div><b>${fmt(p)} / ${st.protein} g</b>${bar(p, st.protein)}</div><div><div class="mut small">Calories</div><b>${fmt(kc)}${st.kcal ? ' / ' + fmt(st.kcal) : ''} kcal</b>${st.kcal ? bar(kc, st.kcal) : ''}</div></div>
      <input id="foodQ" placeholder="🔎 Chercher : french toast, latte, kabsa…" autocomplete="off" style="margin-top:12px"><div id="foodRes"></div>
      ${rec.length ? '<h4>Récents</h4><div class="chips">' + rec.map((m, i) => `<button class="chip" data-act="addRecent" data-i="${i}">${h(m.n)}</button>`).join('') + '</div>' : ''}
      <h4>Favoris</h4><div class="chips">${S.favMeals.map((f, i) => `<button class="chip" data-act="addFav" data-i="${i}">${h(f.n)}</button>`).join('')}</div>
      <div class="row" style="margin-top:10px"><button class="sm sec" data-act="newFood">+ Créer un aliment</button><button class="sm sec" data-act="offSheet">📦 Produit emballé</button><button class="sm ghost" data-act="browseFoods">Bibliothèque</button></div>
      ${d.meals.length ? '<h4>Aujourd\'hui</h4>' + d.meals.map((m, i) => `<div class="item"><div class="grow">${h(m.n)}<div class="mut small">${m.k != null ? fmt(m.k) + ' kcal · ' : ''}${fmt(m.p)} g prot.</div></div><button class="del" data-act="delMeal" data-i="${i}">×</button></div>`).join('') : ''}</div>`);
    out.push(`<div class="card"><h3>💊 Compléments</h3><div class="chips">${S.supps.map(x => `<button class="chip" style="${(d.supps || []).includes(x) ? 'background:var(--acc);color:#fff' : ''}" data-act="supp" data-v="${h(x)}">${(d.supps || []).includes(x) ? '✓ ' : ''}${h(x)}</button>`).join('')}<button class="chip" data-act="suppNew">+</button></div></div>`);
    out.push(`<div class="card"><h3>⌚ Mesures du jour</h3>
      <div class="grid2"><div><label class="f">Pas</label><input id="iSteps" type="number" inputmode="numeric" value="${d.steps ?? ''}"></div>
      <div><label class="f">Poids (kg)</label><input id="iWeight" type="number" inputmode="decimal" step="0.1" value="${d.weight ?? ''}"></div>
      <div><label class="f">Sommeil (h)</label><input id="iSleep" type="number" inputmode="decimal" step="0.1" value="${d.sleep ?? ''}"></div>
      <div><label class="f">Calories actives</label><input id="iKcal" type="number" inputmode="numeric" value="${d.kcal ?? ''}"></div></div>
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
      <div class="card"><h3>7 derniers jours : ${wk} séance(s)</h3>${bar(wk, 4)}<div class="mut small">Objectif conseillé : 3-4 séances / semaine</div></div>
      <div class="card"><h3>Historique</h3>${list.length ? list.slice(0, 25).map(w => `<div class="item"><div class="grow"><b>${h(w.type)}</b> · ${w.min || '?'} min <span class="mut small">${frDate(w.d)}</span>${w.note ? `<div class="mut small">${h(w.note)}</div>` : ''}</div><button class="del" data-act="delWorkout" data-d="${w.d}" data-i="${w.i}">×</button></div>`).join('') : '<div class="mut">Aucune séance enregistrée.</div>'}</div>`);
  }
  if (sub.sante === 'histo') {
    const wts = lastN(60, x => x?.weight ?? null), lw = latestWeight();
    out.push(`<div class="card"><h3>⚖️ Poids (60 j)</h3>${spark(wts)}${st.weightGoal && lw ? `<div class="mut small">Objectif ${st.weightGoal} kg · reste ${fmt(lw.w - st.weightGoal, 1)} kg</div>` : '<div class="mut small">Définis ton objectif de poids dans Réglages.</div>'}</div>
      <div class="card"><h3>👟 Pas (30 j)</h3>${spark(lastN(30, x => x?.steps ?? null), 'var(--blue)')}</div>
      <div class="card"><h3>🍗 Protéines (30 j)</h3>${spark(lastN(30, x => x && x.meals?.length ? protein(x) : null))}</div>
      <div class="card"><h3>💧 Eau (30 j)</h3>${spark(lastN(30, x => x && x.water ? x.water : null), 'var(--blue)')}</div>
      <div class="card"><h3>😴 Sommeil (30 j)</h3>${spark(lastN(30, x => x?.sleep ?? null))}</div>`);
  }
  if (sub.sante === 'conseils' && P) {
    const names = {nutrition: '🍗 Nutrition', hydratation: '💧 Hydratation', sport: '🏋️ Sport', vitamines: '💊 Vitamines', sommeil: '😴 Sommeil'};
    out.push(Object.entries(P.tips).map(([k, a]) => `<div class="card"><details><summary>${names[k] || k} (${a.length})</summary>${a.map(t => `<div class="item">${h(t)}</div>`).join('')}</details></div>`).join('') + `<div class="mut small" style="padding:4px">Contenu ${h(P.version)} · prochaine mise à jour ${frDate(P.nextUpdate)}. Informations générales, pas un avis médical.</div>`);
  }
  return out.join('');
}

/* ---------- Argent ---------- */
function vArgent() {
  const out = [seg('argent', [['plan', 'Plan'], ['depenses', 'Dépenses'], ['epargne', 'Épargne'], ['projets', 'Projets'], ['idees', 'Idées business']])], cur = S.settings.currency, t = today();
  if (sub.argent === 'plan') out.push(vPlan());
  if (sub.argent === 'depenses') {
    const m = monthKey(t), ex = S.expenses.filter(e => monthKey(e.date) === m).sort((a, b) => b.date.localeCompare(a.date));
    const byCat = {}; ex.forEach(e => byCat[e.cat] = (byCat[e.cat] || 0) + e.amount);
    const total = ex.reduce((a, e) => a + e.amount, 0), tb = Object.values(S.budget).reduce((a, b) => a + (+b || 0), 0);
    out.push(`<div class="card"><h3>➕ Dépense</h3><div class="row"><input id="eA" type="number" inputmode="decimal" placeholder="Montant ${cur}"><select id="eC">${CATS.map(c => `<option>${c}</option>`).join('')}</select></div>
      <div class="row" style="margin-top:8px"><input id="eN" placeholder="Note (optionnel)" style="flex:2"><input id="eD" type="date" value="${t}" style="flex:1"></div>
      <button style="width:100%;margin-top:8px" data-act="addExpense">Ajouter</button></div>
      <div class="card"><h3>${new Date().toLocaleDateString('fr-FR', {month: 'long'})} : ${fmt(total)} ${cur}${tb ? ' / ' + fmt(tb) : ''}</h3>${tb ? bar(total, tb) : ''}
      ${CATS.filter(c => byCat[c] || +S.budget[c]).map(c => `<div class="item"><div class="grow">${c}${+S.budget[c] ? bar(byCat[c] || 0, +S.budget[c]) : ''}</div><div style="text-align:right"><b>${fmt(byCat[c] || 0)}</b>${+S.budget[c] ? `<div class="mut small">/ ${fmt(S.budget[c])}</div>` : ''}</div></div>`).join('') || '<div class="mut">Aucune dépense ce mois-ci.</div>'}
      <details><summary>Définir mes budgets mensuels</summary>${CATS.map(c => `<div class="row" style="margin:4px 0"><span style="flex:2">${c}</span><input style="flex:1" type="number" inputmode="decimal" data-budget="${c}" value="${S.budget[c] || ''}"></div>`).join('')}<button class="sec" style="width:100%" data-act="saveBudget">Enregistrer les budgets</button></details></div>
      <div class="card"><h3>Détail du mois</h3>${ex.map(e => `<div class="item"><div class="grow">${h(e.cat)}${e.note ? ' · ' + h(e.note) : ''}<div class="mut small">${frDate(e.date)}</div></div><b>${fmt(e.amount)}</b><button class="del" data-act="delExpense" data-id="${e.id}">×</button></div>`).join('') || '<div class="mut">—</div>'}
      <button class="sec sm" style="margin-top:8px" data-act="copyMonth">Copier le mois pour Claude</button></div>`);
  }
  if (sub.argent === 'epargne') {
    out.push(`<div class="card"><h3>🎯 Nouvel objectif d'épargne</h3><input id="sN" placeholder="Nom (ex : fonds d'urgence, apport maison, ETF)"><div class="row" style="margin-top:8px"><input id="sT" type="number" inputmode="decimal" placeholder="Objectif ${cur}"><input id="sC" type="number" inputmode="decimal" placeholder="Déjà épargné"></div><button style="width:100%;margin-top:8px" data-act="addSaving">Créer</button></div>`);
    out.push(S.savings.map(s => `<div class="card"><div class="row"><h3 class="grow" style="margin:0">${h(s.name)}</h3><button class="del" data-act="delSaving" data-id="${s.id}">×</button></div><div><b>${fmt(s.cur)}</b> / ${fmt(s.target)} ${cur} (${s.target ? Math.round(s.cur / s.target * 100) : 0} %)</div>${bar(s.cur, s.target)}<div class="row" style="margin-top:8px"><input type="number" inputmode="decimal" placeholder="Montant" id="sv_${s.id}"><button class="sm" data-act="addToSaving" data-id="${s.id}">+ Ajouter</button></div></div>`).join('') || '<div class="card mut">Aucun objectif pour l\'instant.</div>');
  }
  if (sub.argent === 'projets') {
    const ST = ['Idée', 'En étude', 'En cours', 'Fait', 'Abandonné'];
    out.push(`<div class="card"><h3>📈 Nouveau projet financier</h3><input id="pN" placeholder="Ex : achat appartement, ETF mensuel, location Dubaï"><div class="row" style="margin-top:8px"><input id="pA" type="number" inputmode="decimal" placeholder="Montant ${cur}"><input id="pD" type="date"></div><textarea id="pT" placeholder="Notes, prochaines étapes" style="margin-top:8px;min-height:60px"></textarea><button style="width:100%;margin-top:8px" data-act="addProject">Ajouter</button></div>`);
    out.push(S.projects.map(p => `<div class="card"><div class="row"><h3 class="grow" style="margin:0">${h(p.name)}</h3><button class="del" data-act="delProject" data-id="${p.id}">×</button></div><div class="mut small">${p.amount ? fmt(p.amount) + ' ' + cur : ''}${p.date ? ' · échéance ' + frDate(p.date) : ''}</div>${p.notes ? `<div style="margin:6px 0;white-space:pre-wrap">${h(p.notes)}</div>` : ''}<select data-act="projStatus" data-id="${p.id}">${ST.map(s => `<option ${s === p.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div>`).join('') || '<div class="card mut">Aucun projet.</div>');
  }
  if (sub.argent === 'idees') {
    const ST = ['Nouvelle', 'À creuser', 'En test', 'Lancée', 'Écartée'];
    const sorted = [...S.ideas].sort((a, b) => (b.status === 'Écartée' ? -99 : score(b)) - (a.status === 'Écartée' ? -99 : score(a)));
    out.push(`<div class="card"><h3>💡 Nouvelle idée</h3><input id="iT" placeholder="Titre de l'idée"><textarea id="iN" placeholder="Description, cible, comment gagner de l'argent" style="margin-top:8px;min-height:60px"></textarea><button style="width:100%;margin-top:8px" data-act="addIdea">Ajouter</button></div>`);
    out.push(sorted.map(i => `<div class="card"><div class="row"><h3 class="grow" style="margin:0">${h(i.title)}</h3><span class="tag">score ${score(i)}</span><button class="del" data-act="delIdea" data-id="${i.id}">×</button></div><div class="mut small">${frDate(i.date)}</div>${i.notes ? `<div style="margin:6px 0;white-space:pre-wrap">${h(i.notes)}</div>` : ''}
      ${[['pot', 'Potentiel'], ['eff', 'Effort'], ['cap', 'Capital']].map(([k, l]) => `<div class="row small"><span style="flex:0 0 80px">${l}</span><input type="range" min="1" max="5" value="${i[k] || 3}" data-act="ideaScore" data-id="${i.id}" data-k="${k}"><b style="flex:0 0 14px">${i[k] || 3}</b></div>`).join('')}
      <select data-act="ideaStatus" data-id="${i.id}">${ST.map(s => `<option ${s === i.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div>`).join('') || '<div class="card mut">Note ici chaque idée dès qu\'elle te vient (bouton 🎤 : « idée … »).</div>');
    if (S.ideas.length) out.push(`<button class="sec" style="width:100%" data-act="copyIdeas">Copier mes idées pour une analyse Claude</button>`);
  }
  return out.join('');
}
function vPlan() {
  let pl = null; try { pl = JSON.parse(localStorage.getItem('fa_plan') || 'null'); } catch (e) {} if (!pl) return '<div class="card mut">Plan budget : il se charge depuis ton repo privé (clé GitHub requise dans Réglages).</div>';
  const v = S.planVer || 'A', V = pl.versions[v], mk = monthKey(today());
  const mName = m => new Date(m + '-15').toLocaleDateString('fr-FR', {month: 'short', year: '2-digit'});
  const col = n => n < 0 ? 'var(--bad)' : n < 10000 ? 'var(--warn)' : 'var(--acc)';
  const cur = V.months.find(x => x.m >= mk) || V.months[0];
  const W = {s1: 'Entrées 1re semaine', mois: 'Dépenses du 1 au 24', apres: 'Après ton salaire (25–29)'};
  const items = mo => ['s1', 'mois', 'apres'].map(w => { const it = mo.items.filter(x => x.w === w); return it.length ? `<h4>${W[w]}</h4>` + it.map(x => `<div class="item"><div class="grow">${h(x.n)}</div><b style="color:${x.v > 0 ? 'var(--acc)' : 'var(--tx)'}">${x.v > 0 ? '+' : '−'}${fmt(Math.abs(x.v))}</b></div>`).join('') : ''; }).join('');
  const out = [];
  out.push(`<div class="seg">${['A', 'B'].map(k => `<button class="${v === k ? 'on' : ''}" data-act="planVer" data-v="${k}">${h(pl.versions[k].label)}</button>`).join('')}</div>`);
  out.push(`<div class="banner">${h(pl.alerts[v])}</div>`);
  out.push(`<div class="card"><h3>📅 ${mName(cur.m)} — ce mois-ci</h3><div class="grid2"><div class="stat"><div class="v" style="color:${col(cur.low)}">${fmt(cur.low)}</div><div class="l">Point bas (~24)</div></div><div class="stat"><div class="v" style="color:${col(cur.end)}">${fmt(cur.end)}</div><div class="l">Fin de mois</div></div></div><div class="mut small" style="margin-top:6px">Début : ${fmt(cur.start)} SAR</div>${items(cur)}</div>`);
  out.push(`<div class="card"><h3>📈 Mois par mois (disponible, SAR)</h3><div class="item mut small"><div class="grow">Mois</div><div style="width:80px;text-align:right">Point bas</div><div style="width:80px;text-align:right">Fin</div></div>${V.months.map(mo => `<details${mo.m === cur.m ? ' open' : ''}><summary class="item" style="list-style:none"><div class="grow" style="color:var(--tx)">${mName(mo.m)}</div><b style="width:80px;text-align:right;color:${col(mo.low)}">${fmt(mo.low)}</b><b style="width:80px;text-align:right;color:${col(mo.end)}">${fmt(mo.end)}</b></summary>${mo.m === cur.m ? '' : items(mo)}</details>`).join('')}</div>`);
  out.push(`<div class="card"><h3>💳 Dettes</h3>${pl.debts.map(d => `<div class="item"><div class="grow">${h(d.n)} · ${h(d.v)}<div class="mut small">${h(d[v])}</div></div><b>${fmt(d.sar)}</b></div>`).join('')}<div class="item"><div class="grow"><b>Total</b></div><b>${fmt(pl.debts.reduce((a, d) => a + d.sar, 0))}</b></div></div>`);
  out.push(`<div class="card"><h3>📌 Règles</h3>${pl.rules.map(r => `<div class="item small">${h(r)}</div>`).join('')}<div class="mut small" style="margin-top:6px">${h(pl.startNote)} Mis à jour le ${frDate(pl.updated)}</div></div>`);
  return out.join('');
}
const score = i => (i.pot || 3) * 2 - (i.eff || 3) - (i.cap || 3) + 5;

/* ---------- Famille ---------- */
function actsFor(k, cat) {
  if (!P) return [];
  const m = monthsOld(k.birth);
  let a = P.activities.filter(x => m >= x.a[0] && m <= x.a[1] && (!cat || x.c === cat));
  const done = new Set(S.famDone.filter(f => f.kid === k.id && diffDays(f.date, today()) < 7).map(f => f.a));
  a = a.filter(x => !done.has(x.id)).concat(a.filter(x => done.has(x.id)));
  const off = (dayIndex() + famSeed + k.id.length * 3) % (a.length || 1);
  const rot = a.slice(off).concat(a.slice(0, off)), first = [], rest = [], cs = new Set();
  rot.forEach(x => { if (!cs.has(x.c) && !done.has(x.id)) { cs.add(x.c); first.push(x); } else rest.push(x); });
  return first.concat(rest); // catégories variées en premier
}
const kidGroups = () => { const g = []; S.kids.forEach(k => { const tw = g.find(x => x.k.birth === k.birth); if (tw) tw.label += ' & ' + k.name; else g.push({k, label: k.name}); }); return g; };
let famCat = null;
function vFamille() {
  const out = [seg('famille', [['activites', 'Activités'], ['etapes', 'Étapes'], ['couple', 'Couple'], ['suivi', 'Suivi']])], t = today();
  out.push(`<div class="card"><div class="row">${S.kids.map(k => `<div><b>${h(k.name)}</b><div class="mut small">${ageLabel(monthsOld(k.birth))}</div></div>`).join('')}</div></div>`);
  if (sub.famille === 'activites' && P) {
    const cats = [...new Set(P.activities.map(a => a.c))];
    out.push(`<div class="chips" style="margin:6px 0"><button class="chip" style="${!famCat ? 'background:var(--acc);color:#fff' : ''}" data-act="famCat" data-v="">Toutes</button>${cats.map(c => `<button class="chip" style="${famCat === c ? 'background:var(--acc);color:#fff' : ''}" data-act="famCat" data-v="${c}">${c}</button>`).join('')}</div>`);
    const seen = new Set();
    kidGroups().forEach(({k, label}) => {
      const list = actsFor(k, famCat).filter(a => !seen.has(a.id)).slice(0, 3); list.forEach(a => seen.add(a.id));
      out.push(`<div class="card"><h3>${h(label)} <span class="mut small">· ${ageLabel(monthsOld(k.birth))}</span></h3>${list.map(a => `<div class="item"><div class="grow"><b>${h(a.t)}</b> <span class="tag">${h(a.c)}</span><div class="mut small">${h(a.d)}</div></div><button class="sm sec" data-act="famDone" data-kid="${k.id}" data-a="${a.id}">Fait</button></div>`).join('') || '<div class="mut">Pas d\'activité dans cette catégorie pour son âge.</div>'}</div>`);
    });
    out.push(`<button class="sec" style="width:100%" data-act="famShuffle">🔀 Autres idées</button>`);
  }
  if (sub.famille === 'etapes' && P) {
    S.kids.forEach(k => {
      const m = monthsOld(k.birth), got = S.milestones[k.id] || {};
      const rel = P.milestones.filter(x => got[x.k] || (m >= x.a[0] - 3 && m <= x.a[1] + 6));
      out.push(`<div class="card"><h3>${h(k.name)} <span class="mut small">· ${ageLabel(m)}</span></h3>${rel.map(x => `<div class="item"><div class="grow">${h(x.t)}<div class="mut small">${got[x.k] ? '✅ ' + frDate(got[x.k]) : 'habituellement ' + ageLabel(x.a[0]) + ' – ' + ageLabel(x.a[1])}</div></div><button class="sm ${got[x.k] ? 'ghost' : 'sec'}" data-act="milestone" data-kid="${k.id}" data-k="${x.k}">${got[x.k] ? 'Annuler' : 'Acquis'}</button></div>`).join('')}</div>`);
    });
    out.push(`<div class="mut small" style="padding:4px">Repères indicatifs : chaque enfant avance à son rythme. En cas de doute, parles-en au pédiatre.</div>`);
  }
  if (sub.famille === 'couple' && P) {
    const last = S.coupleDone.at(-1);
    out.push(`<div class="card"><h3>❤️ Idée de la semaine</h3><div>${h(pick(P.couple, Math.floor(dayIndex() / 7)))}</div><div class="mut small" style="margin-top:6px">Dernier moment à deux noté : ${last ? frDate(last) + ' (il y a ' + diffDays(last, t) + ' j)' : 'jamais'}</div><button style="margin-top:8px" data-act="coupleDone">C'est fait</button></div>
      <div class="card"><details><summary>Toutes les idées</summary>${P.couple.map(c => `<div class="item">${h(c)}</div>`).join('')}</details></div>`);
  }
  if (sub.famille === 'suivi') {
    const wk = S.famDone.filter(f => diffDays(f.date, t) < 7), all = P ? P.activities : [];
    out.push(`<div class="card"><h3>7 derniers jours : ${wk.length} activité(s)</h3>${bar(wk.length, 7)}<div class="mut small">Objectif : au moins une activité par jour avec les enfants.</div></div>
      <div class="card"><h3>Historique</h3>${S.famDone.slice(-30).reverse().map(f => `<div class="item"><div class="grow">${h(S.kids.find(k => k.id === f.kid)?.name || '')} · ${h(all.find(a => a.id === f.a)?.t || f.a)}</div><span class="mut small">${frDate(f.date)}</span></div>`).join('') || '<div class="mut">Rien encore.</div>'}</div>`);
  }
  return out.join('');
}

/* ---------- Apprendre ---------- */
function dueCards() {
  const t = today(), ws = words(), due = ws.filter(w => S.cards[w.id] && S.cards[w.id].due <= t);
  const introducedToday = Object.values(S.cards).filter(c => c.intro === t).length;
  const fresh = ws.filter(w => !S.cards[w.id]).slice(0, Math.max(0, S.settings.newCards - introducedToday));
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
    else out.push(`<div class="card"><h3>🇸🇦 Arabe standard</h3><div class="grid2"><div class="stat"><div class="v">${dueCards().length}</div><div class="l">à réviser aujourd'hui</div></div><div class="stat"><div class="v">${known}/${ws.length}</div><div class="l">mots maîtrisés</div></div></div>${bar(known, ws.length)}<button style="width:100%;margin-top:10px" data-act="startFlash">Commencer la révision</button><div class="mut small" style="margin-top:6px">${started} mots commencés · ${S.settings.newCards} nouveaux mots / jour max.</div></div>`);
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
  if (!p) return `<div class="card">${[['revue', '🗓️ Revue de la semaine'], ['pro', '💼 Carrière & candidatures'], ['journal', '📝 Journal'], ['watch', '⌚ Apple Watch / Santé'], ['reglages', '⚙️ Réglages & sauvegarde']].map(([k, l]) => `<div class="item" data-act="goPlus" data-v="${k}" style="cursor:pointer"><div class="grow">${l}</div><span class="mut">›</span></div>`).join('')}</div><div class="mut small" style="text-align:center">Mon Assistant v${VERSION} · contenu ${h(P?.version || '—')}</div>`;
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
    return back + `<div class="card"><h3>🎯 Objectifs</h3><div class="grid2"><div><label class="f">Protéines / jour (g)</label><input id="sP" type="number" value="${st.protein}"></div><div><label class="f">Calories / jour (option)</label><input id="sK" type="number" value="${st.kcal ?? ''}"></div><div><label class="f">Eau / jour (ml)</label><input id="sW" type="number" value="${st.water}"></div><div><label class="f">Pas / jour</label><input id="sS" type="number" value="${st.steps}"></div><div><label class="f">Poids cible (kg)</label><input id="sG" type="number" step="0.1" value="${st.weightGoal ?? ''}"></div><div><label class="f">Nouveaux mots / jour</label><input id="sNc" type="number" value="${st.newCards}"></div><div><label class="f">Devise</label><input id="sCu" value="${h(st.currency)}"></div></div>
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
  const sp = S.expenses.filter(e => ds.includes(e.date)).reduce((a, e) => a + e.amount, 0);
  const wo = D.reduce((a, d) => a + (d?.workouts?.length || 0), 0);
  return [
    `Sport : ${wo} séance(s)`,
    `Pas : moyenne ${fmt(avg(D.map(d => d?.steps ?? null)))} / jour`,
    `Protéines : moyenne ${fmt(avg(D.map(d => d?.meals?.length ? protein(d) : null)))} g (objectif ${st.protein})`,
    `Calories : moyenne ${fmt(avg(D.map(d => d?.meals?.length ? kcalOf(d) : null)))} kcal / jour`,
    `Compléments : ${D.filter(d => d?.supps?.length).length}/7 jours`,
    `Eau : objectif atteint ${D.filter(d => (d?.water || 0) >= st.water).length}/7 jours`,
    `Sommeil : moyenne ${fmt(avg(D.map(d => d?.sleep ?? null)), 1)} h`,
    `Poids : ${w1 ? fmt(w1.w, 1) + ' kg' : '—'}${w0 && w1 && w0.d !== w1.d ? ' (' + (w1.w - w0.w > 0 ? '+' : '') + fmt(w1.w - w0.w, 1) + ' kg)' : ''}`,
    `Dépenses : ${fmt(sp)} ${st.currency}`,
    `Activités enfants : ${S.famDone.filter(f => ds.includes(f.date)).length}`,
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
  if (/d[ée]pens|pay[ée]|achet|riyal|sar\b/.test(l) && n != null) { S.expenses.push({id: uid(), date: today(), amount: Math.abs(n), cat: guessCat(l), note: s.replace(/d[ée]pens[ée]?s?|pay[ée]|riyals?|sar/gi, '').replace(/-?\d+(?:[.,]\d+)?/, '').trim()}); return `💰 Dépense ${fmt(n)} (${guessCat(l)})`; }
  if (/poids|p[ée]s[ée]|kg\b/.test(l) && n != null && n > 30 && n < 250) { d.weight = n; return `⚖️ Poids ${fmt(n, 1)} kg`; }
  if (/\bpas\b/.test(l) && n != null) { d.steps = n; return `👟 ${fmt(n)} pas`; }
  if (/dormi|sommeil/.test(l) && n != null) { d.sleep = n; return `😴 Sommeil ${n} h`; }
  if (/(^|\s)eau\b|(^|\s)bu |verre d'eau|bouteille/.test(l)) { const ml = /verre/.test(l) && !n ? 250 : /bouteille/.test(l) && !n ? 500 : n != null ? (n < 10 ? n * 1000 : n) : 250; d.water += ml; return `💧 +${fmt(ml)} ml d'eau`; }
  const wt = WTYPES.find(t => l.includes(t.toLowerCase())) || (/muscu|salle|sport|séance|seance|run|footing|nag/.test(l) ? (/muscu|salle/.test(l) ? 'Musculation' : /nag/.test(l) ? 'Natation' : /run|footing/.test(l) ? 'Course' : 'Autre') : null);
  if (wt && /min|h\b|séance|seance|muscu|sport/.test(l)) { d.workouts.push({type: wt, min: n || null, note: s}); return `🏋️ Séance ${wt}${n ? ' ' + n + ' min' : ''}`; }
  const parts = l.split(/,| et | avec |\+| puis /).map(x => x.trim()).filter(x => tokens(x).length);
  const hits = parts.map(pt => searchFoods(pt.replace(/\d+/g, ''), 1, true)[0]), found = hits.filter(Boolean), miss = parts.filter((_, i) => !hits[i]);
  if (!/\d+\s*g\b/.test(l) && found.length) { found.forEach(f => d.meals.push({n: f.n, p: f.p, k: f.k})); return '🍽️ ' + found.map(f => f.n).join(' + ') + ` (${found.reduce((a, f) => a + f.p, 0)} g prot. · ${found.reduce((a, f) => a + f.k, 0)} kcal)` + (miss.length ? ' — non reconnu : ' + miss.join(', ') + ' (ajoute-le dans Santé › Créer)' : ''); }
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
  goPlus: e => { tab = 'plus'; sub.plus = e.dataset.v || null; if (sub.plus) track('plus/' + sub.plus); },
  goLearn: e => { tab = 'apprendre'; sub.apprendre = e.dataset.v; },
  water: e => { const d = day(); d.water = Math.max(0, d.water + +e.dataset.v); track('action/eau'); if (d.water >= S.settings.water && d.water - +e.dataset.v < S.settings.water) toast('💧 Objectif d\'eau atteint !'); },
  mealSheet: () => { tab = 'sante'; sub.sante = 'jour'; },
  addKid: () => { S.kids.push({id: 'k' + uid(), name: 'Enfant ' + (S.kids.length + 1), birth: today()}); },
  supp: e => { const d = day(), v = e.dataset.v; d.supps ||= []; d.supps = d.supps.includes(v) ? d.supps.filter(x => x !== v) : d.supps.concat(v); track('action/complement'); },
  suppNew: () => { const n = prompt('Nom du complément'); if (n && !S.supps.includes(n.trim())) S.supps.push(n.trim()); },
  postProt: e => { const d = day(); if (e.dataset.v === 'whey') d.meals.push({n: 'Shake whey (eau)', p: 24, k: 120}); d.postProt = true; toast('💪 Protéines post-séance notées'); },
  addRecent: e => { const m = recentMeals()[+e.dataset.i]; day().meals.push({n: m.n, p: m.p, k: m.k}); track('action/repas'); toast(`+${m.p} g prot.`); },
  foodPick: e => { const f = e.dataset.src === 'res' ? lastResults[+e.dataset.i] : e.dataset.src === 'off' ? offResults[+e.dataset.i] : foods()[+e.dataset.i]; foodSheet(f); return 'noRender'; },
  foodAdd: e => { const f = pending, m = num(e.dataset.m) || num(val('fGr')) / (f.per100 ? 100 : 1); if (!f || !m) return; const n = f.n + (m !== 1 && !f.per100 ? ' ×' + m : f.per100 ? ' ' + Math.round(m * 100) + ' g' : ''); day().meals.push({n, p: Math.round(f.p * m), k: Math.round(f.k * m)}); if (f.per100 && !S.myFoods.some(x => x.n === f.n)) S.myFoods.unshift({id: 'u_' + uid(), n: f.n, q: '100 g', k: f.k, p: f.p, c: 'Mes aliments'}); closeSheet(); track('action/repas'); toast(`+${Math.round(f.p * m)} g prot. · ${Math.round(f.k * m)} kcal`); },
  foodFav: () => { const f = pending; if (f && !S.favMeals.some(x => x.n === f.n)) S.favMeals.push({n: f.n, p: f.p, k: f.k}); toast('⭐ Ajouté aux favoris'); return 'noRender'; },
  newFood: () => { const q = val('foodQ'); openSheet(`<h3 style="margin-top:0">Créer un aliment</h3><input id="nfN" placeholder="Nom (ex : French toast du café X)" value="${h(q)}"><input id="nfQ" placeholder="Portion (ex : 1 assiette)" style="margin-top:8px"><div class="row" style="margin-top:8px"><input id="nfK" type="number" inputmode="numeric" placeholder="kcal"><input id="nfP" type="number" inputmode="decimal" placeholder="g protéines"></div><div class="mut small" style="margin-top:6px">Astuce : demande les valeurs à Claude si tu ne les connais pas.</div><div class="row" style="margin-top:10px"><button data-act="saveFood">Créer et ajouter</button><button class="ghost" data-act="close">Annuler</button></div>`); return 'noRender'; },
  saveFood: () => { const n = val('nfN'), k = num(val('nfK')), p = num(val('nfP')); if (!n || p == null) return toast('Nom et protéines au minimum'); const f = {id: 'u_' + uid(), n, q: val('nfQ') || 'portion', k: k || 0, p, c: 'Mes aliments'}; S.myFoods.unshift(f); day().meals.push({n, p, k: k || 0}); closeSheet(); toast('Aliment créé et ajouté'); },
  offSheet: () => { openSheet(`<h3 style="margin-top:0">📦 Produit emballé</h3><div class="mut small">Base Open Food Facts (gratuite, mondiale) : Almarai, Nadec, barres, boissons… Valeurs pour 100 g.</div><div class="row" style="margin-top:8px"><input id="offQ" placeholder="ex : almarai laban, protein bar" value="${h(val('foodQ'))}"><button class="sm" data-act="offSearch">Chercher</button></div><div id="offRes" style="margin-top:8px"></div><button class="ghost" data-act="close">Fermer</button>`); return 'noRender'; },
  offSearch: () => { offSearch(val('offQ')); return 'noRender'; },
  browseFoods: () => { const all = foods(), cats = [...new Set(all.map(f => f.c))]; openSheet(`<h3 style="margin-top:0">📚 Bibliothèque (${all.length})</h3>${cats.map(c => `<details><summary>${h(c)}</summary>${all.map((f, i) => f.c === c ? foodRow(f, i, 'all') : '').join('')}</details>`).join('')}<button class="ghost" data-act="close">Fermer</button>`); return 'noRender'; },
  addFav: e => { const f = S.favMeals[+e.dataset.i]; day().meals.push({n: f.n, p: f.p, k: f.k}); track('action/repas'); toast(`+${f.p} g`); },
  addMeal: e => { const n = val('mN'), p = num(val('mP')); if (!n || p == null) return toast('Nom et grammes de protéines'); day().meals.push({n, p}); if (e.dataset.fav) S.favMeals.push({n, p}); track('action/repas'); },
  delMeal: e => day().meals.splice(+e.dataset.i, 1),
  saveMeasures: () => { const d = day(); [['iSteps', 'steps'], ['iWeight', 'weight'], ['iSleep', 'sleep'], ['iKcal', 'kcal']].forEach(([i, f]) => { const v = num(val(i)); if (v != null) d[f] = v; else delete d[f]; }); track('action/mesures'); toast('Enregistré'); },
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
  addProject: () => { const n = val('pN'); if (!n) return; S.projects.push({id: uid(), name: n, amount: num(val('pA')), date: val('pD'), notes: val('pT'), status: 'Idée'}); },
  delProject: e => { if (confirm('Supprimer ?')) S.projects = S.projects.filter(x => x.id !== e.dataset.id); },
  addIdea: () => { const t = val('iT'); if (!t) return; S.ideas.push({id: uid(), date: today(), title: t, notes: val('iN'), status: 'Nouvelle'}); track('action/idee'); },
  delIdea: e => { if (confirm('Supprimer ?')) S.ideas = S.ideas.filter(x => x.id !== e.dataset.id); },
  copyIdeas: () => copy('Mes idées business :\n' + S.ideas.map(i => `- ${i.title} [${i.status}, potentiel ${i.pot || 3}/5, effort ${i.eff || 3}/5, capital ${i.cap || 3}/5] ${i.notes || ''}`).join('\n') + '\nAide-moi à les prioriser et propose un premier test pour la meilleure.'),
  famDone: e => { S.famDone.push({kid: e.dataset.kid, a: e.dataset.a, date: today()}); track('action/famille'); toast('👏 Bravo papa !'); },
  famCat: e => famCat = e.dataset.v || null,
  famShuffle: () => famSeed++,
  milestone: e => { const m = S.milestones[e.dataset.kid] ||= {}; if (m[e.dataset.k]) delete m[e.dataset.k]; else { m[e.dataset.k] = today(); toast('🎉 Bravo !'); } },
  coupleDone: () => { S.coupleDone.push(today()); track('action/couple'); toast('❤️'); },
  startFlash: () => { tab = 'apprendre'; sub.apprendre = 'arabe'; const l = dueCards(); if (!l.length) return toast('Rien à réviser aujourd\'hui 👌'); flash = {list: l.sort(() => Math.random() - .5), i: 0, show: false, ok: 0}; track('action/arabe'); },
  reveal: () => { flash.show = true; speak(flash.list[flash.i].ar); },
  answer: e => { const w = flash.list[flash.i], t = today(), c = S.cards[w.id] ||= {box: 0, intro: t}; const ok = e.dataset.v === '1'; c.box = ok ? Math.min(LEITNER.length - 1, c.box + 1) : 0; c.due = addDays(t, ok ? LEITNER[c.box] : 0) ; if (!ok) c.due = t; c.last = t; if (ok) flash.ok++; else flash.list.push(w); flash.i++; flash.show = false; if (flash.i > 60) flash.list.length = flash.i; },
  endFlash: () => flash = null,
  speak: e => speak(e.dataset.t),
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
  saveRev: () => { S.flags['rev_' + today()] = val('revN'); track('action/revue'); toast('Enregistré'); },
  copyRev: () => copy('Ma revue de la semaine :\n' + weekReport() + '\n\nMes notes : ' + (val('revN') || '—') + '\n\nDonne-moi 3 priorités pour la semaine prochaine.'),
  copyUsage: () => copy(`Stats d'utilisation de mon assistant depuis le ${S.start} (${diffDays(S.start, today())} jours) :\n` + Object.entries(S.usage).sort((a, b) => b[1].n - a[1].n).map(([k, u]) => `${k}: ${u.n} (dernier ${u.last})`).join('\n') + '\n\nDis-moi objectivement quels modules garder, simplifier ou supprimer.'),
  flag: e => S.flags[e.dataset.k] = true,
  saveSettings: () => { const st = S.settings; st.protein = num(val('sP')) || st.protein; st.kcal = num(val('sK')); st.water = num(val('sW')) || st.water; st.steps = num(val('sS')) || st.steps; st.weightGoal = num(val('sG')); st.newCards = num(val('sNc')) || 8; st.currency = val('sCu') || 'SAR'; document.querySelectorAll('[data-kidn]').forEach(i => S.kids[+i.dataset.kidn].name = i.value); document.querySelectorAll('[data-kidb]').forEach(i => { if (i.value) S.kids[+i.dataset.kidb].birth = i.value; }); toast('Réglages enregistrés'); },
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
    offResults = (j.products || []).filter(x => x.product_name && x.nutriments && x.nutriments['proteins_100g'] != null).map(x => ({n: x.product_name + (x.brands ? ' (' + x.brands.split(',')[0] + ')' : ''), k: Math.round(x.nutriments['energy-kcal_100g'] || 0), p: Math.round((x.nutriments['proteins_100g'] || 0) * 10) / 10, per100: true}));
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
    // Plan budget (privé)
    const pr = await gh('plan.json', {raw: true}); if (pr.ok) { try { const t = await pr.text(); JSON.parse(t); localStorage.setItem('fa_plan', t); } catch (e) {} }
    // Boîte de réception : mises à jour préparées par Claude
    const ib = await gh('inbox');
    if (ib.ok) {
      const done = S.flags.inboxDone ||= [];
      for (const f of (await ib.json()).filter(f => f.name.endsWith('.json')).sort((a, b) => a.name.localeCompare(b.name))) {
        if (done.includes(f.name) && f.name.slice(0, 10) < addDays(today(), -2)) continue; // ré-appliqué 3 jours (idempotent)
        const isNew = !done.includes(f.name);
        const fr = await gh('inbox/' + f.name, {raw: true}); if (!fr.ok) continue;
        try { applyInbox(JSON.parse(await fr.text())); if (isNew) { done.push(f.name); n++; } } catch (e) {}
      }
      if (n) toast('🤖 Mises à jour de Claude importées');
    }
    // Sauvegarde automatique une fois par jour
    if (S.flags.cloudBackup !== today() || manual) {
      const cur = await gh('backup.json'); const sha = cur.ok ? (await cur.json()).sha : undefined;
      const content = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
      const w = await gh('backup.json', {method: 'PUT', body: JSON.stringify({message: 'sauvegarde ' + today(), content, ...(sha ? {sha} : {})})});
      if (w.ok) { S.flags.cloudBackup = today(); S.flags.lastExport = today(); }
    }
    save(); render();
  } catch (e) { toast('⚠️ Synchro : ' + (e.message || 'hors ligne')); }
  syncing = false;
}
function applyInbox(o) {
  const d = day(o.date || today());
  if (o.removeMeals) d.meals = d.meals.filter(m => !o.removeMeals.some(r => norm(m.n) === norm(r)));
  if (o.removeWorkouts) d.workouts = d.workouts.filter(w => !o.removeWorkouts.some(r => w.note === r));
  if (o.removeMyFoods) S.myFoods = S.myFoods.filter(f => !o.removeMyFoods.includes(f.n));
  (o.meals || []).forEach(m => { if (!d.meals.some(x => norm(x.n) === norm(m.n))) d.meals.push({n: m.n, p: m.p || 0, k: m.k || 0}); });
  if (o.water) d.water = Math.max(d.water || 0, o.water);
  (o.workouts || []).forEach(w => { if (!d.workouts.some(x => x.note === w.note)) d.workouts.push({type: w.type || 'Autre', min: w.min || null, note: w.note || ''}); });
  if (o.renameSupp) { const [a, b] = o.renameSupp; S.supps = S.supps.map(x => x === a ? b : x); Object.values(S.days).forEach(x => { if (x.supps) x.supps = x.supps.map(y => y === a ? b : y); }); }
  if (o.supps) d.supps = [...new Set((d.supps || []).concat(o.supps))];
  ['steps', 'weight', 'sleep'].forEach(k => { if (o[k] != null) d[k] = o[k]; });
  if (o.postProt != null) d.postProt = o.postProt;
  if (o.journal && !(d.journal || '').includes(o.journal)) d.journal = (d.journal ? d.journal + '\n' : '') + o.journal;
  (o.myFoods || []).forEach(f => { if (!S.myFoods.some(x => x.n === f.n)) S.myFoods.unshift({id: 'u_' + uid(), c: 'Mes aliments', ...f}); });
}
async function restoreCloud() {
  const r = await gh('backup.json', {raw: true}); if (!r.ok) return toast('Aucune sauvegarde trouvée');
  try { const d = JSON.parse(await r.text()); if (confirm('Remplacer les données de ce téléphone par la sauvegarde cloud ?')) { const tok = S.settings.ghToken, repo = S.settings.ghRepo; S = Object.assign(defaults(), d); S.settings.ghToken = tok; S.settings.ghRepo = repo; save(); render(); toast('Sauvegarde restaurée'); } } catch (e) { toast('Sauvegarde illisible'); }
}
function speak(t) { try { const u = new SpeechSynthesisUtterance(t); u.lang = 'ar-SA'; u.rate = .85; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }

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
  if (a.dataset.act === 'qOpt') { const k = {tr: 'qTr', fr: 'qFr', hide: 'qHide'}[a.dataset.k]; S.flags[k] = a.checked; save(); render(); }
  if (a.dataset.act === 'ideaScore') { S.ideas.find(x => x.id === id)[a.dataset.k] = +a.value; save(); render(); }
  if (a.dataset.act === 'skillProg') { S.skills.find(x => x.id === id).prog = +a.value; save(); render(); }
});

/* ---------- Démarrage ---------- */
(function init() {
  S.myFoods ||= []; S.supps ||= ['Créatine', 'Collagène', 'Glycine', 'Pré-workout', 'Vitamine D']; if (!('kcal' in S.settings)) S.settings.kcal = null;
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
