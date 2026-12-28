/* LiftPal – workout tracker (local-first PWA with optional Google Sheet sync) */
(function () {
  'use strict';

  /* ================= Utilities ================= */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
  const uid = () => 'S' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'guest';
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
  const tint = (hex, a) => { const h = hex.replace('#', ''); const n = parseInt(h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  const ago = ms => { const s = Math.round((Date.now() - ms) / 1000); if (s < 60) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'; return Math.round(s / 86400) + ' d ago'; };

  let toastTimer;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2800); }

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
    sync: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/></svg>',
    sheet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M4 9h16M4 14.5h16M10 9v11.5"/></svg>',
    key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l2 2M14 9l2 2"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>'
  };
  const sized = (svg, n) => svg.replace('<svg', `<svg width="${n}" height="${n}"`);

  /* ================= Exercise library & equipment ================= */
  const CATS = {
    Chest: { color: '#ef5350', icon: I.dumbbell }, Back: { color: '#42a5f5', icon: I.dumbbell }, Legs: { color: '#66bb6a', icon: I.run },
    Shoulders: { color: '#ffa726', icon: I.dumbbell }, Arms: { color: '#ab47bc', icon: I.dumbbell }, Core: { color: '#26c6da', icon: I.core },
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
    plates: { label: 'Bar + plates', short: 'Plates' }, dumbbell: { label: 'Dumbbell', short: 'DB' }, kettlebell: { label: 'Kettlebell', short: 'KB' },
    cable: { label: 'Cable / machine', short: 'Cable' }, other: { label: 'Bodyweight / other', short: 'Other' }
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
    const s = String(v || '').toLowerCase(); if (!s) return null;
    if (/plate|bar/.test(s)) return 'plates'; if (/dumb|\bdb\b/.test(s)) return 'dumbbell'; if (/kettle|\bkb\b/.test(s)) return 'kettlebell';
    if (/cable|machine/.test(s)) return 'cable'; if (/body|other/.test(s)) return 'other'; return null;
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

  /* ================= People =================
     'me' = you. Saved buddies live in settings.buddies [{id,name}].
     A session lists its training partners in session.buddies [{id,name,guest?}] (name = snapshot).
     Guests (id 'g_…') belong to one session only.  Set entries are keyed by person id.       */
  const ME_COLOR = '#8a8ff8';
  const BUDDY_COLORS = ['#2ec4b6', '#ff9f0a', '#ec407a', '#66bb6a', '#ffca28', '#42a5f5'];
  const PART_KEYS = ['name', 'equip', 'bar'];
  const savedBuddy = id => state.settings.buddies.find(b => b.id === id);
  const sessPeople = s => ['me', ...((s && s.buddies) || []).map(b => b.id)];
  function pName(s, id) {
    if (id === 'me') return 'Me';
    const sb = savedBuddy(id); if (sb) return sb.name;
    const b = ((s && s.buddies) || []).find(x => x.id === id);
    return b ? b.name : 'Buddy';
  }
  function pColor(s, id) {
    if (id === 'me') return ME_COLOR;
    const i = ((s && s.buddies) || []).findIndex(b => b.id === id);
    return BUDDY_COLORS[Math.max(0, i) % BUDDY_COLORS.length];
  }
  const buddyNames = s => (s.buddies || []).map(b => pName(s, b.id));

  /* ================= Calculations ================= */
  const has = d => !!d && (num(d.weight) > 0 || num(d.reps) > 0 || (Array.isArray(d.plates) && d.plates.length > 0));
  const dVol = d => d ? num(d.weight) * num(d.reps) : 0;
  const dE1 = d => { if (!d) return 0; const r = num(d.reps), w = num(d.weight); if (r <= 0 || w <= 0) return 0; return r === 1 ? w : w * (1 + r / 30); };
  function entries(s, person) {
    const out = []; const ppl = person ? [person] : sessPeople(s);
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
    const days = new Set(state.sessions.filter(s => entries(s, 'me').length).map(s => s.date));
    let d = todayStr(); if (!days.has(d)) d = addDays(d, -1);
    let n = 0; while (days.has(d)) { n++; d = addDays(d, -1); }
    return n;
  }
  const platesText = (d, bar) => Array.isArray(d && d.plates) ? (d.plates.length ? `${num(bar) ? fmtW(bar) + ' bar + ' : ''}${d.plates.map(fmtW).join('+')}/side` : `${num(bar) ? fmtW(bar) + ' bar only' : 'empty'}`) : '';

  /* ----- normalisation (also migrates older data) ----- */
  function normEntry(d) {
    if (!d) return undefined;
    const out = { weight: num(d.weight), reps: num(d.reps) > 0 ? Math.round(num(d.reps)) : null };
    if (Array.isArray(d.plates)) out.plates = d.plates.map(num).filter(v => v > 0);
    return has(out) ? out : undefined;
  }
  function normSet(st) {
    if (!st) return {};
    if (!('me' in st) && ('reps' in st || 'weight' in st)) { const e = normEntry(st); return e ? { me: e } : {}; } // v1
    const o = {};
    Object.keys(st).forEach(k => { if (k === 'ss') return; const e = normEntry(st[k]); if (e) o[k] = e; });
    const ss = (st.ss || []).filter(pt => pt && pt.name).map(pt => {
      const q = { name: pt.name, equip: pt.equip || equipOf(pt.name), bar: pt.bar ?? defaultBar() };
      Object.keys(pt).forEach(k => { if (PART_KEYS.includes(k)) return; const e = normEntry(pt[k]); if (e) q[k] = e; });
      return q;
    });
    if (ss.length) o.ss = ss;
    return o;
  }
  function normSession(s) {
    if (!Array.isArray(s.buddies)) s.buddies = s.mode === 'buddy' ? [{ id: 'buddy', name: pName(null, 'buddy') }] : [];  // v1/v2 had one "buddy"
    s.buddies = s.buddies.filter(b => b && b.id && b.id !== 'me').map(b => ({ id: b.id, name: b.name || pName(null, b.id), ...(String(b.id).startsWith('g_') ? { guest: true } : {}) }));
    s.mode = s.buddies.length ? 'buddy' : 'solo';
    s.exercises = (s.exercises || []).map(ex => ({ name: ex.name, equip: ex.equip || equipOf(ex.name), bar: ex.bar ?? defaultBar(), sets: (ex.sets || []).map(normSet) }));
    s.updatedAt = num(s.updatedAt) || num(s.createdAt) || 0;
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
      delMany: ids => tx('sessions', 'readwrite', s => { ids.forEach(id => s.delete(id)); }),
      clear: () => tx('sessions', 'readwrite', s => s.clear()),
      get: k => tx('kv', 'readonly', s => s.get(k)),
      set: (k, v) => tx('kv', 'readwrite', s => s.put(v, k))
    };
  })();

  /* ================= State ================= */
  const state = {
    sessions: [],
    settings: { unit: 'lb', lastMode: 'solo', lastBuddies: [], myName: '', buddies: [{ id: 'buddy', name: 'Buddy' }], syncUrl: '', syncKey: '', autoSync: true },
    sync: { syncedIds: [], deletedIds: [], lastSync: 0, lastError: '' },
    customExercises: [], equipPrefs: {},
    tab: 'feed', feed: { period: 'month', mode: 'all', search: '' },
    prog: { mode: 'all', range: '3m', exercise: null, person: 'me' }
  };
  async function loadAll() {
    const [sessions, settings, custom, prefs, sync] = await Promise.all([DB.all(), DB.get('settings'), DB.get('customExercises'), DB.get('equipPrefs'), DB.get('sync')]);
    if (settings) Object.assign(state.settings, settings);
    if (!Array.isArray(state.settings.buddies)) state.settings.buddies = [];
    if (sync) Object.assign(state.sync, sync);
    state.customExercises = custom || [];
    state.equipPrefs = prefs || {};
    state.sessions = (sessions || []).map(normSession).sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
  }
  const saveSettings = () => DB.set('settings', state.settings);
  const saveSyncState = () => DB.set('sync', state.sync);
  async function refresh() { await loadAll(); renderAll(); }

  /* ================= Filters ================= */
  const PERIODS = { week: 'This Week', month: 'This Month', all: 'All Time' };
  const MODES = { all: 'All', solo: 'Solo', buddy: 'Buddy' };
  function periodStart(p) { const t = todayStr(); if (p === 'week') return weekStart(t); if (p === 'month') return t.slice(0, 8) + '01'; return null; }
  const RANGES = { '1m': '1M', '3m': '3M', '6m': '6M', '1y': '1Y', all: 'All' };
  function rangeStart(r) { if (r === 'all') return null; const d = new Date(); d.setMonth(d.getMonth() - { '1m': 1, '3m': 3, '6m': 6, '1y': 12 }[r]); d.setDate(d.getDate() + 1); return ymd(d); }
  const byMode = (list, m) => m === 'all' ? list : list.filter(s => s.mode === m);
  const since = (list, start) => start ? list.filter(s => s.date >= start) : list;
  function matchesSearch(s, q) {
    if (!q) return true; q = q.toLowerCase();
    return s.name.toLowerCase().includes(q) || (s.notes || '').toLowerCase().includes(q) || buddyNames(s).some(n => n.toLowerCase().includes(q)) ||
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
            <select id="period-sel" aria-label="Period">${Object.entries(PERIODS).map(([k, v]) => `<option value="${k}"${k === f.period ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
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
          const tl = topLift(s, 'me'); const names = buddyNames(s);
          html += `<button class="srow" data-open="${esc(s.id)}">${icoHTML(s.exercises[0] && s.exercises[0].name)}
            <span class="mid"><span class="t">${esc(s.name)}</span><span class="s">${names.length ? `<b>with ${esc(names.join(', '))}</b> · ` : ''}${plural(s.exercises.length, 'exercise')}${tl ? ' · ' + esc(tl) : ''}</span></span>
            <span class="right"><span class="vol">${fmtNum(sessVol(s, 'me'))} ${unit()}</span><span class="mode-badge ${s.mode}" title="${MODES[s.mode]}">${s.mode === 'buddy' ? I.people + (names.length > 1 ? names.length : '') : I.person}</span></span></button>`;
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
    let x0 = pts[0].x, x1 = pts[pts.length - 1].x; if (x1 - x0 < DAY) { x0 -= 3 * DAY; x1 += 3 * DAY; }
    const ys = pts.map(p => p.y); let y0 = Math.min(...ys), y1 = Math.max(...ys);
    const span = (y1 - y0) || Math.max(1, y1 * 0.15); y0 = Math.max(0, y0 - span * 0.3); y1 = y1 + span * 0.3;
    const X = x => L + (x - x0) / (x1 - x0) * (W - L - R), Y = y => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
    const id = 'lg' + (++gid); let grid = '';
    for (let i = 0; i <= 3; i++) { const v = y0 + (y1 - y0) * i / 3; const yy = Y(v); grid += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="#2c2c2e"/><text x="${L - 6}" y="${yy + 4}" text-anchor="end">${fmtShort(Math.round(v))}</text>`; }
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
    const area = `${d} L${X(pts[pts.length - 1].x).toFixed(1)},${H - B} L${X(pts[0].x).toFixed(1)},${H - B} Z`;
    const dots = pts.length <= 40 ? pts.map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3" fill="${color}"/>`).join('') : '';
    const lp = pts[pts.length - 1]; const lbl = v => { const dt = new Date(v); return `${MONTHS[dt.getMonth()]} ${dt.getDate()}`; };
    let xl = `<text x="${X(pts[0].x)}" y="${H - 6}" text-anchor="${pts.length > 1 ? 'start' : 'middle'}">${lbl(pts[0].x)}</text>`;
    if (pts.length > 1) xl += `<text x="${X(lp.x)}" y="${H - 6}" text-anchor="end">${lbl(lp.x)}</text>`;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      ${grid}${pts.length > 1 ? `<path d="${area}" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
      ${dots}<circle cx="${X(lp.x)}" cy="${Y(lp.y)}" r="9" fill="${color}" opacity=".25"/><circle cx="${X(lp.x)}" cy="${Y(lp.y)}" r="4.5" fill="#fff" stroke="${color}" stroke-width="2.5"/>${xl}</svg>`;
  }
  function weeklyChart(weeks) {
    const W = 340, H = 170, L = 24, R = 6, T = 12, B = 26;
    const n = weeks.length; const maxV = Math.max(1, ...weeks.map(w => w.solo + w.buddy)); const top = maxV <= 4 ? maxV : Math.ceil(maxV / 2) * 2;
    const Y = v => T + (1 - v / top) * (H - T - B); const slot = (W - L - R) / n; const bw = Math.max(2, Math.min(22, slot * 0.62)); let g = '';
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
  function progressPeople() {
    const list = [{ id: 'me', name: 'Me' }]; const seen = new Set(['me']);
    state.settings.buddies.forEach(b => { if (state.sessions.some(s => sessPeople(s).includes(b.id))) { list.push({ id: b.id, name: b.name }); seen.add(b.id); } });
    state.sessions.forEach(s => (s.buddies || []).forEach(b => { if (!seen.has(b.id)) { seen.add(b.id); list.push({ id: b.id, name: pName(s, b.id) + (b.guest ? ' (guest)' : '') }); } }));
    return list.map((p, i) => ({ ...p, color: i === 0 ? ME_COLOR : BUDDY_COLORS[(i - 1) % BUDDY_COLORS.length] }));
  }
  function renderProgress() {
    const p = state.prog; const all = state.sessions; const u = unit();
    const people = progressPeople();
    if (!people.find(x => x.id === p.person)) p.person = 'me';
    const who = p.person; const me = people.find(x => x.id === who); const color = me.color; const whoName = who === 'me' ? 'My' : me.name.replace(' (guest)', '') + '’s';
    const modeList = byMode(all, p.mode); const F = since(modeList, rangeStart(p.range));
    let html = `
      ${people.length > 1 ? `<div class="pills">${people.map(x => `<button class="pill sm person${who === x.id ? ' active' : ''}" data-person="${esc(x.id)}" style="--pc:${x.color}"><span class="dot"></span>${esc(x.name)}</button>`).join('')}</div>` : ''}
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
      html += `
        <div class="group ex-pick"><div class="grow">${icoHTML(p.exercise, true)}<span class="gl">${esc(p.exercise)}<small>${plural(freq.get(p.exercise), 'session')} in range · tap to change</small></span><span class="chev"></span></div>
          <select class="native-over" id="ex-sel" aria-label="Exercise">${exList.map(([n, c]) => `<option value="${esc(n)}"${n === p.exercise ? ' selected' : ''}>${esc(n)} (${c})</option>`).join('')}</select></div>
        <div class="card"><div class="card-h"><b>Top weight</b><span class="hl" style="color:${color}">${topPts.length ? fmtW(topPts[topPts.length - 1].y) + ' ' + u : '—'}${dTxt(topPts)}</span></div>${lineChart(topPts, color)}</div>
        ${e1.length ? `<div class="card"><div class="card-h"><b>Estimated 1RM</b><span class="hl" style="color:#ff9f0a">${fmtW(e1[e1.length - 1].y)} ${u}${dTxt(e1)}</span></div>${lineChart(e1, '#ff9f0a')}</div>` : ''}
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
    html += `<div class="card"><div class="card-h"><b>Sessions per week</b><span>${F.length} in range</span></div>${weeklyChart(weeks)}<div class="legend"><span><i style="background:var(--accent)"></i>Solo</span><span><i style="background:var(--buddy)"></i>With buddies</span></div></div>`;
    const prs = new Map();
    modeList.forEach(s => entries(s, who).forEach(e => {
      const r = prs.get(e.ex) || { name: e.ex, heavy: 0, heavyReps: 0, heavyDate: '', best: 0, bestDate: '' };
      const wt = num(e.d.weight), v = dE1(e.d);
      if (wt > r.heavy || (wt === r.heavy && num(e.d.reps) > r.heavyReps)) { r.heavy = wt; r.heavyReps = num(e.d.reps); r.heavyDate = s.date; }
      if (v > r.best) { r.best = v; r.bestDate = s.date; }
      prs.set(e.ex, r);
    }));
    const prList = [...prs.values()].filter(r => r.heavy > 0).sort((a, b) => b.heavy - a.heavy);
    html += `<div class="card"><div class="card-h"><b>${esc(whoName)} records</b><span>All time</span></div>
      ${prList.length ? prList.map(r => `<div class="pr-row">${icoHTML(r.name, true)}<div class="mid"><div class="t">${esc(r.name)}</div><div class="s">${shortDate(r.heavyDate)}${r.best ? ` · e1RM ${fmtW(r.best)} (${shortDate(r.bestDate)})` : ''}</div></div><div class="r"><b>${fmtW(r.heavy)} ${u}</b><small>${r.heavyReps ? '× ' + r.heavyReps : 'heaviest'}</small></div></div>`).join('') : '<div class="muted-note" style="padding-bottom:8px">Records appear once weighted sets are logged.</div>'}</div>`;
    const solo = all.filter(s => s.mode === 'solo').length, bud = all.length - solo; const pct = all.length ? Math.round(solo / all.length * 100) : 0;
    html += `<div class="section-title">All-time totals</div><div class="totals">
        <div class="card"><div class="stat-label">Sessions</div><div class="stat-val" style="font-size:26px">${all.filter(s => entries(s, who).length).length}</div></div>
        <div class="card"><div class="stat-label">${esc(whoName)} volume</div><div class="stat-val" style="font-size:26px">${fmtShort(all.reduce((a, s) => a + sessVol(s, who), 0))}<small style="font-size:14px;color:var(--muted);margin-left:4px">${u}</small></div></div>
        <div class="card wide"><div class="stat-label">Solo vs. with buddies</div><div class="split-bar"><div style="width:${pct}%"></div><div style="width:${all.length ? 100 - pct : 0}%"></div></div>
          <div class="split-lbl"><span>Solo ${solo} (${pct}%)</span><span>Buddies ${bud} (${all.length ? 100 - pct : 0}%)</span></div></div></div>`;
    $('#view-progress').innerHTML = html;
  }

  /* ================= Settings ================= */
  function syncStatusHTML() {
    const s = state.sync; const cfg = syncConfigured();
    if (syncing) return `<div class="sync-status"><i></i>Syncing…</div>`;
    if (!cfg) return `<div class="sync-status"><i></i>Not connected. Add your name, the sheet link and the key.</div>`;
    if (s.lastError) return `<div class="sync-status err"><i></i>${esc(s.lastError)}</div>`;
    return `<div class="sync-status ${s.lastSync ? 'ok' : ''}"><i></i>${s.lastSync ? 'Last synced ' + ago(s.lastSync) : 'Connected · not synced yet'}</div>`;
  }
  function renderSettings() {
    const u = unit(); const S = state.settings;
    $('#view-settings').innerHTML = `
      <div class="section-title">Workout buddies <span>Guests can be added to a single workout</span></div>
      <div class="group">
        ${S.buddies.map((b, i) => `<div class="grow"><span class="pdot" style="--pc:${BUDDY_COLORS[i % BUDDY_COLORS.length]}"></span><input class="plain" data-buddy-name="${esc(b.id)}" value="${esc(b.name)}" maxlength="30" placeholder="Buddy name" autocomplete="off" aria-label="Buddy name"><button type="button" class="icon-btn" data-rm-buddy="${esc(b.id)}" aria-label="Remove ${esc(b.name)}">${I.trash}</button></div>`).join('')}
        <button type="button" class="grow action" data-cmd="add-buddy"><span class="gi">${I.plus}</span><span class="gl">Add buddy</span></button>
      </div>

      <div class="section-title">Google Sheet sync <span>One shared sheet for everyone</span></div>
      <div class="group">
        <div class="grow"><span class="gi">${I.person}</span><span class="lbl">Your name</span><input class="plain r" data-setting="myName" value="${esc(S.myName)}" placeholder="Shown in the sheet" maxlength="30" autocomplete="off"></div>
        <div class="grow"><span class="gi">${I.sheet}</span><span class="lbl">Sheet link</span><input class="plain r" data-setting="syncUrl" value="${esc(S.syncUrl)}" placeholder="Apps Script /exec URL" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false"></div>
        <div class="grow"><span class="gi">${I.key}</span><span class="lbl">Sync key</span><input class="plain r" data-setting="syncKey" value="${esc(S.syncKey)}" placeholder="Same key as the script" autocapitalize="off" autocorrect="off" spellcheck="false"></div>
      </div>
      <label class="toggle-row"><span style="flex:1">Auto-sync<small style="display:block;color:var(--muted);font-size:13px;margin-top:3px">When the app opens and after every save</small></span><span class="switch"><input type="checkbox" data-setting-bool="autoSync" ${S.autoSync ? 'checked' : ''}><span></span></span></label>
      <button type="button" class="btn-wide" data-cmd="sync" ${syncConfigured() ? '' : 'disabled'}>${I.sync}Sync now</button>
      ${syncStatusHTML()}
      <details class="steps" style="margin-top:14px"><summary>How to set up the shared sheet (one time, ~5 min)</summary><ol>
        <li>Create a Google Sheet (e.g., "LiftPal Workouts") and share it with your buddy.</li>
        <li>In the sheet: <b>Extensions → Apps Script</b>. Delete the sample code and paste the contents of <code>google-apps-script.gs</code> from the app files.</li>
        <li>Change <code>SYNC_KEY</code> at the top to your own secret word, then <b>Save</b>.</li>
        <li><b>Deploy → New deployment → Web app</b>. Execute as: <b>Me</b>. Who has access: <b>Anyone</b>. Click Deploy, approve access, and copy the <b>Web app URL</b> (ends in <code>/exec</code>).</li>
        <li>Paste the URL and key above, enter your name, and tap <b>Sync now</b>. Your buddy does the same in their app with their own name.</li>
      </ol>Edits made directly in the sheet sync back to the app. Keep the link and key private: anyone with both can change the sheet.</details>

      <div class="section-title">Units</div>
      <div class="seg" id="unit-seg"><button type="button" data-unit="lb" class="${u === 'lb' ? 'on' : ''}">lb</button><button type="button" data-unit="kg" class="${u === 'kg' ? 'on' : ''}">kg</button></div>
      <p class="muted-note" style="margin-top:-4px">Changes labels, bar and plate options. Existing numbers are not converted.</p>

      <div class="section-title">Backup files</div>
      <div class="group">
        <button type="button" class="grow" data-cmd="export-xlsx"><span class="gi">${I.down}</span><span class="gl">Export as Excel (.xlsx)</span><span class="chev"></span></button>
        <button type="button" class="grow" data-cmd="export-csv"><span class="gi">${I.down}</span><span class="gl">Export as CSV</span><span class="chev"></span></button>
        <button type="button" class="grow" data-cmd="import"><span class="gi">${I.up}</span><span class="gl">Import .xlsx or .csv<small>Preview before anything is merged</small></span><span class="chev"></span></button>
        <button type="button" class="grow" data-cmd="template-xlsx"><span class="gi">${I.file}</span><span class="gl">Download blank template (.xlsx)</span><span class="chev"></span></button>
      </div>
      <p class="muted-note">${plural(state.sessions.length, 'session')} stored on this device.</p>
      <div class="section-title">Danger zone</div>
      <div class="group"><button type="button" class="grow danger" data-cmd="clear"><span class="gi" style="color:var(--danger)">${I.trash}</span><span class="gl">Clear all data on this phone<small>Does not touch the shared Google Sheet</small></span></button></div>
      <p class="muted-note">Reps are optional. Volume (weight × reps) and estimated 1RM (Epley) are only calculated for sets with reps. Bar + plates total = bar + 2 × plates per side.</p>`;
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
    sheetStack.splice(i, 1); api.wrap.classList.remove('open'); setTimeout(() => api.wrap.remove(), 330);
    if (!sheetStack.length) document.body.style.overflow = '';
    if (api.onClose) api.onClose();
  }
  const sheetHead = (left, title, sub, right) => `<div class="sheet-head">${left}<div class="ttl"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>${right}</div>`;
  const closeBtn = () => `<button type="button" class="circle" data-act="close" aria-label="Close">${I.x}</button>`;
  const spacer = '<span style="width:50px;flex:0 0 auto"></span>';

  /* ================= Log / edit workout ================= */
  const emptyDD = () => ({ weight: '', reps: '', plates: null });
  const toDD = e => e ? { weight: num(e.weight) ? String(e.weight) : '', reps: e.reps ? String(e.reps) : '', plates: Array.isArray(e.plates) ? e.plates.slice() : null } : emptyDD();
  function toDraftSet(st) {
    const o = { ss: [] };
    Object.keys(st || {}).forEach(k => { if (k !== 'ss') o[k] = toDD(st[k]); });
    o.ss = ((st && st.ss) || []).map(pt => { const q = { name: pt.name, equip: pt.equip, bar: num(pt.bar) }; Object.keys(pt).forEach(k => { if (!PART_KEYS.includes(k)) q[k] = toDD(pt[k]); }); return q; });
    return o;
  }
  const newSet = () => ({ me: emptyDD(), ss: [] });
  const getDD = (obj, pid) => obj[pid] || (obj[pid] = emptyDD());
  function recalcHolder(holder, isPart) {
    const fix = dd => { if (dd && typeof dd === 'object' && Array.isArray(dd.plates)) dd.weight = String(plateTotal(holder.bar, dd.plates)); };
    if (isPart) Object.keys(holder).forEach(k => { if (!PART_KEYS.includes(k)) fix(holder[k]); });
    else holder.sets.forEach(st => Object.keys(st).forEach(k => { if (k !== 'ss') fix(st[k]); }));
  }
  function lastPerformance(name, draft) {
    const key = sortKey(draft); const ln = name.toLowerCase();
    for (const s of state.sessions) {
      if (s.id === draft.id || sortKey(s) > key) continue;
      const ex = s.exercises.find(e => e.name.toLowerCase() === ln);
      if (ex) return { date: s.date, sets: ex.sets, s };
    }
    return null;
  }
  const shortE = d => has(d) ? `${num(d.weight) ? fmtW(num(d.weight)) : 'BW'}${num(d.reps) ? '×' + num(d.reps) : ''}` : '–';
  const draftPeople = d => d.mode === 'buddy' ? ['me', ...d.buddies.map(b => b.id)] : ['me'];

  function wCell(holder, equip, dd, p, pi, ph, name) {
    const piA = pi == null ? '' : ` data-pi="${pi}"`;
    if (equip === 'plates') {
      const isP = Array.isArray(dd.plates); const w = num(dd.weight);
      const main = isP ? fmtW(plateTotal(holder.bar, dd.plates)) : (w ? fmtW(w) : '');
      const sub = isP ? (dd.plates.length ? dd.plates.map(fmtW).join('+') + '/side' : 'bar only') : (w ? 'tap: plates' : 'add plates');
      return `<button type="button" class="plate-btn${main ? '' : ' empty'}" data-act="plates" data-p="${esc(p)}"${piA} aria-label="${esc(name)} plates"><b>${main || '+'}</b><small>${sub}</small></button>`;
    }
    return `<input data-f="weight" data-p="${esc(p)}"${piA} inputmode="decimal" placeholder="${ph ? esc(ph) : unit()}" value="${esc(dd.weight)}" aria-label="${esc(name)} weight">`;
  }
  const rCell = (dd, p, pi, ph, name) => `<input data-f="reps" data-p="${esc(p)}"${pi == null ? '' : ` data-pi="${pi}"`} inputmode="numeric" pattern="[0-9]*" placeholder="${ph ? esc(ph) : 'reps'}" value="${esc(dd.reps)}" aria-label="${esc(name)} reps (optional)">`;

  function setRowHTML(holder, equip, st, si, pi, ppl, d, lastSet) {
    const cell = pid => {
      const dd = st[pid] || emptyDD(); const l = pi == null && lastSet && lastSet[pid]; const nm = pName(d, pid);
      return wCell(holder, equip, dd, pid, pi, l && num(l.weight) ? fmtW(num(l.weight)) : '', nm) + rCell(dd, pid, pi, l && l.reps ? String(l.reps) : '', nm);
    };
    const sn = pi == null ? `<span class="sn">${si + 1}</span>` : '<span class="sn ss">SS</span>';
    const rm = pi == null ? `<button type="button" class="x" data-act="rm-set" aria-label="Remove set">${I.x}</button>` : '<span></span>';
    if (ppl.length === 1) { const v = dVol(st.me); return `<div class="set-grid solo">${sn}${cell('me')}<span class="sv">${v ? fmtNum(v) : '–'}</span>${rm}</div>`; }
    if (ppl.length === 2) return `<div class="set-grid bud">${sn}${ppl.map(pid => `<div class="pcell" style="--pbg:${tint(pColor(d, pid), .14)}">${cell(pid)}</div>`).join('')}${rm}</div>`;
    return `<div class="set-grid stk">${sn}<div class="plines">${ppl.map(pid => { const c = pColor(d, pid); return `<div class="pline" style="--pc:${c};--pbg:${tint(c, .12)}"><span class="pn">${esc(pName(d, pid))}</span>${cell(pid)}</div>`; }).join('')}</div>${rm}</div>`;
  }
  function footHTML(e, d, ppl) {
    const u = unit();
    if (ppl.length > 1) return ppl.map(p => `<span class="p" style="--pc:${pColor(d, p)}">${esc(pName(d, p))}<b>${exTopP(e, p) ? fmtW(exTopP(e, p)) + ' ' + u : '–'}</b>${exVolP(e, p) ? ` · vol<b>${fmtNum(exVolP(e, p))}</b>` : ''}</span>`).join('');
    const b = exBestP(e, 'me');
    return `<span>Top<b>${exTopP(e, 'me') ? fmtW(exTopP(e, 'me')) + ' ' + u : '–'}</b></span><span>Volume<b>${exVolP(e, 'me') ? fmtNum(exVolP(e, 'me')) + ' ' + u : '–'}</b></span>${b ? `<span>Est. 1RM<b>${fmtW(b)}</b></span>` : ''}`;
  }
  function whoHTML(d) {
    if (d.mode !== 'buddy') return '';
    const on = id => d.buddies.some(b => b.id === id);
    const saved = state.settings.buddies.map(b => `<button type="button" class="who-chip${on(b.id) ? ' on' : ''}" data-act="toggle-b" data-id="${esc(b.id)}" style="--pc:${on(b.id) ? pColor(d, b.id) : '#8e8e93'}"><span class="dot"></span>${esc(b.name)}</button>`).join('');
    const guests = d.buddies.filter(b => b.guest).map(b => `<button type="button" class="who-chip on" data-act="rm-guest" data-id="${esc(b.id)}" style="--pc:${pColor(d, b.id)}"><span class="dot"></span>${esc(b.name)} <em>GUEST</em>${I.x}</button>`).join('');
    return `<div class="who">${saved}${guests}<button type="button" class="who-chip add" data-act="add-guest">${sized(I.plus, 14)}Guest</button></div>
      ${d.buddies.length ? '' : `<p class="who-note">${state.settings.buddies.length ? 'Tap who is training with you.' : 'Add buddies in Settings, or add a guest for this workout.'}</p>`}`;
  }

  function editorHTML(d, isEdit) {
    const u = unit(); const ppl = draftPeople(d);
    const ex = d.exercises.map((e, ei) => {
      const last = lastPerformance(e.name, d);
      let lastTxt = 'First time logging this exercise';
      if (last) {
        const line = p => last.sets.filter(s => has(s[p])).slice(0, 4).map(s => shortE(s[p])).join(' · ');
        lastTxt = `Last (${shortDate(last.date)}): <em>${line('me') || '–'}</em>`;
        ppl.slice(1).forEach(p => { const l = line(p); if (l) lastTxt += `<br>${esc(pName(d, p))}: <em>${l}</em>`; });
      }
      let head;
      if (ppl.length === 1) head = `<div class="set-grid solo head"><span>Set</span><span class="c">Weight (${u})</span><span class="c">Reps<small>optional</small></span><span style="text-align:right">Vol</span><span></span></div>`;
      else if (ppl.length === 2) head = `<div class="set-grid bud head"><span></span>${ppl.map(p => `<span class="c" style="color:${pColor(d, p)}">${esc(pName(d, p))}<small>weight · reps</small></span>`).join('')}<span></span></div>`;
      else head = `<div class="set-grid stk head"><span></span><span class="c">Weight (${u}) · Reps <small>reps optional</small></span><span></span></div>`;
      const sets = e.sets.map((st, si) => `<div class="set-block" data-si="${si}">
          ${setRowHTML(e, e.equip, st, si, null, ppl, d, last && last.sets[si])}
          ${(st.ss || []).map((pt, pi) => `<div class="ss-block"><div class="ss-head">${sized(I.link, 14)}Superset <b>${esc(pt.name)}</b>
              <label style="position:relative;color:var(--muted);font-weight:500">${EQUIP[pt.equip].short} ▾<select class="native-over" data-ss-equip data-pi="${pi}" aria-label="Superset equipment">${Object.entries(EQUIP).map(([k, v]) => `<option value="${k}"${k === pt.equip ? ' selected' : ''}>${v.label}</option>`).join('')}</select></label>
              <button type="button" class="x" data-act="rm-ss" data-pi="${pi}" aria-label="Remove superset">${I.x}</button></div>
            ${setRowHTML(pt, pt.equip, pt, si, pi, ppl, d, null)}</div>`).join('')}
        </div>`).join('');
      return `<div class="ex-card" data-ei="${ei}">
        <div class="ex-head">${icoHTML(e.name, true)}<div class="nm"><b>${esc(e.name)}</b><div class="last">${lastTxt}</div></div>
          <button type="button" class="icon-btn" data-act="rm-ex" aria-label="Remove exercise">${I.trash}</button></div>
        <div class="eq-row">${Object.entries(EQUIP).map(([k, v]) => `<button type="button" class="eq-chip${e.equip === k ? ' on' : ''}" data-act="equip" data-v="${k}">${v.label}${k === 'plates' && e.equip === 'plates' ? ` · ${fmtW(e.bar)} ${u} bar` : ''}</button>`).join('')}</div>
        ${e.sets.length ? head : ''}${sets}
        <div class="ex-actions"><button type="button" class="acc" data-act="add-set">${I.plus}Set</button><button type="button" data-act="copy-set">${I.copy}Copy last</button><button type="button" class="ssb" data-act="superset">${I.link}Superset</button></div>
        <div class="ex-foot">${footHTML(e, d, ppl)}</div>
      </div>`;
    }).join('');
    const setsCount = d.exercises.reduce((a, e) => a + e.sets.filter(st => ppl.some(p => has(st[p]))).length, 0);
    const totals = ppl.length > 1
      ? ppl.map(p => `<div style="--pc:${pColor(d, p)}"><small>${esc(pName(d, p))} volume</small><b data-tot="${esc(p)}">${fmtNum(sessVol(d, p))} ${u}</b></div>`).join('')
      : `<div><small>Session volume</small><b data-tot="me">${fmtNum(sessVol(d, 'me'))} ${u}</b></div><div><small>Exercises · Sets</small><b id="ed-count">${d.exercises.length} · ${setsCount}</b></div>`;
    const sub = d.mode === 'buddy' && d.buddies.length ? `With ${d.buddies.map(b => pName(d, b.id)).join(', ')}` : `${MODES[d.mode]} session`;
    return sheetHead(closeBtn(), isEdit ? 'Edit Workout' : 'New Workout', esc(sub), `<button type="button" class="circle primary" data-act="save" aria-label="Save">${I.check}</button>`) + `
      <div class="sheet-body">
        <div class="seg"><button type="button" data-act="mode" data-v="solo" class="${d.mode !== 'buddy' ? 'on' : ''}">${I.person}Solo</button><button type="button" data-act="mode" data-v="buddy" class="${d.mode === 'buddy' ? 'on bud' : ''}">${I.people}Buddy</button></div>
        ${whoHTML(d)}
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
    const src = existing ? clone(existing) : { id: uid(), date: todayStr(), time: nowTime(), name: '', notes: '', exercises: [], buddies: [], createdAt: Date.now() };
    const d = { ...src, buddies: (src.buddies || []).map(b => ({ ...b })), exercises: src.exercises.map(e => ({ name: e.name, equip: e.equip || equipOf(e.name), bar: num(e.bar ?? defaultBar()), sets: e.sets.map(toDraftSet) })) };
    d.mode = existing ? (d.buddies.length ? 'buddy' : 'solo') : (state.settings.lastMode || 'solo');
    if (!existing && d.mode === 'buddy') d.buddies = (state.settings.lastBuddies || []).map(id => savedBuddy(id)).filter(Boolean).map(b => ({ id: b.id, name: b.name }));
    if (!existing && d.mode === 'buddy' && !d.buddies.length && state.settings.buddies.length) d.buddies = [{ ...state.settings.buddies[0] }];
    let stash = [];
    const snapshot = JSON.stringify(d);
    const api = openSheet();
    const render = focusSel => {
      const body = api.el.querySelector('.sheet-body'); const st = body ? body.scrollTop : 0;
      api.setHTML(editorHTML(d, isEdit)); api.el.querySelector('.sheet-body').scrollTop = st;
      if (focusSel) { const el = api.el.querySelector(focusSel); if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
    };
    render();
    api.beforeClose = () => (JSON.stringify(d) === snapshot || confirm('Discard changes to this workout?')) ? undefined : false;
    const holderFor = (ei, si, pi) => pi == null ? d.exercises[ei] : d.exercises[ei].sets[si].ss[pi];
    const objFor = (ei, si, pi) => pi == null ? d.exercises[ei].sets[si] : d.exercises[ei].sets[si].ss[pi];
    const updateNumbers = ei => {
      const u = unit(); const ppl = draftPeople(d);
      const card = api.el.querySelector(`.ex-card[data-ei="${ei}"]`); const e = d.exercises[ei];
      if (card && e) $('.ex-foot', card).innerHTML = footHTML(e, d, ppl);
      $$('[data-tot]', api.el).forEach(b => { b.textContent = `${fmtNum(sessVol(d, b.dataset.tot))} ${u}`; });
      const tc = $('#ed-count', api.el); if (tc) tc.textContent = `${d.exercises.length} · ${d.exercises.reduce((a, x) => a + x.sets.filter(st => ppl.some(p => has(st[p]))).length, 0)}`;
    };
    const loc = el => { const card = el.closest('[data-ei]'); const blk = el.closest('[data-si]'); return { ei: card ? +card.dataset.ei : -1, si: blk ? +blk.dataset.si : -1, pi: el.dataset.pi != null ? +el.dataset.pi : null }; };
    api.el.addEventListener('input', ev => {
      const t = ev.target; const f = t.dataset.f; if (!f) return;
      if ((f === 'reps' || f === 'weight') && t.dataset.p) {
        const { ei, si, pi } = loc(t);
        let v = t.value.replace(',', '.');
        v = f === 'reps' ? v.replace(/[^0-9]/g, '').slice(0, 3) : v.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 7);
        if (v !== t.value) t.value = v;
        const dd = getDD(objFor(ei, si, pi), t.dataset.p); dd[f] = v; if (f === 'weight') dd.plates = null;
        const sv = $('.sv', t.closest('.set-grid')); if (sv) sv.textContent = dVol(dd) ? fmtNum(dVol(dd)) : '–';
        updateNumbers(ei);
      } else d[f] = t.value;
    });
    api.el.addEventListener('change', ev => {
      const t = ev.target;
      if (t.hasAttribute('data-ss-equip')) { const { ei, si, pi } = loc(t); const pt = d.exercises[ei].sets[si].ss[pi]; pt.equip = t.value; state.equipPrefs[pt.name.toLowerCase()] = t.value; DB.set('equipPrefs', state.equipPrefs); render(); }
    });
    api.el.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-act]'); if (!b) return;
      const act = b.dataset.act; const { ei, si, pi } = loc(b); const e = d.exercises[ei];
      if (act === 'close') api.close();
      else if (act === 'mode') {
        if (b.dataset.v === d.mode) return;
        if (b.dataset.v === 'solo') { stash = d.buddies; d.buddies = []; d.mode = 'solo'; }
        else {
          d.mode = 'buddy';
          d.buddies = stash.length ? stash : (state.settings.lastBuddies || []).map(id => savedBuddy(id)).filter(Boolean).map(x => ({ id: x.id, name: x.name }));
          if (!d.buddies.length && state.settings.buddies.length) d.buddies = [{ ...state.settings.buddies[0] }];
        }
        render();
      }
      else if (act === 'toggle-b') {
        const id = b.dataset.id; const i = d.buddies.findIndex(x => x.id === id);
        if (i >= 0) d.buddies.splice(i, 1); else { const sb = savedBuddy(id); d.buddies.push({ id, name: sb ? sb.name : id }); }
        render();
      }
      else if (act === 'rm-guest') { d.buddies = d.buddies.filter(x => x.id !== b.dataset.id); render(); }
      else if (act === 'add-guest') {
        const nm = (prompt('Guest name (joins this workout only)') || '').trim().replace(/\s+/g, ' ').slice(0, 30); if (!nm) return;
        const sb = state.settings.buddies.find(x => x.name.toLowerCase() === nm.toLowerCase());
        if (sb) { if (!d.buddies.some(x => x.id === sb.id)) d.buddies.push({ id: sb.id, name: sb.name }); }
        else if (nm.toLowerCase() === 'me' || (state.settings.myName && nm.toLowerCase() === state.settings.myName.toLowerCase())) { toast('That name is you'); return; }
        else { const id = 'g_' + slug(nm); if (!d.buddies.some(x => x.id === id)) d.buddies.push({ id, name: nm, guest: true }); }
        render();
      }
      else if (act === 'add-ex') openPicker(name => { d.exercises.push({ name, equip: equipOf(name), bar: defaultBar(), sets: [newSet()] }); render(`.ex-card[data-ei="${d.exercises.length - 1}"] .set-block [data-p="me"]`); });
      else if (act === 'rm-ex') { if (e.sets.some(st => Object.keys(st).some(k => k !== 'ss' && has(st[k]))) && !confirm(`Remove ${e.name} from this workout?`)) return; d.exercises.splice(ei, 1); render(); }
      else if (act === 'equip') { e.equip = b.dataset.v; state.equipPrefs[e.name.toLowerCase()] = e.equip; DB.set('equipPrefs', state.equipPrefs); render(); }
      else if (act === 'add-set') { e.sets.push(newSet()); render(`.ex-card[data-ei="${ei}"] .set-block[data-si="${e.sets.length - 1}"] [data-p="me"]`); }
      else if (act === 'copy-set') { const lst = e.sets[e.sets.length - 1]; e.sets.push(lst ? clone(lst) : newSet()); render(); }
      else if (act === 'rm-set') { e.sets.splice(si, 1); render(); }
      else if (act === 'superset') {
        if (!e.sets.length) e.sets.push(newSet());
        const lst = e.sets[e.sets.length - 1];
        if (lst.ss && lst.ss.length) { toast('The last set is already a superset'); return; }
        openPicker(name => { lst.ss = [{ name, equip: equipOf(name), bar: defaultBar(), me: emptyDD() }]; render(`.ex-card[data-ei="${ei}"] .set-block[data-si="${e.sets.length - 1}"] .ss-block [data-p="me"]`); }, 'Superset with…');
      }
      else if (act === 'rm-ss') { e.sets[si].ss.splice(pi, 1); render(); }
      else if (act === 'plates') {
        const p = b.dataset.p; const holder = holderFor(ei, si, pi); const obj = objFor(ei, si, pi); const dd = getDD(obj, p);
        let prev = null;
        if (si > 0) { const po = pi == null ? e.sets[si - 1] : (e.sets[si - 1].ss || [])[pi]; const ps = po && po[p]; if (ps && Array.isArray(ps.plates)) prev = ps.plates; }
        if (!prev) { const other = draftPeople(d).find(x => x !== p && obj[x] && Array.isArray(obj[x].plates)); if (other) prev = obj[other].plates; }
        openPlateSheet({ title: pi == null ? e.name : holder.name, sub: `${pName(d, p)} · Set ${si + 1}${pi == null ? '' : ' (superset)'}`, bar: holder.bar, plates: Array.isArray(dd.plates) ? dd.plates : [], prev,
          onApply: (bar, plates) => { holder.bar = bar; dd.plates = plates; recalcHolder(holder, pi != null); render(); } });
      }
      else if (act === 'delete') { if (!confirm('Delete this workout? This cannot be undone.')) return; await deleteSessions([d.id]); api.close(true); toast('Workout deleted'); }
      else if (act === 'save') {
        if (!d.date) { toast('Pick a date for this workout'); return; }
        const ppl = draftPeople(d);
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
        const buddies = d.mode === 'buddy' ? d.buddies.map(x => ({ id: x.id, name: pName(d, x.id), ...(x.guest ? { guest: true } : {}) })) : [];
        const session = normSession({ id: d.id, date: d.date, time: d.time || '', name: (d.name || '').trim() || autoName(exercises), buddies, notes: (d.notes || '').trim(), exercises, createdAt: d.createdAt || Date.now(), updatedAt: Date.now() });
        try {
          await DB.put(session);
          state.settings.lastMode = d.mode; state.settings.lastBuddies = buddies.filter(x => !x.guest).map(x => x.id); saveSettings();
          if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
          api.close(true); await refresh(); toast(isEdit ? 'Workout updated' : 'Workout saved'); autoSync();
        } catch (err) { toast('Could not save: ' + (err && err.message || err)); }
      }
    });
  }

  /* ================= Plate calculator ================= */
  function openPlateSheet({ title, sub, bar, plates, prev, onApply }) {
    const u = unit(); let b = num(bar); let pl = (plates || []).map(num).sort((x, y) => y - x); const maxP = Math.max(...PLATES[u]);
    const api = openSheet({ short: true });
    const render = () => {
      const tot = plateTotal(b, pl); const side = pl.reduce((a, x) => a + x, 0);
      const plateEl = v => `<span class="plate" style="height:${Math.round(26 + v / maxP * 58)}px;background:${plateColor(v)}"></span>`;
      const custom = !BARS[u].includes(b);
      api.setHTML(sheetHead(closeBtn(), 'Plate calculator', esc(`${title} · ${sub}`), `<button type="button" class="circle primary" data-act="apply" aria-label="Apply">${I.check}</button>`) + `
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
    const api = openSheet(); let q = '', creating = false;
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
      else if (t.dataset.cat) { const name = q.trim().replace(/\s+/g, ' ').slice(0, 50); if (!name) return; state.customExercises.push({ name, cat: t.dataset.cat }); await DB.set('customExercises', state.customExercises); api.close(true); onPick(name); }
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
    const u = unit(); const ppl = sessPeople(s); const n = ppl.length;
    const exHTML = s.exercises.map(e => {
      const best = exBestP(e, 'me');
      const row = (holder, equip, st, i, isSS) => {
        const sn = isSS ? '<span class="sn ss">SS</span>' : `<span class="sn">${i + 1}</span>`;
        if (n === 1) { const v = dVol(st.me), e1 = dE1(st.me); return `<div class="dgrid solo">${sn}${dCell(st.me, equip, holder.bar, !isSS && best > 0 && e1 === best ? '<span class="best-tag">Best</span>' : '')}<span class="v">${v ? fmtNum(v) + ' ' + u : ''}</span><span class="r">${e1 ? '1RM ' + fmtW(e1) : ''}</span></div>`; }
        if (n <= 3) return `<div class="dgrid multi" style="--n:${n}">${sn}${ppl.map(p => dCell(st[p], equip, holder.bar)).join('')}</div>`;
        return `<div class="dgrid stk">${sn}<div>${ppl.filter(p => has(st[p])).map(p => `<div class="dline" style="--pc:${pColor(s, p)}"><span class="pn">${esc(pName(s, p))}</span>${dCell(st[p], equip, holder.bar)}</div>`).join('') || '<div class="dcell none">—</div>'}</div></div>`;
      };
      const head = n > 1 && n <= 3 ? `<div class="dgrid multi head" style="--n:${n}"><span></span>${ppl.map(p => `<span style="color:${pColor(s, p)}">${esc(pName(s, p))}</span>`).join('')}</div>` : '';
      return `<div class="ex-card">
        <div class="ex-head">${icoHTML(e.name, true)}<div class="nm"><b>${esc(e.name)}</b><div class="last">${EQUIP[e.equip].label}${e.equip === 'plates' ? ` · ${fmtW(e.bar)} ${u} bar` : ''} · ${plural(e.sets.length, 'set')}</div></div></div>
        ${head}${e.sets.map((st, i) => row(e, e.equip, st, i, false) + (st.ss || []).map(pt => `<div class="dss"><div class="dss-t">Superset · <b>${esc(pt.name)}</b></div>${row(pt, pt.equip, pt, i, true)}</div>`).join('')).join('')}
        <div class="ex-foot">${footHTML(e, s, ppl)}</div></div>`;
    }).join('');
    const totals = n > 1
      ? ppl.map(p => `<div style="--pc:${pColor(s, p)}"><small>${esc(pName(s, p))} volume</small><b>${fmtNum(sessVol(s, p))} ${u}</b></div>`).join('')
      : `<div><small>Total volume</small><b>${fmtNum(sessVol(s, 'me'))} ${u}</b></div><div><small>Top set</small><b style="font-size:16px">${esc(topLift(s, 'me')) || '–'}</b></div>`;
    const names = buddyNames(s);
    const api = openSheet({
      html: sheetHead(closeBtn(), esc(s.name), longDate(s.date), `<button type="button" class="circle text" data-act="edit">Edit</button>`) + `
      <div class="sheet-body">
        <div class="detail-meta"><span class="chip ${n > 1 ? 'buddy' : ''}">${n > 1 ? I.people + 'With ' + esc(names.join(', ')) : I.person + 'Solo'}</span>${s.time ? `<span class="chip">${I.clock}${fmtTime(s.time)}</span>` : ''}<span class="chip">${I.dumbbell}${plural(s.exercises.length, 'exercise')} · ${plural(sessSets(s), 'set')}</span></div>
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
      else if (b.dataset.act === 'delete') { if (!confirm('Delete this workout? This cannot be undone.')) return; await deleteSessions([s.id]); api.close(true); toast('Workout deleted'); }
    });
  }

  /* ================= Filter & menu sheets ================= */
  function openFilterSheet() {
    const api = openSheet({ short: true }); const ck = `<span class="check">${sized(I.check, 20)}</span>`;
    const render = () => {
      const f = state.feed;
      api.setHTML(sheetHead(closeBtn(), 'Filters', '', `<button type="button" class="circle text" data-act="reset">Reset</button>`) + `<div class="sheet-body">
        <div class="section-title" style="margin-top:4px">Period</div>
        <div class="group">${Object.entries(PERIODS).map(([k, v]) => `<button type="button" class="grow" data-period="${k}"><span class="gi">${I.cal}</span><span class="gl">${v}</span>${f.period === k ? ck : ''}</button>`).join('')}</div>
        <div class="section-title">Workout type</div>
        <div class="group">${Object.entries(MODES).map(([k, v]) => `<button type="button" class="grow" data-mode="${k}"><span class="gi">${k === 'all' ? I.list : k === 'solo' ? I.person : I.people}</span><span class="gl">${v}</span>${f.mode === k ? ck : ''}</button>`).join('')}</div></div>`);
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
    const api = openSheet({ short: true, html: sheetHead(closeBtn(), 'Data', syncConfigured() ? 'Shared Google Sheet connected' : 'Download or upload your workouts', spacer) + `
      <div class="sheet-body"><div class="group">
        ${syncConfigured() ? `<button type="button" class="grow" data-cmd="sync"><span class="gi">${I.sync}</span><span class="gl">Sync with Google Sheet<small>${state.sync.lastSync ? 'Last synced ' + ago(state.sync.lastSync) : 'Not synced yet'}</small></span></button>` : ''}
        <button type="button" class="grow" data-cmd="export-xlsx"><span class="gi">${I.down}</span><span class="gl">Export as Excel (.xlsx)</span></button>
        <button type="button" class="grow" data-cmd="export-csv"><span class="gi">${I.down}</span><span class="gl">Export as CSV</span></button>
        <button type="button" class="grow" data-cmd="import"><span class="gi">${I.up}</span><span class="gl">Import .xlsx or .csv</span></button>
      </div></div>` });
    api.el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-act],[data-cmd]'); if (!b) return;
      if (b.dataset.act === 'close') return api.close();
      api.close(true); runCommand(b.dataset.cmd);
    });
  }

  /* ================= Mutations shared by UI & sync ================= */
  async function deleteSessions(ids) {
    await DB.delMany(ids);
    const synced = new Set(state.sync.syncedIds);
    ids.forEach(id => { if (synced.has(id) && !state.sync.deletedIds.includes(id)) state.sync.deletedIds.push(id); });
    await saveSyncState(); await refresh(); autoSync();
  }
  async function addBuddy() {
    const nm = (prompt('Buddy name') || '').trim().replace(/\s+/g, ' ').slice(0, 30); if (!nm) return;
    if (state.settings.buddies.some(b => b.name.toLowerCase() === nm.toLowerCase())) { toast(`${nm} is already a buddy`); return; }
    if (nm.toLowerCase() === 'me' || (state.settings.myName && nm.toLowerCase() === state.settings.myName.toLowerCase())) { toast('That name is you'); return; }
    // If this person was a guest before, keep their history linked by reusing the guest id
    const gid = 'g_' + slug(nm); const wasGuest = state.sessions.some(s => (s.buddies || []).some(b => b.id === gid));
    state.settings.buddies.push({ id: wasGuest ? gid : 'b_' + Date.now().toString(36), name: nm });
    await saveSettings(); renderSettings(); toast(`${nm} added`);
  }
  async function renameBuddy(id, name) {
    const b = savedBuddy(id); name = name.trim().replace(/\s+/g, ' ').slice(0, 30);
    if (!b) return;
    if (!name) { renderSettings(); return; }
    if (state.settings.buddies.some(x => x.id !== id && x.name.toLowerCase() === name.toLowerCase())) { toast('Another buddy already has that name'); renderSettings(); return; }
    if (b.name === name) return;
    b.name = name; await saveSettings();
    const touched = state.sessions.filter(s => (s.buddies || []).some(x => x.id === id));
    touched.forEach(s => { s.buddies.forEach(x => { if (x.id === id) x.name = name; }); s.updatedAt = Date.now(); });
    if (touched.length) await DB.putMany(touched);
    await refresh(); autoSync();
  }
  async function removeBuddy(id) {
    const b = savedBuddy(id); if (!b) return;
    if (!confirm(`Remove ${b.name} from your buddies? Past workouts keep their name and numbers.`)) return;
    state.settings.buddies = state.settings.buddies.filter(x => x.id !== id);
    state.settings.lastBuddies = (state.settings.lastBuddies || []).filter(x => x !== id);
    await saveSettings(); renderAll(); renderSettings();
  }

  /* ================= Rows (export / import / sync share one format) ================= */
  const headers = () => ['SessionID', 'Date', 'Time', 'SessionName', 'Mode', 'Exercise', 'Equipment', 'SetNumber', 'Person', `Weight (${unit()})`, 'Reps', 'BarWeight', 'PlatesPerSide', 'SupersetOf', 'SetVolume', 'Est1RM', 'SessionNotes', 'UpdatedAt'];
  const COL_WIDTHS = [18, 12, 8, 20, 8, 24, 16, 10, 12, 11, 7, 10, 14, 20, 10, 9, 36, 24];
  const personLabel = (s, p) => p === 'me' ? (state.settings.myName.trim() || 'Me') : pName(s, p);
  function personFromName(raw) {
    const n = String(raw ?? '').trim().replace(/\s+/g, ' '); const ln = n.toLowerCase(); const my = (state.settings.myName || '').trim().toLowerCase();
    if (!n || ln === 'me' || (my && ln === my)) return { id: 'me' };
    const sb = state.settings.buddies.find(b => b.name.trim().toLowerCase() === ln); if (sb) return { id: sb.id, name: sb.name };
    if (ln === 'buddy' && savedBuddy('buddy')) return { id: 'buddy', name: savedBuddy('buddy').name };
    return { id: 'g_' + slug(n), name: n, guest: true };
  }
  function sessionRows(list) {
    const rows = []; const r1 = v => Math.round(v * 10) / 10;
    list.slice().sort((a, b) => sortKey(a).localeCompare(sortKey(b))).forEach(s => s.exercises.forEach(e => e.sets.forEach((st, i) => {
      const line = (name, equip, bar, p, d, ssOf) => rows.push([s.id, s.date, s.time || '', s.name, s.mode === 'buddy' ? 'Buddy' : 'Solo', name, EQUIP[equip].label, i + 1, personLabel(s, p),
        num(d.weight), d.reps ? num(d.reps) : '', equip === 'plates' ? num(bar) : '', equip === 'plates' && Array.isArray(d.plates) ? d.plates.join('+') : '', ssOf || '',
        dVol(d) ? r1(dVol(d)) : '', dE1(d) ? r1(dE1(d)) : '', s.notes || '', new Date(s.updatedAt || Date.now()).toISOString()]);
      sessPeople(s).forEach(p => {
        if (has(st[p])) line(e.name, e.equip, e.bar, p, st[p], '');
        (st.ss || []).forEach(pt => { if (has(pt[p])) line(pt.name, pt.equip, pt.bar, p, pt[p], e.name); });
      });
    })));
    return rows;
  }
  const exportRows = () => [headers(), ...sessionRows(state.sessions)];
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
  function rowsToSessions(rows, opts = {}) {
    if (!rows.length) throw new Error('The file is empty.');
    const hdr = rows[0].map(normKey);
    const find = (...keys) => hdr.findIndex(h => keys.some(k => typeof k === 'string' ? h === k : k.test(h)));
    const c = { id: find('sessionid', 'id'), date: find('date'), time: find('time'), name: find('sessionname', 'session', 'name', 'workout'), mode: find('mode', 'type'),
      ex: find('exercise', 'exercisename'), equip: find('equipment', 'equip'), setn: find('setnumber', 'set', 'setno'), person: find('person', 'who', 'lifter'),
      weight: find(/^weight/), reps: find('reps', 'rep', 'repetitions'), bar: find('barweight', 'bar'), plates: find('platesperside', 'plates'),
      ssof: find('supersetof', 'superset'), notes: find('sessionnotes', 'notes', 'note'), upd: find('updatedat', 'updated', 'lastmodified') };
    const missing = [['Date', c.date], ['Exercise', c.ex]].filter(x => x[1] < 0).map(x => x[0]);
    if (c.weight < 0 && c.reps < 0) missing.push('Weight');
    if (missing.length) throw new Error(`Missing column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Use the LiftPal template headers.`);
    const get = (r, i) => i < 0 ? '' : (r[i] ?? '');
    const map = new Map(); let skipped = 0; const autoSet = new Map();
    rows.slice(1).forEach(r => {
      const exName = String(get(r, c.ex)).trim().replace(/\s+/g, ' '); const date = normDate(get(r, c.date));
      const plates = parsePlates(get(r, c.plates)); const barV = String(get(r, c.bar)).trim();
      let weight = num(get(r, c.weight)); const reps = num(get(r, c.reps));
      if (!weight && plates) weight = plateTotal(barV === '' ? defaultBar() : num(barV), plates);
      if (!exName || !date || (weight <= 0 && reps <= 0)) { skipped++; return; }
      const time = normTime(get(r, c.time)); const name = String(get(r, c.name)).trim();
      const pers = personFromName(get(r, c.person));
      const sid = String(get(r, c.id)).trim() || `IMP-${date}-${time.replace(':', '')}-${name.replace(/[^A-Za-z0-9]/g, '').slice(0, 20) || 'W'}`;
      if (!map.has(sid)) map.set(sid, { id: sid, date, time, name, notes: '', buddies: [], exercises: [], _ex: new Map(), updatedAt: 0 });
      const s = map.get(sid);
      if (pers.id !== 'me' && !s.buddies.some(b => b.id === pers.id)) s.buddies.push({ id: pers.id, name: pers.name, ...(pers.guest ? { guest: true } : {}) });
      const note = String(get(r, c.notes)).trim(); if (note && !s.notes) s.notes = note;
      const updRaw = get(r, c.upd); const upd = typeof updRaw === 'number' ? updRaw : Date.parse(String(updRaw)); if (isFinite(upd) && upd > s.updatedAt) s.updatedAt = upd;
      const ssOf = String(get(r, c.ssof)).trim().replace(/\s+/g, ' '); const mainName = ssOf || exName; const key = mainName.toLowerCase();
      if (!s._ex.has(key)) { const e = { name: mainName, equip: ssOf ? equipOf(mainName) : (parseEquip(get(r, c.equip)) || equipOf(mainName)), bar: defaultBar(), _sets: new Map() }; s._ex.set(key, e); s.exercises.push(e); }
      const e = s._ex.get(key);
      if (!ssOf) { const pe = parseEquip(get(r, c.equip)); if (pe) e.equip = pe; if (barV !== '') e.bar = num(barV); }
      let setn = Math.round(num(get(r, c.setn)));
      if (setn <= 0) { const k = `${sid}|${key}|${pers.id}|${ssOf ? 'ss' : 'm'}`; setn = (autoSet.get(k) || 0) + 1; autoSet.set(k, setn); }
      if (!e._sets.has(setn)) e._sets.set(setn, {});
      const st = e._sets.get(setn); const entry = normEntry({ weight, reps, plates });
      if (!ssOf) st[pers.id] = entry;
      else {
        st.ss = st.ss || []; let pt = st.ss.find(x => x.name.toLowerCase() === exName.toLowerCase());
        if (!pt) { pt = { name: exName, equip: parseEquip(get(r, c.equip)) || equipOf(exName), bar: barV === '' ? defaultBar() : num(barV) }; st.ss.push(pt); }
        pt[pers.id] = entry;
      }
    });
    const sessions = [...map.values()].map(s => {
      s.exercises.forEach(e => { e.sets = [...e._sets.entries()].sort((a, b) => a[0] - b[0]).map(x => x[1]); delete e._sets; });
      delete s._ex; if (!s.name) s.name = autoName(s.exercises);
      s.createdAt = Date.now(); if (!opts.sync && !s.updatedAt) s.updatedAt = Date.now();
      return normSession(s);
    });
    return { sessions, skipped };
  }
  const cd = d => has(d) ? [num(d.weight), num(d.reps), (d.plates || []).join('+')] : null;
  function canon(s) {
    const ppl = sessPeople(s).slice().sort();
    return JSON.stringify([s.date, s.time || '', s.name, s.notes || '', ppl, s.exercises.map(e => [e.name, e.equip, e.equip === 'plates' ? num(e.bar) : 0,
      e.sets.map(st => [ppl.map(p => cd(st[p])), (st.ss || []).map(pt => [pt.name, pt.equip, pt.equip === 'plates' ? num(pt.bar) : 0, ppl.map(p => cd(pt[p]))])])])]);
  }

  /* ================= Files ================= */
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  async function saveFile(blob, filename) {
    try { const file = new File([blob], filename, { type: blob.type }); if (isIOS() && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: filename }); return; } }
    catch (e) { if (e && e.name === 'AbortError') return; }
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  const csvBlob = rows => new Blob(['\uFEFF' + XlsxLite.toCSV(rows)], { type: 'text/csv;charset=utf-8' });
  const xlsxBlob = rows => XlsxLite.writeXLSX(rows, { sheetName: 'Workouts', widths: COL_WIDTHS });
  async function runCommand(cmd) {
    const stamp = todayStr();
    try {
      if (cmd === 'export-xlsx' || cmd === 'export-csv') {
        if (!state.sessions.length) { toast('No workouts to export yet'); return; }
        const rows = exportRows();
        if (cmd === 'export-xlsx') await saveFile(xlsxBlob(rows), `liftpal-workouts-${stamp}.xlsx`); else await saveFile(csvBlob(rows), `liftpal-workouts-${stamp}.csv`);
      } else if (cmd === 'template-xlsx') await saveFile(xlsxBlob([headers()]), 'liftpal-template.xlsx');
      else if (cmd === 'import') { const fi = $('#file-input'); fi.value = ''; fi.click(); }
      else if (cmd === 'sync') await syncNow();
      else if (cmd === 'add-buddy') await addBuddy();
      else if (cmd === 'clear') {
        if (!state.sessions.length) { toast('Nothing to clear'); return; }
        if (!confirm(`Delete all ${state.sessions.length} workouts from this phone? (The shared Google Sheet is not changed.)`)) return;
        if (!confirm('Are you sure? This cannot be undone.')) return;
        await DB.clear(); state.sync.syncedIds = []; state.sync.deletedIds = []; await saveSyncState(); await refresh(); toast('Workout data cleared on this phone');
      }
    } catch (err) { toast('Something went wrong: ' + (err && err.message || err)); }
  }
  async function handleImportFile(file) {
    try {
      let rows;
      if (/\.csv$/i.test(file.name) || /csv/.test(file.type)) rows = XlsxLite.parseCSV(await file.text());
      else if (/\.xlsx$/i.test(file.name) || /spreadsheetml/.test(file.type)) rows = await XlsxLite.readXLSX(await file.arrayBuffer());
      else throw new Error('Please choose a .xlsx or .csv file.');
      const { sessions, skipped } = rowsToSessions(rows);
      const existing = new Map(state.sessions.map(s => [s.id, s])); const news = [], upds = [], dups = [];
      sessions.forEach(s => { const ex = existing.get(s.id); if (!ex) news.push(s); else if (canon(ex) === canon(s)) dups.push(s); else { s.createdAt = ex.createdAt || s.createdAt; s.updatedAt = Date.now(); upds.push(s); } });
      openImportPreview(file.name, news, upds, dups, skipped);
    } catch (err) { toast(err && err.message || 'Could not read that file'); }
  }
  function openImportPreview(fname, news, upds, dups, skipped) {
    let overwrite = false;
    const item = (s, tag, cls) => `<div class="grow full"><span class="gl">${esc(s.name)}<small>${shortDate(s.date)} ${s.date.slice(0, 4)} · ${plural(s.exercises.length, 'exercise')} · ${plural(sessSets(s), 'set')}${s.buddies.length ? ' · with ' + esc(buddyNames(s).join(', ')) : ''}</small></span><span class="tag ${cls}">${tag}</span></div>`;
    const list = (arr, tag, cls) => arr.slice(0, 60).map(s => item(s, tag, cls)).join('') + (arr.length > 60 ? `<div class="grow full"><span class="gl" style="color:var(--muted)">…and ${arr.length - 60} more</span></div>` : '');
    const api = openSheet(); const count = () => news.length + (overwrite ? upds.length : 0);
    const render = () => api.setHTML(sheetHead(closeBtn(), 'Import Preview', esc(fname), spacer) + `<div class="sheet-body">
        <div class="imp-stats"><div><b style="color:var(--good)">${news.length}</b><small>New</small></div><div><b style="color:#ff9f0a">${upds.length}</b><small>Updated</small></div><div><b>${dups.length}</b><small>Duplicates</small></div></div>
        ${skipped ? `<p class="muted-note" style="margin:-4px 0 12px">${plural(skipped, 'row')} skipped (missing date, exercise or weight).</p>` : ''}
        ${upds.length ? `<label class="toggle-row"><span style="flex:1">Overwrite ${plural(upds.length, 'existing session')} with the imported version<small style="display:block;color:var(--muted);font-size:13px;margin-top:3px">Off = keep what's on this device</small></span><span class="switch"><input type="checkbox" id="ow" ${overwrite ? 'checked' : ''}><span></span></span></label>` : ''}
        ${news.length || upds.length || dups.length ? `<div class="group">${list(news, 'New', 'new')}${list(upds, 'Updated', 'upd')}${list(dups, 'Duplicate', 'dup')}</div>` : '<div class="empty" style="margin:0 0 14px"><b>No workouts found</b>Check that the file uses the template columns.</div>'}
        <button type="button" class="btn-wide" data-act="go" ${count() ? '' : 'disabled'}>${count() ? `Import ${plural(count(), 'session')}` : 'Nothing new to import'}</button>
        <button type="button" class="btn-wide ghost" data-act="close" style="margin-top:10px">Cancel</button></div>`);
    render();
    api.el.addEventListener('change', e => { if (e.target.id === 'ow') { overwrite = e.target.checked; const st = api.el.querySelector('.sheet-body').scrollTop; render(); api.el.querySelector('.sheet-body').scrollTop = st; } });
    api.el.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'close') return api.close();
      if (b.dataset.act === 'go') {
        try { await DB.putMany([...news, ...(overwrite ? upds : [])]); api.close(true); await refresh(); toast(`Imported ${news.length} new${overwrite && upds.length ? `, updated ${upds.length}` : ''}`); autoSync(); }
        catch (err) { toast('Import failed: ' + (err && err.message || err)); }
      }
    });
  }

  /* ================= Google Sheet sync =================
     The sheet (via the Apps Script web app) holds every set as one row. Sync = pull all rows,
     merge per session (newest UpdatedAt wins; a sheet edit with an unchanged UpdatedAt wins),
     then push this phone's newer/new sessions and deletions.                                 */
  let syncing = false, syncQueued = false;
  const syncConfigured = () => !!(state.settings.syncUrl.trim() && state.settings.syncKey.trim() && state.settings.myName.trim());
  function autoSync() { if (state.settings.autoSync && syncConfigured() && navigator.onLine !== false) syncNow({ quiet: true }); }
  async function syncNow({ quiet = false } = {}) {
    if (!syncConfigured()) { if (!quiet) toast('Add your name, the sheet link and the sync key first'); return; }
    if (syncing) { syncQueued = true; return; }
    syncing = true; if (state.tab === 'settings') renderSettings();
    const url = state.settings.syncUrl.trim(), key = state.settings.syncKey.trim();
    try {
      const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}key=${encodeURIComponent(key)}&t=${Date.now()}`, { method: 'GET', redirect: 'follow', cache: 'no-store' });
      let js; try { js = await res.json(); } catch (e) { throw new Error('The sheet link did not return LiftPal data. Check the Web app URL and that access is set to "Anyone".'); }
      if (!js.ok) throw new Error(js.error || 'The sheet returned an error');
      const rows = js.rows || [];
      const remote = rows.length > 1 ? rowsToSessions(rows, { sync: true }).sessions : [];
      const local = new Map(state.sessions.map(s => [s.id, s])); const remoteMap = new Map(remote.map(s => [s.id, s]));
      const synced = new Set(state.sync.syncedIds), deleted = new Set(state.sync.deletedIds);
      const push = [], delRemote = [], saveLocal = [], delLocal = [];
      remote.forEach(r => {
        if (deleted.has(r.id)) { delRemote.push(r.id); return; }
        const l = local.get(r.id);
        if (!l) { saveLocal.push(r); return; }
        if (canon(l) === canon(r)) return;
        if (num(r.updatedAt) >= num(l.updatedAt)) saveLocal.push({ ...r, createdAt: l.createdAt || r.createdAt }); else push.push(l);
      });
      state.sessions.forEach(l => { if (remoteMap.has(l.id)) return; if (synced.has(l.id)) delLocal.push(l.id); else push.push(l); });
      if (push.length || delRemote.length) {
        const body = { key, header: headers(), upsertIds: push.map(s => s.id), deleteIds: delRemote, rows: sessionRows(push) };
        const r2 = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' });
        let j2; try { j2 = await r2.json(); } catch (e) { throw new Error('Upload to the sheet failed.'); }
        if (!j2.ok) throw new Error(j2.error || 'Upload to the sheet failed.');
      }
      if (saveLocal.length) await DB.putMany(saveLocal);
      if (delLocal.length) await DB.delMany(delLocal);
      const gone = new Set([...delRemote, ...delLocal]);
      state.sync.syncedIds = [...new Set([...remote.map(r => r.id).filter(id => !gone.has(id)), ...push.map(s => s.id)])];
      state.sync.deletedIds = []; state.sync.lastSync = Date.now(); state.sync.lastError = '';
      await saveSyncState(); await loadAll(); renderAll();
      const msg = []; if (saveLocal.length) msg.push(`${saveLocal.length} down`); if (push.length) msg.push(`${push.length} up`); if (delLocal.length + delRemote.length) msg.push(`${delLocal.length + delRemote.length} removed`);
      if (!quiet || saveLocal.length || delLocal.length) toast(msg.length ? `Synced · ${msg.join(', ')}` : 'Synced · everything up to date');
    } catch (err) {
      const m = (err && err.message) || String(err);
      state.sync.lastError = /Failed to fetch|NetworkError|Load failed/i.test(m) ? 'Sync failed: no connection or wrong sheet link' : 'Sync failed: ' + m;
      await saveSyncState(); if (!quiet) toast(state.sync.lastError);
    } finally {
      syncing = false; if (state.tab === 'settings') renderSettings();
      if (syncQueued) { syncQueued = false; syncNow({ quiet: true }); }
    }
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
    const sv = $('#view-settings');
    sv.addEventListener('click', async e => {
      const u = e.target.closest('[data-unit]'); if (u) { state.settings.unit = u.dataset.unit; await saveSettings(); renderAll(); renderSettings(); return; }
      const rb = e.target.closest('[data-rm-buddy]'); if (rb) { await removeBuddy(rb.dataset.rmBuddy); return; }
      const c = e.target.closest('[data-cmd]'); if (c) runCommand(c.dataset.cmd);
    });
    sv.addEventListener('change', async e => {
      const t = e.target;
      if (t.dataset.buddyName) { await renameBuddy(t.dataset.buddyName, t.value); return; }
      if (t.dataset.setting) {
        const k = t.dataset.setting; const v = t.value.trim();
        if (k === 'myName' && state.settings.buddies.some(b => b.name.toLowerCase() === v.toLowerCase())) { toast('That name belongs to a buddy'); renderSettings(); return; }
        const wasConfigured = syncConfigured();
        state.settings[k] = v; await saveSettings();
        if (k === 'syncUrl' || k === 'syncKey') { state.sync.lastError = ''; await saveSyncState(); }
        renderSettings();
        if (!wasConfigured && syncConfigured()) syncNow();
        return;
      }
      if (t.dataset.settingBool) { state.settings[t.dataset.settingBool] = t.checked; await saveSettings(); }
    });
  }
  async function init() {
    bind();
    try { await loadAll(); } catch (err) { toast('Storage unavailable: ' + (err && err.message || err)); }
    setTab('feed');
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js').catch(() => {});
    autoSync();
    let lastDay = todayStr();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      if (todayStr() !== lastDay) { lastDay = todayStr(); renderAll(); }
      if (Date.now() - state.sync.lastSync > 60000) autoSync();
    });
    window.addEventListener('online', autoSync);
  }
  window.LiftPal = { state, DB, refresh, rowsToSessions, exportRows, normSession, syncNow, canon };
  init();
})();
