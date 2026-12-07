'use strict';
// Keeps the SQLite file safe on hosts with a temporary disk: snapshots it into a Turso (libSQL) database over HTTPS.
// Restores the snapshot on start when the local file is missing. Enabled only when TURSO_URL and TURSO_TOKEN are set.
const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');
const URL_ = (process.env.TURSO_URL || '').replace(/^libsql:\/\//, 'https://').replace(/\/$/, '');
const TOKEN = process.env.TURSO_TOKEN || '';
const CHUNK = 512 * 1024;
const enabled = !!(URL_ && TOKEN);
const arg = v => v === null ? { type: 'null' } : typeof v === 'number' ? { type: 'integer', value: String(v) } : Buffer.isBuffer(v) ? { type: 'blob', base64: v.toString('base64') } : { type: 'text', value: String(v) };
async function pipe(stmts) {
  const body = { requests: [...stmts.map(s => ({ type: 'execute', stmt: { sql: s[0], args: (s[1] || []).map(arg) } })), { type: 'close' }] };
  const r = await fetch(URL_ + '/v2/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('turso http ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const j = await r.json(); const out = [];
  for (const x of j.results) { if (x.type === 'error') throw new Error('turso ' + JSON.stringify(x.error).slice(0, 200)); if (x.response?.type === 'execute') out.push(x.response.result); }
  return out;
}
const SCHEMA = [['CREATE TABLE IF NOT EXISTS snap_chunks(i INTEGER PRIMARY KEY, h TEXT, data BLOB)'], ['CREATE TABLE IF NOT EXISTS snap_meta(k TEXT PRIMARY KEY, v TEXT)']];
async function restore(dbPath) {
  if (!enabled) return 'disabled';
  if (fs.existsSync(dbPath)) return 'local file present';
  await pipe(SCHEMA);
  const [m] = await pipe([["SELECT v FROM snap_meta WHERE k='count'"]]);
  if (!m.rows.length) return 'no snapshot yet';
  const n = +m.rows[0][0].value; const parts = [];
  for (let i = 0; i < n; i += 4) {
    const [r] = await pipe([['SELECT i, data FROM snap_chunks WHERE i >= ? AND i < ? ORDER BY i', [i, i + 4]]]);
    for (const row of r.rows) parts.push(Buffer.from(row[1].base64, 'base64'));
  }
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const buf = Buffer.concat(parts);
  fs.writeFileSync(dbPath, buf);
  const chk = new (require('node:sqlite').DatabaseSync)(dbPath);
  const rows = chk.prepare('SELECT COUNT(*) c FROM users').get().c; chk.close();
  if (rows < 1) { fs.rmSync(dbPath, { force: true }); throw new Error('restored snapshot has no users - refusing to start empty'); }
  return 'restored ' + n + ' chunks, ' + rows + ' users';
}
let last = new Map(), timer = null, running = false, dirty = false, db = null, dbPath = '', lastOk = null;
async function snapshot(force = false) {
  if (!enabled || !db) return;
  if (running) { dirty = true; return; }
  running = true; dirty = false;
  const tmp = dbPath + '.snap'; try { fs.rmSync(tmp, { force: true }); db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
    const buf = fs.readFileSync(tmp); fs.rmSync(tmp, { force: true });
    const n = Math.ceil(buf.length / CHUNK); const ch = [];
    for (let i = 0; i < n; i++) { const b = buf.subarray(i * CHUNK, (i + 1) * CHUNK); const h = crypto.createHash('sha1').update(b).digest('hex'); if (last.get(i) !== h) ch.push([i, h, b]); }
    await pipe(SCHEMA);
    let localMembers = 0; try { localMembers = db.prepare('SELECT COUNT(*) c FROM members').get().c; } catch (e) {}
    const [meta] = await pipe([["SELECT v FROM snap_meta WHERE k='members'"]]);
    const remoteMembers = meta && meta.rows.length ? +meta.rows[0][0].value || 0 : 0;
    if (!force && localMembers === 0 && remoteMembers > 0) { console.error('snapshot aborted: local members=0 but remote has ' + remoteMembers + ' - not clobbering'); last = new Map(); return; }
    for (let i = 0; i < ch.length; i += 3) await pipe(ch.slice(i, i + 3).map(([k, h, b]) => ['INSERT OR REPLACE INTO snap_chunks(i,h,data) VALUES(?,?,?)', [k, h, b]]));
    await pipe([['DELETE FROM snap_chunks WHERE i >= ?', [n]], ["INSERT OR REPLACE INTO snap_meta(k,v) VALUES('count',?)", [String(n)]], ["INSERT OR REPLACE INTO snap_meta(k,v) VALUES('at',?)", [new Date().toISOString()]], ["INSERT OR REPLACE INTO snap_meta(k,v) VALUES('members',?)", [String(localMembers)]]]);
    ch.forEach(([k, h]) => last.set(k, h)); lastOk = new Date().toISOString();
  } catch (e) { console.error('snapshot failed:', e.message); dirty = true; last = new Map(); } finally { running = false; }
  if (dirty) schedule(15000);
}
function schedule(ms = 4000) { if (!enabled || timer) return; timer = setTimeout(() => { timer = null; snapshot(); }, ms); }
function init(d, p) { db = d; dbPath = p; if (enabled) { setInterval(() => snapshot(), 5 * 60e3).unref(); const bye = async () => { try { await snapshot(); } finally { process.exit(0); } }; process.on('SIGTERM', bye); process.on('SIGINT', bye); schedule(2000); } }
module.exports = { restore, init, schedule, snapshot, enabled, status: () => ({ enabled, lastOk }) };
