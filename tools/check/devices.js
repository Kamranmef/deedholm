/* node tools/check/devices.js : a phone, a computer and a tablet with the same village, used in every order, with and without a connection. Nothing that was done may get lost */
'use strict';
const path = require('path'); global.window = global; for (const f of ['content.js', 'data.js', 'rules.js']) require(path.join(__dirname, '../../js', f)); const G = global.G, copy = v => JSON.parse(JSON.stringify(v));
let bad = 0, rounds = 0, seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(r() * a.length)], wrong = (w, log) => { bad++; if (bad < 6) console.log('WRONG ', w, '\n   ', log.slice(-14).join('; ')); }, KIND = Object.keys(G.KINDS), DECO = Object.keys(G.DECO);
/* turns: the devices are used one after the other, and each one meets the account before and after something is built. Otherwise everybody does what they like */
function play(turns) {
  rounds++; let now = Date.UTC(2027, 0, 4, 8) + Math.floor(r() * 1e9), tag = 0, acc = null, made = 0; const story = [], done = new Set(), dropped = new Set(), clocks = {}, subs = new Set(), rest = new Set(), plans = new Map();
  const S0 = G.fresh(now); S0.flags.started = S0.flags.toured = 1; S0.name = 'Oakmoor'; G.mark(S0, now); const D = ['phone', 'computer', 'tablet'].map(n => ({ n, S: copy(S0), logs: [], seen: 0, base: S0.mt, dirty: false }));
  const save = d => { G.mark(d.S, now); d.S.rev++; d.dirty = true; }, step = () => { now += 1000 + Math.floor(r() * 9e5); };
  /* what js/store.js and js/cloud.js do: look and write in one step, and join first if somebody else has written */
  const sync = d => { if (acc && tag !== d.seen) { const t = copy(acc), b = t.S.mt, j = G.join({ S: d.S, logs: d.logs }, t, now, d.base); d.S = j.S; d.logs = j.logs; d.seen = tag; d.base = b; if (j.lost) d.lost = (d.lost || 0) + 1; if (j.tell) save(d); } if (d.dirty || !acc) { acc = copy({ S: d.S, logs: d.logs }); d.seen = ++tag; d.base = d.S.mt; d.dirty = false; } };
  const DO = {
    build(d) { if (turns) sync(d); d.S.deco.push({ i: d.S.next++, t: pick(DECO), x: made % 16, y: Math.floor(made / 16), r: 0 }); made++; save(d); d.last = now; story.push(d.n + ' builds'); if (turns) sync(d); },
    start(d) { if (d.S.ses) return; G.sesStart(d.S, pick(KIND), 'x', now, {}); d.S.ses.at = now; clocks[d.S.ses.id] = d.n; save(d); story.push(d.n + ' starts ' + d.S.ses.id); },
    tap(d) { if (!d.S.ses) return; for (let i = 0; i < 1 + r() * 8; i++) { step(); G.sesBeat(d.S, now, 1); save(d); } story.push(d.n + ' taps'); },
    finish(d) { const s = d.S.ses; if (!s) return; const id = 's' + s.id; d.S.ses = null; if (!d.logs.some(l => l.id === id)) G.addLog(d.S, d.logs, { id, k: s.k, a: s.a, m: 25, f: 1, d: G.dayKey(now), timed: 1 }, now, () => .5); done.add(id); delete clocks[s.id]; save(d); story.push(d.n + ' finishes ' + s.id); },
    drop(d) { const s = d.S.ses; if (!s || r() < .6) return; G.dropClock(d.S); dropped.add(s.id); delete clocks[s.id]; save(d); story.push(d.n + ' drops ' + s.id); },
    subject(d) { const n = 'S' + subs.size; if (subs.size > 5) return; subs.add(n); d.S.subs = [...d.S.subs, { n, c: 1 }]; save(d); story.push(d.n + ' adds ' + n); }, rest(d) { if (G.restDay(d.S, now) > 0) { rest.add(G.dayKey(now)); save(d); story.push(d.n + ' rests'); } }, sync(d) { sync(d); story.push(d.n + ' syncs'); },
    plan(d) { const o = { t: 'plan ' + plans.size, k: pick(KIND), m: 0, r: 0, d: '' }; if (plans.size > 9 || G.planPut(d.S, o, now)) return; plans.set(o.i, 0); save(d); story.push(d.n + ' plans ' + o.t); },
    tick(d) { const p = pick(d.S.plan.filter(q => !q.del).concat(null)); if (!p) return; const on = G.planTick(d.S, d.logs, p.i, G.dayKey(Date.UTC(2027, 0, 9)), now); plans.set(p.i, on ? 1 : 0); save(d); story.push(d.n + (on ? ' ticks ' : ' unticks ') + p.t); },
  };
  const names = Object.keys(DO), n = 10 + Math.floor(r() * 50); for (let i = 0; i < n; i++) { step(); DO[pick(names)](pick(D)); } for (let i = 0; i < 3; i++) for (const d of D) { step(); sync(d); }
  const last = D.filter(d => d.last).sort((a, b) => b.last - a.last)[0]; for (const d of D) {
    for (const id of done) if (!d.logs.some(l => l.id === id && !l.del)) wrong(`${d.n} lacks the session ${id}`, story); for (const s of subs) if (!d.S.subs.some(x => x.n === s)) wrong(`${d.n} lacks the subject ${s}`, story); for (const k of rest) if (!d.S.rest[k]) wrong(`${d.n} lacks a rest day`, story);
    for (const [id, on] of plans) { const p = d.S.plan.find(q => q.i === id); if (!p) wrong(`${d.n} lacks a plan`, story); else if ((Object.values(p.x)[0] > 0 ? 1 : 0) !== on) wrong(`${d.n} has the wrong tick on ${p.t}`, story); }
    if (G.sig(d.S) !== G.sig(D[0].S)) wrong('the devices end up with different villages', story); if (d.S.ses && (dropped.has(d.S.ses.id) || done.has('s' + d.S.ses.id))) wrong(`a clock that was stopped runs again on the ${d.n}`, story);
    if (turns && d.S.deco.length !== made) wrong(`${d.n} has ${d.S.deco.length} of ${made} things that were built`, story); if (turns && (d.lost || 0)) wrong(`${d.n} thinks that two villages clashed`, story);
    /* every session of ten minutes or more is worth one eighth of a chest, whoever saw it first. Streaks give some on top */
    if (turns && (d.S.chests * 8 + d.S.marks) % 8 !== done.size % 8) wrong(`${d.n} has ${d.S.marks} eighths of a chest after ${done.size} sessions`, story);
  }
  const live = Object.keys(clocks); for (const id of live) if (!D.some(d => d.S.ses && d.S.ses.id === id)) wrong(`the clock ${id} is gone`, story); if (!turns && last && made && !D[0].S.deco.length) wrong('nothing is left of what was built', story);
}
for (let i = 0; i < 4000; i++) play(i % 2 === 0); console.log(`${rounds} histories of three devices, ${bad} wrong.`); process.exit(bad ? 1 : 0);
