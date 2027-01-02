/* Plays Deedholm with a sensible bot to check the pacing.
   node tools/simulate.js [share of weekly targets, e.g. 1 = exactly on target] [max weeks]
   node tools/simulate.js fit : does a finished village fit on the island, with a road to every building, where the game itself suggests to build? */
global.window = globalThis;
const fs = require('fs'), path = require('path');
if (fs.existsSync(path.join(__dirname, '../js/content.js'))) require('../js/content.js');
require('../js/rules.js');
const G = globalThis.G;
/* A street plan for the bot: everything that can be built, on 16 by 16 squares in the middle of the island (the whole island before version 3.10). + road, H the Hearth, B the first corner of a big building, s needs the shore, w needs the stream, o anything small, . left over */
const PLAN = [
  '   BbBboooBb~   ',
  '  obbbb+++bb~o  ',
  ' o++BbBbo+o~~+o ',
  'Bbo+bbbbo+o~o++o',
  'bbo+oBbBb+o~o+oo',
  'o+o+obbbb+o~o+o+',
  'o+++oo+..+w+++++',
  'o+o+oo+HH+Bb~oo+',
  'Bbo+oo.HH+bb~oo+',
  'bbo+++++.+++++++',
  'Bbo+ossss+oo~o+o',
  'bbo+o    Bb~~o+o',
  'o+++o    bb~.o+.',
  ' .Bb      +++++ ',
  '  bb      +o~.  ',
  '           .~   '
], SPOTS = { big: [], shore: [], stream: [], small: [] }, STREET = new Set(); PLAN.forEach((l, y) => [...l].forEach((c, x) => { if (c === '+') STREET.add(x + ',' + y); const k = { B: 'big', s: 'shore', w: 'stream', o: 'small' }[c]; if (k) SPOTS[k].push([x, y]); })); for (const k in SPOTS) SPOTS[k].sort((a, b) => Math.hypot(a[0] - 7.5, a[1] - 7.5) - Math.hypot(b[0] - 7.5, b[1] - 7.5));
const spot = (S, t) => { const b = G.B[t], l = SPOTS[b.size === 2 ? 'big' : b.place || 'small'].find(([x, y]) => !G.canPlace(S, t, x, y)); return l && { x: l[0], y: l[1] }; };
/* the way along the planned streets to a building, as the squares that are not laid yet */
function way(S, b) { const from = {}, q = []; for (const k of ['7,7', '8,7', '7,8', '8,8']) { from[k] = ''; q.push(k); } const mine = new Set(G.tilesOf(b).map(t => t.join())); while (q.length) { const k = q.shift(), [x, y] = k.split(',').map(Number); for (const [a, c] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const n = a + ',' + c; if (!G.steps(x, y, a, c)) continue; if (mine.has(n)) { const o = []; for (let p = k; p; p = from[p]) { const [u, v] = p.split(',').map(Number); if (STREET.has(p) && !G.roadOn(S, u, v)) o.unshift([u, v]); } return o; } if (from[n] === undefined && STREET.has(n)) { from[n] = k; q.push(n); } } } return []; }
function fit() {
  const S = G.fresh(0), no = []; S.age = 7; S.land = G.RINGS; for (const id of G.TT) S.tech[id] = G.T[id].ranks || 1;
  /* in the order of the ages, as a player would: nothing is planned ahead, and no building is ever moved */
  for (let a = 1; a <= 7; a++) { S.land = a; for (const t of G.BT) if (!G.B[t].fixed) for (let i = a > 1 ? G.B[t].n[a - 2] : 0; i < G.B[t].n[a - 1]; i++) { const p = G.spotFor(S, t); if (!p) { no.push(t + ' in age ' + a); continue; } const b = { i: S.next++, t, x: p.x, y: p.y, l: 1, r: null }, w = (S.b.push(b), G.wayTo(S, [b])); if (!w && !G.joined(S, b)) { no.push('road to ' + t); continue; } for (const [x, y] of w || []) S.road = G.withRoad(S.road, x, y, 1); } const o = G.occupancy(S); let n = 0; for (let y = G.LO; y < G.HI; y++) for (let x = G.LO; x < G.HI; x++) if (G.tile(x, y) === 'land' && G.ringOf(x, y) <= a && !o[x + ',' + y] && !G.roadOn(S, x, y) && !G.inSquare(x, y)) n++; console.log(`Age ${a}: ${S.b.length} buildings, ${G.roadList(S).length} squares of road, ${n} squares still free`); }
  const off = G.cutOff(S).map(b => b.t); console.log(`No room for: ${no.join(', ') || 'nothing'}. Without a road: ${off.join(', ') || 'none'}.`); return !no.length && !off.length;
}

function play(share, weeks, kinds = G.KIND, quiet, from) {
  const rand = G.rng(7), start = from || new Date(2026, 0, 5, 8).getTime(), S = G.fresh(start), logs = [], out = []; const raids = {}; let day = 0, wait = 0, buys = 0, idle = 0;
  for (; day < weeks * 7; day++) {
    const base = start + day * G.DAY;
    for (const h of [0, 5, 10, 13]) { // looks at the game a few times a day
      const now = base + h * G.H; G.roll(S, now);
      kinds.forEach((k, i) => { if ((h === 0 || h === 10) && (h === 0) === (i % 2 === 0) && (k !== 'work' || day % 7 < 5) && (k !== 'workout' || day % 7 !== 6)) { const per = k === 'work' ? 5 : k === 'workout' ? 6 : 7; G.addLog(S, logs, { k, a: 'x', m: S.targets[k] * share / per, f: 1, d: G.dayKey(now), n: 'did a thing', timed: 1 }, now, rand); } });
      if (S.visit && !S.visit.done) { const r = G.visitChoice(S, 'a', now); if (!r || r.err) G.visitChoice(S, 'b', now); }
      if (!S.today.feast && S.goods.food > .8 * G.caps(S).food) G.feast(S, logs, now);
      /* a building works only when a road joins it to the Hearth */
      const roads = () => { for (const b of G.cutOff(S)) for (const [x, y] of way(S, b)) if (G.layRoad(S, logs, x, y, now)) return; }; roads();
      let did = true, n = 0;
      while (did && n++ < 60) {
        did = false; const c = [];
        for (const t of G.BT) { if (G.B[t].fixed) continue; const have = G.owned(S, t); if (G.unlocked(S, t) && have < G.B[t].n[S.age - 1]) { const p = spot(S, t); if (p) c.push([G.cost.raise(t, have + 1), () => !G.raise(S, logs, t, p.x, p.y, now), .5]); } }
        for (const b of S.b) if (b.hurt && !b.up) c.push([G.fixCost(S, b), () => !G.repair(S, logs, b.i, now), .1]); else if (!b.up && b.l < G.cap(b.t, S.age) && b.t !== 'hearth') c.push([G.cost.level(b.t, b.l + 1), () => !G.improve(S, logs, b.i, now), 1]);
        if (S.pop < G.popCap(S)) c.push([G.cost.folk(S.pop + 1), () => !G.settle(S, logs, now), .6]);
        for (const k in G.ANIMALS) if (G.mods(S).animals[k] && S.age >= G.ANIMALS[k].age && (S.herd[k] || 0) < G.ANIMALS[k].n && G.herdSize(S) < G.herdCap(S)) c.push([G.cost.herd(k), () => !G.buyAnimal(S, logs, k, now), 1]);
        for (const k in G.UNITS) if (S.age >= G.UNITS[k].age && (S.army[k] || 0) < G.UNITS[k].n && G.armySize(S) < G.barracksRoom(S)) c.push([G.cost.unit(k), () => !G.hire(S, logs, k, now), .9]);
        if (S.wall < G.wallMax(S.age)) c.push([G.cost.wall(S.wall + 1), () => !G.buildWall(S, logs, now), .9]);
        if (S.land < G.mods(S).ring && S.land < G.RINGS) c.push([G.cost.ring(S.land + 1), () => !G.clearLand(S, logs, now), .4]);
        /* once the studies of this age are done, what the next age costs is kept aside */
        const g0 = G.gateInfo(S, logs), hold = {}; if (g0) for (const k of G.CURS) if (k !== 'insight' && g0.tech >= g0.techNeed) hold[k] = g0.cost[k]; const bal = G.balance(S, logs), spare = p => G.CURS.every(k => !p[k] || !hold[k] || bal[k] - p[k] >= hold[k]);
        for (const [k, f] of c.map(q => [q, q[1]]).sort((a, b) => sum(a[0][0]) * a[0][2] - sum(b[0][0]) * b[0][2])) { if (!spare(k[0])) continue; if (G.canPay(S, logs, k[0])) { if (f()) { did = true; buys++; roads(); break; } } else if (G.CURS.every(q => !k[0][q] || G.balance(S, logs)[q] >= k[0][q])) wait++; }
        const open = G.TT.filter(k => G.techOpen(S, k)).sort((a, b) => G.cost.tech(a, 1) - G.cost.tech(b, 1)); if (!did && open.length && !(g0 && g0.tech >= g0.techNeed && G.balance(S, logs).insight - G.cost.tech(open[0], G.techRank(S, open[0]) + 1) < g0.cost.insight)) { const r = G.startTech(S, logs, open[0], now); if (!r.err) { did = true; buys++; } }
        if (G.gateInfo(S, logs) && G.gateInfo(S, logs).ready) { G.advance(S, logs, now); out.push(`Age ${S.age} ${G.AGES[S.age].name} on day ${day} (${(day / 7).toFixed(1)} weeks), ${S.b.length} buildings, ${S.pop} settlers`); did = true; }
      }
      const ri = G.raidInfo(S, now); if (ri && ri.due) { const o = G.fightRaid(S, ri.due, now, .4, rand); raids[S.age] = raids[S.age] || [0, 0, 0]; raids[S.age][o.win ? 0 : o.near ? 1 : 2]++; }
      for (let i = 0; i < S.notices.list.length; i++) G.claimNotice(S, logs, now, i);
      for (const k of G.KIND) G.claimWeek(S, logs, now, k); G.claimFestival(S, logs, now); while (S.chests && globalThis.CONTENT) G.openChest(S, now, rand);
    }
    if (process.env.V && day % 28 === 0) out.push(`  wk ${day / 7} age ${S.age} bal ${JSON.stringify(G.balance(S, logs))} goods ${JSON.stringify(Object.fromEntries(Object.entries(S.goods).map(([k, v]) => [k, Math.round(v)])))} caps ${JSON.stringify(G.caps(S))} staff ${G.rates(S).staff.toFixed(2)} prog ${(G.progress(S) * 100).toFixed(1)}%`);
    if (G.progress(S) > .9999) { out.push(`FINISHED on day ${day} (${(day / 7).toFixed(1)} weeks)`); break; }
  }
  const e = {}; for (const k of G.KIND) { const l = logs.filter(x => x.k === k); e[k] = (l.reduce((s, x) => s + x.q, 0) / (l.length || 1)).toFixed(2); }
  out.push(`progress ${(G.progress(S) * 100).toFixed(1)}%, purchases ${buys} (${(buys / day).toFixed(1)}/day), goods-blocked checks ${wait}, average multiplier ${JSON.stringify(e)}, raids by age [won, near, lost] ${JSON.stringify(raids)}, pop ${S.pop}/${G.popMax(7)} need ${G.rates(S).need}`);
  if (!quiet) console.log(`\n== ${share * 100}% of targets, kinds ${kinds.join('+')} ==\n` + out.join('\n')); return { S, logs, day };
}
const sum = c => G.CURS.reduce((s, k) => s + (c[k] || 0), 0);
module.exports = { play, fit };
if (require.main === module) { const a = process.argv.slice(2); if (a[0] === 'fit') process.exit(fit() ? 0 : 1); if (a.length) play(+a[0], +(a[1] || 200)); else { play(1, 220); play(2, 220); play(.5, 60); play(1, 60, ['workout']); play(1, 60, ['workout', 'study', 'project']); } }
