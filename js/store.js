/* Deedholm storage. Always keeps a copy in this browser; when a place to sync is linked (an account, or Claude), keeps that up to date too.
   With an account the game is phone first: everything lives here, and one small squeezed copy goes to the account a few seconds after a session, or within two minutes of other changes.
   Inside Claude (and for accounts whose server still has the old rules) the village is one document and deeds are grouped by month. */
(function () {
'use strict';
const KEY = window.DEEDHOLM_KEY || 'deedholm.v1', St = { mode: 'local', status: 'saved', onRemote: () => {}, onStatus: () => {} };
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const plain = v => JSON.parse(JSON.stringify(v)), month = l => l.d.slice(0, 7);
let at = null, timer = 0, due = 0, soon = false, big = false, sent = 0, busy = false, again = false, S = null, logs = [], dirtyState = false; const dirty = new Set(), say = s => { St.status = s; St.onStatus(s); };
St.draft = d => d === undefined ? read(KEY + '.draft') : write(KEY + '.draft', d);
St.local = () => { const v = read(KEY); return v && v.S ? v : null; }; St.keep = (k, v) => v === undefined ? read(KEY + '.' + k) : write(KEY + '.' + k, v);
St.forget = () => { S = null; try { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '.draft'); } catch (e) { } };
/* union of two lists of deeds; the newer edit of the same deed wins */
St.merge = (a, b) => { const m = new Map(a.map(l => [l.id, l])); let changed = false; for (const l of b) { const o = m.get(l.id); if (!o || (l.u || 0) > (o.u || 0)) { m.set(l.id, l); changed = true; } } return { list: [...m.values()].sort((x, y) => x.t - y.t), changed }; };
St.save = function (state, list, touched) { S = state; logs = list; S.rev++; dirtyState = true; for (const l of touched || []) dirty.add(month(l)); if (!write(KEY, { S, logs }) && !at) say('full'); if (!at) return; say('saving'); if (at.push) plan(soon || (touched && touched.length) ? 4000 : S.ses ? 6e5 : 12e4); else if (!timer) timer = setTimeout(flush, at.delay); };
/* send by then at the latest */
const plan = ms => { const t = Date.now() + ms; if (timer && due <= t) return; clearTimeout(timer); due = t; timer = setTimeout(flush, ms); };
St.soon = () => { soon = true; if (at && at.push && dirtyState) plan(4000); };
async function flush() {
  clearTimeout(timer); timer = 0; if (!at || !S) return; if (St.hold) { timer = setTimeout(flush, 1000); return; } if (busy) { again = true; return; } busy = true; if (at.push) { await send(); busy = false; if (again) { again = false; if (dirtyState || dirty.size) await flush(); } return; }
  try { if (dirtyState) { dirtyState = false; await at.saveVillage(plain(S)); } for (const m of [...dirty]) { dirty.delete(m); const o = {}; for (const l of logs) if (month(l) === m) o[l.id] = l; try { await at.saveMonth(m, plain(o)); } catch (e) { dirty.add(m); throw e; } } say('saved'); }
  catch (e) { dirtyState = true; say('offline'); if (!e || !/invalid|denied/.test(e.code || '')) timer = setTimeout(flush, 15000 + Math.random() * 5000); }
  busy = false; if (again) { again = false; flush(); }
}
/* what the game holds after a copy from elsewhere was joined in. Without this an older list could be sent next */
St.have = (state, list) => { S = state; logs = list; write(KEY, { S, logs }); };
St.flush = flush;
/* before signing out: true when everything has arrived */
St.settle = async () => { for (let i = 0; i < 20 && at; i++) { if (!dirtyState && !dirty.size && !busy) return true; if (!busy) await flush(); await new Promise(r => setTimeout(r, 500)); } return !at; };
/* the whole village in one go. If another device has sent something newer, that is joined in first, and the result goes next time */
async function send() {
  if (!dirtyState && !dirty.size) return; const had = [...dirty]; dirtyState = soon = false; dirty.clear();
  try { const other = await at.push(plain(S), plain(logs)); if (other) { St.hold = true; St.onRemote({ ...other, late: true }); if (dirtyState) plan(1500); } sent = Date.now(); say('saved'); }
  catch (e) { dirtyState = true; for (const m of had) dirty.add(m); const c = e && e.code || ''; if (c === 'too-big') { say('big'); if (!big) { big = true; St.onBig && St.onBig(); } return; } say('offline'); plan(/exhausted|denied|invalid/.test(c) ? 9e5 : 15000 + Math.random() * 5000); }
}
/* p: {mode, pull() gives {state, logs} or nothing, push(state, logs) gives what another device has sent meanwhile, fresh() gives news or null}.
   Resolves with the account's copy, or null if it does not come within ten seconds; then it is joined in when it does come. */
St.join = function (p) {
  let over = false; say('saving'); St.unlink = () => { over = true; at = null; St.mode = 'local'; }; return new Promise((done, no) => {
    const t = setTimeout(() => { late = true; say('offline'); done(null); }, 10000); let late = false;
    const go = () => p.pull().then(r => { if (over) return done(null); clearTimeout(t); at = p; St.hold = true; St.mode = p.mode; say('saved'); if (late) St.onRemote({ ...r, late: true }); else done(r); if (dirtyState) plan(4000); }, e => { if (over) return; if (e && e.code === 'permission-denied') { clearTimeout(t); return late ? null : no(e); } say('offline'); setTimeout(go, 20000); }); go();
  });
};
/* back after a while: has another device been busy? */
let left = 0; const back = async () => { if (!at || !at.fresh || busy || St.hold || Date.now() - left < 3e5) return; try { const r = await at.fresh(); if (r) { St.hold = true; St.onRemote({ ...r, late: true }); } } catch (e) { } };
/* p: {watchVillage(cb, err), watchDeeds(cb, err), saveVillage(state), saveMonth(month, deeds), delay, mode}.
   Resolves with {state, logs} once the other side has answered in full, or null if it does not within ten seconds. */
St.link = function (p) {
  let first = true, village, deeds; const stops = []; say('saving'); return new Promise(done => {
    const t = setTimeout(() => { if (first) say('offline'); done(null); }, 10000), ready = () => { if (!first || village === undefined || deeds === undefined) return; first = false; const late = St.gaveUp; clearTimeout(t); at = p; St.hold = true; St.mode = p.mode; say('saved'); const r = { state: village, logs: deeds }; done(r); if (late) St.onRemote({ ...r, late: true }); };
    setTimeout(() => { if (first) St.gaveUp = true; }, 10050); const fail = () => { say('offline'); done(null); };
    stops.push(p.watchVillage(v => { if (first) { village = v; ready(); } else if (v) St.onRemote({ state: v }); }, fail), p.watchDeeds(l => { if (first) { deeds = l; ready(); } else St.onRemote({ logs: l }); }, fail)); St.unlink = () => { stops.forEach(f => f && f()); at = null; St.mode = 'local'; };
  });
};
St.unlink = () => { };
/* inside Claude the person's own private storage is used */
St.connect = async function () {
  if (!window.claude || !window.claude.use) return null; let db, user; try { [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); } catch (e) { return null; } if (!db || !user) return null; const id = await user.id(); if (!id) return null; const c = db.collection('data/users/' + id), m = db.collection('data/users/' + id + '/lists/deeds');
  return St.link({ mode: 'claude', delay: 700, saveVillage: s => c.doc('village').set(s), saveMonth: (k, o) => m.doc(k).set({ logs: o }), watchVillage: (f, e) => c.doc('village').onSnapshot(s => { if (!s.metadata.fromCache && !s.metadata.hasPendingWrites) f(s.exists ? plain(s.data()) : null); }, e), watchDeeds: (f, e) => m.onSnapshot(s => { if (!s.metadata.fromCache && !s.metadata.hasPendingWrites) f(plain(s.docs.flatMap(d => Object.values((d.data() || {}).logs || {})))); }, e) });
};
St.markAll = l => { for (const x of l) dirty.add(month(x)); };
St.file = async function (name, text, type) { if (window.claude && window.claude.use) { const d = await window.claude.use('downloads'); if (!d) return 'no'; try { await d.save({ filename: name, data: new Blob([text], { type }) }); return 'ok'; } catch (e) { return 'declined'; } } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return 'ok'; };
addEventListener('pagehide', () => { if (S) { write(KEY, { S, logs }); flush(); } }); document.addEventListener('visibilitychange', () => { if (!document.hidden) return back(); left = Date.now(); /* phones are locked and unlocked all the time: while a clock runs, once in ten minutes is enough */ if ((dirtyState || dirty.size) && (!at || !at.push || dirty.size || left - sent > (S && S.ses ? 6e5 : 6e4))) flush(); });
window.Store = St;
})();
