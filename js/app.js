/* LiftPal – workout tracker (single-device, local-first PWA) */
(function () {
  'use strict';

  /* =========================================================
     Utilities
     ========================================================= */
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
  const fmtTime = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; return `${((h + 11) % 12) + 1}:${pad(m)} ${ap}`; };
  const sortKey = s => `${s.date}T${s.time || '00:00'}`;
  const weekStart = s => { const d = parseYMD(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return ymd(d); }; // Monday

  const fmtNum = n => Math.round(n).toLocaleString('en-US');
  const fmtW = n => (Math.round(n * 10) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 });
  const fmtShort = n => n >= 10000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : fmtW(n);
  const unit = () => state.settings.unit;

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* =========================================================
     Icons
     ========================================================= */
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
    scale: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8.5 10a5 5 0 0 1 7 0L13 12.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5v1.5A3.5 3.5 0 0 0 8 11M16 6h3.5v1.5A3.5 3.5 0 0 1 16 11M12 13v4M8.5 20h7M9.5 17h5v3h-5z"/></svg>'
  };
  const modeIcon = m => m === 'buddy' ? I.people : I.person;

  /* =========================================================
     Exercise library
     ========================================================= */
  const CATS = {
    Chest: { color: '#ef5350', icon: I.dumbbell },
    Back: { color: '#42a5f5', icon: I.dumbbell },
    Legs: { color: '#66bb6a', icon: I.run },
    Shoulders: { color: '#ffa726', icon: I.dumbbell },
    Arms: { color: '#ab47bc', icon: I.dumbbell },
    Core: { color: '#26c6da', icon: I.core },
    'Full Body': { color: '#ec407a', icon: I.run },
    Other: { color: '#8e8e93', icon: I.dumbbell }
  };
  const LIB = {
    Chest: ['Bench Press', 'Incline Bench Press', 'Decline Bench Press', 'Dumbbell Bench Press', 'Incline Dumbbell Press', 'Dumbbell Fly', 'Cable Fly', 'Chest Press Machine', 'Pec Deck', 'Push-Up', 'Dip'],
    Back: ['Deadlift', 'Barbell Row', 'Dumbbell Row', 'Pull-Up', 'Chin-Up', 'Lat Pulldown', 'Seated Cable Row', 'T-Bar Row', 'Face Pull', 'Back Extension', 'Shrug'],
    Legs: ['Back Squat', 'Front Squat', 'Leg Press', 'Romanian Deadlift', 'Bulgarian Split Squat', 'Walking Lunge', 'Leg Extension', 'Leg Curl', 'Hip Thrust', 'Goblet Squat', 'Standing Calf Raise', 'Seated Calf Raise', 'Hack Squat'],
    Shoulders: ['Overhead Press', 'Dumbbell Shoulder Press', 'Arnold Press', 'Lateral Raise', 'Front Raise', 'Rear Delt Fly', 'Upright Row', 'Machine Shoulder Press'],
    Arms: ['Barbell Curl', 'Dumbbell Curl', 'Hammer Curl', 'Preacher Curl', 'Cable Curl', 'Tricep Pushdown', 'Skull Crusher', 'Overhead Tricep Extension', 'Close-Grip Bench Press', 'Tricep Dip'],
    Core: ['Plank', 'Hanging Leg Raise', 'Cable Crunch', 'Ab Wheel Rollout', 'Russian Twist', 'Crunch', 'Pallof Press'],
    'Full Body': ['Power Clean', 'Clean and Press', 'Kettlebell Swing', 'Thruster', 'Farmer\'s Carry', 'Burpee']
  };
  const LIB_INDEX = new Map();
  Object.entries(LIB).forEach(([c, list]) => list.forEach(n => LIB_INDEX.set(n.toLowerCase(), { name: n, cat: c })));

  function catOf(name) {
    const k = String(name || '').toLowerCase();
    if (LIB_INDEX.has(k)) return LIB_INDEX.get(k).cat;
    const c = state.customExercises.find(e => e.name.toLowerCase() === k);
    return c ? c.cat : 'Other';
  }
  const catMeta = name => CATS[catOf(name)] || CATS.Other;
  function icoHTML(name, sm) { const m = catMeta(name); return `<span class="ico${sm ? ' sm' : ''}" style="background:${m.color}">${m.icon}</span>`; }

  /* =========================================================
     Calculations
     ========================================================= */
  const setVol = s => num(s.reps) * num(s.weight);
  const e1rm = s => { const r = num(s.reps), w = num(s.weight); if (r <= 0 || w <= 0) return 0; return r === 1 ? w : w * (1 + r / 30); }; // Epley
  const exVol = ex => ex.sets.reduce((a, s) => a + setVol(s), 0);
  const exBest = ex => ex.sets.reduce((a, s) => Math.max(a, e1rm(s)), 0);
  const exHeaviest = ex => ex.sets.reduce((a, s) => Math.max(a, num(s.weight)), 0);
  const sessVol = s => s.exercises.reduce((a, e) => a + exVol(e), 0);
  const sessSets = s => s.exercises.reduce((a, e) => a + e.sets.length, 0);
  function topLift(s) {
    let best = null;
    s.exercises.forEach(ex => ex.sets.forEach(st => { const v = e1rm(st); if (!best || v > best.v) best = { v, ex: ex.name, st }; }));
    return best && best.v > 0 ? `${best.ex} ${fmtW(num(best.st.weight))}×${num(best.st.reps)}` : '';
  }
  function autoName(exercises) {
    const cats = [];
    exercises.forEach(e => { const c = catOf(e.name); if (c !== 'Other' && !cats.includes(c)) cats.push(c); });
    if (!cats.length) return exercises.length === 1 ? exercises[0].name : 'Workout';
    if (cats.length > 2) return 'Full Body';
    return cats.join(' & ');
  }
  function streak() {
    const days = new Set(state.sessions.map(s => s.date));
    let d = todayStr(); if (!days.has(d)) d = addDays(d, -1);
    let n = 0; while (days.has(d)) { n++; d = addDays(d, -1); }
    return n;
  }

  /* =========================================================
     Storage (IndexedDB)
     ========================================================= */
  const DB = (() => {
    let dbp;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open('liftpal', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('sessions')) d.createObjectStore('sessions', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
      };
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

  /* =========================================================
     State
     ========================================================= */
  const state = {
    sessions: [],
    settings: { unit: 'lb', lastMode: 'solo' },
    customExercises: [],
    tab: 'feed',
    feed: { period: 'month', mode: 'all', search: '' },
    prog: { mode: 'all', range: '3m', exercise: null }
  };

  async function loadAll() {
    const [sessions, settings, custom] = await Promise.all([DB.all(), DB.get('settings'), DB.get('customExercises')]);
    state.sessions = (sessions || []).sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
    if (settings) Object.assign(state.settings, settings);
    state.customExercises = custom || [];
  }
  const saveSettings = () => DB.set('settings', state.settings);
  async function refresh() { await loadAll(); renderAll(); }

  /* =========================================================
     Filters
     ========================================================= */
  const PERIODS = { week: 'This Week', month: 'This Month', all: 'All Time' };
  const MODES = { all: 'All', solo: 'Solo', buddy: 'Buddy' };
  function periodStart(p) {
    const t = todayStr();
    if (p === 'week') return weekStart(t);
    if (p === 'month') return t.slice(0, 8) + '01';
    return null;
  }
  const RANGES = { '1m': '1M', '3m': '3M', '6m': '6M', '1y': '1Y', all: 'All' };
  function rangeStart(r) {
    if (r === 'all') return null;
    const months = { '1m': 1, '3m': 3, '6m': 6, '1y': 12 }[r];
    const d = new Date(); d.setMonth(d.getMonth() - months); d.setDate(d.getDate() + 1);
    return ymd(d);
  }
  const byMode = (list, m) => m === 'all' ? list : list.filter(s => s.mode === m);
  const since = (list, start) => start ? list.filter(s => s.date >= start) : list;
  function matchesSearch(s, q) {
    if (!q) return true; q = q.toLowerCase();
    return s.name.toLowerCase().includes(q) || (s.notes || '').toLowerCase().includes(q) || s.exercises.some(e => e.name.toLowerCase().includes(q));
  }

  /* =========================================================
     Feed view
     ========================================================= */
  function renderFeed() {
    const f = state.feed;
    const inPeriod = since(state.sessions, periodStart(f.period));
    const shown = byMode(inPeriod, f.mode);
    const counts = { all: inPeriod.length, solo: byMode(inPeriod, 'solo').length, buddy: byMode(inPeriod, 'buddy').length };
    const totalVol = shown.reduce((a, s) => a + sessVol(s), 0);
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
          <div><div class="stat-label">Total Volume</div><div class="stat-val">${fmtNum(totalVol)} ${unit()}</div></div>
          <div><div class="stat-label">Streak</div><div class="stat-val">${st} day${st === 1 ? '' : 's'}</div></div>
        </div>
      </section>
      <div class="pills" role="tablist">
        ${['all', 'solo', 'buddy'].map(m => `<button class="pill${f.mode === m ? ' active' : ''}" data-mode="${m}">${m === 'all' ? I.list.replace('<svg', '<svg width="18" height="18"') : (m === 'solo' ? I.person : I.people).replace('<svg', '<svg width="18" height="18"')}${MODES[m]} <span class="cnt">${counts[m]}</span></button>`).join('')}
      </div>`;

    if (!state.sessions.length) {
      html += `<div class="empty"><b>No workouts yet</b>Tap the purple <b style="display:inline;font-size:inherit;color:var(--accent-2)">+</b> button to log your first session.</div>`;
    } else if (!list.length) {
      html += `<div class="empty"><b>${f.search ? 'No matches' : 'Nothing here yet'}</b>${f.search ? 'Try a different search.' : `No ${f.mode === 'all' ? '' : MODES[f.mode].toLowerCase() + ' '}workouts ${f.period === 'all' ? 'logged' : PERIODS[f.period].toLowerCase()}.`}</div>`;
    } else {
      const groups = new Map();
      list.forEach(s => { if (!groups.has(s.date)) groups.set(s.date, []); groups.get(s.date).push(s); });
      const t = todayStr(), y = addDays(t, -1);
      groups.forEach((items, date) => {
        const dv = items.reduce((a, s) => a + sessVol(s), 0);
        const rel = date === t ? 'Today' : date === y ? 'Yesterday' : WD[parseYMD(date).getDay()];
        html += `<div class="day-head"><div class="d">${shortDate(date)}<small>${rel}</small></div><div class="v">${fmtNum(dv)} ${unit()}</div></div>`;
        items.forEach(s => {
          const tl = topLift(s);
          html += `<button class="srow" data-open="${esc(s.id)}">
            ${icoHTML(s.exercises[0] && s.exercises[0].name)}
            <span class="mid"><span class="t">${esc(s.name)}</span><span class="s">${s.exercises.length} exercise${s.exercises.length === 1 ? '' : 's'}${tl ? ' · ' + esc(tl) : ''}</span></span>
            <span class="right"><span class="vol">${fmtNum(sessVol(s))} ${unit()}</span><span class="mode-badge ${s.mode}" title="${MODES[s.mode]}">${modeIcon(s.mode)}</span></span>
          </button>`;
        });
      });
    }
    $('#view-feed').innerHTML = html;
    $('#filter-btn').classList.toggle('on', f.mode !== 'all' || f.period !== 'month');
  }

  /* =========================================================
     Charts (inline SVG)
     ========================================================= */
  let gid = 0;
  function lineChart(pts, color, suffix) {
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
    for (let i = 0; i <= 3; i++) {
      const v = y0 + (y1 - y0) * i / 3; const yy = Y(v);
      grid += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="#2c2c2e" stroke-width="1"/><text x="${L - 6}" y="${yy + 4}" text-anchor="end">${fmtShort(Math.round(v))}</text>`;
    }
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
    const area = `${d} L${X(pts[pts.length - 1].x).toFixed(1)},${H - B} L${X(pts[0].x).toFixed(1)},${H - B} Z`;
    const dots = pts.length <= 40 ? pts.map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3" fill="${color}"/>`).join('') : '';
    const lp = pts[pts.length - 1];
    const lbl = d0 => { const dt = new Date(d0); return `${MONTHS[dt.getMonth()]} ${dt.getDate()}`; };
    let xl = `<text x="${X(pts[0].x)}" y="${H - 6}" text-anchor="${pts.length > 1 ? 'start' : 'middle'}">${lbl(pts[0].x)}</text>`;
    if (pts.length > 1) xl += `<text x="${X(lp.x)}" y="${H - 6}" text-anchor="end">${lbl(lp.x)}</text>`;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">
      <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      ${grid}${pts.length > 1 ? `<path d="${area}" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
      ${dots}<circle cx="${X(lp.x)}" cy="${Y(lp.y)}" r="9" fill="${color}" opacity=".25"/><circle cx="${X(lp.x)}" cy="${Y(lp.y)}" r="4.5" fill="#fff" stroke="${color}" stroke-width="2.5"/>
      ${xl}</svg>`;
  }

  function weeklyChart(weeks) {
    const W = 340, H = 170, L = 24, R = 6, T = 12, B = 26;
    const n = weeks.length; const maxV = Math.max(1, ...weeks.map(w => w.solo + w.buddy));
    const top = maxV <= 4 ? maxV : Math.ceil(maxV / 2) * 2;
    const Y = v => T + (1 - v / top) * (H - T - B);
    const slot = (W - L - R) / n; const bw = Math.max(2, Math.min(22, slot * 0.62));
    let g = '';
    const ticks = top <= 4 ? Array.from({ length: top + 1 }, (_, i) => i) : [0, top / 2, top];
    ticks.forEach(v => { g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2c2c2e"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`; });
    const every = Math.ceil(n / 6);
    weeks.forEach((w, i) => {
      const cx = L + slot * i + slot / 2, x = cx - bw / 2;
      if (w.solo) g += `<rect x="${x}" y="${Y(w.solo)}" width="${bw}" height="${Y(0) - Y(w.solo)}" rx="2.5" fill="var(--accent)"/>`;
      if (w.buddy) g += `<rect x="${x}" y="${Y(w.solo + w.buddy)}" width="${bw}" height="${Y(0) - Y(w.buddy)}" rx="2.5" fill="var(--buddy)"/>`;
      if ((n - 1 - i) % every === 0) g += `<text x="${cx}" y="${H - 6}" text-anchor="middle">${shortDate(w.start)}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
  }

  /* =========================================================
     Progress view
     ========================================================= */
  function renderProgress() {
    const p = state.prog;
    const all = state.sessions;
    const modeList = byMode(all, p.mode);
    const F = since(modeList, rangeStart(p.range));
    let html = `
      <div class="pills">${['all', 'solo', 'buddy'].map(m => `<button class="pill sm${p.mode === m ? ' active' : ''}" data-pmode="${m}">${MODES[m]}</button>`).join('')}</div>
      <div class="pills" style="margin-bottom:12px">${Object.entries(RANGES).map(([k, v]) => `<button class="pill sm${p.range === k ? ' active' : ''}" data-range="${k}">${v}</button>`).join('')}</div>`;

    if (!all.length) {
      $('#view-progress').innerHTML = html + `<div class="empty"><b>No progress to show yet</b>Log a few workouts and your charts, records and totals will appear here.</div>`;
      return;
    }

    // exercise picker
    const freq = new Map();
    F.forEach(s => s.exercises.forEach(e => freq.set(e.name, (freq.get(e.name) || 0) + 1)));
    const exList = [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (!exList.find(e => e[0] === p.exercise)) p.exercise = exList.length ? exList[0][0] : null;

    if (p.exercise) {
      const series = F.filter(s => s.exercises.some(e => e.name === p.exercise)).slice().sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
        .map(s => { const exs = s.exercises.filter(e => e.name === p.exercise); return { x: parseYMD(s.date).getTime() + (s.time ? (+s.time.slice(0, 2) * 60 + +s.time.slice(3, 5)) * 60000 : 0), best: Math.max(...exs.map(exBest)), vol: exs.reduce((a, e) => a + exVol(e), 0) }; });
      const e1 = series.filter(s => s.best > 0).map(s => ({ x: s.x, y: s.best }));
      const vol = series.map(s => ({ x: s.x, y: s.vol }));
      const delta = (arr) => arr.length > 1 ? arr[arr.length - 1].y - arr[0].y : null;
      const dTxt = (d) => d === null ? '' : `<span style="color:${d >= 0 ? 'var(--good)' : 'var(--danger)'};font-size:13px;margin-left:6px">${d >= 0 ? '+' : '−'}${fmtW(Math.abs(d))}</span>`;
      html += `
        <div class="group ex-pick">
          <div class="grow">${icoHTML(p.exercise, true)}<span class="gl">${esc(p.exercise)}<small>${freq.get(p.exercise)} session${freq.get(p.exercise) === 1 ? '' : 's'} in range · tap to change</small></span><span class="chev"></span></div>
          <select class="native-over" id="ex-sel" aria-label="Exercise">${exList.map(([n, c]) => `<option value="${esc(n)}"${n === p.exercise ? ' selected' : ''}>${esc(n)} (${c})</option>`).join('')}</select>
        </div>
        <div class="card"><div class="card-h"><b>Estimated 1RM</b><span class="hl">${e1.length ? fmtW(e1[e1.length - 1].y) + ' ' + unit() : '—'}${dTxt(delta(e1))}</span></div>${lineChart(e1, '#8a8ff8')}</div>
        <div class="card"><div class="card-h"><b>Volume per session</b><span class="hl" style="color:var(--buddy)">${vol.length ? fmtNum(vol[vol.length - 1].y) + ' ' + unit() : '—'}</span></div>${lineChart(vol, '#2ec4b6')}</div>`;
    } else {
      html += `<div class="empty" style="margin-bottom:14px"><b>No exercises in this range</b>Try a longer range or a different filter.</div>`;
    }

    // weekly chart
    const today = todayStr(); const curW = weekStart(today);
    let startW = rangeStart(p.range) ? weekStart(rangeStart(p.range)) : (modeList.length ? weekStart(modeList[modeList.length - 1].date) : curW);
    const weeks = []; let w = curW;
    while (w >= startW && weeks.length < 52) { weeks.unshift({ start: w, solo: 0, buddy: 0 }); w = addDays(w, -7); }
    if (weeks.length < 4) { while (weeks.length < 4) { weeks.unshift({ start: addDays(weeks[0].start, -7), solo: 0, buddy: 0 }); } }
    const wIdx = new Map(weeks.map((x, i) => [x.start, i]));
    F.forEach(s => { const i = wIdx.get(weekStart(s.date)); if (i !== undefined) weeks[i][s.mode === 'buddy' ? 'buddy' : 'solo']++; });
    html += `<div class="card"><div class="card-h"><b>Sessions per week</b><span>${F.length} in range</span></div>${weeklyChart(weeks)}
      <div class="legend"><span><i style="background:var(--accent)"></i>Solo</span><span><i style="background:var(--buddy)"></i>Buddy</span></div></div>`;

    // personal records (all time, mode filter)
    const prs = new Map();
    modeList.forEach(s => s.exercises.forEach(e => e.sets.forEach(st => {
      const r = prs.get(e.name) || { name: e.name, best: 0, bestDate: '', bestSet: null, heavy: 0, heavyDate: '', heavyReps: 0 };
      const v = e1rm(st), wt = num(st.weight);
      if (v > r.best || (v === r.best && s.date < r.bestDate)) { r.best = v; r.bestDate = s.date; r.bestSet = st; }
      if (wt > r.heavy || (wt === r.heavy && num(st.reps) > r.heavyReps)) { r.heavy = wt; r.heavyDate = s.date; r.heavyReps = num(st.reps); }
      prs.set(e.name, r);
    })));
    const prList = [...prs.values()].filter(r => r.best > 0).sort((a, b) => b.best - a.best);
    html += `<div class="card"><div class="card-h"><b>Personal records</b><span>All time${p.mode !== 'all' ? ' · ' + MODES[p.mode] : ''}</span></div>
      ${prList.length ? prList.map(r => `<div class="pr-row">${icoHTML(r.name, true)}<div class="mid"><div class="t">${esc(r.name)}</div><div class="s">Heaviest ${fmtW(r.heavy)} ${unit()} × ${r.heavyReps} · ${shortDate(r.heavyDate)}</div></div><div class="r"><b>${fmtW(r.best)}</b><small>e1RM · ${shortDate(r.bestDate)}</small></div></div>`).join('') : '<div class="muted-note" style="padding-bottom:8px">Records appear once you log weighted sets.</div>'}
    </div>`;

    // totals (all time, all modes)
    const solo = all.filter(s => s.mode === 'solo').length, buddy = all.length - solo;
    const pct = all.length ? Math.round(solo / all.length * 100) : 0;
    html += `<div class="section-title">All-time totals</div>
      <div class="totals">
        <div class="card"><div class="stat-label">Sessions</div><div class="stat-val" style="font-size:26px">${all.length}</div></div>
        <div class="card"><div class="stat-label">Total volume</div><div class="stat-val" style="font-size:26px">${fmtShort(all.reduce((a, s) => a + sessVol(s), 0))}<small style="font-size:14px;color:var(--muted);margin-left:4px">${unit()}</small></div></div>
        <div class="card wide"><div class="stat-label">Solo vs. Buddy</div>
          <div class="split-bar"><div style="width:${pct}%"></div><div style="width:${all.length ? 100 - pct : 0}%"></div></div>
          <div class="split-lbl"><span>${I.person.replace('<svg', '<svg width="15" height="15" style="display:inline;vertical-align:-2px;margin-right:4px"')}Solo ${solo} (${pct}%)</span><span>${I.people.replace('<svg', '<svg width="15" height="15" style="display:inline;vertical-align:-2px;margin-right:4px"')}Buddy ${buddy} (${all.length ? 100 - pct : 0}%)</span></div></div>
      </div>`;
    $('#view-progress').innerHTML = html;
  }

  /* =========================================================
     Settings view
     ========================================================= */
  function renderSettings() {
    const u = unit();
    $('#view-settings').innerHTML = `
      <div class="section-title">Units</div>
      <div class="seg" id="unit-seg"><button data-unit="lb" class="${u === 'lb' ? 'on' : ''}">lb</button><button data-unit="kg" class="${u === 'kg' ? 'on' : ''}">kg</button></div>
      <p class="muted-note" style="margin-top:-8px">Changes the unit label only. Existing numbers are not converted.</p>

      <div class="section-title">Your data</div>
      <div class="group">
        <button class="grow" data-cmd="export-xlsx"><span class="gi">${I.down}</span><span class="gl">Export as Excel (.xlsx)</span><span class="chev"></span></button>
        <button class="grow" data-cmd="export-csv"><span class="gi">${I.down}</span><span class="gl">Export as CSV</span><span class="chev"></span></button>
        <button class="grow" data-cmd="import"><span class="gi">${I.up}</span><span class="gl">Import .xlsx or .csv<small>Preview before anything is merged</small></span><span class="chev"></span></button>
        <button class="grow" data-cmd="template-xlsx"><span class="gi">${I.file}</span><span class="gl">Download blank template (.xlsx)</span><span class="chev"></span></button>
        <button class="grow" data-cmd="template-csv"><span class="gi">${I.file}</span><span class="gl">Download blank template (.csv)</span><span class="chev"></span></button>
      </div>
      <p class="muted-note">${state.sessions.length} session${state.sessions.length === 1 ? '' : 's'} stored on this device only. Export regularly as a backup.</p>

      <div class="section-title">Danger zone</div>
      <div class="group"><button class="grow danger" data-cmd="clear"><span class="gi" style="color:var(--danger)">${I.trash}</span><span class="gl">Clear all data</span></button></div>
      <p class="muted-note">LiftPal · estimated 1RM uses the Epley formula: weight × (1 + reps ÷ 30). Single-rep sets use the weight lifted.</p>`;
  }

  function renderAll() {
    renderFeed();
    if (state.tab === 'progress') renderProgress();
    if (state.tab === 'settings') renderSettings();
  }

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

  /* =========================================================
     Sheets
     ========================================================= */
  const sheetStack = [];
  function openSheet({ html = '', short = false } = {}) {
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap';
    wrap.innerHTML = `<div class="sheet-backdrop"></div><div class="sheet${short ? ' short' : ''}">${html}</div>`;
    $('#sheets').appendChild(wrap);
    const api = {
      wrap, el: wrap.querySelector('.sheet'), beforeClose: null, onClose: null,
      setHTML(h) { this.el.innerHTML = h; },
      close(force) { closeSheet(api, force); }
    };
    sheetStack.push(api);
    wrap.querySelector('.sheet-backdrop').addEventListener('click', () => api.close());
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
    document.body.style.overflow = 'hidden';
    return api;
  }
  function closeSheet(api, force) {
    if (!force && api.beforeClose && api.beforeClose() === false) return;
    const i = sheetStack.indexOf(api); if (i < 0) return;
    sheetStack.splice(i, 1);
    api.wrap.classList.remove('open');
    setTimeout(() => api.wrap.remove(), 330);
    if (!sheetStack.length) document.body.style.overflow = '';
    if (api.onClose) api.onClose();
  }
  const sheetHead = (left, title, sub, right) => `<div class="sheet-head">${left}<div class="ttl"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>${right}</div>`;
  const closeBtn = (act = 'close') => `<button class="circle" data-act="${act}" aria-label="Close">${I.x}</button>`;
  const spacer = '<span style="width:50px;flex:0 0 auto"></span>';

  /* =========================================================
     Log / edit workout
     ========================================================= */
  function lastPerformance(name, draft) {
    const key = sortKey(draft); const lname = name.toLowerCase();
    for (const s of state.sessions) { // sessions sorted newest first
      if (s.id === draft.id || sortKey(s) > key) continue;
      const ex = s.exercises.find(e => e.name.toLowerCase() === lname);
      if (ex) return { date: s.date, sets: ex.sets };
    }
    return null;
  }

  function editorHTML(d, isEdit) {
    const u = unit();
    let ex = d.exercises.map((e, ei) => {
      const last = lastPerformance(e.name, d);
      const lastTxt = last ? `Last time (${shortDate(last.date)}): <em>${last.sets.slice(0, 4).map(s => `${fmtW(num(s.weight))}×${num(s.reps)}`).join(' · ')}${last.sets.length > 4 ? ` +${last.sets.length - 4}` : ''}</em>` : 'First time logging this exercise';
      const rows = e.sets.map((s, si) => {
        const ph = last && last.sets[si] ? last.sets[si] : null;
        return `<div class="set-grid" data-si="${si}">
          <span class="sn">${si + 1}</span>
          <input data-f="reps" inputmode="numeric" pattern="[0-9]*" placeholder="${ph ? num(ph.reps) : 'reps'}" value="${esc(s.reps)}" aria-label="Reps set ${si + 1}">
          <input data-f="weight" inputmode="decimal" placeholder="${ph ? fmtW(num(ph.weight)) : u}" value="${esc(s.weight)}" aria-label="Weight set ${si + 1}">
          <span class="sv">${setVol(s) ? fmtNum(setVol(s)) : '–'}</span>
          <button class="x" data-act="rm-set" aria-label="Remove set">${I.x}</button>
        </div>`;
      }).join('');
      return `<div class="ex-card" data-ei="${ei}">
        <div class="ex-head">${icoHTML(e.name, true)}<div class="nm"><b>${esc(e.name)}</b><div class="last">${lastTxt}</div></div>
          <button class="icon-btn" data-act="rm-ex" aria-label="Remove exercise">${I.trash}</button></div>
        ${e.sets.length ? `<div class="set-grid head"><span>Set</span><span style="text-align:center">Reps</span><span style="text-align:center">Weight (${u})</span><span>Volume</span><span></span></div>` : ''}
        ${rows}
        <div class="ex-actions"><button class="acc" data-act="add-set">+ Add set</button><button data-act="copy-set">Copy last set</button></div>
        <div class="ex-foot"><span>Volume<b class="xv">${fmtNum(exVol(e))} ${u}</b></span><span>Est. 1RM<b class="x1">${exBest(e) ? fmtW(exBest(e)) + ' ' + u : '–'}</b></span></div>
      </div>`;
    }).join('');

    const totalSets = d.exercises.reduce((a, e) => a + e.sets.filter(s => num(s.reps) > 0).length, 0);
    return sheetHead(closeBtn(), isEdit ? 'Edit Workout' : 'New Workout', `<span id="ed-sub">${MODES[d.mode]} session</span>`, `<button class="circle primary" data-act="save" aria-label="Save">${I.check}</button>`) + `
      <div class="sheet-body">
        <div class="seg" id="mode-seg">
          <button data-act="mode" data-v="solo" class="${d.mode === 'solo' ? 'on' : ''}">${I.person}Solo</button>
          <button data-act="mode" data-v="buddy" class="${d.mode === 'buddy' ? 'on' : ''}">${I.people}Buddy</button>
        </div>
        <div class="group">
          <div class="grow"><span class="gi">${I.tag}</span><input class="plain" data-f="name" placeholder="Session name (e.g., Push Day)" value="${esc(d.name)}" maxlength="60" autocomplete="off"></div>
          <div class="grow"><span class="gi">${I.cal}</span><span class="gl">Date</span><label class="date-pill"><input type="date" data-f="date" value="${esc(d.date)}" required></label></div>
          <div class="grow"><span class="gi">${I.clock}</span><span class="gl">Time</span><label class="date-pill"><input type="time" data-f="time" value="${esc(d.time)}"></label></div>
        </div>
        <textarea class="notes" data-f="notes" rows="2" placeholder="Notes">${esc(d.notes)}</textarea>
        <div class="total-bar">
          <div><small>Session volume</small><b id="ed-total">${fmtNum(d.exercises.reduce((a, e) => a + exVol(e), 0))} ${u}</b></div>
          <div><small>Exercises · Sets</small><b id="ed-count">${d.exercises.length} · ${totalSets}</b></div>
        </div>
        ${ex}
        <button class="add-ex" data-act="add-ex">${I.plus.replace('<svg', '<svg width="20" height="20"')}Add exercise</button>
        ${isEdit ? `<button class="btn-wide ghost" data-act="delete" style="color:var(--danger);margin-top:22px">Delete workout</button>` : ''}
      </div>`;
  }

  function openEditor(existing) {
    const isEdit = !!existing;
    const d = existing ? clone(existing) : { id: uid(), date: todayStr(), time: nowTime(), name: '', mode: state.settings.lastMode || 'solo', notes: '', exercises: [], createdAt: Date.now() };
    d.exercises.forEach(e => e.sets.forEach(s => { s.reps = s.reps === '' ? '' : String(s.reps); s.weight = (s.weight === '' || num(s.weight) === 0) ? '' : String(s.weight); }));
    const snapshot = JSON.stringify(d);
    const api = openSheet();
    const render = (focusSel) => {
      const body = api.el.querySelector('.sheet-body'); const st = body ? body.scrollTop : 0;
      api.setHTML(editorHTML(d, isEdit));
      const nb = api.el.querySelector('.sheet-body'); nb.scrollTop = st;
      if (focusSel) { const el = api.el.querySelector(focusSel); if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
    };
    render();
    api.beforeClose = () => (JSON.stringify(d) === snapshot || confirm('Discard changes to this workout?')) ? undefined : false;

    const updateNumbers = (ei) => {
      const u = unit();
      const card = api.el.querySelector(`.ex-card[data-ei="${ei}"]`); const e = d.exercises[ei];
      if (card && e) {
        $$('.set-grid[data-si]', card).forEach(row => { const s = e.sets[+row.dataset.si]; $('.sv', row).textContent = setVol(s) ? fmtNum(setVol(s)) : '–'; });
        $('.xv', card).textContent = `${fmtNum(exVol(e))} ${u}`;
        $('.x1', card).textContent = exBest(e) ? `${fmtW(exBest(e))} ${u}` : '–';
      }
      $('#ed-total', api.el).textContent = `${fmtNum(d.exercises.reduce((a, x) => a + exVol(x), 0))} ${u}`;
      $('#ed-count', api.el).textContent = `${d.exercises.length} · ${d.exercises.reduce((a, x) => a + x.sets.filter(s => num(s.reps) > 0).length, 0)}`;
    };

    api.el.addEventListener('input', ev => {
      const t = ev.target; const f = t.dataset.f; if (!f) return;
      const card = t.closest('[data-ei]');
      if (card && (f === 'reps' || f === 'weight')) {
        const ei = +card.dataset.ei, si = +t.closest('[data-si]').dataset.si;
        let v = t.value.replace(',', '.');
        v = f === 'reps' ? v.replace(/[^0-9]/g, '').slice(0, 4) : v.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 7);
        if (v !== t.value) t.value = v;
        d.exercises[ei].sets[si][f] = v;
        updateNumbers(ei);
      } else {
        d[f] = t.value;
      }
    });

    api.el.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-act]'); if (!b) return;
      const act = b.dataset.act; const card = b.closest('[data-ei]'); const ei = card ? +card.dataset.ei : -1;
      if (act === 'close') api.close();
      else if (act === 'mode') {
        d.mode = b.dataset.v;
        $$('#mode-seg button', api.el).forEach(x => x.classList.toggle('on', x.dataset.v === d.mode));
        $('#ed-sub', api.el).textContent = `${MODES[d.mode]} session`;
      }
      else if (act === 'add-ex') openPicker(name => { d.exercises.push({ name, sets: [{ reps: '', weight: '' }] }); render(`.ex-card[data-ei="${d.exercises.length - 1}"] input[data-f="reps"]`); });
      else if (act === 'rm-ex') {
        const e = d.exercises[ei];
        if (e.sets.some(s => s.reps !== '' || s.weight !== '') && !confirm(`Remove ${e.name} from this workout?`)) return;
        d.exercises.splice(ei, 1); render();
      }
      else if (act === 'add-set') { const sets = d.exercises[ei].sets; sets.push({ reps: '', weight: '' }); render(`.ex-card[data-ei="${ei}"] .set-grid[data-si="${sets.length - 1}"] input[data-f="reps"]`); }
      else if (act === 'copy-set') {
        const sets = d.exercises[ei].sets; const last = sets[sets.length - 1];
        sets.push(last ? { reps: last.reps, weight: last.weight } : { reps: '', weight: '' }); render();
      }
      else if (act === 'rm-set') { const si = +b.closest('[data-si]').dataset.si; d.exercises[ei].sets.splice(si, 1); render(); }
      else if (act === 'delete') {
        if (!confirm('Delete this workout? This cannot be undone.')) return;
        await DB.del(d.id); api.close(true); await refresh(); toast('Workout deleted');
      }
      else if (act === 'save') {
        if (!d.date) { toast('Pick a date for this workout'); return; }
        const exercises = d.exercises.map(e => ({ name: e.name, sets: e.sets.filter(s => String(s.reps).trim() !== '' || String(s.weight).trim() !== '').map(s => ({ reps: num(s.reps), weight: num(s.weight) })) })).filter(e => e.sets.length);
        if (!exercises.length) { toast('Add at least one exercise with a set'); return; }
        if (exercises.some(e => e.sets.some(s => s.reps <= 0))) { toast('Every set needs a rep count'); return; }
        const session = { id: d.id, date: d.date, time: d.time || '', name: d.name.trim() || autoName(exercises), mode: d.mode === 'buddy' ? 'buddy' : 'solo', notes: (d.notes || '').trim(), exercises, createdAt: d.createdAt || Date.now(), updatedAt: Date.now() };
        try {
          await DB.put(session);
          if (state.settings.lastMode !== session.mode) { state.settings.lastMode = session.mode; saveSettings(); }
          if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
          api.close(true); await refresh(); toast(isEdit ? 'Workout updated' : 'Workout saved');
        } catch (err) { toast('Could not save: ' + (err && err.message || err)); }
      }
    });
  }

  /* =========================================================
     Exercise picker
     ========================================================= */
  function openPicker(onPick) {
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
    const row = n => `<button class="grow" data-pick="${esc(n)}">${icoHTML(n, true)}<span class="gl">${esc(n)}</span><span class="gv" style="font-size:14px">${esc(catOf(n))}</span></button>`;
    const listHTML = () => {
      const all = catalog(); const ql = q.trim().toLowerCase();
      let h = '';
      if (ql) {
        const hits = all.filter(e => e.name.toLowerCase().includes(ql)).sort((a, b) => a.name.toLowerCase().indexOf(ql) - b.name.toLowerCase().indexOf(ql) || a.name.localeCompare(b.name));
        const exact = all.some(e => e.name.toLowerCase() === ql);
        if (!exact) {
          h += `<div class="group"><button class="grow action" data-act="create"><span class="gi">${I.plus}</span><span class="gl">Create “${esc(q.trim())}”</span></button>
            ${creating ? `<div class="muted-note" style="padding:2px 18px 8px">Choose a muscle group:</div><div class="cat-chips">${Object.keys(CATS).map(c => `<button class="cat-chip" data-cat="${esc(c)}"><i style="background:${CATS[c].color}"></i>${esc(c)}</button>`).join('')}</div>` : ''}</div>`;
        }
        h += hits.length ? `<div class="group">${hits.map(e => row(e.name)).join('')}</div>` : '';
      } else {
        if (recent.length) h += `<div class="section-title" style="margin-top:6px">Recent</div><div class="group">${recent.map(row).join('')}</div>`;
        const byCat = {}; all.forEach(e => (byCat[e.cat] = byCat[e.cat] || []).push(e.name));
        Object.keys(CATS).forEach(c => { if (byCat[c]) h += `<div class="section-title">${esc(c)}</div><div class="group">${byCat[c].sort((a, b) => a.localeCompare(b)).map(row).join('')}</div>`; });
      }
      return h;
    };
    api.setHTML(sheetHead(closeBtn(), 'Add Exercise', 'Search or create your own', spacer) + `
      <div class="sheet-body">
        <label class="picker-search">${I.search}<input id="pick-q" type="search" placeholder="Search exercises" autocomplete="off" enterkeyhint="done"></label>
        <div id="pick-list">${listHTML()}</div>
      </div>`);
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
        state.customExercises.push({ name, cat: t.dataset.cat });
        await DB.set('customExercises', state.customExercises);
        api.close(true); onPick(name);
      }
    });
  }

  /* =========================================================
     Session detail
     ========================================================= */
  function openDetail(id) {
    const s = state.sessions.find(x => x.id === id); if (!s) return;
    const u = unit();
    const bestAll = Math.max(0, ...s.exercises.map(exBest));
    const exHTML = s.exercises.map(e => {
      const b = exBest(e);
      return `<div class="ex-card">
        <div class="ex-head">${icoHTML(e.name, true)}<div class="nm"><b>${esc(e.name)}</b><div class="last">${e.sets.length} set${e.sets.length === 1 ? '' : 's'}</div></div></div>
        ${e.sets.map((st, i) => `<div class="dset"><span class="sn" style="width:26px;height:26px;border-radius:50%;background:var(--card3);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700">${i + 1}</span>
          <span class="w">${num(st.weight) ? `${fmtW(num(st.weight))} ${u}` : 'Bodyweight'} × ${num(st.reps)}${b > 0 && e1rm(st) === b ? '<span class="best-tag">Best</span>' : ''}</span>
          <span class="v">${fmtNum(setVol(st))} ${u}</span><span class="r">1RM ${e1rm(st) ? fmtW(e1rm(st)) : '–'}</span></div>`).join('')}
        <div class="ex-foot"><span>Volume<b>${fmtNum(exVol(e))} ${u}</b></span><span>Est. 1RM<b>${b ? fmtW(b) + ' ' + u : '–'}</b></span></div>
      </div>`;
    }).join('');
    const api = openSheet({
      html: sheetHead(closeBtn(), esc(s.name), longDate(s.date), `<button class="circle text" data-act="edit">Edit</button>`) + `
      <div class="sheet-body">
        <div class="detail-meta">
          <span class="chip ${s.mode === 'buddy' ? 'buddy' : ''}">${modeIcon(s.mode)}${MODES[s.mode]}</span>
          ${s.time ? `<span class="chip">${I.clock}${fmtTime(s.time)}</span>` : ''}
          <span class="chip">${I.dumbbell}${s.exercises.length} exercise${s.exercises.length === 1 ? '' : 's'} · ${sessSets(s)} sets</span>
        </div>
        <div class="total-bar">
          <div><small>Total volume</small><b>${fmtNum(sessVol(s))} ${u}</b></div>
          <div><small>Best est. 1RM</small><b>${bestAll ? fmtW(bestAll) + ' ' + u : '–'}</b></div>
        </div>
        ${s.notes ? `<div class="notes-box">${esc(s.notes)}</div>` : ''}
        ${exHTML}
        <button class="btn-wide ghost" data-act="delete" style="color:var(--danger);margin-top:8px">Delete workout</button>
      </div>`
    });
    api.el.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'close') api.close();
      else if (b.dataset.act === 'edit') { api.close(true); setTimeout(() => openEditor(s), 120); }
      else if (b.dataset.act === 'delete') {
        if (!confirm('Delete this workout? This cannot be undone.')) return;
        await DB.del(s.id); api.close(true); await refresh(); toast('Workout deleted');
      }
    });
  }

  /* =========================================================
     Filter + menu sheets
     ========================================================= */
  function openFilterSheet() {
    const api = openSheet({ short: true });
    const render = () => {
      const f = state.feed;
      api.setHTML(sheetHead(closeBtn(), 'Filters', '', `<button class="circle text" data-act="reset">Reset</button>`) + `
        <div class="sheet-body">
          <div class="section-title" style="margin-top:4px">Period</div>
          <div class="group">${Object.entries(PERIODS).map(([k, v]) => `<button class="grow" data-period="${k}"><span class="gi">${I.cal}</span><span class="gl">${v}</span>${f.period === k ? `<span class="check">${I.check.replace('<svg', '<svg width="20" height="20"')}</span>` : ''}</button>`).join('')}</div>
          <div class="section-title">Workout type</div>
          <div class="group">${Object.entries(MODES).map(([k, v]) => `<button class="grow" data-mode="${k}"><span class="gi">${k === 'all' ? I.list : k === 'solo' ? I.person : I.people}</span><span class="gl">${v}</span>${f.mode === k ? `<span class="check">${I.check.replace('<svg', '<svg width="20" height="20"')}</span>` : ''}</button>`).join('')}</div>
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
      <div class="sheet-body">
        <div class="group">
          <button class="grow" data-cmd="export-xlsx"><span class="gi">${I.down}</span><span class="gl">Export as Excel (.xlsx)</span></button>
          <button class="grow" data-cmd="export-csv"><span class="gi">${I.down}</span><span class="gl">Export as CSV</span></button>
          <button class="grow" data-cmd="import"><span class="gi">${I.up}</span><span class="gl">Import .xlsx or .csv</span></button>
          <button class="grow" data-cmd="template-xlsx"><span class="gi">${I.file}</span><span class="gl">Download blank template</span></button>
        </div>
      </div>` });
    api.el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-act],[data-cmd]'); if (!b) return;
      if (b.dataset.act === 'close') return api.close();
      api.close(true); runCommand(b.dataset.cmd);
    });
  }

  /* =========================================================
     Export / import
     ========================================================= */
  const headers = () => ['SessionID', 'Date', 'Time', 'SessionName', 'Mode', 'Exercise', 'SetNumber', 'Reps', `Weight (${unit()})`, 'SetVolume', 'Est1RM', 'SessionNotes'];
  const COL_WIDTHS = [18, 12, 8, 22, 8, 26, 10, 7, 12, 11, 9, 40];
  function exportRows() {
    const rows = [headers()];
    state.sessions.slice().sort((a, b) => sortKey(a).localeCompare(sortKey(b))).forEach(s => s.exercises.forEach(e => e.sets.forEach((st, i) => {
      rows.push([s.id, s.date, s.time || '', s.name, s.mode === 'buddy' ? 'Buddy' : 'Solo', e.name, i + 1, num(st.reps), num(st.weight), Math.round(setVol(st) * 10) / 10, Math.round(e1rm(st) * 10) / 10, s.notes || '']);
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

  // ---- import parsing ----
  const normKey = h => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');
  function normDate(v) {
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'number') {
      if (v > 20000 && v < 80000) { const d = new Date(Math.round((Math.floor(v) - 25569) * DAY)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; }
      return '';
    }
    const s = String(v).trim(); let m;
    if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s))) return valid(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(s))) return valid(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[1], +m[2]);
    if (/^\d{5}(\.\d+)?$/.test(s)) return normDate(Number(s));
    const t = Date.parse(s); if (!isNaN(t)) return ymd(new Date(t));
    return '';
    function valid(y, mo, d) { const dt = new Date(y, mo - 1, d); return dt.getMonth() === mo - 1 && dt.getDate() === d ? ymd(dt) : ''; }
  }
  function normTime(v) {
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'number') { const frac = v - Math.floor(v); const mins = Math.round(frac * 1440) % 1440; return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`; }
    const s = String(v).trim(); const m = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?\.?\s*m?\.?$/i.exec(s);
    if (!m) { if (/^0?\.\d+$/.test(s)) return normTime(Number(s)); return ''; }
    let h = +m[1]; const mi = +m[2];
    if (m[3]) { const pm = m[3].toLowerCase() === 'p'; if (h === 12) h = pm ? 12 : 0; else if (pm) h += 12; }
    return h < 24 && mi < 60 ? `${pad(h)}:${pad(mi)}` : '';
  }

  function rowsToSessions(rows) {
    if (!rows.length) throw new Error('The file is empty.');
    const hdr = rows[0].map(normKey);
    const find = (...keys) => hdr.findIndex(h => keys.some(k => typeof k === 'string' ? h === k : k.test(h)));
    const c = {
      id: find('sessionid', 'id'), date: find('date'), time: find('time'), name: find('sessionname', 'session', 'name', 'workout'),
      mode: find('mode', 'type'), ex: find('exercise', 'exercisename'), setn: find('setnumber', 'set', 'setno'),
      reps: find('reps', 'rep', 'repetitions'), weight: find(/^weight/), notes: find('sessionnotes', 'notes', 'note')
    };
    const missing = [['Date', c.date], ['Exercise', c.ex], ['Reps', c.reps]].filter(x => x[1] < 0).map(x => x[0]);
    if (missing.length) throw new Error(`Missing column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Use the LiftPal template headers.`);
    const get = (r, i) => i < 0 ? '' : (r[i] ?? '');
    const map = new Map(); let skipped = 0;
    rows.slice(1).forEach((r, idx) => {
      const exName = String(get(r, c.ex)).trim().replace(/\s+/g, ' ');
      const date = normDate(get(r, c.date)); const reps = num(get(r, c.reps));
      if (!exName || !date || reps <= 0) { skipped++; return; }
      const time = normTime(get(r, c.time)); const name = String(get(r, c.name)).trim();
      const sid = String(get(r, c.id)).trim() || `IMP-${date}-${time.replace(':', '')}-${name.replace(/[^A-Za-z0-9]/g, '').slice(0, 20) || 'W'}`;
      if (!map.has(sid)) map.set(sid, { id: sid, date, time, name, mode: /buddy/i.test(String(get(r, c.mode))) ? 'buddy' : 'solo', notes: '', exercises: [], _ex: new Map() });
      const s = map.get(sid);
      const note = String(get(r, c.notes)).trim(); if (note && !s.notes) s.notes = note;
      const key = exName.toLowerCase();
      if (!s._ex.has(key)) { const e = { name: exName, sets: [] }; s._ex.set(key, e); s.exercises.push(e); }
      s._ex.get(key).sets.push({ reps, weight: num(get(r, c.weight)), _n: num(get(r, c.setn)) || 1e6 + idx });
    });
    const sessions = [...map.values()].map(s => {
      s.exercises.forEach(e => { e.sets.sort((a, b) => a._n - b._n); e.sets.forEach(x => delete x._n); });
      delete s._ex; if (!s.name) s.name = autoName(s.exercises);
      s.createdAt = Date.now(); s.updatedAt = Date.now();
      return s;
    });
    return { sessions, skipped };
  }
  const canon = s => JSON.stringify([s.date, s.time || '', s.name, s.mode, s.notes || '', s.exercises.map(e => [e.name, e.sets.map(x => [num(x.reps), num(x.weight)])])]);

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
    const item = (s, tag, cls) => `<div class="grow full"><span class="gl">${esc(s.name)}<small>${shortDate(s.date)} ${s.date.slice(0, 4)} · ${s.exercises.length} exercise${s.exercises.length === 1 ? '' : 's'} · ${(n => `${n} set${n === 1 ? '' : 's'}`)(s.exercises.reduce((a, e) => a + e.sets.length, 0))} · ${MODES[s.mode]}</small></span><span class="tag ${cls}">${tag}</span></div>`;
    const list = (arr, tag, cls) => arr.slice(0, 60).map(s => item(s, tag, cls)).join('') + (arr.length > 60 ? `<div class="grow full"><span class="gl" style="color:var(--muted)">…and ${arr.length - 60} more</span></div>` : '');
    const api = openSheet();
    const count = () => news.length + (overwrite ? upds.length : 0);
    const render = () => api.setHTML(sheetHead(closeBtn(), 'Import Preview', esc(fname), spacer) + `
      <div class="sheet-body">
        <div class="imp-stats"><div><b style="color:var(--good)">${news.length}</b><small>New</small></div><div><b style="color:#ff9f0a">${upds.length}</b><small>Updated</small></div><div><b>${dups.length}</b><small>Duplicates</small></div></div>
        ${skipped ? `<p class="muted-note" style="margin:-4px 0 12px">${skipped} row${skipped === 1 ? '' : 's'} skipped (missing date, exercise or reps).</p>` : ''}
        ${upds.length ? `<label class="toggle-row"><span style="flex:1">Overwrite ${upds.length} existing session${upds.length === 1 ? '' : 's'} with the imported version<small style="display:block;color:var(--muted);font-size:13px;margin-top:3px">Off = keep what's on this device</small></span><span class="switch"><input type="checkbox" id="ow" ${overwrite ? 'checked' : ''}><span></span></span></label>` : ''}
        ${news.length || upds.length || dups.length ? `<div class="group">${list(news, 'New', 'new')}${list(upds, 'Updated', 'upd')}${list(dups, 'Duplicate', 'dup')}</div>` : '<div class="empty" style="margin:0 0 14px"><b>No workouts found</b>Check that the file uses the template columns.</div>'}
        <button class="btn-wide" data-act="go" ${count() ? '' : 'disabled'}>${count() ? `Import ${count()} session${count() === 1 ? '' : 's'}` : 'Nothing new to import'}</button>
        <button class="btn-wide ghost" data-act="close" style="margin-top:10px">Cancel</button>
      </div>`);
    render();
    api.el.addEventListener('change', e => { if (e.target.id === 'ow') { overwrite = e.target.checked; const st = api.el.querySelector('.sheet-body').scrollTop; render(); api.el.querySelector('.sheet-body').scrollTop = st; } });
    api.el.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'close') return api.close();
      if (b.dataset.act === 'go') {
        const toWrite = [...news, ...(overwrite ? upds : [])];
        try {
          await DB.putMany(toWrite); api.close(true); await refresh();
          toast(`Imported ${news.length} new${overwrite && upds.length ? `, updated ${upds.length}` : ''}`);
        } catch (err) { toast('Import failed: ' + (err && err.message || err)); }
      }
    });
  }

  /* =========================================================
     Wiring
     ========================================================= */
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
    renderFeed();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
    // Refresh "Today"/streak labels when the app returns to the foreground on a new day
    let lastDay = todayStr();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && todayStr() !== lastDay) { lastDay = todayStr(); renderAll(); } });
  }

  // Minimal hooks for automated testing / debugging from the console
  window.LiftPal = { state, DB, refresh, rowsToSessions, normDate, normTime, exportRows, e1rm };
  init();
})();
