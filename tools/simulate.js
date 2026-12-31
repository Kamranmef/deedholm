/* Plays Deedholm with a sensible bot to check the pacing.
   node tools/simulate.js [share of weekly targets, e.g. 1 = exactly on target] [max weeks] */
global.window = globalThis;
const fs = require('fs'), path = require('path');
if (fs.existsSync(path.join(__dirname, '../js/content.js'))) require('../js/content.js');
require('../js/rules.js');
const G = globalThis.G;

function play(share, weeks, kinds = G.KIND, quiet, from) {
  const rand = G.rng(7), start = from || new Date(2026, 0, 5, 8).getTime(), S = G.fresh(start), logs = [], out = []; const raids = {}; let day = 0, wait = 0, buys = 0, idle = 0;
  for (; day < weeks * 7; day++) {
    const base = start + day * G.DAY;
    for (const h of [0, 5, 10, 13]) { // looks at the game a few times a day
      const now = base + h * G.H; G.roll(S, now);
      kinds.forEach((k, i) => { if ((h === 0 || h === 10) && (h === 0) === (i % 2 === 0) && (k !== 'work' || day % 7 < 5) && (k !== 'workout' || day % 7 !== 6)) { const per = k === 'work' ? 5 : k === 'workout' ? 6 : 7; G.addLog(S, logs, { k, a: 'x', m: S.targets[k] * share / per, f: 1, d: G.dayKey(now), n: 'did a thing', timed: 1 }, now, rand); } });
      if (S.visit && !S.visit.done) { const r = G.visitChoice(S, 'a', now); if (!r || r.err) G.visitChoice(S, 'b', now); }
      if (!S.today.feast && S.goods.food > .8 * G.caps(S).food) G.feast(S, logs, now);
      let did = true, n = 0;
      while (did && n++ < 60) {
        did = false; const c = [];
        for (const t of G.BT) { if (G.B[t].fixed) continue; const have = G.owned(S, t); if (G.unlocked(S, t) && have < G.B[t].n[S.age - 1]) { const p = G.spotFor(S, t); if (p) c.push([G.cost.raise(t, have + 1), () => !G.raise(S, logs, t, p.x, p.y, now), .5]); } }
        for (const b of S.b) if (b.hurt && !b.up) c.push([G.fixCost(S, b), () => !G.repair(S, logs, b.i, now), .1]); else if (!b.up && b.l < G.cap(b.t, S.age) && b.t !== 'hearth') c.push([G.cost.level(b.t, b.l + 1), () => !G.improve(S, logs, b.i, now), 1]);
        if (S.pop < G.popCap(S)) c.push([G.cost.folk(S.pop + 1), () => !G.settle(S, logs, now), .6]);
        for (const k in G.ANIMALS) if (G.mods(S).animals[k] && S.age >= G.ANIMALS[k].age && (S.herd[k] || 0) < G.ANIMALS[k].n && G.herdSize(S) < G.herdCap(S)) c.push([G.cost.herd(k), () => !G.buyAnimal(S, logs, k, now), 1]);
        for (const k in G.UNITS) if (S.age >= G.UNITS[k].age && (S.army[k] || 0) < G.UNITS[k].n && G.armySize(S) < G.barracksRoom(S)) c.push([G.cost.unit(k), () => !G.hire(S, logs, k, now), .9]);
        if (S.wall < G.wallMax(S.age)) c.push([G.cost.wall(S.wall + 1), () => !G.buildWall(S, logs, now), .9]);
        if (S.land < G.mods(S).ring && S.land < 5) c.push([G.cost.ring(S.land + 1), () => !G.clearLand(S, logs, now), .4]);
        /* once the studies of this age are done, what the next age costs is kept aside */
        const g0 = G.gateInfo(S, logs), hold = {}; if (g0) for (const k of G.CURS) if (k !== 'insight' && g0.tech >= g0.techNeed) hold[k] = g0.cost[k]; const bal = G.balance(S, logs), spare = p => G.CURS.every(k => !p[k] || !hold[k] || bal[k] - p[k] >= hold[k]);
        for (const [k, f] of c.map(q => [q, q[1]]).sort((a, b) => sum(a[0][0]) * a[0][2] - sum(b[0][0]) * b[0][2])) { if (!spare(k[0])) continue; if (G.canPay(S, logs, k[0])) { if (f()) { did = true; buys++; break; } } else if (G.CURS.every(q => !k[0][q] || G.balance(S, logs)[q] >= k[0][q])) wait++; }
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
module.exports = { play };
if (require.main === module) { const a = process.argv.slice(2); if (a.length) play(+a[0], +(a[1] || 200)); else { play(1, 220); play(2, 220); play(.5, 60); play(1, 60, ['workout']); } }
