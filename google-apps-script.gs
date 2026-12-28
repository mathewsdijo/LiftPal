/**
 * LiftPal ⇄ Google Sheet sync
 * 1. Open your Google Sheet → Extensions → Apps Script → paste this whole file.
 * 2. Change SYNC_KEY below to your own secret word (enter the same word in the app).
 * 3. Deploy → New deployment → type "Web app" → Execute as: Me → Who has access: Anyone → Deploy.
 * 4. Copy the Web app URL (ends with /exec) into LiftPal → Settings → Sheet link.
 * After editing this script later, use Deploy → Manage deployments → Edit → Version: New version.
 */
const SYNC_KEY = 'change-me';
const SHEET_NAME = 'Workouts';
const TEXT_COLUMNS = ['SessionID', 'Date', 'Time', 'PlatesPerSide', 'UpdatedAt'];

function doGet(e) {
  if (!e || !e.parameter || e.parameter.key !== SYNC_KEY) return out_({ ok: false, error: 'Wrong sync key' });
  return out_({ ok: true, rows: readAll_() });
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'Bad request' }); }
  if (body.key !== SYNC_KEY) return out_({ ok: false, error: 'Wrong sync key' });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_();
    const data = readAll_();
    const header = data.length ? data[0].map(String) : [];
    (body.header || []).forEach(function (h) { if (header.indexOf(h) < 0) header.push(h); });
    const idCol = header.indexOf('SessionID');
    const drop = {};
    (body.upsertIds || []).concat(body.deleteIds || []).forEach(function (id) { drop[String(id)] = true; });
    const kept = data.slice(1)
      .filter(function (r) { return !(idCol >= 0 && drop[String(r[idCol])]); })
      .map(function (r) { return header.map(function (h, i) { return i < r.length ? r[i] : ''; }); });
    const added = (body.rows || []).map(function (r) {
      return header.map(function (h) { const i = body.header.indexOf(h); return i < 0 || r[i] === null || r[i] === undefined ? '' : r[i]; });
    });
    const all = [header].concat(kept, added);
    sh.clearContents();
    TEXT_COLUMNS.forEach(function (name) {
      const c = header.indexOf(name);
      if (c >= 0) sh.getRange(1, c + 1, Math.max(all.length, 2), 1).setNumberFormat('@');
    });
    sh.getRange(1, 1, all.length, header.length).setValues(all);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, header.length).setFontWeight('bold');
    return out_({ ok: true, rows: all.length - 1 });
  } finally {
    lock.releaseLock();
  }
}

function readAll_() {
  const sh = sheet_();
  const last = sh.getLastRow(), cols = sh.getLastColumn();
  if (last < 1 || cols < 1) return [];
  const vals = sh.getRange(1, 1, last, cols).getValues();
  const header = vals[0].map(String);
  const tz = Session.getScriptTimeZone();
  return vals
    .filter(function (r) { return r.some(function (v) { return v !== '' && v !== null; }); })
    .map(function (r) {
      return r.map(function (v, i) {
        if (v instanceof Date) {
          if (/^time$/i.test(header[i])) return Utilities.formatDate(v, tz, 'HH:mm');
          if (/^updatedat$/i.test(header[i])) return v.toISOString();
          return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
        }
        return v;
      });
    });
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
