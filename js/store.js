/* Deedholm storage. Keeps a copy in this browser, and, when the page runs inside Claude, syncs a private copy to the person's account.
   The village is one document; deeds are grouped by month so two devices can both add to them safely. */
(function () {
'use strict';
const KEY = 'deedholm.v1', St = { mode: 'local', status: 'saved', onRemote: () => {}, onStatus: () => {} };
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const plain = v => JSON.parse(JSON.stringify(v)), month = l => l.d.slice(0, 7);
let col = null, months = null, timer = 0, busy = false, again = false, S = null, logs = [], dirtyState = false; const dirty = new Set(), say = s => { St.status = s; St.onStatus(s); };
St.draft = d => d === undefined ? read(KEY + '.draft') : write(KEY + '.draft', d);
St.local = () => { const v = read(KEY); return v && v.S ? v : null; };
/* union of two lists of deeds; the newer edit of the same deed wins */
St.merge = (a, b) => { const m = new Map(a.map(l => [l.id, l])); let changed = false; for (const l of b) { const o = m.get(l.id); if (!o || (l.u || 0) > (o.u || 0)) { m.set(l.id, l); changed = true; } } return { list: [...m.values()].sort((x, y) => x.t - y.t), changed }; };
St.save = function (state, list, touched) { S = state; logs = list; S.rev++; dirtyState = true; for (const l of touched || []) dirty.add(month(l)); if (!write(KEY, { S, logs }) && !col) say('full'); if (col) { say('saving'); clearTimeout(timer); timer = setTimeout(flush, 700); } };
async function flush() {
  if (!col) return; if (busy) { again = true; return; } busy = true;
  try { if (dirtyState) { dirtyState = false; await col.doc('village').set(plain(S)); } for (const m of [...dirty]) { dirty.delete(m); const o = {}; for (const l of logs) if (month(l) === m) o[l.id] = l; try { await months.doc(m).set(plain({ logs: o })); } catch (e) { dirty.add(m); throw e; } } say('saved'); }
  catch (e) { dirtyState = true; say('offline'); clearTimeout(timer); if (e && (e.code === 'unavailable' || e.code === 'resource_exhausted')) timer = setTimeout(flush, 15000 + Math.random() * 5000); }
  busy = false; if (again) { again = false; flush(); }
}
/* Resolves with {state, logs} from the account, or null when there is no account storage here. */
St.connect = async function (current) {
  if (!window.claude || !window.claude.use) return null; let db, user;
  try { [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); } catch (e) { return null; } if (!db || !user) return null; const id = await user.id(); if (!id) return null;
  const c = db.collection('data/users/' + id), m = db.collection('data/users/' + id + '/lists/deeds'); say('saving'); let first = true, village, deeds, done; const got = new Promise(r => { done = r; }), list = s => s.docs.flatMap(d => Object.values((d.data() || {}).logs || {}));
  const ready = () => { if (first && village !== undefined && deeds !== undefined) { first = false; clearTimeout(t); col = c; months = m; St.mode = 'account'; say('saved'); done({ state: village, logs: deeds }); } }, t = setTimeout(() => { if (first) say('offline'); done(null); }, 10000);
  c.doc('village').onSnapshot(s => { if (s.metadata.fromCache) return; const v = s.exists ? plain(s.data()) : null; if (first) { village = v; ready(); } else if (v && !s.metadata.hasPendingWrites) St.onRemote({ state: v }); }, () => { say('offline'); done(null); });
  m.onSnapshot(s => { if (s.metadata.fromCache) return; const l = plain(list(s)); if (first) { deeds = l; ready(); } else if (!s.metadata.hasPendingWrites) St.onRemote({ logs: l }); }, () => { say('offline'); done(null); });
  const r = await got; if (first) { /* answered too late: keep playing locally, and hand the account copy over when it arrives */ got.late = true; const wait = setInterval(() => { if (village !== undefined && deeds !== undefined) { clearInterval(wait); first = false; col = c; months = m; St.mode = 'account'; say('saved'); St.onRemote({ state: village, logs: deeds, late: true }); } }, 1000); } return r;
};
St.markAll = l => { for (const x of l) dirty.add(month(x)); };
St.file = async function (name, text, type) { if (window.claude && window.claude.use) { const d = await window.claude.use('downloads'); if (!d) return 'no'; try { await d.save({ filename: name, data: new Blob([text], { type }) }); return 'ok'; } catch (e) { return 'declined'; } } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return 'ok'; };
addEventListener('pagehide', () => { if (S) write(KEY, { S, logs }); });
window.Store = St;
})();
