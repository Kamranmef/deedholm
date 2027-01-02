/* node tools/check/gym.js : the exercise library, the muscles, the energy sums, the flashcards and the joining of two decks */
'use strict';
const fs = require('fs'), path = require('path'), js = f => path.join(__dirname, '../../js', f); global.window = global; for (const f of ['content.js', 'data.js', 'rules.js', 'gym.js']) require(js(f)); const G = global.G, L = global.Gym;
let bad = 0, n = 0; const ok = (v, t) => { n++; if (!v) { bad++; console.log('WRONG ', t); } }, near = (a, b, t) => ok(Math.abs(a - b) < .51, `${t}: ${a}, not ${b}`);
/* every exercise is whole, and measured the way the journal has always measured it */
const names = new Set(); for (const e of L.list) { ok(!names.has(G.norm(e.n)), e.n + ' is there twice'); names.add(G.norm(e.n)); ok('wbtd'.includes(e.t) && e.met >= 1 && e.met < 20, e.n + ' has no measure or effort'); ok((e.a.length || e.mv === 'calm') && [...e.a, ...e.b].every(m => L.TEXT.muscle[m]), e.n + ' trains a muscle that does not exist'); ok(L.TEXT.kit[e.kit] && L.TEXT.group[e.g], e.n + ' has no kit or group'); ok(L.how(e).length === 3, e.n + ' has no instructions'); }
for (const t in G.EXER) for (const e of G.EXER[t]) ok(L.get(e) && L.get(e).t === t, `${e} is measured differently from the old list`);
/* every movement has somebody who can show it */
{ const src = fs.readFileSync(js('moves.js'), 'utf8') + fs.readFileSync(js('rooms.js'), 'utf8'); for (const m of new Set(L.list.map(e => e.mv))) ok(new RegExp(`[\\s{,.]${m}(\\(q|: | = )`).test(src), `nobody can show the movement ${m}`); }
/* the sums, worked out by hand from the published formulas */
const M = { kg: 80, cm: 180, age: 30, sex: 'm', act: 0 }, F = { kg: 60, cm: 165, age: 30, sex: 'f', act: 0 };
near(L.rest(M), 1780, 'rest, man'); near(L.rest(F), 1320.25, 'rest, woman'); near(L.rest({ ...M, sex: 'x' }), 1697, 'rest, in between'); near(L.rest({ kg: 55, cm: 165, age: 15, sex: 'm', act: 0 }), 1630.93, 'rest, boy of 15'); near(L.day(M), 2492, 'a normal day'); near(L.kcal(M, 5, 60).all, 400, 'an hour at 5 METs');
ok(L.counts(M) && !L.counts({ ...M, age: 17 }), 'calories are only for adults'); for (const b of [null, {}, { ...M, kg: 5 }, { ...M, sex: 'q' }, { ...M, act: 9 }, { ...M, age: NaN }]) ok(L.badBody(b), 'a body that cannot be right was accepted');
for (const x of [null, [], [{ e: 'Something of my own', t: 'w', s: [[5, 5]] }], [{ e: 'Running', t: 'd', s: [[10000]] }]]) { const s = L.session(x, 45, 'Push day'); ok(isFinite(s.met) && s.met > 0 && s.met < 20, 'a session with no sensible effort'); }
ok(L.session(null, 0, 'Push day').met === 0, 'no time, no effort');
/* workouts on request use only the kit you have, and never the same movement twice */
for (const f of Object.keys(L.TEXT.plans)) for (const k of Object.keys(L.TEXT.kits)) { const l = L.plan(f, k, 5, {}, Math.random); ok(l.length >= 3, `too little to do: ${f}, ${k}`); ok(new Set(l.map(e => e.mv)).size === l.length, 'the same movement twice'); if (k === 'body') ok(l.every(e => e.kit === 'body'), 'kit that is not there'); }
/* cards and steps from two devices: both are kept, the later change wins, and what was removed stays removed */
{ const now = Date.now(), mk = (deck, rev) => { const S = G.fresh(now); S.flags.started = 1; S.rev = rev; S.deck = deck; S.steps = [{ i: 'p' + rev, p: 'x', n: 'y', u: 1 }]; return { S, logs: [] }; }, a = [{ i: 'a', q: 'old', u: 1 }, { i: 'b', q: 'mine', u: 1 }, { i: 'd', q: 'here', u: 1 }], b = [{ i: 'a', q: 'new', u: 2 }, { i: 'c', q: 'theirs', u: 1 }, { i: 'd', x: 1, u: 5 }];
  for (const [x, y] of [[a, b], [b, a]]) { const J = G.join(mk(JSON.parse(JSON.stringify(x)), 1), mk(JSON.parse(JSON.stringify(y)), 2), now).S, by = Object.fromEntries(J.deck.map(c => [c.i, c])); ok(J.deck.length === 4 && by.a.q === 'new' && by.b && by.c && by.d.x === 1, 'two decks were not joined'); ok(J.steps.length === 2, 'two lists of steps were not joined'); } }
/* unpaid work is not a hole in the pay */
ok(G.payMonth([{ id: 'u', k: 'work', a: 'Chores', d: '2027-01-02', m: 30, t: 1 }], '2027-01').list.length === 0, 'chores turned up on the pay page');
console.log(bad ? `${bad} of ${n} wrong` : `${n} checks, all right`); process.exit(bad ? 1 : 0);
