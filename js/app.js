/* LiftPal – workout tracker (single-device, local-first PWA) */
(function () {
  'use strict';

  /* ================= Utilities ================= */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
  const uid = () => 'S' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
  const pad = n => String(n).padStart(2, '0');
  const DAY = 86400000;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayStr = () => ymd(new Date());
  const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const parseYMD = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const addDays = (s, n) => { const d = parseYMD(s); d.setDate(d.getDate() + n); return ymd(d); };
  const shortDate = s => { const d = parseYMD(s); return `${MONTHS[d.getMonth()]} ${d.getDate()}`; };
  const longDate = s => { const d = parseYMD(s); return `${WD[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`; };
  const fmtTime = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`; };
  const sortKey = s => `${s.date}T${s.time || '00:00'}`;
  const weekStart = s => { const d = parseYMD(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); };
  const fmtNum = n => Math.round(n).toLocaleString('en-US');
  const fmtW = n => (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const fmtShort = n => n >= 10000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : fmtW(n);
  const unit = () => state.settings.unit;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  let toastTimer;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600); }

  /* ================= Icons ================= */
  const I = {
    dumbbell: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="11" width="10" height="2" rx="1"/><rect x="4.2" y="7" width="3.2" height="10" rx="1.2"/><rect x="16.6" y="7" width="3.2" height="10" rx="1.2"/><rect x="1.8" y="9" width="2.6" height="6" rx="1"/><rect x="19.6" y="9" width="2.6" height="6" rx="1"/></svg>',
    run: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="14.5" cy="4.5" r="1.8" fill="currentColor" stroke="none"/><path d="M9 20l2.5-5 2.5 2V22M7 12l3-3.5 4 1 2.5 3.5H20M11.5 15l1-6"/></svg>',
    core: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="7" y="3.5" width="10" height="17" rx="4"/><path d="M12 6v12M8 10h8M8 14h8"/></svg>',
    person: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/></svg>',
    people: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="9" cy="8.5" r="3.2"/><path d="M2.8 19.5c.7-3.2 3.2-5 6.2-5s5.5 1.8 6.2 5"/><circle cx="16.6" cy="7.6" r="2.6"/><path d="M16.4 13.2c2.6 0 4.4 1.6 5 4.6"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/></svg>',
    tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5V4h16v2.5M12 4v16M9 20h6"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z"/><path d="M14 3.5v5h5M8.5 13h7M8.5 16.5h7"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>'
  };
  const modeIcon = m => m === 'buddy' ? I.people : I.person;
  const sized = (svg, n) => svg.replace('<svg', `<svg width="${n}" height="${n}"`);

  /* ================= Exercise library & equipment ================= */
  const CATS = {
    Chest: { color: '#ef5350', icon: I.dumbbell }, Back: { color: '#42a5f5', icon: I.dumbbell },
    Legs: { color: '#66bb6a', icon: I.run }, Shoulders: { color: '#ffa726', icon: I.dumbbell },
    Arms: { color: '#ab47bc', icon: I.dumbbell }, Core: { color: '#26c6da', icon: I.core },
    'Full Body': { color: '#ec407a', icon: I.run }, Other: { color: '#8e8e93', icon: I.dumbbell }
  };
  const LIB = {
    Chest: ['Bench Press', 'Incline Bench Press', 'Decline Bench Press', 'Dumbbell Bench Press', 'Incline Dumbbell Press', 'Dumbbell Fly', 'Cable Fly', 'Chest Press Machine', 'Pec Deck', 'Push-Up', 'Dip'],
    Back: ['Deadlift', 'Barbell Row', 'Dumbbell Row', 'Pull-Up', 'Chin-Up', 'Lat Pulldown', 'Seated Cable Row', 'T-Bar Row', 'Face Pull', 'Back Extension', 'Shrug'],
    Legs: ['Back Squat', 'Front Squat', 'Leg Press', 'Romanian Deadlift', 'Bulgarian Split Squat', 'Walking Lunge', 'Leg Extension', 'Leg Curl', 'Hip Thrust', 'Goblet Squat', 'Standing Calf Raise', 'Seated Calf Raise', 'Hack Squat'],
    Shoulders: ['Overhead Press', 'Dumbbell Shoulder Press', 'Arnold Press', 'Lateral Raise', 'Front Raise', 'Rear Delt Fly', 'Upright Row', 'Machine Shoulder Press', 'Cable Lateral Raise'],
    Arms: ['Barbell Curl', 'EZ-Bar Curl', 'Dumbbell Curl', 'Hammer Curl', 'Preacher Curl', 'Cable Curl', 'Tricep Pushdown', 'Skull Crusher', 'Overhead Tricep Extension', 'Close-Grip Bench Press', 'Tricep Dip'],
    Core: ['Plank', 'Hanging Leg Raise', 'Cable Crunch', 'Ab Wheel Rollout', 'Russian Twist', 'Crunch', 'Pallof Press'],
    'Full Body': ['Power Clean', 'Clean and Press', 'Kettlebell Swing', 'Kettlebell Goblet Squat', 'Turkish Get-Up', 'Thruster', 'Farmer\'s Carry', 'Burpee']
  };
  const LIB_INDEX = new Map();
  Object.entries(LIB).forEach(([c, list]) => list.forEach(n => LIB_INDEX.set(n.toLowerCase(), { name: n, cat: c })));

  const EQUIP = {
    plates: { label: 'Bar + plates', short: 'Plates' },
    dumbbell: { label: 'Dumbbell', short: 'DB' },
    kettlebell: { label: 'Kettlebell', short: 'KB' },
    cable: { label: 'Cable / machine', short: 'Cable' },
    other: { label: 'Bodyweight / other', short: 'Other' }
  };
  const EQUIP_DEFAULTS = {
    plates: ['Bench Press', 'Incline Bench Press', 'Decline Bench Press', 'Deadlift', 'Barbell Row', 'T-Bar Row', 'Shrug', 'Back Squat', 'Front Squat', 'Leg Press', 'Romanian Deadlift', 'Hip Thrust', 'Hack Squat', 'Overhead Press', 'Upright Row', 'Barbell Curl', 'EZ-Bar Curl', 'Preacher Curl', 'Skull Crusher', 'Close-Grip Bench Press', 'Power Clean', 'Clean and Press', 'Thruster'],
    dumbbell: ['Dumbbell Bench Press', 'Incline Dumbbell Press', 'Dumbbell Fly', 'Dumbbell Row', 'Bulgarian Split Squat', 'Walking Lunge', 'Goblet Squat', 'Dumbbell Shoulder Press', 'Arnold Press', 'Lateral Raise', 'Front Raise', 'Rear Delt Fly', 'Dumbbell Curl', 'Hammer Curl', 'Overhead Tricep Extension', 'Russian Twist', 'Farmer\'s Carry'],
    kettlebell: ['Kettlebell Swing', 'Kettlebell Goblet Squat', 'Turkish Get-Up'],
    cable: ['Cable Fly', 'Chest Press Machine', 'Pec Deck', 'Lat Pulldown', 'Seated Cable Row', 'Face Pull', 'Leg Extension', 'Leg Curl', 'Standing Calf Raise', 'Seated Calf Raise', 'Machine Shoulder Press', 'Cable Lateral Raise', 'Cable Curl', 'Tricep Pushdown', 'Cable Crunch', 'Pallof Press'],
    other: ['Push-Up', 'Dip', 'Pull-Up', 'Chin-Up', 'Back Extension', 'Tricep Dip', 'Plank', 'Hanging Leg Raise', 'Ab Wheel Rollout', 'Crunch', 'Burpee']
  };
  const EQUIP_INDEX = new Map();
  Object.entries(EQUIP_DEFAULTS).forEach(([e, l]) => l.forEach(n => EQUIP_INDEX.set(n.toLowerCase(), e)));
  function equipOf(name) {
    const k = String(name || '').toLowerCase();
    if (state.equipPrefs[k]) return state.equipPrefs[k];
    if (EQUIP_INDEX.has(k)) return EQUIP_INDEX.get(k);
    if (/kettle|\bkb\b/.test(k)) return 'kettlebell';
    if (/dumb|\bdb\b/.test(k)) return 'dumbbell';
    if (/cable|machine|pulldown|pushdown/.test(k)) return 'cable';
    if (/barbell|bar\b|squat|deadlift|bench/.test(k)) return 'plates';
    return 'dumbbell';
  }
  function parseEquip(v) {
    const s = String(v || '').toLowerCase();
    if (!s) return null;
    if (/plate|bar/.test(s)) return 'plates';
    if (/dumb|\bdb\b/.test(s)) return 'dumbbell';
    if (/kettle|\bkb\b/.test(s)) return 'kettlebell';
    if (/cable|machine/.test(s)) return 'cable';
    if (/body|other/.test(s)) return 'other';
    return null;
  }
  const BARS = { lb: [45, 35, 25, 15, 0], kg: [20, 15, 10, 0] };
  const PLATES = { lb: [45, 35, 25, 10, 5, 2.5], kg: [25, 20, 15, 10, 5, 2.5, 1.25] };
  const PLATE_COLORS = { 45: '#ef5350', 35: '#ffca28', 25: '#66bb6a', 20: '#42a5f5', 15: '#ffca28', 10: '#e5e5ea', 5: '#42a5f5', 2.5: '#ab47bc', 1.25: '#8e8e93' };
  const plateColor = v => PLATE_COLORS[v] || '#8e8e93';
  const defaultBar = () => unit() === 'kg' ? 20 : 45;
  const plateTotal = (bar, plates) => num(bar) + 2 * (plates || []).reduce((a, p) => a + num(p), 0);

  function catOf(name) {
    const k = String(name || '').toLowerCase();
    if (LIB_INDEX.has(k)) return LIB_INDEX.get(k).cat;
    const c = state.customExercises.find(e => e.name.toLowerCase() === k);
    return c ? c.cat : 'Other';
  }
  const catMeta = name => CATS[catOf(name)] || CATS.Other;
  const icoHTML = (name, sm) => { const m = catMeta(name); return `<span class="ico${sm ? ' sm' : ''}" style="background:${m.color}">${m.icon}</span>`; };

  /* ================= Data model & calculations =================
     session: {id,date,time,name,mode:'solo'|'buddy',notes,exercises:[exercise],createdAt,updatedAt}
     exercise: {name, equip, bar, sets:[set]}
     set: {me: entry, buddy?: entry, ss?: [{name, equip, bar, me, buddy}]}   (ss = superset partner)
     entry: {weight:Number, reps:Number|null, plates?:Number[] (per side)}               */
  const PEOPLE = ['me', 'buddy'];
  const PLABEL = { me: 'Me', buddy: 'Buddy' };
  const peopleOf = s => s.mode === 'buddy' ? PEOPLE : ['me'];
  const has = d => !!d && (num(d.weight) > 0 || num(d.reps) > 0 || Array.isArray(d.plates) && d.plates.length > 0);
  const dVol = d => d ? num(d.weight) * num(d.reps) : 0;
  const dE1 = d => { if (!d) return 0; const r = num(d.reps), w = num(d.weight); if (r <= 0 || w <= 0) return 0; return r === 1 ? w : w * (1 + r / 30); }; // Epley

  function entries(s, person) {
    const out = []; const ppl = person ? [person] : peopleOf(s);
    s.exercises.forEach(ex => ex.sets.forEach((st, i) => ppl.forEach(p => {
      if (has(st[p])) out.push({ ex: ex.name, p, d: st[p], set: i });
      (st.ss || []).forEach(pt => { if (has(pt[p])) out.push({ ex: pt.name, p, d: pt[p], set: i, ss: true }); });
    })));
    return out;
  }
  const sessVol = (s, p = 'me') => entries(s, p).reduce((a, e) => a + dVol(e.d), 0);
  const sessSets = s => s.exercises.reduce((a, e) => a + e.sets.length, 0);
  const exVolP = (ex, p) => ex.sets.reduce((a, st) => a + dVol(st[p]), 0);
  const exTopP = (ex, p) => ex.sets.reduce((a, st) => Math.max(a, num(st[p] && st[p].weight)), 0);
  const exBestP = (ex, p) => ex.sets.reduce((a, st) => Math.max(a, dE1(st[p])), 0);
  function topLift(s, p = 'me') {
    let best = null;
    entries(s, p).forEach(e => { const w = num(e.d.weight); if (!best || w > best.w || (w === best.w && num(e.d.reps) > num(best.d.reps))) best = { w, ex: e.ex, d: e.d }; });
    if (!best || best.w <= 0) return '';
    return `${best.ex} ${fmtW(best.w)}${num(best.d.reps) ? '×' + num(best.d.reps) : ' ' + unit()}`;
  }
  function autoName(exercises) {
    const cats = [];
    exercises.forEach(e => { const c = catOf(e.name); if (c !== 'Other' && !cats.includes(c)) cats.push(c); });
    if (!cats.length) return exercises.length === 1 ? exercises[0].name : 'Workout';
    return cats.length > 2 ? 'Full Body' : cats.join(' & ');
  }
  function streak() {
    const days = new Set(state.sessions.map(s => s.date));
    let d = todayStr(); if (!days.has(d)) d = addDays(d, -1);
    let n = 0; while (days.has(d)) { n++; d = addDays(d, -1); }
    return n;
  }
  // short text for an entry, e.g. "135 lb × 8" or "50 lb"
  function entryText(d, withUnit = true) {
    if (!has(d)) return '—';
    const w = num(d.weight); const r = num(d.reps);
    const ws = w > 0 ? `${fmtW(w)}${withUnit ? ' ' + unit() : ''}` : 'BW';
    return r > 0 ? `${ws} × ${r}` : ws;
  }
  const platesText = (d, bar) => Array.isArray(d && d.plates) ? (d.plates.length ? `${num(bar) ? fmtW(bar) + ' bar + ' : ''}${d.plates.map(fmtW).join('+')}/side` : `${num(bar) ? fmtW(bar) + ' bar only' : 'empty'}`) : '';

  /* ----- normalisation (also migrates v1 data: sets {reps, weight}) ----- */
  function normEntry(d) {
    if (!d) return undefined;
    const out = { weight: num(d.weight), reps: num(d.reps) > 0 ? Math.round(num(d.reps)) : null };
    if (Array.isArray(d.plates)) out.plates = d.plates.map(num).filter(v => v > 0);
    return has(out) ? out : undefined;
  }
  function normSet(st) {
    if (!st) return { me: undefined };
    if (!('me' in st) && !('buddy' in st) && !('ss' in st)) return { me: normEntry({ weight: st.weight, reps: st.reps }) };
    const o = { me: normEntry(st.me) };
    const b = normEntry(st.buddy); if (b) o.buddy = b;
    const ss = (st.ss || []).map(pt => ({ name: pt.name, equip: pt.equip || equipOf(pt.name), bar: pt.bar ?? defaultBar(), me: normEntry(pt.me), buddy: normEntry(pt.buddy) })).filter(pt => pt.name);
    if (ss.length) o.ss = ss;
    return o;
  }
  function normSession(s) {
    s.mode = s.mode === 'buddy' ? 'buddy' : 'solo';
    s.exercises = (s.exercises || []).map(ex => ({ name: ex.name, equip: ex.equip || equipOf(ex.name), bar: ex.bar ?? defaultBar(), sets: (ex.sets || []).map(normSet) }));
    return s;
  }

  /* ================= Storage (IndexedDB) ================= */
  const DB = (() => {
    let dbp;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open('liftpal', 1);
      r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('sessions')) d.createObjectStore('sessions', { keyPath: 'id' }); if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv'); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
    async function tx(store, mode, fn) {
      const d = await open();
      return new Promise((res, rej) => {
        const t = d.transaction(store, mode); const s = t.objectStore(store); let out;
        const req = fn(s); if (req) req.onsuccess = () => { out = req.result; };
        t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
      });
    }
    return {
      all: () => tx('sessions', 'readonly', s => s.getAll()),
      put: x => tx('sessions', 'readwrite', s => s.put(x)),
      putMany: arr => tx('sessions', 'readwrite', s => { arr.forEach(x => s.put(x)); }),
      del: id => tx('sessions', 'readwrite', s => s.delete(id)),
      clear: () => tx('sessions', 'readwrite', s => s.clear()),
      get: k => tx('kv', 'readonly', s => s.get(k)),
      set: (k, v) => tx('kv', 'readwrite', s => s.put(v, k))
    };
  })();

  /* ================= State ================= */
  const state = {
    sessions: [], settings: { unit: 'lb', lastMode: 'solo' }, customExercises: [], equipPrefs: {},
    tab: 'feed', feed: { period: 'month', mode: 'all', search: '' },
    prog: { mode: 'all', range: '3m', exercise: null, person: 'me' }
  };
  async function loadAll() {
    const [sessions, settings, custom, prefs] = await Promise.all([DB.all(), DB.get('settings'), DB.get('customExercises'), DB.get('equipPrefs')]);
    if (settings) Object.assign(state.settings, settings);
    state.customExercises = custom || [];
    state.equipPrefs = prefs || {};
    state.sessions = (sessions || []).map(normSession).sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
  }
  const saveSettings = () => DB.set('settings', state.settings);
  async function refresh() { await loadAll(); renderAll(); }

  /* ================= Filters ================= */
  const PERIODS = { week: 'This Week', month: 'This Month', all: 'All Time' };
  const MODES = { all: 'All', solo: 'Solo', buddy: 'Buddy' };
  function periodStart(p) { const t = todayStr(); if (p === 'week') return weekStart(t); if (p === 'month') return t.slice(0, 8) + '01'; return null; }
  const RANGES = { '1m': '1M', '3m': '3M', '6m': '6M', '1y': '1Y', all: 'All' };
  function rangeStart(r) {
    if (r === 'all') return null;
    const d = new Date(); d.setMonth(d.getMonth() - { '1m': 1, '3m': 3, '6m': 6, '1y': 12 }[r]); d.setDate(d.getDate() + 1);
    return ymd(d);
  }
  const byMode = (list, m) => m === 'all' ? list : list.filter(s => s.mode === m);
  const since = (list, start) => start ? list.filter(s => s.date >= start) : list;
  function matchesSearch(s, q) {
    if (!q) return true; q = q.toLowerCase();
    return s.name.toLowerCase().includes(q) || (s.notes || '').toLowerCase().includes(q) ||
      s.exercises.some(e => e.name.toLowerCase().includes(q) || e.sets.some(st => (st.ss || []).some(pt => pt.name.toLowerCase().includes(q))));
  }

  /* ================= Feed ================= */
  function renderFeed() {
    const f = state.feed;
    const inPeriod = since(state.sessions, periodStart(f.period));
    const shown = byMode(inPeriod, f.mode);
    const counts = { all: inPeriod.length, solo: byMode(inPeriod, 'solo').length, buddy: byMode(inPeriod, 'buddy').length };
    const totalVol = shown.reduce((a, s) => a + sessVol(s, 'me'), 0);
    const st = streak();
    const list = shown.filter(s => matchesSearch(s, f.search));
    let html = `
      <section class="summary">
        <div class="summary-top">
          <div class="summary-label">WORKOUTS${f.mode !== 'all' ? ' · ' + MODES[f.mode].toUpperCase() : ''}</div>
          <label class="period-select"><small>Period</small><b>${PERIODS[f.period]}</b>
            <select id="period-sel" aria-label="Period">${Object.entries(PERIODS).map(([k, v]) => `<option value="${k}"${k === f.period ? ' selected' : ''}>${v}</option>`).join('')}</select>
          </label>
        </div>
        <div class="big-num">${shown.length}</div>
        <div class="big-sub">workout${shown.length === 1 ? '' : 's'} completed</div>
        <div class="stats-row">
          <div><div class="stat-label">My Volume</div><div class="stat-val">${fmtNum(totalVol)} ${unit()}</div></div>
          <div><div class="stat-label">Streak</div><div class="stat-val">${plural(st, 'day')}</div></div>
        </div>
      </section>
      <div class="pills">${['all', 'solo', 'buddy'].map(m => `<button class="pill${f.mode === m ? ' active' : ''}" data-mode="${m}">${sized(m === 'all' ? I.list : m === 'solo' ? I.person : I.people, 18)}${MODES[m]} <span class="cnt">${counts[m]}</span></button>`).join('')}</div>`;
    if (!state.sessions.length) html += `<div class="empty"><b>No workouts yet</b>Tap the purple <b style="display:inline;font-size:inherit;color:var(--accent-2)">+</b> button to log your first session.</div>`;
    else if (!list.length) html += `<div class="empty"><b>${f.search ? 'No matches' : 'Nothing here yet'}</b>${f.search ? 'Try a different search.' : `No ${f.mode === 'all' ? '' : MODES[f.mode].toLowerCase() + ' '}workouts ${f.period === 'all' ? 'logged' : PERIODS[f.period].toLowerCase()}.`}</div>`;
    else {
      const groups = new Map();
      list.forEach(s => { if (!groups.has(s.date)) groups.set(s.date, []); groups.get(s.date).push(s); });
      const t = todayStr(), y = addDays(t, -1);
      groups.forEach((items, date) => {
        const dv = items.reduce((a, s) => a + sessVol(s, 'me'), 0);
        const rel = date === t ? 'Today' : date === y ? 'Yesterday' : WD[parseYMD(date).getDay()];
        html += `<div class="day-head"><div class="d">${shortDate(date)}<small>${rel}</small></div><div class="v">${fmtNum(dv)} ${unit()}</div></div>`;
        items.forEach(s => {
          const tl = topLift(s, 'me');
          html += `<button class="srow" data-open="${esc(s.id)}">${icoHTML(s.exercises[0] && s.exercises[0].name)}
            <span class="mid"><span class="t">${esc(s.name)}</span><span class="s">${plural(s.exercises.length, 'exercise')}${tl ? ' · ' + esc(tl) : ''}</span></span>
            <span class="right"><span class="vol">${fmtNum(sessVol(s, 'me'))} ${unit()}</span><span class="mode-badge ${s.mode}" title="${MODES[s.mode]}">${modeIcon(s.mode)}</span></span></button>`;
        });
      });
    }
    $('#view-feed').innerHTML = html;
    $('#filter-btn').classList.toggle('on', f.mode !== 'all' || f.period !== 'month');
  }

  /* ================= Charts ================= */
  let gid = 0;
  function lineChart(pts, color) {
    if (!pts.length) return '<div class="muted-note">No data for this exercise in the selected range.</div>';
    const W = 340, H = 180, L = 40, R = 14, T = 14, B = 26;
    let x0 = pts[0].x, x1 = pts[pts.length - 1].x;
    if (x1 - x0 < DAY) { x0 -= 3 * DAY; x1 += 3 * DAY; }
    const ys = pts.map(p => p.y); let y0 = Math.min(...ys), y1 = Math.max(...ys);
    const span = (y1 - y0) || Math.max(1, y1 * 0.15); y0 = Math.max(0, y0 - span * 0.3); y1 = y1 + span * 0.3;
    const X = x => L + (x - x0) / (x1 - x0) * (W - L - R);
    const Y = y => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
    const id = 'lg' + (++gid);
    let grid = '';
    for (let i = 0; i <= 3; i++) { const v = y0 + (y1 - y0) * i / 3; const yy = Y(v); grid += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="#2c2c2e"/><text x="${L - 6}" y="${yy + 4}" text-anchor="end">${fmtShort(Math.round(v))}</text>`; }
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
    const area = `${d} L${X(pts[pts.length - 1].x).toFixed(1)},${H - B} L${X(pts[0].x).toFixed(1)},${H - B} Z`;
    const dots = pts.length <= 40 ? pts.map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3" fill="${color}"/>`).join('') : '';
    const lp = pts[pts.length - 1];
    const lbl = v => { const dt = new Date(v); return `${MONTHS[dt.getMonth()]} ${dt.getDate()}`; };
    let xl = `<text x="${X(pts[0].x)}" y="${H - 6}" text-anchor="${pts.length > 1 ? 'start' : 'middle'}">${lbl(pts[0].x)}</text>`;
    if (pts.length > 1) xl += `<text x="${X(lp.x)}" y="${H - 6}" text-anchor="end">${lbl(lp.x)}</text>`;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      ${grid}${pts.length > 1 ? `<path d="${area}" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
      ${dots}<circle cx="${X(lp.x)}" cy="${Y(lp.y)}" r="9" fill="${color}" opacity=".25"/><circle cx="${X(lp.x)}" cy="${Y(lp.y)}" r="4.5" fill="#fff" stroke="${color}" stroke-width="2.5"/>${xl}</svg>`;
  }
  function weeklyChart(weeks) {
    const W = 340, H = 170, L = 24, R = 6, T = 12, B = 26;
    const n = weeks.length; const maxV = Math.max(1, ...weeks.map(w => w.solo + w.buddy));
    const top = maxV <= 4 ? maxV : Math.ceil(maxV / 2) * 2;
    const Y = v => T + (1 - v / top) * (H - T - B);
    const slot = (W - L - R) / n; const bw = Math.max(2, Math.min(22, slot * 0.62));
    let g = '';
    (top <= 4 ? Array.from({ length: top + 1 }, (_, i) => i) : [0, top / 2, top]).forEach(v => { g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2c2c2e"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`; });
    const every = Math.ceil(n / 6);
    weeks.forEach((w, i) => {
      const cx = L + slot * i + slot / 2, x = cx - bw / 2;
      if (w.solo) g += `<rect x="${x}" y="${Y(w.solo)}" width="${bw}" height="${Y(0) - Y(w.solo)}" rx="2.5" fill="var(--accent)"/>`;
      if (w.buddy) g += `<rect x="${x}" y="${Y(w.solo + w.buddy)}" width="${bw}" height="${Y(0) - Y(w.buddy)}" rx="2.5" fill="var(--buddy)"/>`;
      if ((n - 1 - i) % every === 0) g += `<text x="${cx}" y="${H - 6}" text-anchor="middle">${shortDate(w.start)}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
  }

  /* ================= Progress ================= */
  function renderProgress() {
    const p = state.prog; const all = state.sessions; const u = unit();
    const anyBuddy = all.some(s => s.mode === 'buddy');
    if (!anyBuddy) p.person = 'me';
    const who = p.person;
    const modeList = byMode(all, p.mode);
    const F = since(modeList, rangeStart(p.range));
    let html = `
      ${anyBuddy ? `<div class="seg" style="margin-top:0">${PEOPLE.map(x => `<button data-person="${x}" class="${who === x ? 'on' + (x === 'buddy' ? ' bud' : '') : ''}">${x === 'me' ? I.person : I.people}${PLABEL[x]}</button>`).join('')}</div>` : ''}
      <div class="pills">${['all', 'solo', 'buddy'].map(m => `<button class="pill sm${p.mode === m ? ' active' : ''}" data-pmode="${m}">${MODES[m]} sessions</button>`).join('')}</div>
      <div class="pills" style="margin-bottom:12px">${Object.entries(RANGES).map(([k, v]) => `<button class="pill sm${p.range === k ? ' active' : ''}" data-range="${k}">${v}</button>`).join('')}</div>`;
    if (!all.length) { $('#view-progress').innerHTML = html + `<div class="empty"><b>No progress to show yet</b>Log a few workouts and your charts, records and totals will appear here.</div>`; return; }

    const freq = new Map();
    F.forEach(s => { new Set(entries(s, who).map(e => e.ex)).forEach(n => freq.set(n, (freq.get(n) || 0) + 1)); });
    const exList = [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (!exList.find(e => e[0] === p.exercise)) p.exercise = exList.length ? exList[0][0] : null;

    if (p.exercise) {
      const series = F.slice().sort((a, b) => sortKey(a).localeCompare(sortKey(b))).map(s => {
        const es = entries(s, who).filter(e => e.ex === p.exercise); if (!es.length) return null;
        const x = parseYMD(s.date).getTime() + (s.time ? (+s.time.slice(0, 2) * 60 + +s.time.slice(3, 5)) * 60000 : 0);
        return { x, top: Math.max(...es.map(e => num(e.d.weight))), best: Math.max(...es.map(e => dE1(e.d))), vol: es.reduce((a, e) => a + dVol(e.d), 0) };
      }).filter(Boolean);
      const topPts = series.filter(s => s.top > 0).map(s => ({ x: s.x, y: s.top }));
      const e1 = series.filter(s => s.best > 0).map(s => ({ x: s.x, y: s.best }));
      const vol = series.filter(s => s.vol > 0).map(s => ({ x: s.x, y: s.vol }));
      const dTxt = arr => { if (arr.length < 2) return ''; const d = arr[arr.length - 1].y - arr[0].y; return `<span style="color:${d >= 0 ? 'var(--good)' : 'var(--danger)'};font-size:13px;margin-left:6px">${d >= 0 ? '+' : '−'}${fmtW(Math.abs(d))}</span>`; };
      const color = who === 'buddy' ? '#2ec4b6' : '#8a8ff8';
      html += `
        <div class="group ex-pick"><div class="grow">${icoHTML(p.exercise, true)}<span class="gl">${esc(p.exercise)}<small>${plural(freq.get(p.exercise), 'session')} in range · tap to change</small></span><span class="chev"></span></div>
          <select class="native-over" id="ex-sel" aria-label="Exercise">${exList.map(([n, c]) => `<option value="${esc(n)}"${n === p.exercise ? ' selected' : ''}>${esc(n)} (${c})</option>`).join('')}</select></div>
        <div class="card"><div class="card-h"><b>Top weight${who === 'buddy' ? ' · Buddy' : ''}</b><span class="hl" style="color:${color}">${topPts.length ? fmtW(topPts[topPts.length - 1].y) + ' ' + u : '—'}${dTxt(topPts)}</span></div>${lineChart(topPts, color)}</div>
        ${e1.length ? `<div class="card"><div class="card-h"><b>Estimated 1RM</b><span class="hl">${fmtW(e1[e1.length - 1].y)} ${u}${dTxt(e1)}</span></div>${lineChart(e1, '#ff9f0a')}</div>` : ''}
        ${vol.length ? `<div class="card"><div class="card-h"><b>Volume per session</b><span class="hl" style="color:#66bb6a">${fmtNum(vol[vol.length - 1].y)} ${u}</span></div>${lineChart(vol, '#66bb6a')}</div>` : ''}
        ${!e1.length ? '<p class="muted-note" style="margin:-4px 0 12px">Add reps to sets to also see estimated 1RM and volume charts.</p>' : ''}`;
    } else html += `<div class="empty" style="margin-bottom:14px"><b>No exercises in this range</b>Try a longer range or a different filter.</div>`;

    const curW = weekStart(todayStr());
    const startW = rangeStart(p.range) ? weekStart(rangeStart(p.range)) : (modeList.length ? weekStart(modeList[modeList.length - 1].date) : curW);
    const weeks = []; let w = curW;
    while (w >= startW && weeks.length < 52) { weeks.unshift({ start: w, solo: 0, buddy: 0 }); w = addDays(w, -7); }
    while (weeks.length < 4) weeks.unshift({ start: addDays(weeks[0].start, -7), solo: 0, buddy: 0 });
    const wIdx = new Map(weeks.map((x, i) => [x.start, i]));
    F.forEach(s => { const i = wIdx.get(weekStart(s.date)); if (i !== undefined) weeks[i][s.mode]++; });
    html += `<div class="card"><div class="card-h"><b>Sessions per week</b><span>${F.length} in range</span></div>${weeklyChart(weeks)}<div class="legend"><span><i style="background:var(--accent)"></i>Solo</span><span><i style="background:var(--buddy)"></i>Buddy</span></div></div>`;

    const prs = new Map();
    modeList.forEach(s => entries(s, who).forEach(e => {
      const r = prs.get(e.ex) || { name: e.ex, heavy: 0, heavyReps: 0, heavyDate: '', best: 0, bestDate: '' };
      const wt = num(e.d.weight), v = dE1(e.d);
      if (wt > r.heavy || (wt === r.heavy && num(e.d.reps) > r.heavyReps)) { r.heavy = wt; r.heavyReps = num(e.d.reps); r.heavyDate = s.date; }
      if (v > r.best) { r.best = v; r.bestDate = s.date; }
      prs.set(e.ex, r);
    }));
    const prList = [...prs.values()].filter(r => r.heavy > 0).sort((a, b) => b.heavy - a.heavy);
    html += `<div class="card"><div class="card-h"><b>Personal records${who === 'buddy' ? ' · Buddy' : ''}</b><span>All time</span></div>
      ${prList.length ? prList.map(r => `<div class="pr-row">${icoHTML(r.name, true)}<div class="mid"><div class="t">${esc(r.name)}</div><div class="s">${shortDate(r.heavyDate)}${r.best ? ` · e1RM ${fmtW(r.best)} (${shortDate(r.bestDate)})` : ''}</div></div><div class="r"><b>${fmtW(r.heavy)} ${u}</b><small>${r.heavyReps ? '× ' + r.heavyReps : 'heaviest'}</small></div></div>`).join('') : '<div class="muted-note" style="padding-bottom:8px">Records appear once you log weighted sets.</div>'}</div>`;

    const solo = all.filter(s => s.mode === 'solo').length, buddy = all.length - solo;
    const pct = all.length ? Math.round(solo / all.length * 100) : 0;
    html += `<div class="section-title">All-time totals</div><div class="totals">
        <div class="card"><div class="stat-label">Sessions</div><div class="stat-val" style="font-size:26px">${all.length}</div></div>
        <div class="card"><div class="stat-label">${who === 'buddy' ? 'Buddy' : 'My'} volume</div><div class="stat-val" style="font-size:26px">${fmtShort(all.reduce((a, s) => a + sessVol(s, who), 0))}<small style="font-size:14px;color:var(--muted);margin-left:4px">${u}</small></div></div>
        <div class="card wide"><div class="stat-label">Solo vs. Buddy</div><div class="split-bar"><div style="width:${pct}%"></div><div style="width:${all.length ? 100 - pct : 0}%"></div></div>
          <div class="split-lbl"><span>Solo ${solo} (${pct}%)</span><span>Buddy ${buddy} (${all.length ? 100 - pct : 0}%)</span></div></div></div>`;
    $('#view-progress').innerHTML = html;
  }

  /* ================= Settings ================= */
  function renderSettings() {
    const u = unit();
    $('#view-settings').innerHTML = `
      <div class="section-title">Units</div>
      <div class="seg" id="unit-seg"><button data-unit="lb" class="${u === 'lb' ? 'on' : ''}">lb</button><button data-unit="kg" class="${u === 'kg' ? 'on' : ''}">kg</button></div>
      <p class="muted-note" style="margin-top:-8px">Changes labels, bar and plate options. Existing numbers are not converted.</p>
      <div class="section-title">Your data</div>
      <div class="group">
        <button class="grow" data-cmd="export-xlsx"><span class="gi">${I.down}</span><span class="gl">Export as Excel (.xlsx)</span><span class="chev"></span></button>
        <button class="grow" data-cmd="export-csv"><span class="gi">${I.down}</span><span class="gl">Export as CSV</span><span class="chev"></span></button>
        <button class="grow" data-cmd="import"><span class="gi">${I.up}</span><span class="gl">Import .xlsx or .csv<small>Preview before anything is merged</small></span><span class="chev"></span></button>
        <button class="grow" data-cmd="template-xlsx"><span class="gi">${I.file}</span><span class="gl">Download blank template (.xlsx)</span><span class="chev"></span></button>
        <button class="grow" data-cmd="template-csv"><span class="gi">${I.file}</span><span class="gl">Download blank template (.csv)</span><span class="chev"></span></button>
      </div>
      <p class="muted-note">${plural(state.sessions.length, 'session')} stored on this device only. Export regularly as a backup.</p>
      <div class="section-title">Danger zone</div>
      <div class="group"><button class="grow danger" data-cmd="clear"><span class="gi" style="color:var(--danger)">${I.trash}</span><span class="gl">Clear all data</span></button></div>
      <p class="muted-note">Reps are optional. Volume (weight × reps) and estimated 1RM (Epley: weight × (1 + reps ÷ 30)) are only calculated for sets with reps. Bar + plates total = bar + 2 × plates per side.</p>`;
  }
  function renderAll() { renderFeed(); if (state.tab === 'progress') renderProgress(); if (state.tab === 'settings') renderSettings(); }
  function setTab(tab) {
    state.tab = tab;
    $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
    ['feed', 'progress', 'settings'].forEach(v => { $('#view-' + v).hidden = v !== tab; });
    $('#floatbar').hidden = tab !== 'feed';
    $('#page-title').textContent = { feed: 'LiftPal', progress: 'Progress', settings: 'Settings' }[tab];
    if (tab === 'progress') renderProgress();
    if (tab === 'settings') renderSettings();
    window.scrollTo(0, 0);
  }

  /* ================= Sheets ================= */
  const sheetStack = [];
  function openSheet({ html = '', short = false } = {}) {
    const wrap = document.createElement('div'); wrap.className = 'sheet-wrap';
    wrap.innerHTML = `<div class="sheet-backdrop"></div><div class="sheet${short ? ' short' : ''}">${html}</div>`;
    $('#sheets').appendChild(wrap);
    const api = { wrap, el: wrap.querySelector('.sheet'), beforeClose: null, onClose: null, setHTML(h) { this.el.innerHTML = h; }, close(force) { closeSheet(api, force); } };
    sheetStack.push(api);
    wrap.querySelector('.sheet-backdrop').addEventListener('click', () => api.close());
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
    document.body.style.overflow = 'hidden';
    return api;
  }
  function closeSheet(api, force) {
    if (!force && api.beforeClose && api.beforeClose() === false) return;
    const i = sheetStack.indexOf(api); if (i < 0) return;
    sheetStack.splice(i, 1); api.wrap.classList.remove('open');
    setTimeout(() => api.wrap.remove(), 330);
    if (!sheetStack.length) document.body.style.overflow = '';
    if (api.onClose) api.onClose();
  }
  const sheetHead = (left, title, sub, right) => `<div class="sheet-head">${left}<div class="ttl"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>${right}</div>`;
  const closeBtn = () => `<button class="circle" data-act="close" aria-label="Close">${I.x}</button>`;
  const spacer = '<span style="width:50px;flex:0 0 auto"></span>';

  /* ================= Log / edit workout ================= */
  const emptyDD = () => ({ weight: '', reps: '', plates: null });
  const toDD = e => e ? { weight: num(e.weight) ? String(e.weight) : '', reps: e.reps ? String(e.reps) : '', plates: Array.isArray(e.plates) ? e.plates.slice() : null } : emptyDD();
  const toDraftSet = st => ({ me: toDD(st && st.me), buddy: toDD(st && st.buddy), ss: (st && st.ss || []).map(pt => ({ name: pt.name, equip: pt.equip, bar: num(pt.bar), me: toDD(pt.me), buddy: toDD(pt.buddy) })) });
  const newSet = () => ({ me: emptyDD(), buddy: emptyDD(), ss: [] });
  function recalcHolder(holder, isPart) {
    const fix = dd => { if (dd && Array.isArray(dd.plates)) dd.weight = String(plateTotal(holder.bar, dd.plates)); };
    if (isPart) PEOPLE.forEach(p => fix(holder[p]));
    else holder.sets.forEach(st => PEOPLE.forEach(p => fix(st[p])));
  }
  function lastPerformance(name, draft) {
    const key = sortKey(draft); const ln = name.toLowerCase();
    for (const s of state.sessions) {
      if (s.id === draft.id || sortKey(s) > key) continue;
      const ex = s.exercises.find(e => e.name.toLowerCase() === ln);
      if (ex) return { date: s.date, sets: ex.sets, mode: s.mode };
    }
    return null;
  }
  const short = d => has(d) ? `${num(d.weight) ? fmtW(num(d.weight)) : 'BW'}${num(d.reps) ? '×' + num(d.reps) : ''}` : '–';

  function wCell(holder, equip, dd, p, pi, ph) {
    const piA = pi == null ? '' : ` data-pi="${pi}"`;
    if (equip === 'plates') {
      const isP = Array.isArray(dd.plates); const w = num(dd.weight);
      const main = isP ? fmtW(plateTotal(holder.bar, dd.plates)) : (w ? fmtW(w) : '');
      const sub = isP ? (dd.plates.length ? dd.plates.map(fmtW).join('+') + '/side' : 'bar only') : (w ? 'tap: plates' : 'add plates');
      return `<button type="button" class="plate-btn${main ? '' : ' empty'}" data-act="plates" data-p="${p}"${piA} aria-label="Set plates"><b>${main || '+'}</b><small>${sub}</small></button>`;
    }
    return `<input data-f="weight" data-p="${p}"${piA} inputmode="decimal" placeholder="${ph ? esc(ph) : unit()}" value="${esc(dd.weight)}" aria-label="${PLABEL[p]} weight">`;
  }
  const rCell = (dd, p, pi, ph) => `<input data-f="reps" data-p="${p}"${pi == null ? '' : ` data-pi="${pi}"`} inputmode="numeric" pattern="[0-9]*" placeholder="${ph ? esc(ph) : 'reps'}" value="${esc(dd.reps)}" aria-label="${PLABEL[p]} reps (optional)">`;

  function setRowHTML(holder, equip, st, si, pi, buddy, lastSet) {
    const ph = p => { const l = pi == null && lastSet && lastSet[p]; return l ? { w: num(l.weight) ? fmtW(num(l.weight)) : '', r: l.reps ? String(l.reps) : '' } : { w: '', r: '' }; };
    const sn = pi == null ? `<span class="sn">${si + 1}</span>` : '<span class="sn ss">SS</span>';
    const rm = pi == null ? `<button type="button" class="x" data-act="rm-set" aria-label="Remove set">${I.x}</button>` : '<span></span>';
    if (buddy) return `<div class="set-grid bud">${sn}${PEOPLE.map(p => `<div class="pcell ${p}">${wCell(holder, equip, st[p], p, pi, ph(p).w)}${rCell(st[p], p, pi, ph(p).r)}</div>`).join('')}${rm}</div>`;
    const v = dVol(st.me);
    return `<div class="set-grid solo">${sn}${wCell(holder, equip, st.me, 'me', pi, ph('me').w)}${rCell(st.me, 'me', pi, ph('me').r)}<span class="sv">${v ? fmtNum(v) : '–'}</span>${rm}</div>`;
  }
  function footHTML(e, buddy) {
    const u = unit();
    if (buddy) return PEOPLE.map(p => `<span class="${p}">${PLABEL[p]}<b>${exTopP(e, p) ? fmtW(exTopP(e, p)) + ' ' + u : '–'}</b>${exVolP(e, p) ? ` · vol<b>${fmtNum(exVolP(e, p))}</b>` : ''}</span>`).join('');
    const b = exBestP(e, 'me');
    return `<span>Top<b>${exTopP(e, 'me') ? fmtW(exTopP(e, 'me')) + ' ' + u : '–'}</b></span><span>Volume<b>${exVolP(e, 'me') ? fmtNum(exVolP(e, 'me')) + ' ' + u : '–'}</b></span>${b ? `<span>Est. 1RM<b>${fmtW(b)}</b></span>` : ''}`;
  }

  function editorHTML(d, isEdit) {
    const u = unit(); const buddy = d.mode === 'buddy';
    const ex = d.exercises.map((e, ei) => {
      const last = lastPerformance(e.name, d);
      let lastTxt = 'First time logging this exercise';
      if (last) {
        const line = p => last.sets.filter(s => has(s[p])).slice(0, 4).map(s => short(s[p])).join(' · ');
        lastTxt = `Last (${shortDate(last.date)}): <em>${line('me') || '–'}</em>`;
        if (buddy && last.mode === 'buddy') lastTxt += `<br>Buddy: <em>${line('buddy') || '–'}</em>`;
      }
      const head = buddy
        ? `<div class="set-grid bud head"><span></span><span class="c me">Me<small>weight · reps</small></span><span class="c buddy">Buddy<small>weight · reps</small></span><span></span></div>`
        : `<div class="set-grid solo head"><span>Set</span><span class="c">Weight (${u})</span><span class="c">Reps<small>optional</small></span><span style="text-align:right">Vol</span><span></span></div>`;
      const sets = e.sets.map((st, si) => `<div class="set-block" data-si="${si}">
          ${setRowHTML(e, e.equip, st, si, null, buddy, last && last.sets[si])}
          ${(st.ss || []).map((pt, pi) => `<div class="ss-block"><div class="ss-head">${sized(I.link, 14)}Superset <b>${esc(pt.name)}</b>
              <label style="position:relative;color:var(--muted);font-weight:500">${EQUIP[pt.equip].short} ▾<select class="native-over" data-ss-equip data-pi="${pi}" aria-label="Superset equipment">${Object.entries(EQUIP).map(([k, v]) => `<option value="${k}"${k === pt.equip ? ' selected' : ''}>${v.label}</option>`).join('')}</select></label>
              <button type="button" class="x" data-act="rm-ss" data-pi="${pi}" aria-label="Remove superset">${I.x}</button></div>
            ${setRowHTML(pt, pt.equip, pt, si, pi, buddy, null)}</div>`).join('')}
        </div>`).join('');
      return `<div class="ex-card" data-ei="${ei}">
        <div class="ex-head">${icoHTML(e.name, true)}<div class="nm"><b>${esc(e.name)}</b><div class="last">${lastTxt}</div></div>
          <button type="button" class="icon-btn" data-act="rm-ex" aria-label="Remove exercise">${I.trash}</button></div>
        <div class="eq-row">${Object.entries(EQUIP).map(([k, v]) => `<button type="button" class="eq-chip${e.equip === k ? ' on' : ''}" data-act="equip" data-v="${k}">${v.label}${k === 'plates' && e.equip === 'plates' ? ` · ${fmtW(e.bar)} ${u} bar` : ''}</button>`).join('')}</div>
        ${e.sets.length ? head : ''}${sets}
        <div class="ex-actions"><button type="button" class="acc" data-act="add-set">${I.plus}Set</button><button type="button" data-act="copy-set">${I.copy}Copy last</button><button type="button" class="ssb" data-act="superset">${I.link}Superset</button></div>
        <div class="ex-foot">${footHTML(e, buddy)}</div>
      </div>`;
    }).join('');
    const setsCount = d.exercises.reduce((a, e) => a + e.sets.filter(st => PEOPLE.some(p => has(st[p]))).length, 0);
    const totals = buddy
      ? `<div class="me"><small>My volume</small><b id="ed-t-me">${fmtNum(sessVol(d, 'me'))} ${u}</b></div><div class="buddy"><small>Buddy volume</small><b id="ed-t-buddy">${fmtNum(sessVol(d, 'buddy'))} ${u}</b></div>`
      : `<div><small>Session volume</small><b id="ed-t-me">${fmtNum(sessVol(d, 'me'))} ${u}</b></div><div><small>Exercises · Sets</small><b id="ed-count">${d.exercises.length} · ${setsCount}</b></div>`;
    return sheetHead(closeBtn(), isEdit ? 'Edit Workout' : 'New Workout', `${MODES[d.mode]} session`, `<button class="circle primary" data-act="save" aria-label="Save">${I.check}</button>`) + `
      <div class="sheet-body">
        <div class="seg"><button type="button" data-act="mode" data-v="solo" class="${!buddy ? 'on' : ''}">${I.person}Solo</button><button type="button" data-act="mode" data-v="buddy" class="${buddy ? 'on bud' : ''}">${I.people}Buddy</button></div>
        <div class="group">
          <div class="grow"><span class="gi">${I.tag}</span><input class="plain" data-f="name" placeholder="Session name (e.g., Push Day)" value="${esc(d.name)}" maxlength="60" autocomplete="off"></div>
          <div class="grow"><span class="gi">${I.cal}</span><span class="gl">Date</span><label class="date-pill"><input type="date" data-f="date" value="${esc(d.date)}" required></label></div>
          <div class="grow"><span class="gi">${I.clock}</span><span class="gl">Time</span><label class="date-pill"><input type="time" data-f="time" value="${esc(d.time)}"></label></div>
        </div>
        <textarea class="notes" data-f="notes" rows="2" placeholder="Notes">${esc(d.notes)}</textarea>
        <div class="total-bar">${totals}</div>
        ${ex}
        <button type="button" class="add-ex" data-act="add-ex">${sized(I.plus, 20)}Add exercise</button>
        ${isEdit ? `<button type="button" class="btn-wide ghost" data-act="delete" style="color:var(--danger);margin-top:22px">Delete workout</button>` : ''}
      </div>`;
  }

  function openEditor(existing) {
    const isEdit = !!existing;
    const src = existing ? clone(existing) : { id: uid(), date: todayStr(), time: nowTime(), name: '', mode: state.settings.lastMode || 'solo', notes: '', exercises: [], createdAt: Date.now() };
    const d = { ...src, exercises: src.exercises.map(e => ({ name: e.name, equip: e.equip || equipOf(e.name), bar: num(e.bar ?? defaultBar()), sets: e.sets.map(toDraftSet) })) };
    const snapshot = JSON.stringify(d);
    const api = openSheet();
    const render = focusSel => {
      const body = api.el.querySelector('.sheet-body'); const st = body ? body.scrollTop : 0;
      api.setHTML(editorHTML(d, isEdit));
      api.el.querySelector('.sheet-body').scrollTop = st;
      if (focusSel) { const el = api.el.querySelector(focusSel); if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
    };
    render();
    api.beforeClose = () => (JSON.stringify(d) === snapshot || confirm('Discard changes to this workout?')) ? undefined : false;
    const holderFor = (ei, si, pi) => pi == null ? d.exercises[ei] : d.exercises[ei].sets[si].ss[pi];
    const entryFor = (ei, si, pi, p) => pi == null ? d.exercises[ei].sets[si][p] : d.exercises[ei].sets[si].ss[pi][p];
    const updateNumbers = ei => {
      const u = unit(); const buddy = d.mode === 'buddy';
      const card = api.el.querySelector(`.ex-card[data-ei="${ei}"]`); const e = d.exercises[ei];
      if (card && e) { $('.ex-foot', card).innerHTML = footHTML(e, buddy); }
      const tm = $('#ed-t-me', api.el); if (tm) tm.textContent = `${fmtNum(sessVol(d, 'me'))} ${u}`;
      const tb = $('#ed-t-buddy', api.el); if (tb) tb.textContent = `${fmtNum(sessVol(d, 'buddy'))} ${u}`;
      const tc = $('#ed-count', api.el); if (tc) tc.textContent = `${d.exercises.length} · ${d.exercises.reduce((a, x) => a + x.sets.filter(st => PEOPLE.some(p => has(st[p]))).length, 0)}`;
    };
    const loc = el => { const card = el.closest('[data-ei]'); const blk = el.closest('[data-si]'); return { ei: card ? +card.dataset.ei : -1, si: blk ? +blk.dataset.si : -1, pi: el.dataset.pi != null ? +el.dataset.pi : null }; };

    api.el.addEventListener('input', ev => {
      const t = ev.target; const f = t.dataset.f; if (!f) return;
      if ((f === 'reps' || f === 'weight') && t.dataset.p) {
        const { ei, si, pi } = loc(t);
        let v = t.value.replace(',', '.');
        v = f === 'reps' ? v.replace(/[^0-9]/g, '').slice(0, 3) : v.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 7);
        if (v !== t.value) t.value = v;
        const dd = entryFor(ei, si, pi, t.dataset.p); dd[f] = v;
        if (f === 'weight') dd.plates = null;
        const row = t.closest('.set-grid'); const sv = row && $('.sv', row); if (sv) sv.textContent = dVol(dd) ? fmtNum(dVol(dd)) : '–';
        updateNumbers(ei);
      } else d[f] = t.value;
    });
    api.el.addEventListener('change', async ev => {
      const t = ev.target;
      if (t.hasAttribute('data-ss-equip')) {
        const { ei, si, pi } = loc(t); const pt = d.exercises[ei].sets[si].ss[pi]; pt.equip = t.value;
        state.equipPrefs[pt.name.toLowerCase()] = t.value; DB.set('equipPrefs', state.equipPrefs); render();
      }
    });
    api.el.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-act]'); if (!b) return;
      const act = b.dataset.act; const { ei, si, pi } = loc(b);
      const e = d.exercises[ei];
      if (act === 'close') api.close();
      else if (act === 'mode') { d.mode = b.dataset.v; render(); }
      else if (act === 'add-ex') openPicker(name => { d.exercises.push({ name, equip: equipOf(name), bar: defaultBar(), sets: [newSet()] }); render(`.ex-card[data-ei="${d.exercises.length - 1}"] .set-block [data-p="me"]`); });
      else if (act === 'rm-ex') {
        if (e.sets.some(st => PEOPLE.some(p => has(st[p]))) && !confirm(`Remove ${e.name} from this workout?`)) return;
        d.exercises.splice(ei, 1); render();
      }
      else if (act === 'equip') {
        e.equip = b.dataset.v; if (!e.bar && e.bar !== 0) e.bar = defaultBar();
        state.equipPrefs[e.name.toLowerCase()] = e.equip; DB.set('equipPrefs', state.equipPrefs); render();
      }
      else if (act === 'add-set') { e.sets.push(newSet()); render(`.ex-card[data-ei="${ei}"] .set-block[data-si="${e.sets.length - 1}"] [data-p="me"]`); }
      else if (act === 'copy-set') { const lst = e.sets[e.sets.length - 1]; e.sets.push(lst ? clone(lst) : newSet()); render(); }
      else if (act === 'rm-set') { e.sets.splice(si, 1); render(); }
      else if (act === 'superset') {
        if (!e.sets.length) e.sets.push(newSet());
        const lst = e.sets[e.sets.length - 1];
        if (lst.ss && lst.ss.length) { toast('The last set is already a superset'); return; }
        openPicker(name => { lst.ss = [{ name, equip: equipOf(name), bar: defaultBar(), me: emptyDD(), buddy: emptyDD() }]; render(`.ex-card[data-ei="${ei}"] .set-block[data-si="${e.sets.length - 1}"] .ss-block [data-p="me"]`); }, 'Superset with…');
      }
      else if (act === 'rm-ss') { e.sets[si].ss.splice(pi, 1); render(); }
      else if (act === 'plates') {
        const p = b.dataset.p; const holder = holderFor(ei, si, pi); const dd = entryFor(ei, si, pi, p);
        let prev = null;
        if (si > 0) { const ps = pi == null ? e.sets[si - 1][p] : (e.sets[si - 1].ss || [])[pi] && e.sets[si - 1].ss[pi][p]; if (ps && Array.isArray(ps.plates)) prev = ps.plates; }
        const other = p === 'me' ? 'buddy' : 'me'; const od = entryFor(ei, si, pi, other);
        if (!prev && d.mode === 'buddy' && od && Array.isArray(od.plates)) prev = od.plates;
        openPlateSheet({
          title: pi == null ? e.name : holder.name, sub: `${PLABEL[p]} · Set ${si + 1}${pi == null ? '' : ' (superset)'}`,
          bar: holder.bar, plates: Array.isArray(dd.plates) ? dd.plates : [], prev,
          onApply: (bar, plates) => { holder.bar = bar; dd.plates = plates; recalcHolder(holder, pi != null); render(); }
        });
      }
      else if (act === 'delete') {
        if (!confirm('Delete this workout? This cannot be undone.')) return;
        await DB.del(d.id); api.close(true); await refresh(); toast('Workout deleted');
      }
      else if (act === 'save') {
        if (!d.date) { toast('Pick a date for this workout'); return; }
        const ppl = d.mode === 'buddy' ? PEOPLE : ['me'];
        const conv = (dd, equip, bar) => { if (!has(dd)) return undefined; const plates = equip === 'plates' && Array.isArray(dd.plates) ? dd.plates.map(num) : undefined; return normEntry({ weight: plates ? plateTotal(bar, plates) : num(dd.weight), reps: dd.reps, plates }); };
        const exercises = d.exercises.map(x => ({
          name: x.name, equip: x.equip, bar: num(x.bar),
          sets: x.sets.map(st => {
            const o = {}; ppl.forEach(p => { const c = conv(st[p], x.equip, x.bar); if (c) o[p] = c; });
            const ss = (st.ss || []).map(pt => { const q = { name: pt.name, equip: pt.equip, bar: num(pt.bar) }; let any = false; ppl.forEach(p => { const c = conv(pt[p], pt.equip, pt.bar); if (c) { q[p] = c; any = true; } }); return any ? q : null; }).filter(Boolean);
            if (ss.length) o.ss = ss;
            return (ppl.some(p => o[p]) || ss.length) ? o : null;
          }).filter(Boolean)
        })).filter(x => x.sets.length);
        if (!exercises.length) { toast('Add at least one set with a weight'); return; }
        const session = { id: d.id, date: d.date, time: d.time || '', name: (d.name || '').trim() || autoName(exercises), mode: d.mode === 'buddy' ? 'buddy' : 'solo', notes: (d.notes || '').trim(), exercises, createdAt: d.createdAt || Date.now(), updatedAt: Date.now() };
        try {
          await DB.put(session);
          if (state.settings.lastMode !== session.mode) { state.settings.lastMode = session.mode; saveSettings(); }
          if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
          api.close(true); await refresh(); toast(isEdit ? 'Workout updated' : 'Workout saved');
        } catch (err) { toast('Could not save: ' + (err && err.message || err)); }
      }
    });
  }

  /* ================= Plate calculator ================= */
  function openPlateSheet({ title, sub, bar, plates, prev, onApply }) {
    const u = unit(); let b = num(bar); let pl = (plates || []).map(num).sort((x, y) => y - x);
    const maxP = Math.max(...PLATES[u]);
    const api = openSheet({ short: true });
    const render = () => {
      const tot = plateTotal(b, pl); const side = pl.reduce((a, x) => a + x, 0);
      const plateEl = v => `<span class="plate" style="height:${Math.round(26 + v / maxP * 58)}px;background:${plateColor(v)}"></span>`;
      const custom = !BARS[u].includes(b);
      api.setHTML(sheetHead(closeBtn(), 'Plate calculator', esc(`${title} · ${sub}`), `<button class="circle primary" data-act="apply" aria-label="Apply">${I.check}</button>`) + `
        <div class="sheet-body">
          <div class="plate-total"><b>${fmtW(tot)}</b><span>${u}</span><small>${b ? fmtW(b) + ' bar' : 'No bar'}${pl.length ? ` + 2 × ${fmtW(side)} per side` : ''}</small></div>
          <div class="bb"><span class="sleeve"></span><div class="side l">${pl.map(plateEl).join('')}</div><span class="collar"></span><span class="shaft"></span><span class="collar"></span><div class="side r">${pl.map(plateEl).join('')}</div><span class="sleeve"></span></div>
          <div class="section-title">Plates per side <span>tap a plate to remove</span></div>
          <div class="side-chips">${pl.length ? pl.map((v, i) => `<button type="button" class="pchip" data-rm="${i}" style="--pc:${plateColor(v)}"><i></i>${fmtW(v)}${I.x}</button>`).join('') : '<span class="muted-note">No plates yet. Tap below to add one to each side.</span>'}</div>
          <div class="plate-keys">${PLATES[u].map(v => `<button type="button" data-add="${v}" style="--pc:${plateColor(v)}">${fmtW(v)}<small>${u}</small></button>`).join('')}</div>
          <div class="ex-actions"><button type="button" data-act="clear">Clear plates</button>${prev && prev.length ? `<button type="button" class="acc" data-act="prev">Same as before (${prev.map(fmtW).join('+')})</button>` : ''}</div>
          <div class="section-title">Bar weight <span>applies to every set of this exercise</span></div>
          <div class="pills wrap">${BARS[u].map(v => `<button type="button" class="pill sm${b === v ? ' active' : ''}" data-bar="${v}">${v ? fmtW(v) + ' ' + u : 'No bar'}</button>`).join('')}<button type="button" class="pill sm${custom ? ' active' : ''}" data-bar="custom">${custom ? 'Custom · ' + fmtW(b) + ' ' + u : 'Custom…'}</button></div>
          <button type="button" class="btn-wide" data-act="apply" style="margin-top:16px">Use ${fmtW(tot)} ${u}</button>
        </div>`);
    };
    render();
    api.el.addEventListener('click', ev => {
      const t = ev.target.closest('[data-act],[data-add],[data-rm],[data-bar]'); if (!t) return;
      if (t.dataset.act === 'close') return api.close();
      if (t.dataset.act === 'apply') { api.close(true); onApply(b, pl.slice()); return; }
      if (t.dataset.act === 'clear') pl = [];
      if (t.dataset.act === 'prev') pl = prev.slice().sort((x, y) => y - x);
      if (t.dataset.add) { pl.push(num(t.dataset.add)); pl.sort((x, y) => y - x); }
      if (t.dataset.rm) pl.splice(+t.dataset.rm, 1);
      if (t.dataset.bar) {
        if (t.dataset.bar === 'custom') { const v = prompt(`Bar weight (${u})`, String(b)); if (v === null) return; const n = num(v); if (n < 0 || n > 200) { toast('Enter a bar weight between 0 and 200'); return; } b = n; }
        else b = num(t.dataset.bar);
      }
      render();
    });
  }

  /* ================= Exercise picker ================= */
  function openPicker(onPick, title = 'Add Exercise') {
    const api = openSheet();
    let q = '', creating = false;
    const recent = []; state.sessions.forEach(s => s.exercises.forEach(e => { if (!recent.includes(e.name) && recent.length < 8) recent.push(e.name); }));
    const catalog = () => {
      const map = new Map();
      Object.entries(LIB).forEach(([c, l]) => l.forEach(n => map.set(n.toLowerCase(), { name: n, cat: c })));
      state.customExercises.forEach(e => map.set(e.name.toLowerCase(), e));
      state.sessions.forEach(s => s.exercises.forEach(e => { if (!map.has(e.name.toLowerCase())) map.set(e.name.toLowerCase(), { name: e.name, cat: 'Other' }); }));
      return [...map.values()];
    };
    const row = n => `<button type="button" class="grow" data-pick="${esc(n)}">${icoHTML(n, true)}<span class="gl">${esc(n)}</span><span class="gv" style="font-size:13.5px">${esc(EQUIP[equipOf(n)].short)}</span></button>`;
    const listHTML = () => {
      const all = catalog(); const ql = q.trim().toLowerCase(); let h = '';
      if (ql) {
        const hits = all.filter(e => e.name.toLowerCase().includes(ql)).sort((a, b) => a.name.toLowerCase().indexOf(ql) - b.name.toLowerCase().indexOf(ql) || a.name.localeCompare(b.name));
        if (!all.some(e => e.name.toLowerCase() === ql)) h += `<div class="group"><button type="button" class="grow action" data-act="create"><span class="gi">${I.plus}</span><span class="gl">Create “${esc(q.trim())}”</span></button>
            ${creating ? `<div class="muted-note" style="padding:2px 18px 8px">Choose a muscle group:</div><div class="cat-chips">${Object.keys(CATS).map(c => `<button type="button" class="cat-chip" data-cat="${esc(c)}"><i style="background:${CATS[c].color}"></i>${esc(c)}</button>`).join('')}</div>` : ''}</div>`;
        if (hits.length) h += `<div class="group">${hits.map(e => row(e.name)).join('')}</div>`;
      } else {
        if (recent.length) h += `<div class="section-title" style="margin-top:6px">Recent</div><div class="group">${recent.map(row).join('')}</div>`;
        const byCat = {}; all.forEach(e => (byCat[e.cat] = byCat[e.cat] || []).push(e.name));
        Object.keys(CATS).forEach(c => { if (byCat[c]) h += `<div class="section-title">${esc(c)}</div><div class="group">${byCat[c].sort((a, b) => a.localeCompare(b)).map(row).join('')}</div>`; });
      }
      return h;
    };
    api.setHTML(sheetHead(closeBtn(), title, 'Search or create your own', spacer) + `<div class="sheet-body"><label class="picker-search">${I.search}<input id="pick-q" type="search" placeholder="Search exercises" autocomplete="off" enterkeyhint="done"></label><div id="pick-list">${listHTML()}</div></div>`);
    const list = $('#pick-list', api.el);
    $('#pick-q', api.el).addEventListener('input', e => { q = e.target.value; creating = false; list.innerHTML = listHTML(); });
    setTimeout(() => { const i = $('#pick-q', api.el); if (i) i.focus({ preventScroll: true }); }, 350);
    api.el.addEventListener('click', async ev => {
      const t = ev.target.closest('[data-act],[data-pick],[data-cat]'); if (!t) return;
      if (t.dataset.act === 'close') api.close();
      else if (t.dataset.act === 'create') { creating = !creating; list.innerHTML = listHTML(); }
      else if (t.dataset.pick !== undefined) { api.close(true); onPick(t.dataset.pick); }
      else if (t.dataset.cat) {
        const name = q.trim().replace(/\s+/g, ' ').slice(0, 50); if (!name) return;
        state.customExercises.push({ name, cat: t.dataset.cat }); await DB.set('customExercises', state.customExercises);
        api.close(true); onPick(name);
      }
    });
  }

  /* ================= Session detail ================= */
  function dCell(d, equip, bar, tag = '') {
    if (!has(d)) return '<div class="dcell none">—</div>';
    const r = num(d.reps); const w = num(d.weight);
    return `<div class="dcell"><div class="w">${w > 0 ? fmtW(w) + ` <em>${unit()}</em>` : 'BW'}${r ? ` <em>× ${r}</em>` : ''}${tag}</div>${equip === 'plates' && Array.isArray(d.plates) ? `<small>${esc(platesText(d, bar))}</small>` : ''}</div>`;
  }
  function openDetail(id) {
    const s = state.sessions.find(x => x.id === id); if (!s) return;
    const u = unit(); const buddy = s.mode === 'buddy';
    const exHTML = s.exercises.map(e => {
      const best = exBestP(e, 'me');
      const row = (holder, equip, st, i, isSS) => {
        const sn = isSS ? '<span class="sn ss">SS</span>' : `<span class="sn">${i + 1}</span>`;
        if (buddy) return `<div class="dgrid bud">${sn}${dCell(st.me, equip, holder.bar)}${dCell(st.buddy, equip, holder.bar)}</div>`;
        const v = dVol(st.me), e1 = dE1(st.me);
        return `<div class="dgrid solo">${sn}${dCell(st.me, equip, holder.bar, !isSS && best > 0 && e1 === best ? '<span class="best-tag">Best</span>' : '')}<span class="v">${v ? fmtNum(v) + ' ' + u : ''}</span><span class="r">${e1 ? '1RM ' + fmtW(e1) : ''}</span></div>`;
      };
      return `<div class="ex-card">
        <div class="ex-head">${icoHTML(e.name, true)}<div class="nm"><b>${esc(e.name)}</b><div class="last">${EQUIP[e.equip].label}${e.equip === 'plates' ? ` · ${fmtW(e.bar)} ${u} bar` : ''} · ${plural(e.sets.length, 'set')}</div></div></div>
        ${buddy ? '<div class="dgrid bud head"><span></span><span class="me">Me</span><span class="buddy">Buddy</span></div>' : ''}
        ${e.sets.map((st, i) => row(e, e.equip, st, i, false) + (st.ss || []).map(pt => `<div class="dss"><div class="dss-t">Superset · <b>${esc(pt.name)}</b></div>${row(pt, pt.equip, pt, i, true)}</div>`).join('')).join('')}
        <div class="ex-foot">${footHTML(e, buddy)}</div></div>`;
    }).join('');
    const totals = buddy
      ? `<div class="me"><small>My volume</small><b>${fmtNum(sessVol(s, 'me'))} ${u}</b></div><div class="buddy"><small>Buddy volume</small><b>${fmtNum(sessVol(s, 'buddy'))} ${u}</b></div>`
      : `<div><small>Total volume</small><b>${fmtNum(sessVol(s, 'me'))} ${u}</b></div><div><small>Top set</small><b style="font-size:16px">${esc(topLift(s, 'me')) || '–'}</b></div>`;
    const api = openSheet({
      html: sheetHead(closeBtn(), esc(s.name), longDate(s.date), `<button class="circle text" data-act="edit">Edit</button>`) + `
      <div class="sheet-body">
        <div class="detail-meta"><span class="chip ${buddy ? 'buddy' : ''}">${modeIcon(s.mode)}${MODES[s.mode]}</span>${s.time ? `<span class="chip">${I.clock}${fmtTime(s.time)}</span>` : ''}<span class="chip">${I.dumbbell}${plural(s.exercises.length, 'exercise')} · ${plural(sessSets(s), 'set')}</span></div>
        <div class="total-bar">${totals}</div>
        ${s.notes ? `<div class="notes-box">${esc(s.notes)}</div>` : ''}
        ${exHTML}
        <button type="button" class="btn-wide ghost" data-act="delete" style="color:var(--danger);margin-top:8px">Delete workout</button>
      </div>`
    });
    api.el.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'close') api.close();
      else if (b.dataset.act === 'edit') { api.close(true); setTimeout(() => openEditor(s), 120); }
      else if (b.dataset.act === 'delete') { if (!confirm('Delete this workout? This cannot be undone.')) return; await DB.del(s.id); api.close(true); await refresh(); toast('Workout deleted'); }
    });
  }

  /* ================= Filter & menu sheets ================= */
  function openFilterSheet() {
    const api = openSheet({ short: true });
    const ck = `<span class="check">${sized(I.check, 20)}</span>`;
    const render = () => {
      const f = state.feed;
      api.setHTML(sheetHead(closeBtn(), 'Filters', '', `<button class="circle text" data-act="reset">Reset</button>`) + `
        <div class="sheet-body">
          <div class="section-title" style="margin-top:4px">Period</div>
          <div class="group">${Object.entries(PERIODS).map(([k, v]) => `<button type="button" class="grow" data-period="${k}"><span class="gi">${I.cal}</span><span class="gl">${v}</span>${f.period === k ? ck : ''}</button>`).join('')}</div>
          <div class="section-title">Workout type</div>
          <div class="group">${Object.entries(MODES).map(([k, v]) => `<button type="button" class="grow" data-mode="${k}"><span class="gi">${k === 'all' ? I.list : k === 'solo' ? I.person : I.people}</span><span class="gl">${v}</span>${f.mode === k ? ck : ''}</button>`).join('')}</div>
        </div>`);
    };
    render();
    api.el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-act],[data-period],[data-mode]'); if (!b) return;
      if (b.dataset.act === 'close') return api.close();
      if (b.dataset.act === 'reset') { state.feed.period = 'month'; state.feed.mode = 'all'; }
      if (b.dataset.period) state.feed.period = b.dataset.period;
      if (b.dataset.mode) state.feed.mode = b.dataset.mode;
      renderFeed(); render();
    });
  }
  function openMenu() {
    const api = openSheet({ short: true, html: sheetHead(closeBtn(), 'Data', 'Download or upload your workouts', spacer) + `
      <div class="sheet-body"><div class="group">
        <button type="button" class="grow" data-cmd="export-xlsx"><span class="gi">${I.down}</span><span class="gl">Export as Excel (.xlsx)</span></button>
        <button type="button" class="grow" data-cmd="export-csv"><span class="gi">${I.down}</span><span class="gl">Export as CSV</span></button>
        <button type="button" class="grow" data-cmd="import"><span class="gi">${I.up}</span><span class="gl">Import .xlsx or .csv</span></button>
        <button type="button" class="grow" data-cmd="template-xlsx"><span class="gi">${I.file}</span><span class="gl">Download blank template</span></button>
      </div></div>` });
    api.el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-act],[data-cmd]'); if (!b) return;
      if (b.dataset.act === 'close') return api.close();
      api.close(true); runCommand(b.dataset.cmd);
    });
  }

  /* ================= Export / import ================= */
  const headers = () => ['SessionID', 'Date', 'Time', 'SessionName', 'Mode', 'Exercise', 'Equipment', 'SetNumber', 'Person', `Weight (${unit()})`, 'Reps', 'BarWeight', 'PlatesPerSide', 'SupersetOf', 'SetVolume', 'Est1RM', 'SessionNotes'];
  const COL_WIDTHS = [18, 12, 8, 20, 8, 24, 16, 10, 8, 11, 7, 10, 14, 20, 10, 9, 36];
  function exportRows() {
    const rows = [headers()];
    const r1 = v => Math.round(v * 10) / 10;
    state.sessions.slice().sort((a, b) => sortKey(a).localeCompare(sortKey(b))).forEach(s => s.exercises.forEach(e => e.sets.forEach((st, i) => {
      const line = (name, equip, bar, p, d, ssOf) => rows.push([s.id, s.date, s.time || '', s.name, s.mode === 'buddy' ? 'Buddy' : 'Solo', name, EQUIP[equip].label, i + 1, PLABEL[p],
        num(d.weight), d.reps ? num(d.reps) : '', equip === 'plates' ? num(bar) : '', equip === 'plates' && Array.isArray(d.plates) ? d.plates.join('+') : '', ssOf || '', dVol(d) ? r1(dVol(d)) : '', dE1(d) ? r1(dE1(d)) : '', s.notes || '']);
      peopleOf(s).forEach(p => {
        if (has(st[p])) line(e.name, e.equip, e.bar, p, st[p], '');
        (st.ss || []).forEach(pt => { if (has(pt[p])) line(pt.name, pt.equip, pt.bar, p, pt[p], e.name); });
      });
    })));
    return rows;
  }
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  async function saveFile(blob, filename) {
    try {
      const file = new File([blob], filename, { type: blob.type });
      if (isIOS() && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: filename }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  const csvBlob = rows => new Blob(['\uFEFF' + XlsxLite.toCSV(rows)], { type: 'text/csv;charset=utf-8' });
  const xlsxBlob = rows => XlsxLite.writeXLSX(rows, { sheetName: 'Workouts', widths: COL_WIDTHS });
  async function runCommand(cmd) {
    const stamp = todayStr();
    try {
      if (cmd === 'export-xlsx' || cmd === 'export-csv') {
        if (!state.sessions.length) { toast('No workouts to export yet'); return; }
        const rows = exportRows();
        if (cmd === 'export-xlsx') await saveFile(xlsxBlob(rows), `liftpal-workouts-${stamp}.xlsx`);
        else await saveFile(csvBlob(rows), `liftpal-workouts-${stamp}.csv`);
      } else if (cmd === 'template-xlsx') await saveFile(xlsxBlob([headers()]), 'liftpal-template.xlsx');
      else if (cmd === 'template-csv') await saveFile(csvBlob([headers()]), 'liftpal-template.csv');
      else if (cmd === 'import') { const fi = $('#file-input'); fi.value = ''; fi.click(); }
      else if (cmd === 'clear') {
        if (!state.sessions.length) { toast('Nothing to clear'); return; }
        if (!confirm(`Delete all ${state.sessions.length} workouts from this device? Export a backup first if you want to keep them.`)) return;
        if (!confirm('Are you sure? This cannot be undone.')) return;
        await DB.clear(); await refresh(); toast('All workout data cleared');
      }
    } catch (err) { toast('Something went wrong: ' + (err && err.message || err)); }
  }

  const normKey = h => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');
  function normDate(v) {
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'number') { if (v > 20000 && v < 80000) { const d = new Date(Math.round((Math.floor(v) - 25569) * DAY)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; } return ''; }
    const s = String(v).trim(); let m;
    const valid = (y, mo, d) => { const dt = new Date(y, mo - 1, d); return dt.getMonth() === mo - 1 && dt.getDate() === d ? ymd(dt) : ''; };
    if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s))) return valid(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(s))) return valid(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[1], +m[2]);
    if (/^\d{5}(\.\d+)?$/.test(s)) return normDate(Number(s));
    const t = Date.parse(s); return isNaN(t) ? '' : ymd(new Date(t));
  }
  function normTime(v) {
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'number') { const mins = Math.round((v - Math.floor(v)) * 1440) % 1440; return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`; }
    const s = String(v).trim(); const m = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?\.?\s*m?\.?$/i.exec(s);
    if (!m) return /^0?\.\d+$/.test(s) ? normTime(Number(s)) : '';
    let h = +m[1]; const mi = +m[2];
    if (m[3]) { const pm = m[3].toLowerCase() === 'p'; if (h === 12) h = pm ? 12 : 0; else if (pm) h += 12; }
    return h < 24 && mi < 60 ? `${pad(h)}:${pad(mi)}` : '';
  }
  const parsePlates = v => { const s = String(v ?? '').trim(); if (!s) return undefined; const a = s.split(/[+,;\s]+/).map(num).filter(x => x > 0); return a.length ? a : undefined; };

  function rowsToSessions(rows) {
    if (!rows.length) throw new Error('The file is empty.');
    const hdr = rows[0].map(normKey);
    const find = (...keys) => hdr.findIndex(h => keys.some(k => typeof k === 'string' ? h === k : k.test(h)));
    const c = {
      id: find('sessionid', 'id'), date: find('date'), time: find('time'), name: find('sessionname', 'session', 'name', 'workout'),
      mode: find('mode', 'type'), ex: find('exercise', 'exercisename'), equip: find('equipment', 'equip'), setn: find('setnumber', 'set', 'setno'),
      person: find('person', 'who', 'lifter'), weight: find(/^weight/), reps: find('reps', 'rep', 'repetitions'),
      bar: find('barweight', 'bar'), plates: find('platesperside', 'plates'), ssof: find('supersetof', 'superset'), notes: find('sessionnotes', 'notes', 'note')
    };
    const missing = [['Date', c.date], ['Exercise', c.ex]].filter(x => x[1] < 0).map(x => x[0]);
    if (c.weight < 0 && c.reps < 0) missing.push('Weight');
    if (missing.length) throw new Error(`Missing column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Use the LiftPal template headers.`);
    const get = (r, i) => i < 0 ? '' : (r[i] ?? '');
    const map = new Map(); let skipped = 0; const autoSet = new Map();
    rows.slice(1).forEach(r => {
      const exName = String(get(r, c.ex)).trim().replace(/\s+/g, ' ');
      const date = normDate(get(r, c.date));
      const plates = parsePlates(get(r, c.plates)); const barV = String(get(r, c.bar)).trim();
      let weight = num(get(r, c.weight)); const reps = num(get(r, c.reps));
      if (!weight && plates) weight = plateTotal(barV === '' ? defaultBar() : num(barV), plates);
      if (!exName || !date || (weight <= 0 && reps <= 0)) { skipped++; return; }
      const time = normTime(get(r, c.time)); const name = String(get(r, c.name)).trim();
      const person = /buddy/i.test(String(get(r, c.person))) ? 'buddy' : 'me';
      const sid = String(get(r, c.id)).trim() || `IMP-${date}-${time.replace(':', '')}-${name.replace(/[^A-Za-z0-9]/g, '').slice(0, 20) || 'W'}`;
      const modeCell = String(get(r, c.mode));
      if (!map.has(sid)) map.set(sid, { id: sid, date, time, name, mode: /buddy/i.test(modeCell) ? 'buddy' : 'solo', notes: '', exercises: [], _ex: new Map() });
      const s = map.get(sid);
      if (person === 'buddy') s.mode = 'buddy';
      const note = String(get(r, c.notes)).trim(); if (note && !s.notes) s.notes = note;
      const ssOf = String(get(r, c.ssof)).trim().replace(/\s+/g, ' ');
      const mainName = ssOf || exName; const key = mainName.toLowerCase();
      if (!s._ex.has(key)) { const e = { name: mainName, equip: ssOf ? equipOf(mainName) : (parseEquip(get(r, c.equip)) || equipOf(mainName)), bar: defaultBar(), _sets: new Map() }; s._ex.set(key, e); s.exercises.push(e); }
      const e = s._ex.get(key);
      if (!ssOf) { const pe = parseEquip(get(r, c.equip)); if (pe) e.equip = pe; if (barV !== '') e.bar = num(barV); }
      let setn = Math.round(num(get(r, c.setn)));
      if (setn <= 0) { const k = `${sid}|${key}|${person}|${ssOf ? 'ss' : 'm'}`; setn = (autoSet.get(k) || 0) + 1; autoSet.set(k, setn); }
      if (!e._sets.has(setn)) e._sets.set(setn, {});
      const st = e._sets.get(setn);
      const entry = normEntry({ weight, reps, plates });
      if (!ssOf) st[person] = entry;
      else {
        st.ss = st.ss || [];
        let pt = st.ss.find(x => x.name.toLowerCase() === exName.toLowerCase());
        if (!pt) { pt = { name: exName, equip: parseEquip(get(r, c.equip)) || equipOf(exName), bar: barV === '' ? defaultBar() : num(barV) }; st.ss.push(pt); }
        pt[person] = entry;
      }
    });
    const sessions = [...map.values()].map(s => {
      s.exercises.forEach(e => { e.sets = [...e._sets.entries()].sort((a, b) => a[0] - b[0]).map(x => x[1]); delete e._sets; });
      delete s._ex; if (!s.name) s.name = autoName(s.exercises);
      s.createdAt = Date.now(); s.updatedAt = Date.now();
      return normSession(s);
    });
    return { sessions, skipped };
  }
  const cd = d => has(d) ? [num(d.weight), num(d.reps), (d.plates || []).join('+')] : null;
  const canon = s => JSON.stringify([s.date, s.time || '', s.name, s.mode, s.notes || '', s.exercises.map(e => [e.name, e.equip, e.equip === 'plates' ? num(e.bar) : 0,
    e.sets.map(st => [cd(st.me), s.mode === 'buddy' ? cd(st.buddy) : null, (st.ss || []).map(pt => [pt.name, pt.equip, pt.equip === 'plates' ? num(pt.bar) : 0, cd(pt.me), s.mode === 'buddy' ? cd(pt.buddy) : null])])])]);

  async function handleImportFile(file) {
    try {
      let rows;
      if (/\.csv$/i.test(file.name) || /csv/.test(file.type)) rows = XlsxLite.parseCSV(await file.text());
      else if (/\.xlsx$/i.test(file.name) || /spreadsheetml/.test(file.type)) rows = await XlsxLite.readXLSX(await file.arrayBuffer());
      else throw new Error('Please choose a .xlsx or .csv file.');
      const { sessions, skipped } = rowsToSessions(rows);
      const existing = new Map(state.sessions.map(s => [s.id, s]));
      const news = [], upds = [], dups = [];
      sessions.forEach(s => { const ex = existing.get(s.id); if (!ex) news.push(s); else if (canon(ex) === canon(s)) dups.push(s); else { s.createdAt = ex.createdAt || s.createdAt; upds.push(s); } });
      openImportPreview(file.name, news, upds, dups, skipped);
    } catch (err) { toast(err && err.message || 'Could not read that file'); }
  }
  function openImportPreview(fname, news, upds, dups, skipped) {
    let overwrite = false;
    const item = (s, tag, cls) => `<div class="grow full"><span class="gl">${esc(s.name)}<small>${shortDate(s.date)} ${s.date.slice(0, 4)} · ${plural(s.exercises.length, 'exercise')} · ${plural(sessSets(s), 'set')} · ${MODES[s.mode]}</small></span><span class="tag ${cls}">${tag}</span></div>`;
    const list = (arr, tag, cls) => arr.slice(0, 60).map(s => item(s, tag, cls)).join('') + (arr.length > 60 ? `<div class="grow full"><span class="gl" style="color:var(--muted)">…and ${arr.length - 60} more</span></div>` : '');
    const api = openSheet();
    const count = () => news.length + (overwrite ? upds.length : 0);
    const render = () => api.setHTML(sheetHead(closeBtn(), 'Import Preview', esc(fname), spacer) + `
      <div class="sheet-body">
        <div class="imp-stats"><div><b style="color:var(--good)">${news.length}</b><small>New</small></div><div><b style="color:#ff9f0a">${upds.length}</b><small>Updated</small></div><div><b>${dups.length}</b><small>Duplicates</small></div></div>
        ${skipped ? `<p class="muted-note" style="margin:-4px 0 12px">${plural(skipped, 'row')} skipped (missing date, exercise or weight).</p>` : ''}
        ${upds.length ? `<label class="toggle-row"><span style="flex:1">Overwrite ${plural(upds.length, 'existing session')} with the imported version<small style="display:block;color:var(--muted);font-size:13px;margin-top:3px">Off = keep what's on this device</small></span><span class="switch"><input type="checkbox" id="ow" ${overwrite ? 'checked' : ''}><span></span></span></label>` : ''}
        ${news.length || upds.length || dups.length ? `<div class="group">${list(news, 'New', 'new')}${list(upds, 'Updated', 'upd')}${list(dups, 'Duplicate', 'dup')}</div>` : '<div class="empty" style="margin:0 0 14px"><b>No workouts found</b>Check that the file uses the template columns.</div>'}
        <button type="button" class="btn-wide" data-act="go" ${count() ? '' : 'disabled'}>${count() ? `Import ${plural(count(), 'session')}` : 'Nothing new to import'}</button>
        <button type="button" class="btn-wide ghost" data-act="close" style="margin-top:10px">Cancel</button>
      </div>`);
    render();
    api.el.addEventListener('change', e => { if (e.target.id === 'ow') { overwrite = e.target.checked; const st = api.el.querySelector('.sheet-body').scrollTop; render(); api.el.querySelector('.sheet-body').scrollTop = st; } });
    api.el.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'close') return api.close();
      if (b.dataset.act === 'go') {
        try { await DB.putMany([...news, ...(overwrite ? upds : [])]); api.close(true); await refresh(); toast(`Imported ${news.length} new${overwrite && upds.length ? `, updated ${upds.length}` : ''}`); }
        catch (err) { toast('Import failed: ' + (err && err.message || err)); }
      }
    });
  }

  /* ================= Wiring ================= */
  function bind() {
    $$('.tab').forEach(t => t.addEventListener('click', () => setTab(t.dataset.tab)));
    $('#add-btn').addEventListener('click', () => openEditor());
    $('#filter-btn').addEventListener('click', openFilterSheet);
    $('#menu-btn').addEventListener('click', openMenu);
    $('#search-input').addEventListener('input', e => { state.feed.search = e.target.value.trim(); renderFeed(); });
    $('#file-input').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) handleImportFile(f); });
    $('#view-feed').addEventListener('click', e => {
      const m = e.target.closest('[data-mode]'); if (m) { state.feed.mode = m.dataset.mode; renderFeed(); return; }
      const o = e.target.closest('[data-open]'); if (o) openDetail(o.dataset.open);
    });
    $('#view-feed').addEventListener('change', e => { if (e.target.id === 'period-sel') { state.feed.period = e.target.value; renderFeed(); } });
    $('#view-progress').addEventListener('click', e => {
      const pp = e.target.closest('[data-person]'); if (pp) { state.prog.person = pp.dataset.person; renderProgress(); return; }
      const m = e.target.closest('[data-pmode]'); if (m) { state.prog.mode = m.dataset.pmode; renderProgress(); return; }
      const r = e.target.closest('[data-range]'); if (r) { state.prog.range = r.dataset.range; renderProgress(); }
    });
    $('#view-progress').addEventListener('change', e => { if (e.target.id === 'ex-sel') { state.prog.exercise = e.target.value; renderProgress(); } });
    $('#view-settings').addEventListener('click', async e => {
      const u = e.target.closest('[data-unit]');
      if (u) { state.settings.unit = u.dataset.unit; await saveSettings(); renderAll(); renderSettings(); return; }
      const c = e.target.closest('[data-cmd]'); if (c) runCommand(c.dataset.cmd);
    });
  }
  async function init() {
    bind();
    try { await loadAll(); } catch (err) { toast('Storage unavailable: ' + (err && err.message || err)); }
    setTab('feed');
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js').catch(() => {});
    let lastDay = todayStr();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && todayStr() !== lastDay) { lastDay = todayStr(); renderAll(); } });
  }
  window.LiftPal = { state, DB, refresh, rowsToSessions, exportRows, normSession };
  init();
})();
