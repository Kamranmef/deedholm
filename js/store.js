/* Deedholm storage. Always keeps a copy in this browser; when a place to sync is linked (an account, or Claude), keeps that up to date too.
   With an account the game is phone first: everything lives here, and one small squeezed copy goes to the account a few seconds after a session, or within two minutes of other changes.
   Inside Claude (and for accounts whose server still has the old rules) the village is one document and deeds are grouped by month. */
(function () {
'use strict';
const KEY = window.DEEDHOLM_KEY || 'deedholm.v1', BY = KEY + '.by', St = { mode: 'local', status: 'saved', onRemote: () => {}, onStatus: () => {}, onNewer: () => {} };
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const plain = v => JSON.parse(JSON.stringify(v)), month = l => l.d.slice(0, 7);
let at = null, timer = 0, due = 0, soon = false, big = false, sent = 0, busy = false, again = false, S = null, logs = [], dirtyState = false; const dirty = new Set(), say = s => { St.status = s; St.onStatus(s); };
St.draft = d => d === undefined ? read(KEY + '.draft') : write(KEY + '.draft', d);
/* a saved village that cannot be read must never be mistaken for "no village yet": a new one would be written over it. The error brings up the rescue screen (js/boot.js) */
St.local = () => { let text = null; try { text = localStorage.getItem(KEY); tag = stamp(); } catch (e) { return null; } open = true; if (!text) return null; const v = JSON.parse(text); if (!v) return null; if (!v.S || typeof v.S !== 'object') throw new Error('The saved village cannot be read'); return v; }; St.keep = (k, v) => v === undefined ? read(KEY + '.' + k) : write(KEY + '.' + k, v);
/* after this nothing of this tab is written any more */
St.stop = () => { S = null; open = false; closed = true; clearTimeout(timer); timer = 0; };
/* everything about the player goes from this device. What stays: the checked time, and that somebody under 13 has tried to make an account today */
St.forget = () => { St.stop(); try { for (const k of Object.keys(localStorage)) if (k.startsWith(KEY) && k !== KEY + '.clock' && k !== KEY + '.kid') localStorage.removeItem(k); } catch (e) { } };

/* ---------- The same village open twice on one device ----------
   Two tabs, or a tab and the installed app, write to the same place. Every write leaves a tag. A tab hears when another one has written and takes over what it wrote; and should it
   not have heard (phones put tabs to sleep), it sees the strange tag before it writes, and joins the sessions of both */
const ME = Math.random().toString(36).slice(2, 9); let tag = '', turn = 0, open = false, closed = false;
const stamp = () => { try { return localStorage.getItem(BY) || ''; } catch (e) { return ''; } }, strange = () => stamp() !== tag;
function put() {
  if (strange()) { const o = read(KEY); if (o && o.S && Array.isArray(o.logs)) { const on = o.S.flags && o.S.flags.started; if (on && o.S.born !== S.born) { St.stop(); location.reload(); return true; } const was = S, j = G.join({ S, logs }, { S: G.sound(o.S), logs: G.soundLogs(o.logs) }, Clock.now()); S = j.S; S.rev++; logs = j.logs; St.markAll(logs); setTimeout(() => St.onRemote(S === was ? { logs } : { state: S, logs, tab: true }), 0); } }
  const next = ME + '.' + (++turn); let ok = write(KEY, { S, logs }); /* the village comes first: if there is no room, the earlier versions make some */ while (!ok) { const l = St.copies(); if (!l.length) break; if (l.length === 1 || !write(KEY + '.old', l.slice(1))) localStorage.removeItem(KEY + '.old'); ok = write(KEY, { S, logs }); }
  try { localStorage.setItem(BY, next); tag = next; } catch (e) { tag = stamp(); } return ok;
}
/* is everything that the tabs of this browser know in here? */
St.together = () => !strange(); St.take = (state, list) => { S = state; logs = list; };
const look = () => { if (!open || !strange()) return; let v = null; try { if (!localStorage.getItem(KEY)) { St.stop(); return location.reload(); } v = read(KEY); } catch (e) { return; } if (!v || !v.S || !Array.isArray(v.logs)) return; tag = stamp(); St.onRemote({ state: v.S, logs: v.logs, tab: true }); };
addEventListener('storage', e => { if (e.key === BY || e.key === null || (e.key === KEY && e.newValue === null)) look(); }); addEventListener('pageshow', look); addEventListener('focus', look);

/* ---------- Earlier versions ----------
   Squeezed copies on this device, in case something goes wrong: one for each of the last five days the game was opened, one from before each new version of the game, and one of each village that lost when two devices had both changed theirs. */
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)); let zip = null;
const zipper = () => window.Zip ? Promise.resolve() : zip = zip || new Promise((r, j) => { const s = document.createElement('script'); s.src = 'lib/zip.min.js'; s.onload = r; s.onerror = () => { zip = null; j(new Error('zip')); }; document.head.append(s); });
St.copies = () => { const l = read(KEY + '.old'); return Array.isArray(l) ? l.filter(c => c && typeof c.z === 'string') : []; };
St.copy = async function (why, state, list, day) {
  const text = JSON.stringify({ S: state, logs: list }); await zipper(); const l = St.copies(), h = text.length + '.' + state.rev + '.' + state.born; if (l.some(c => c.h === h) || (why === 'day' && l.some(c => c.why === 'day' && c.day === day))) return false; l.push({ t: Date.now(), why, day, h, rev: state.rev, name: state.name || '', age: state.age, b: state.b.length, n: list.filter(x => !x.del).length, z: b64(Zip.pack(text)) });
  const keep = { day: 5, clash: 3, new: 2, back: 2 }; let out = l.filter((c, i) => l.slice(i + 1).filter(o => o.why === c.why).length < (keep[c.why] || 1)); while (out.length && !write(KEY + '.old', out)) out = out.slice(1); /* no room: the oldest go first */ return true;
};
St.reopen = async t => { const c = St.copies().find(q => q.t === t); if (!c) return null; await zipper(); return JSON.parse(Zip.open(un64(c.z))); };
/* has this device changed something that the account has not got yet? */
St.unsent = () => !!at && (dirtyState || dirty.size > 0);
St.save = function (state, list, touched) { if (closed) return; S = state; logs = list; S.rev++; dirtyState = true; for (const l of touched || []) dirty.add(month(l)); if (!put() && !at) say('full'); if (!at || closed) return; say('saving'); if (at.push) plan(soon || (touched && touched.length) ? 4000 : built() ? 3e4 : S.ses ? 6e5 : 12e4); else if (!timer) timer = setTimeout(flush, at.delay); };
/* has something been built or bought that the account has not got? That goes sooner, so that another device does not go on with the old village */
const built = () => (S.mt || 0) !== (St.keep('base') || 0);
/* send by then at the latest */
const plan = ms => { const t = Date.now() + ms; if (timer && due <= t) return; clearTimeout(timer); due = t; timer = setTimeout(flush, ms); };
St.soon = () => { soon = true; if (at && at.push && dirtyState) plan(4000); };
async function flush() {
  clearTimeout(timer); timer = 0; if (!at || !S) return; if (St.hold) { timer = setTimeout(flush, 1000); return; } if (busy) { again = true; return; } busy = true; if (at.push) { await send(); busy = false; if (again) { again = false; if (dirtyState || dirty.size) await flush(); } return; }
  try { if (dirtyState) { dirtyState = false; const v = plain(S); await at.saveVillage(v); St.keep('base', v.mt || 0); } for (const m of [...dirty]) { dirty.delete(m); const o = {}; for (const l of logs) if (month(l) === m) o[l.id] = l; try { await at.saveMonth(m, plain(o)); } catch (e) { dirty.add(m); throw e; } } say('saved'); }
  catch (e) { dirtyState = true; say('offline'); if (!e || !/invalid|denied/.test(e.code || '')) timer = setTimeout(flush, 15000 + Math.random() * 5000); }
  busy = false; if (again) { again = false; flush(); }
}
/* what the game holds after a copy from elsewhere was joined in. Without this an older list could be sent next */
St.have = (state, list) => { if (closed) return; S = state; logs = list; put(); };
St.flush = flush;
/* before signing out: true when everything has arrived */
St.settle = async () => { for (let i = 0; i < 20 && at; i++) { if (!dirtyState && !dirty.size && !busy) return true; if (!busy) await flush(); await new Promise(r => setTimeout(r, 500)); } return !at; };
/* the whole village in one go. If another device has sent something newer, that is joined in first, and the result goes next time */
async function send() {
  if (!dirtyState && !dirty.size) return; const had = [...dirty]; dirtyState = soon = false; dirty.clear(); St.sending = true;
  try { const v = plain(S), other = await at.push(v, plain(logs)); St.sending = false; if (other) { St.hold = true; St.onRemote({ ...other, late: true }); if (dirtyState) plan(1500); } else St.keep('base', v.mt || 0); sent = Date.now(); say('saved'); }
  catch (e) { St.sending = false; dirtyState = true; for (const m of had) dirty.add(m); const c = e && e.code || ''; if (c === 'newer-game') { say('offline'); St.onNewer(); return; } if (c === 'too-big') { say('big'); if (!big) { big = true; St.onBig && St.onBig(); } return; } say('offline'); plan(/exhausted|denied|invalid/.test(c) ? 9e5 : 15000 + Math.random() * 5000); }
}
/* p: {mode, pull() gives {state, logs} or nothing, push(state, logs) gives what another device has sent meanwhile, fresh() gives news or null}.
   Resolves with the account's copy, or null if it does not come within ten seconds; then it is joined in when it does come. */
St.join = function (p) {
  let over = false; say('saving'); St.unlink = () => { over = true; at = null; St.mode = 'local'; }; return new Promise((done, no) => {
    const t = setTimeout(() => { late = true; say('offline'); done(null); }, 10000); let late = false;
    const go = () => p.pull().then(r => { if (over) return done(null); clearTimeout(t); at = p; St.hold = true; St.mode = p.mode; say('saved'); if (late) St.onRemote({ ...r, late: true }); else done(r); if (dirtyState) plan(4000); }, e => { if (over) return; if (e && e.code === 'newer-game') { clearTimeout(t); say('offline'); St.onNewer(); return late ? null : done(null); } if (e && e.code === 'permission-denied') { clearTimeout(t); return late ? null : no(e); } say('offline'); setTimeout(go, 20000); }); go();
  });
};
/* back after a while: has another device been busy? */
let left = 0; const back = async () => { if (!at || !at.fresh || busy || St.hold || Date.now() - left < 6e4) return; try { const r = await at.fresh(); if (r) { St.hold = true; St.onRemote({ ...r, late: true }); } } catch (e) { if (e && e.code === 'newer-game') St.onNewer(); } };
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
/* if another tab has written since, this one has nothing to add: each change was written when it was made */
addEventListener('pagehide', () => { if (S) { if (!strange()) put(); flush(); } }); document.addEventListener('visibilitychange', () => { if (!document.hidden) { look(); return back(); } left = Date.now(); /* phones are locked and unlocked all the time: while a clock runs, once in ten minutes is enough */ if ((dirtyState || dirty.size) && (!at || !at.push || dirty.size || built() || left - sent > (S && S.ses ? 6e5 : 6e4))) flush(); });
window.Store = St;
})();
