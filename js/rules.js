/* Deedholm rules: all game data and logic, with no drawing and no storage.
   Everything is a plain function of (state, logs, now), so it also runs in Node (see tools/simulate.js). */
(function (root) {
'use strict';
const H = 3600e3, DAY = 24 * H;

if (!root.DATA && typeof require === 'function') require('./data.js');
const { KINDS, KIND, CURS, CUR, GOODS, GOOD, AGES, B, BT, ANIMALS, UNITS, DECO, T, TT } = root.DATA;

/* ---------- The island grid ---------- */
/* The island from above: # land, ~ stream, . sea. The first versions of the game had 16 by 16 squares, numbered from 0. When the island grew, the old squares kept their numbers
   and the new ones were put round them, so the grid runs from LO to HI - 1 and a village built on the small island stands where it always stood. */
const ISLAND = [
  '......####..####~#....', // -3
  '....############~###..',
  '...############~~####.',
  '..#############~#####.', // 0
  '..#############~######',
  '.#############~~######',
  '##############~#######',
  '##############~#######',
  '##############~######.', // 5
  '.#############~~#####.',
  '.##############~#####.',
  '..#############~######',
  '..#############~######',
  '.##############~######', // 10
  '########....##~~######',
  '########....##~#######',
  '.######......#~~#####.',
  '.######......##~#####.',
  '.#####........#~~####.', // 15
  '..####........##~####.',
  '...###.........#~~##..',
  '....##..........#~#...'
], LO = -3, HI = LO + ISLAND.length, MID = 7.5, RINGS = 7, HX = 7, HY = 7;
const inGrid = (x, y) => x >= LO && y >= LO && x < HI && y < HI;
const KINDS_OF_LAND = { '#': 'land', '~': 'stream', '.': 'sea' }, GRID = ISLAND.map(r => [...r].map(c => KINDS_OF_LAND[c]));
const tile = (x, y) => inGrid(x, y) ? GRID[y - LO][x - LO] : 'sea';
/* how far from the Hearth a square lies: 0 is open from the start, and every clearing opens one ring more, up to RINGS */
const ringOf = (x, y) => Math.max(0, Math.max(Math.abs(x - MID), Math.abs(y - MID)) - 3.5);
const near = (x, y, what) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => tile(x + a, y + b) === what);

/* ---------- Budgets: one place to tune how long the game lasts ----------
   WEEKS = how many weeks each age takes someone who meets all four weekly targets (700 points each). */
const WEEKLY = 700;
const WEEKS = [0, .75, 2.6, 6.5, 12, 19, 28, 44];
const MULT = [0, 1.25, 1.35, 1.45, 1.55, 1.62, 1.7, 1.8];
const budget = a => WEEKS[a] * WEEKLY * MULT[a];
const SHARE = { brawn: { raise: .25, level: .32, ring: .09, unit: .07, gate: .27 }, craft: { level: .63, wall: .1, gate: .27 }, insight: { tech: .74, gate: .26 }, coin: { folk: .38, herd: .19, unit: .15, gate: .28 } };
const nice = v => { v = Math.max(5, v); const s = v < 100 ? 5 : v < 1000 ? 10 : v < 5000 ? 50 : 100; return Math.round(v / s) * s; };

const cap = (t, a) => t === 'hearth' ? a : a < B[t].age ? 0 : a >= 7 ? 10 : Math.min(10, 2 + 2 * (a - B[t].age));
const levelAge = (t, l) => { for (let a = B[t].age; a <= 7; a++) if (cap(t, a) >= l) return a; return 7; };
const nthAge = (t, n) => { for (let a = 1; a <= 7; a++) if (B[t].n[a - 1] >= n) return a; return 7; };
const homeRoom = l => 2 + Math.floor(l / 2);
const popMax = a => B.home.n[a - 1] * (homeRoom(cap('home', a)) + (a >= 2 ? 1 : 0) + (a >= 5 ? 1 : 0));
const popAge = n => { for (let a = 1; a <= 7; a++) if (popMax(a) >= n) return a; return 7; };
const herdMax = () => 3 * 13;

const U = {}; // unit prices per weight, solved once from the budgets
for (let a = 1; a <= 7; a++) {
  let raise = 0, odd = 0, even = 0, tech = 0;
  for (const t of BT) {
    if (B[t].fixed || t === 'evertree') continue;
    const have = B[t].n[a - 1], before = a > 1 ? B[t].n[a - 2] : 0;
    raise += (have - before) * (B[t].size === 2 ? 1.6 : 1);
    for (let l = 2; l <= 10; l++) if (levelAge(t, l) === a) { const w = have * (1 + .08 * l) * (B[t].size === 2 ? 1.4 : 1); l % 2 ? odd += w : even += w; }
  }
  for (const k of TT) if (T[k].a === a) for (let r = 1; r <= (T[k].ranks || 1); r++) tech += T[k].w * (1 + .3 * (r - 1));
  const folk = popMax(a) - (a > 1 ? popMax(a - 1) : 0), herd = Object.values(ANIMALS).filter(x => x.age === a).reduce((s, x) => s + x.n, 0);
  const mil = Object.values(UNITS).filter(x => x.age === a).reduce((s, x) => s + x.n, 0), b = budget(a), noOdd = odd === 0;
  U[a] = {
    raise: b * (SHARE.brawn.raise + (noOdd ? SHARE.brawn.level : 0)) / raise,
    odd: noOdd ? 0 : b * SHARE.brawn.level / odd, even: b * SHARE.craft.level / even, tech: b * SHARE.insight.tech / tech,
    ring: b * SHARE.brawn.ring, folk: b * (SHARE.coin.folk + (herd ? 0 : SHARE.coin.herd)) / folk, herd: herd ? b * SHARE.coin.herd / herd : 0, unitC: mil ? b * SHARE.coin.unit / mil : 0, unitB: mil ? b * SHARE.brawn.unit / mil : 0, wall: a > 1 ? b * SHARE.craft.wall / 2 : 0
  };
}
const lvMul = l => 1 + .35 * (l - 1);
/* Reference output of a well-run village in each age. Goods prices and storage are set in "hours" of this. */
const REF = [null];
for (let a = 1; a <= 7; a++) {
  const r = {};
  for (const g of GOOD) r[g] = 0;
  for (const t of BT) if (B[t].out && B[t].n[a - 1]) r[B[t].out[0]] += B[t].n[a - 1] * B[t].out[1] * lvMul(Math.max(1, Math.round(cap(t, a) * .6)));
  REF.push(r);
}
/* halfway between the last age's output and this one's, so a new age never opens with a wait */
const mid = (a, g) => a > 1 && REF[a - 1][g] ? Math.sqrt(REF[a][g] * REF[a - 1][g]) : REF[a][g] * .8;
const goodsFor = (a, hrs) => { const pick = [null, ['timber'], ['timber', 'food'], ['timber', 'stone'], ['stone', 'iron'], ['iron', 'coal'], ['stone', 'power'], ['iron', 'power']][a], o = {}; for (const g of pick) o[g] = nice(mid(a, g) * hrs / (pick.length > 1 ? 1.4 : 1)); return o; };
/* the first building of a new good must not itself need that good */
const starter = { woodlot: 'timber', quarry: 'stone', mine: 'iron', colliery: 'coal', dynamo: 'power' };

const cost = {
  raise(t, n) { const a = Math.max(B[t].age, nthAge(t, n)); if (t === 'evertree') return cost.tree(1); const c = { brawn: nice(U[a].raise * (B[t].size === 2 ? 1.6 : 1)) }, g = goodsFor(a, a === 1 ? 3 : 9); if (starter[t] && n === 1) { delete g[starter[t]]; if (!Object.keys(g).length && t !== 'woodlot') g.timber = nice(REF[a].timber * 4); } return { ...c, ...g }; },
  level(t, l) { if (t === 'evertree') return cost.tree(l); const a = levelAge(t, l), w = (1 + .08 * l) * (B[t].size === 2 ? 1.4 : 1); const g = goodsFor(a, a === 1 ? 2.5 : 8); if (starter[t] && a === B[t].age) delete g[starter[t]]; return l % 2 ? { brawn: nice(U[a].odd * w), ...g } : { craft: nice(U[a].even * w), ...g }; },
  tree(l) { const c = {}, w = l / 55; for (const k of CURS) c[k] = nice(budget(7) * SHARE[k].gate * w); return c; },
  ring(r) { return { brawn: nice(U[Math.min(RINGS, r)].ring), timber: nice(mid(Math.min(RINGS, r), 'timber') * 5) }; },
  folk(n) { const a = popAge(n); return { coin: nice(U[a].folk), food: nice(mid(a, 'food') * (a > 1 ? 4 : 2)) }; },
  herd(k) { const a = ANIMALS[k].age; return { coin: nice(U[a].herd), food: nice(mid(a, 'food') * 6) }; },
  unit(k) { const a = UNITS[k].age; return { coin: nice(U[a].unitC), brawn: nice(U[a].unitB) }; },
  wall(l) { const a = Math.min(7, 2 + Math.floor((l - 1) / 2)); return { craft: nice(U[a].wall), ...goodsFor(a, 6) }; },
  tech(id, rank) { const t = T[id]; return nice(U[t.a].tech * t.w * (1 + .3 * ((rank || 1) - 1))); },
  gate(a) { const c = {}; for (const k of CURS) c[k] = nice(budget(a) * SHARE[k].gate); return c; },
  feast(a) { return { food: nice(REF[a].food * 6) }; }
};

/* ---------- Dates ---------- */
const pad = n => String(n).padStart(2, '0');
const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
const weekKey = t => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return dayKey(d); };
const addDays = (k, n) => { const d = new Date(fromKey(k)); d.setDate(d.getDate() + n); return dayKey(d); };

/* seeded random, so a day's notices are the same on every device */
/* Two village names that look the same are the same name: capitals, spaces and dashes do not count, and neither do letters of another alphabet that are drawn alike (Cyrillic and Greek ones beside
   Latin, the Arabic and the Persian way to write the same letter). Nobody can pass for somebody else that way. server/firestore.rules has the same list (keyOf) */
const ALIKE = [['[ _-]', ''], ['[\u0640\u064b-\u065f\u0670]', ''], ['[\u0430\u03b1\u0622\u0623\u0625\u0627\u0671]', 'a'], ['\u0432', 'b'], ['\u0441', 'c'], ['[\u0435\u0451]', 'e'], ['[\u043d\u04bb\u0629\u0647\u06c0\u06c1\u06d5]', 'h'], ['[\u0131\u0456\u0457\u03b9]', 'i'], ['\u0458', 'j'], ['[\u043a\u03ba\u0643\u06a9]', 'k'], ['\u043c', 'm'], ['[\u043e\u03bf]', 'o'], ['[\u0440\u03c1]', 'p'], ['\u0455', 's'], ['[\u0442\u03c4]', 't'], ['\u03c5', 'u'], ['\u03bd', 'v'], ['[\u0624\u0648]', 'w'], ['[\u0445\u03c7]', 'x'], ['[\u0443\u0626\u0649\u064a\u06cc]', 'y']].map(([r, t]) => [new RegExp(r, 'gu'), t]);
const nameKey = n => ALIKE.reduce((s, [r, t]) => s.replace(r, t), String(n).toLowerCase());
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rng = seed => { let a = typeof seed === 'string' ? hash(seed) : seed; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

/* ---------- Roads ----------
   Players lay these themselves, one tile at a time, for a little timber. Roads start at the Hearth, and a building works once it touches one that leads there.
   S.road holds one bit for every tile: a row of the island is six hex digits. null is a village without roads of its own (made up, or sent by an older version): there everything counts as joined. */
const WIDE = Math.ceil((HI - LO) / 4), NO_ROAD = '0'.repeat(WIDE * (HI - LO)), ROAD_COST = { land: 2, stream: 10 }, WAY = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const inSquare = (x, y) => x >= HX - 1 && x <= HX + 2 && y >= HY - 1 && y <= HY + 2;
const roadOn = (S, x, y) => !!S.road && inGrid(x, y) && !!(parseInt(S.road[(y - LO) * WIDE + ((x - LO) >> 2)], 16) >> (3 - ((x - LO) & 3)) & 1);
const withRoad = (road, x, y, on) => { const i = (y - LO) * WIDE + ((x - LO) >> 2), v = parseInt(road[i], 16), m = 1 << (3 - ((x - LO) & 3)); return road.slice(0, i) + (on ? v | m : v & ~m).toString(16) + road.slice(i + 1); };
const roadList = S => { const o = []; if (S.road) for (let y = LO; y < HI; y++) for (let x = LO; x < HI; x++) if (roadOn(S, x, y)) o.push([x, y]); return o; };
const goodRoad = r => typeof r === 'string' && r.length === NO_ROAD.length && /^[0-9a-f]+$/.test(r);
/* roads as this version writes them down. Until 3.9 the island had 16 rows of 16 squares; those roads are carried over square by square. null if it is neither */
const roadsOf = r => { if (goodRoad(r)) return r; if (typeof r !== 'string' || !/^[0-9a-f]{64}$/.test(r)) return null; let o = NO_ROAD; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (parseInt(r[y * 4 + (x >> 2)], 16) >> (3 - (x & 3)) & 1) o = withRoad(o, x, y, 1); return o; };
/* a bridge runs from west to east, so a stream is stepped onto from the side */
const steps = (x, y, X, Y) => x !== X || (tile(x, y) !== 'stream' && tile(X, Y) !== 'stream');
const roadPrice = (x, y) => ROAD_COST[tile(x, y)] || 0;
function canRoad(S, x, y, occ) { const t = tile(x, y); if (t === 'sea') return 'That is the sea.'; if (ringOf(x, y) > S.land) return 'That land has not been cleared yet.'; if ((occ || occupancy(S))[x + ',' + y]) return 'Something stands there.'; return ''; }
/* every road tile that leads to the Hearth (and the Hearth itself), and every building that touches one. Worked out again only when a road or a building has changed */
const joinMemo = new WeakMap();
function joins(S) {
  let sig = S.road || ''; for (const b of S.b) sig += '|' + b.i + ',' + b.x + ',' + b.y + (b.ok ? '+' : ''); const old = joinMemo.get(S); if (old && old.sig === sig) return old;
  const on = new Set(), q = [], ids = new Set(); for (let y = HY; y <= HY + 1; y++) for (let x = HX; x <= HX + 1; x++) { on.add(x + ',' + y); q.push([x, y]); }
  while (q.length) { const [x, y] = q.pop(); for (const [a, b] of WAY) { const X = x + a, Y = y + b, k = X + ',' + Y; if (!on.has(k) && roadOn(S, X, Y) && steps(x, y, X, Y)) { on.add(k); q.push([X, Y]); } } }
  for (const b of S.b) if (!S.road || b.ok || b.t === 'hearth' || tilesOf(b).some(([x, y]) => WAY.some(([c, d]) => on.has((x + c) + ',' + (y + d)) && steps(x, y, x + c, y + d)))) ids.add(b.i);
  const o = { sig, on, ids }; joinMemo.set(S, o); return o;
}
const joined = (S, b) => !S.road || joins(S).ids.has(b.i), idle = (S, b) => !!b.hurt || !joined(S, b), cutOff = S => S.road ? S.b.filter(b => !joined(S, b)) : [];
function layRoad(S, logs, x, y, now) { if (!S.road) S.road = NO_ROAD; if (roadOn(S, x, y)) return ''; const e = canRoad(S, x, y); if (e) return e; tick(S, now); const c = { timber: roadPrice(x, y) }; if (!canPay(S, logs, c)) return `You need ${c.timber} timber for that.`; pay(S, c); S.road = withRoad(S.road, x, y, 1); return ''; }
function liftRoad(S, x, y, now) { if (!roadOn(S, x, y)) return 'There is no road there.'; tick(S, now); S.road = withRoad(S.road, x, y, 0); S.goods.timber += roadPrice(x, y); return ''; }
/* The cheapest way from the roads there are to one building, as a list of tiles still to be laid, or null if there is no way.
   Turns cost a little, so roads run straight, and passing other doors costs a little less, so one road serves several */
function wayTo(S, want, occ, shy) {
  occ = occ || occupancy(S); const J = joins(S), D = {}, from = {}, heap = [], put = (d, x, y, w, f) => { const k = x + ',' + y + ',' + w; if (D[k] === undefined || d < D[k] - 1e-9) { D[k] = d; from[k] = f; heap.push([d, x, y, w]); } };
  for (const k of J.on) { const [x, y] = k.split(',').map(Number); put(0, x, y, -1, null); }
  const ends = new Set(); for (const b of want) for (const [x, y] of tilesOf(b)) for (const [a, c] of WAY) if (steps(x, y, x + a, y + c)) ends.add((x + a) + ',' + (y + c));
  while (heap.length) {
    let m = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[m][0]) m = i; const [d, x, y, w] = heap.splice(m, 1)[0], k = x + ',' + y + ',' + w; if (d > D[k] + 1e-9) continue;
    if (ends.has(x + ',' + y)) { const out = []; let c = k; while (c) { const [a, b] = c.split(',').map(Number); if (!J.on.has(a + ',' + b) && !roadOn(S, a, b)) out.push([a, b]); c = from[c]; } return out.reverse(); }
    WAY.forEach(([a, b], i) => { const X = x + a, Y = y + b; if (!inGrid(X, Y) || !steps(x, y, X, Y)) return; const has = roadOn(S, X, Y); if (!has && canRoad(S, X, Y, occ)) return; const by = shy ? WAY.filter(([c, e]) => shy.has((X + c) + ',' + (Y + e))).length : 0; put(d + (has ? 1 : (tile(X, Y) === 'stream' ? 40 : 10) - Math.min(3, by * 1.5)) + (w >= 0 && w !== i ? 3 : 0), X, Y, i, k); });
  }
  return null;
}
/* tidy roads for a village that has none: always the nearest building next, so the whole net stays short. What cannot be reached (walled in by its neighbours) keeps an old footpath: ok */
function autoRoads(S) {
  const Q = { road: NO_ROAD, land: S.land, deco: S.deco, b: S.b.map(b => ({ i: b.i, t: b.t, x: b.x, y: b.y })) }, occ = occupancy(Q), lost = []; let left = Q.b.filter(b => !joined(Q, b));
  while (left.length) { const shy = new Set(); for (const b of left) for (const [x, y] of tilesOf(b)) shy.add(x + ',' + y); const way = wayTo(Q, left, occ, shy); if (!way) { lost.push(...left.map(b => b.i)); break; } for (const [x, y] of way) Q.road = withRoad(Q.road, x, y, 1); const n = left.length; left = left.filter(b => !joined(Q, b)); if (left.length === n) { lost.push(...left.map(b => b.i)); break; } }
  return { road: Q.road, lost };
}
/* a village from before there were roads gets them for free. Also puts right a road under a building, which an older version on another device could have left */
function mendRoads(S) { if (!goodRoad(S.road)) { const o = autoRoads(S); S.road = o.road; for (const b of S.b) if (o.lost.includes(b.i)) b.ok = 1; return true; } for (const k in occupancy(S)) { const [x, y] = k.split(',').map(Number); if (roadOn(S, x, y)) S.road = withRoad(S.road, x, y, 0); } return false; }

/* ---------- State ---------- */
function fresh(now) {
  return {
    v: 1, rev: 0, name: '', born: now, targets: Object.fromEntries(KIND.map(k => [k, KINDS[k].target])),
    spent: { brawn: 0, insight: 0, craft: 0, coin: 0 }, bonus: { brawn: 130, insight: 90, craft: 80, coin: 110 },
    goods: { food: 30, timber: 70, stone: 0, iron: 0, coal: 0, power: 0 }, goodsAt: now,
    age: 1, gate: { brawn: 0, insight: 0, craft: 0, coin: 0 }, land: 0,
    b: [{ i: 1, t: 'hearth', x: HX, y: HY, l: 1, r: 0 }], road: NO_ROAD, next: 2, deco: [], pop: 0, herd: {}, tech: {}, pour: {}, focus: null,
    ks: {}, marks: 0, chests: 0, pity: 0, chestN: 0, lit: now + 3 * DAY, boost: {}, rest: {}, notices: null, week: null, visit: null, today: null, custom: {}, flags: {}, best: {},
    ses: null, subs: [], jobs: [], plan: [], bw: 0, voy: { n: 0, wins: 0, day: '', at: null, met: [], flags: [] }, res: [], wall: 0, army: {}, raid: { from: 0, day: '', hour: 19, tier: 0, wins: 0, losses: 0, n: 0, last: null }, tips: {}, tut: 0, story: {}
  };
}

function mods(S) { // every permanent bonus, summed once
  const m = { cur: { brawn: 0, insight: 0, craft: 0, coin: 0 }, good: { food: 0, timber: 0, stone: 0, iron: 0, coal: 0, power: 0 }, all: 0, cap: 0, room: 0, ring: 0, hearth: 72, luck: .1, def: 0, variety: .05, chest: 8, notice: 3, animals: { hen: 1 } };
  for (const id in S.tech) {
    const r = S.tech[id], f = T[id] && T[id].fx; if (!f || !r) continue;
    if (f.cur) m.cur[f.cur] += f.p * r; else if (f.good) m.good[f.good] += f.p; else if (f.all) m.all += f.all;
    if (f.cap) m.cap += f.cap; if (f.room) m.room += f.room; if (f.ring) m.ring += f.ring; if (f.hearth) m.hearth += f.hearth;
    if (f.variety) m.variety += f.variety; if (f.def) m.def += f.def; if (f.chest) m.chest -= f.chest; if (f.animal) m.animals[f.animal] = 1;
  }
  if (m.ring >= RINGS - 2) m.ring += Math.max(0, S.age - 5); // the last two clearings need no study, only the Volt and the Aether Age
  for (const b of S.b) {
    const d = B[b.t]; if (!d || !b.l || idle(S, b)) continue;
    for (const c in d.cur || {}) m.cur[c] += d.cur[c] * b.l;
    for (const g in d.boost || {}) g === 'all' ? m.all += d.boost[g] * b.l : m.good[g] += d.boost[g] * b.l;
    if (d.luck) m.luck += d.luck * b.l; if (b.t === 'radio') m.notice = 4;
  }
  const C = root.CONTENT; if (C) for (const k of C.keepsakes) {
    const s = S.ks[k.id]; if (!s) continue; const p = { common: .004, uncommon: .006, rare: .01, epic: .02 }[k.rarity] * (1 + .5 * (s - 1));
    if (m.cur[k.set] !== undefined) m.cur[k.set] += p; else if (k.set === 'goods') m.all += p * 2; else if (k.set === 'store') m.cap += p * 3; else if (k.set === 'luck') m.luck += p * .6; else if (k.set === 'hearth') m.hearth += p * 400;
  }
  return m;
}
const tilesOf = b => { const s = B[b.t] ? B[b.t].size : 1, o = []; for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) o.push([b.x + i, b.y + j]); return o; };
function occupancy(S, skip) { const m = {}; for (const b of S.b) if (b.i !== skip) for (const [x, y] of tilesOf(b)) m[x + ',' + y] = b; for (const d of S.deco) if (d.i !== skip) m[d.x + ',' + d.y] = d; return m; }
function neighbours(S, b, occ) {
  occ = occ || occupancy(S); const own = new Set(tilesOf(b).map(String)), seen = new Set(), o = [];
  for (const [x, y] of tilesOf(b)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const k = [x + dx, y + dy]; if (own.has(String(k))) continue; const q = occ[k[0] + ',' + k[1]]; if (q && q.i !== b.i && !seen.has(q.i)) { seen.add(q.i); o.push(q); } }
  return o;
}
const liked = (S, b, occ) => Math.min(3, neighbours(S, b, occ).filter(q => (B[b.t].likes || []).includes(q.t)).length);
const workers = (b, S) => { const w = B[b.t] && B[b.t].w; return w && b.l && !(S ? idle(S, b) : b.hurt) ? w + (b.l >= 5 ? 1 : 0) + (b.l >= 9 ? 1 : 0) : 0; };
const popCap = (S, m) => { m = m || mods(S); return S.b.filter(b => b.t === 'home' && b.l && joined(S, b)).reduce((s, b) => s + homeRoom(b.l) + m.room, 0); };
const herdCap = S => S.b.filter(b => b.t === 'paddock' && b.l && joined(S, b)).reduce((s, b) => s + 3 + b.l, 0);
const herdSize = S => Object.values(S.herd).reduce((a, b) => a + b, 0);

function rates(S) { // goods per hour while the Hearth is lit
  const m = mods(S), occ = occupancy(S), need = S.b.reduce((s, b) => s + workers(b, S), 0), staff = need ? Math.min(1, S.pop / need) : 1;
  const per = {}, by = {}; for (const g of GOOD) per[g] = 0;
  for (const g of GOOD) if (GOODS[g].age <= S.age) per[g] += REF[S.age][g] * .12; // the Hearth folk always gather a little, so nobody can get stuck
  for (const b of S.b) { const d = B[b.t]; if (!d || !d.out || !b.l || idle(S, b)) continue; const [g, base] = d.out, v = base * lvMul(b.l) * (.25 + .75 * staff) * (1 + .1 * liked(S, b, occ)) * (1 + m.good[g] + m.all); per[g] += v; by[b.i] = { g, v }; }
  for (const k in S.herd) per.food += S.herd[k] * ANIMALS[k].food * (1 + m.good.food + m.all) * (1 + .15 * S.age);
  return { per, by, staff, need };
}
function caps(S) { const m = mods(S), hrs = (10 + 1.2 * S.b.filter(b => b.t === 'store' && joined(S, b)).reduce((s, b) => s + b.l, 0)) * (1 + m.cap), o = {}; for (const g of GOOD) o[g] = GOODS[g].age > S.age ? 0 : Math.round(REF[S.age][g] * hrs); return o; }
function tick(S, now) { // goods are only made while the Hearth is lit, and only up to storage
  const end = Math.min(now, S.lit), hrs = Math.max(0, (end - S.goodsAt) / H), got = {};
  if (hrs > 0) { const r = rates(S).per, c = caps(S); for (const g of GOOD) { const was = S.goods[g], v = Math.max(was, Math.min(c[g], was + r[g] * hrs)); got[g] = v - was; S.goods[g] = v; } }
  S.goodsAt = Math.max(S.goodsAt, now); finishWork(S, now); return got;
}
/* ---------- Building and research take time ---------- */
const MIN = 6e4, BUILD_MIN = [0, 2, 22, 75, 150, 260, 380, 480], TECH_MIN = [0, 3, 35, 130, 260, 420, 540, 660];
const buildTime = (S, t, l) => { const a = t === 'evertree' ? 7 : l === 1 ? B[t].age : levelAge(t, l), own = S.b.filter(b => b.t !== 'hearth').length; if (l === 1 && own === 0) return 12e3; if (a === 1 && l === 1 && own < 3) return 45e3; return Math.round(BUILD_MIN[a] * (1 + .1 * (l - 1)) * (B[t].size === 2 ? 1.3 : 1)) * MIN; };
const techTime = (S, id) => Object.keys(S.tech).length + S.res.length === 0 ? 20e3 : Math.round(TECH_MIN[T[id].a] * T[id].w) * MIN;
const crews = S => 2 + (S.age >= 4 ? 1 : 0) + (S.age >= 6 ? 1 : 0), busy = S => S.b.filter(b => b.up);
const done = []; // things finished since the screen last asked
function finishWork(S, now) {
  for (const b of S.b) if (b.up && b.up.t1 <= now) { b.l = b.up.to; if (b.up.fix) delete b.hurt; done.push({ b: b.i, t: b.t, l: b.l, fix: b.up.fix }); delete b.up; }
  while (S.res.length && S.res[0].t1 <= now) { const r = S.res.shift(); S.tech[r.id] = (S.tech[r.id] || 0) + 1; done.push({ tech: r.id }); }
}
const takeDone = () => done.splice(0);
const paidFor = (b) => { const c = b.up.to === 1 ? cost.raise(b.t, 1) : cost.level(b.t, b.up.to); return c.brawn || c.craft || 40; };
const left = (o, now) => Math.max(0, Math.min(1, (o.t1 - now) / Math.max(1, o.t1 - o.t0)));
const rushCost = (S, i, now) => { const b = S.b.find(q => q.i === i); return b && b.up ? { brawn: Math.max(5, nice(paidFor(b) * .55 * left(b.up, now))) } : null; };
const rushTechCost = (S, now) => S.res[0] ? { insight: Math.max(5, nice(cost.tech(S.res[0].id, 1) * .45 * left(S.res[0], now))) } : null;
function rush(S, logs, i, now) { const c = rushCost(S, i, now); if (!c) return 'Nothing to hurry.'; if (!canPay(S, logs, c)) return 'Not enough Brawn yet.'; pay(S, c); S.b.find(q => q.i === i).up.t1 = now; tick(S, now); return ''; }
function rushTech(S, logs, now) { const c = rushTechCost(S, now); if (!c) return 'Nothing to hurry.'; if (!canPay(S, logs, c)) return 'Not enough Insight yet.'; pay(S, c); shiftRes(S, S.res[0].t1 - now); tick(S, now); return ''; }
const shiftRes = (S, ms) => { for (const r of S.res) { r.t0 -= ms; r.t1 -= ms; } };
function helpAlong(S, ms, now) { if (S.voy && S.voy.at) S.voy.at.t1 = Math.max(now, S.voy.at.t1 - ms); for (const b of busy(S)) b.up.t1 = Math.max(now, b.up.t1 - ms); if (S.res.length) shiftRes(S, Math.min(ms, S.res[0].t1 - now)); tick(S, now); } // builders keep pace with your sessions

/* ---------- The session clock: time is measured, never typed in ----------
   A session pays for time up to the last "still going" tap plus one stretch, so a forgotten clock cannot run all night. */
const STRETCH = { workout: 4 * H, study: 4 * H, project: 4 * H, work: 8 * H }, SES_MIN = 5;
/* pom: {f, r, l} minutes of focus, short rest, long rest; ph is f (focus), r (resting) or w (rested, waiting for you); blk is the time on the clock when this focus began */
function sesStart(S, k, a, now, o) { o = o || {}; S.ses = { id: Math.floor(now).toString(36), k, a, g: o.g || '', n: '', t0: now, at: now, acc: 0, run: 1 }; if (o.pom) S.ses.pom = { ...o.pom, ph: 'f', n: 0, blk: 0, t1: 0 }; return S.ses; }
const pomLeft = s => s.pom && s.pom.ph === 'f' ? Math.max(0, s.pom.blk + s.pom.f * MIN - s.acc) : Infinity;
const sesMs = (S, now) => { const s = S.ses; return !s ? 0 : s.acc + (s.run ? Math.max(0, Math.min(now - s.at, STRETCH[s.k], pomLeft(s))) : 0); };
/* moves a Pomodoro on: 'rest' when a focus block is done, 'ready' when the rest is over. Works after the app has been closed, too */
function sesTick(S, now) { const s = S.ses, p = s && s.pom; if (!p) return ''; if (p.ph === 'f' && s.run && now - s.at >= pomLeft(s)) { const end = s.at + pomLeft(s); s.acc = p.blk + p.f * MIN; s.run = 0; s.at = end; p.n++; p.ph = 'r'; p.t0 = end; p.t1 = end + (p.n % 4 ? p.r : p.l) * MIN; return 'rest'; } if (p.ph === 'r' && now >= p.t1) { p.ph = 'w'; return 'ready'; } return ''; }
function pomGo(S, now) { const s = S.ses, p = s && s.pom; if (!p) return; s.acc = sesMs(S, now); p.ph = 'f'; p.blk = s.acc; s.at = now; s.run = 1; }
const sesLeft = (S, now) => S.ses && S.ses.run ? (pomLeft(S.ses) < STRETCH[S.ses.k] ? Infinity : S.ses.at + STRETCH[S.ses.k] - now) : Infinity;
function sesBeat(S, now, run) { const s = S.ses; if (!s) return; s.acc = sesMs(S, now); s.at = now; s.run = run === undefined ? s.run : +run; }

const live = logs => logs.filter(l => !l.del), paid = logs => logs.filter(l => !l.del && !l.j); // j: notes from version 2.0 that were not on the clock; they never count
function balance(S, logs) { const o = {}; for (const c of CURS) o[c] = S.bonus[c] - S.spent[c]; for (const l of logs) if (!l.del) o[KINDS[l.k].cur] += l.e; for (const c of CURS) o[c] = Math.round(o[c]); return o; }
const wallet = (S, logs) => ({ ...S.goods, ...balance(S, logs) });
const canPay = (S, logs, c) => { const w = wallet(S, logs); return Object.keys(c).every(k => w[k] + 1e-6 >= c[k]); };
const lacking = (S, logs, c) => { const w = wallet(S, logs); return Object.keys(c).filter(k => w[k] + 1e-6 < c[k]); };
function pay(S, c) { for (const k in c) if (k in S.spent) S.spent[k] += c[k]; else S.goods[k] -= c[k]; }

/* ---------- Logging ---------- */
function weekStats(S, logs, wk) { const o = {}; for (const k of KIND) o[k] = { min: 0, base: 0, days: new Set() }; for (const l of paid(logs)) if (weekKey(fromKey(l.d)) === wk) { o[l.k].min += l.m; o[l.k].base += l.b; o[l.k].days.add(l.d); } return o; }
function rhythm(logs, now) { // consecutive steady weeks; a quiet week halves it instead of wiping it
  const days = {}; for (const l of paid(logs)) { const w = weekKey(fromKey(l.d)); (days[w] = days[w] || new Set()).add(l.d); }
  const ws = Object.keys(days).sort(); if (!ws.length) return 0; let r = 0; const cur = weekKey(now);
  for (let w = ws[0]; w < cur; w = addDays(w, 7)) r = days[w] && days[w].size >= 3 ? Math.min(10, r + 1) : Math.floor(r / 2);
  if (days[cur] && days[cur].size >= 3) r = Math.min(10, r + 1); return r;
}
const DAY_FULL = { workout: 240, study: 600, project: 600, work: 720 }; // how it felt is for your journal; it does not change the pay
/* An hour is worth the same to everybody: a full week's pay (700) shared over the hours in KINDS. The targets a player sets are only a mark on their own bars and change no pay.
   GOAL: minutes in a week that bring the weekly reward, also the same for everybody */
const rateOf = k => WEEKLY / KINDS[k].target, GOAL = { workout: 180, study: 300, project: 180, work: 300 };
function baseFor(S, logs, d) { // points before bonuses: the same for every hour, except that a day has an end
  return (d.m - tired(logs, d) * .75) * rateOf(d.k);
}
/* minutes beyond a very long day (DAY_FULL) pay a quarter */
function tired(logs, d) { const was = paid(logs).filter(l => l.k === d.k && l.id !== d.id && l.d === d.d).reduce((s, l) => s + l.m, 0); return Math.max(0, Math.min(d.m, was + d.m - DAY_FULL[d.k])); }
function bonuses(S, logs, d, now) {
  const m = mods(S), cur = KINDS[d.k].cur, kinds = new Set(paid(logs).filter(l => l.d === d.d && l.id !== d.id).map(l => l.k)); kinds.add(d.k);
  const p = []; if (m.cur[cur] > 0) p.push(['Village', m.cur[cur]]); if (kinds.size > 1) p.push([kinds.size + ' kinds today', m.variety * (kinds.size - 1)]);
  const r = rhythm(logs, now); if (r) p.push(['Steady weeks', r * .01]); if (S.boost.feast) p.push(['Feast', .1]); if (S.boost[d.k]) p.push(['Visitor\u2019s tip', .15]);
  return p;
}
/* Exercises are measured in one of four ways. w: weight and reps. b: bodyweight reps, with or without added weight. t: seconds held. d: metres covered.
   A set is [reps, kg], [seconds, kg] or [metres, 0]. */
const EXER = { w: ['Bench press', 'Squat', 'Deadlift', 'Overhead press', 'Incline bench press', 'Barbell row', 'Romanian deadlift', 'Front squat', 'Hip thrust', 'Leg press', 'Lat pulldown', 'Cable row', 'Dumbbell press', 'Dumbbell row', 'Lateral raise', 'Bicep curl', 'Tricep pushdown', 'Leg curl', 'Leg extension', 'Calf raise', 'Shrug', 'Kettlebell swing'], b: ['Pull-ups', 'Chin-ups', 'Dips', 'Push-ups', 'Sit-ups', 'Leg raises', 'Burpees', 'Bodyweight squats', 'Lunges', 'Inverted rows', 'Muscle-ups'], t: ['Plank', 'Side plank', 'Wall sit', 'Dead hang', 'L-sit', 'Skipping'], d: ['Running', 'Cycling', 'Rowing machine', 'Swimming', 'Walking'] };
const norm = n => n.trim().toLowerCase().replace(/\s+/g, ' '), TYPE = {}; for (const t in EXER) for (const n of EXER[t]) TYPE[norm(n)] = t; for (const [a, b] of [['pullups', 'b'], ['pull ups', 'b'], ['chin ups', 'b'], ['push ups', 'b'], ['press ups', 'b'], ['press-ups', 'b'], ['planks', 't'], ['run', 'd'], ['sit ups', 'b']]) TYPE[a] = b;
const typeOf = e => e.t || TYPE[norm(e.e)] || ((e.s || []).some(s => s[1] > 0) ? 'w' : 'b');
const oneRM = (r, kg) => kg > 0 ? (r === 1 ? kg : kg * (1 + Math.min(r, 20) / 30)) : r;
/* one number for how good a set was. For bodyweight moves it is a one-rep max of you plus the added weight if we know what you weigh, or else the reps it was worth */
function score(t, a, b, bw) { if (t === 't' || t === 'd') return a; if (t === 'b') return bw ? oneRM(a, bw + b) : b > 0 ? Math.max(a, 30 * ((1 + b / 75) * (1 + Math.min(a, 20) / 30) - 1)) : a; return oneRM(a, b); }
const unitOf = (t, bw) => t === 't' ? 'time' : t === 'd' ? 'km' : t === 'b' && !bw ? 'reps' : 'kg';
function bests(logs, before, bw) { const o = {}; for (const l of logs) if (!l.del && l.x && l.id !== before) for (const e of l.x) { const k = norm(e.e), t = typeOf(e); for (const [r, kg] of e.s) if (r > 0) { const v = score(t, r, kg || 0, bw && (l.bw || bw)); if (!o[k] || (o[k].t === t && v > o[k].v)) o[k] = { v, t, r, kg: kg || 0, d: l.d, e: e.e }; } } return o; }
/* the three lifts that have a ranking: best estimated one-rep max, from sets of ten or fewer */
const BIG = [['bench', 'Bench press', /^(flat |barbell )*bench( press)?$/], ['squat', 'Squat', /^(back |barbell )*squats?$/], ['dead', 'Deadlift', /^(barbell |conventional |sumo )*deadlifts?$/]];
function bigThree(logs) { const o = { bench: 0, squat: 0, dead: 0 }; for (const l of live(logs)) for (const e of l.x || []) { const b = BIG.find(q => q[2].test(norm(e.e))); if (b) for (const [r, kg] of e.s) if (r > 0 && r <= 10 && kg > 0) o[b[0]] = Math.max(o[b[0]], Math.floor(oneRM(r, kg))); } return o; }
/* ---------- The streak ----------
   Every day with a finished session lights a lantern, and lanterns in a row are the streak. A rest day keeps it without adding to it.
   A jar of lamp oil is used up by itself when a day is missed: one jar for every seven days, two at the most. It is worked out from the journal, so it is the same on every device and cannot be typed in. */
const MARKS = [3, 7, 14, 30, 50, 75, 100, 150, 200, 250, 300, 365], JARS = 2; let skKey = '', skVal = null;
function streak(S, logs, now) {
  const today = dayKey(now), key = [S.born, S.rev, logs.length, today, Object.keys(S.rest).length].join(); if (key === skKey) return skVal; const on = new Set(); let first = ''; for (const l of paid(logs)) { on.add(l.d); if (!first || l.d < first) first = l.d; }
  let n = 0, best = 0, oil = 0; const saved = {}; if (first) for (let d = first; d <= today; d = addDays(d, 1)) { if (on.has(d)) { n++; best = Math.max(best, n); if (n % 7 === 0 && oil < JARS) oil++; } else if (S.rest[d] || d === today) continue; else if (n && oil) { oil--; saved[d] = 1; } else n = 0; }
  const done = on.has(today), rest = !!S.rest[today], mon = weekKey(now), week = Array.from({ length: 7 }, (_, i) => { const d = addDays(mon, i); return { d, s: on.has(d) ? 'on' : d === today ? (rest ? 'rest' : 'now') : d > today ? 'next' : S.rest[d] ? 'rest' : saved[d] ? 'oil' : 'off' }; });
  skKey = key; return skVal = { n, best, oil, done, rest, week, left: (done || rest ? 1 : 0) + oil, to: MARKS.find(m => m > n) || 0 };
}
/* the first time a streak reaches one of the marks it brings a keepsake chest. Each mark pays once in a village, so breaking a streak on purpose gains nothing */
function streakMark(S, k) { let got = 0; for (const m of MARKS) if (k.best >= m && m > (S.flags.sk || 0)) { S.flags.sk = m; S.chests++; got = m; } return got; }
function addLog(S, logs, d, now, rand) {
  rand = rand || Math.random; tick(S, now); roll(S, now);
  if (!d.timed) return null; // only time from the clock counts
  const log = { id: d.id || Math.floor(now).toString(36) + Math.floor(rand() * 1296).toString(36), k: d.k, a: d.a, m: Math.max(1, Math.round(d.m)), f: d.f, d: d.d, t: d.t || now, n: d.n || '', x: d.x || null, amt: d.amt || 0 }; for (const k of ["g", "st", "job", "sub", "pl"]) if (d[k]) log[k] = d[k]; if (S.dev) log.v = 1; if (S.bw && d.x) log.bw = S.bw;
  const before = streak(S, logs, now), parts = bonuses(S, logs, log, now), m = mods(S), inspired = rand() < m.luck, wasCold = now > S.lit;
  const old = bests(logs, null, S.bw), fresh = bests([log], null, S.bw), prs = Object.keys(fresh).filter(k => old[k] && fresh[k].t === old[k].t && fresh[k].v > old[k].v + 1e-6).map(k => ({ e: fresh[k].e, was: old[k], now: fresh[k] }));
  log.b = Math.round(baseFor(S, logs, log)); log.q = 1 + parts.reduce((s, p) => s + p[1], 0); if (inspired) log.q *= 1.5; if (prs.length) { log.q += Math.min(.2, .1 * prs.length); parts.push(['Personal best', Math.min(.2, .1 * prs.length)]); }
  log.e = Math.max(1, Math.round(log.b * log.q)); logs.push(log);
  delete S.boost.feast; delete S.boost[d.k];
  S.goodsAt = now; const chest = credit(S, log, now);
  const k = streak(S, logs, now), mark = streakMark(S, k); S.today.kinds = 1; return { log, parts, inspired, prs, chest: chest || !!mark, wasCold, streak: { ...k, was: before.done ? k.n : before.n, lit: !before.done, mark } };
}
function editLog(S, logs, id, ch) { const l = logs.find(x => x.id === id); if (!l) return null; for (const k of ["a", "n", "x", "amt", "f", "st", "job", "sub"]) if (k in ch) l[k] = ch[k]; return l; } // the time and the day cannot be edited
/* paid work in a month ('2026-12'), by who it was for */
function payMonth(logs, m) { const by = {}; for (const l of live(logs)) { if (l.k !== 'work' || l.d.slice(0, 7) !== m || l.j) continue; const j = l.job || { i: '', n: 'No company set', r: 0 }, k = j.i || j.n, o = by[k] = by[k] || { i: j.i, n: j.n, min: 0, amt: 0, rates: {}, days: {}, l: [] }; const a = l.amt || l.m / 60 * (j.r || 0); o.n = j.n; o.min += l.m; o.amt += a; if (j.r) o.rates[j.r] = (o.rates[j.r] || 0) + l.m; o.days[l.d] = 1; o.l.push(l); } const list = Object.values(by).sort((a, b) => b.amt - a.amt || b.min - a.min); return { list, min: list.reduce((s, o) => s + o.min, 0), amt: list.reduce((s, o) => s + o.amt, 0) }; }
function restDay(S, now) { roll(S, now); const k = dayKey(now); if (S.rest[k]) return 0; const wk = weekKey(now), n = Object.keys(S.rest).filter(d => weekKey(fromKey(d)) === wk).length; if (n >= 3) return -1; tick(S, now); S.rest[k] = 1; S.lit = Math.max(S.lit, now + 48 * H); S.goodsAt = now; const bath = S.b.find(b => b.t === 'bath' && joined(S, b)), v = 10 + (bath ? 2 * bath.l : 0); S.bonus.brawn += v; return v; }

/* ---------- Daily and weekly ---------- */
const NOTICES = [
  { id: 'w30', g: 0, c: 'brawn', t: 'Train for at least 30 minutes', k: (D) => D.min.workout >= 30 },
  { id: 'wset', g: 0, c: 'brawn', t: 'Finish a workout with three or more exercises', k: D => D.logs.some(l => l.k === 'workout' && l.x && l.x.length >= 3) },
  { id: 'wflex', g: 0, c: 'brawn', t: 'Do some stretching or take a walk', k: D => D.logs.some(l => l.k === 'workout' && /stretch|mobility|walk|yoga/i.test(l.a)) },
  { id: 's25', g: 0, c: 'insight', t: 'One study sitting of 25 minutes or more', k: D => D.logs.some(l => l.k === 'study' && l.m >= 25) },
  { id: 's60', g: 0, c: 'insight', t: 'Study for an hour in total', k: D => D.min.study >= 60 },
  { id: 'snote', g: 0, c: 'insight', t: 'Study, and note one thing that stuck', k: D => D.logs.some(l => l.k === 'study' && l.n.trim().length > 5) },
  { id: 'p30', g: 0, c: 'craft', t: 'Put 30 minutes into a project', k: D => D.min.project >= 30 },
  { id: 'pship', g: 0, c: 'craft', t: 'Work on a project and note what you shipped', k: D => D.logs.some(l => l.k === 'project' && l.n.trim().length > 5) },
  { id: 'k1', g: 0, c: 'coin', t: 'Put in some work, or an application', k: D => D.min.work > 0 },
  { id: 'any1', g: 1, c: null, t: 'Finish any session', k: D => D.logs.length >= 1 },
  { id: 'any2', g: 1, c: null, t: 'Finish two different kinds of session', k: D => D.kinds >= 2 },
  { id: 'any3', g: 1, c: null, t: 'Finish three sessions of any kind', k: D => D.logs.length >= 3 },
  { id: 'long', g: 1, c: null, t: 'Finish a session of 45 minutes or more', k: D => D.logs.some(l => l.m >= 45) },
  { id: 'build', g: 2, c: 'brawn', t: 'Raise or improve a building', k: D => D.S.today.built > 0 },
  { id: 'settle', g: 2, c: 'coin', t: 'Welcome a settler or an animal', k: D => D.S.today.settled > 0 },
  { id: 'pour', g: 2, c: 'insight', t: 'Start a new study', k: D => D.S.today.poured > 0 },
  { id: 'feast', g: 2, c: 'craft', t: 'Hold a feast at the Hearth', k: D => D.S.today.feast > 0 },
  { id: 'visit', g: 2, c: 'coin', t: 'Hear out today\u2019s visitor', k: D => D.S.visit && D.S.visit.done }
];
const NOTE = Object.fromEntries(NOTICES.map(n => [n.id, n]));
const NOTICE_PAY = 25;
/* Days and weeks only go forward, so travelling between time zones, or pretending to, never brings the same day twice. A date far ahead can only be a mistake, and is let go */
const later = (a, b, n) => !b || a > b || b > addDays(a, n || 2);
/* nothing that has happened can lie in the future: puts right what a wrong device clock has done */
/* makes sense of a village that was damaged or tampered with: a broken file, a half-written save. A healthy one is left exactly as it is */
function sound(S) {
  const num = (v, lo, hi, d) => { v = typeof v === 'number' && isFinite(v) ? v : d; return v < lo ? lo : v > hi ? hi : v; }, int = (v, lo, hi, d) => Math.round(num(v, lo, hi, d)), map = (o, ok, hi) => { const q = {}; if (o && typeof o === 'object') for (const k of Object.keys(o)) if (ok(k) && typeof o[k] === 'number' && isFinite(o[k]) && o[k] >= 0) q[k] = Math.min(o[k], hi); return q; }, list = (o, ok) => (Array.isArray(o) ? o : []).filter(x => x && typeof x === 'object' && ok(x)), has = (T, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(T, k), F = fresh(Date.now());
  /* things this version does not know (made by a newer one on another device) are put aside, not thrown away, and come back as soon as they are known */
  const A = S.aside && typeof S.aside === 'object' ? S.aside : {}, away = {}; for (const [k, T2] of [['b', B], ['deco', DECO]]) { const l = [...list(S[k], b => typeof b.t === 'string' && b.t.length < 25), ...list(A[k], b => typeof b.t === 'string' && b.t.length < 25)], un = l.filter(b => !has(T2, b.t)).slice(0, 60); if (un.length) away[k] = un; if (A[k]) S[k] = l.filter(b => has(T2, b.t)); }
  for (const [k, T2] of [['tech', T], ['herd', ANIMALS], ['army', UNITS]]) { const all = { ...map(A[k], () => true, 999), ...map(S[k], () => true, 999) }, un = Object.keys(all).filter(q => q.length < 25 && !has(T2, q)).slice(0, 60); if (un.length) away[k] = Object.fromEntries(un.map(q => [q, all[q]])); if (A[k]) S[k] = all; }
  if (Object.keys(away).length) S.aside = away; else delete S.aside;
  S.age = int(S.age, 1, 7, 1); S.land = int(S.land, 0, RINGS, 0); S.pop = int(S.pop, 0, 400, 0); S.wall = int(S.wall, 0, 20, 0); S.rev = int(S.rev, 0, 1e9, 0); S.born = num(S.born, 0, 9e15, Date.now()); S.lit = num(S.lit, 0, 9e15, 0); S.goodsAt = num(S.goodsAt, 0, 9e15, Date.now()); S.name = typeof S.name === 'string' ? S.name.slice(0, 40) : '';
  const ids = new Set(), own = b => { b.i = typeof b.i === 'number' && isFinite(b.i) && !ids.has(b.i) ? b.i : -1; if (b.i > 0) ids.add(b.i); return b; }, at = b => Number.isInteger(b.x) && Number.isInteger(b.y) && inGrid(b.x, b.y); S.b = list(S.b, b => has(B, b.t) && at(b)).map(own); S.deco = list(S.deco, b => has(DECO, b.t) && at(b)).map(own);
  if (!S.b.some(b => b.t === 'hearth')) S.b.unshift({ ...F.b[0], i: -1 }); S.next = Math.max(int(S.next, 1, 1e9, 1), 1 + Math.max(0, ...ids)); for (const b of [...S.b, ...S.deco]) { if (b.i < 0) b.i = S.next++; if (b.l !== undefined) b.l = int(b.l, 0, 10, 1); if (b.r !== null && b.r !== undefined) b.r = int(b.r, 0, 3, 0); if (b.up && !(typeof b.up.t0 === 'number' && typeof b.up.t1 === 'number' && typeof b.up.to === 'number')) { delete b.up; b.l = Math.max(1, b.l || 0); } }
  /* roads from the small island. Writing them down in another way is not a change to the village, so its signature is taken again */
  const roads = S.road ? roadsOf(S.road) : null; if (roads && roads !== S.road) { const same = S.sg !== undefined && S.sg === sig(S); S.road = roads; if (same) S.sg = sig(S); }
  for (const k of ['spent', 'bonus', 'gate']) { const o = S[k] && typeof S[k] === 'object' ? S[k] : {}; S[k] = { ...F[k] }; for (const c of CURS) if (c in o) S[k][c] = num(o[c], -1e12, 1e12, 0); } S.goods = { ...F.goods, ...map(S.goods, c => c in F.goods, 1e9) }; S.herd = map(S.herd, k => has(ANIMALS, k), 999); S.army = map(S.army, k => has(UNITS, k), 999); S.tech = map(S.tech, k => has(T, k), 99); S.res = list(S.res, r => has(T, r.id) && typeof r.t0 === 'number' && typeof r.t1 === 'number');
  if (S.subs !== undefined) S.subs = list(S.subs, x => typeof x.n === 'string'); if (S.plan !== undefined) S.plan = soundPlan(S.plan); if (S.jobs !== undefined) S.jobs = list(S.jobs, x => typeof x.n === 'string' && (typeof x.i === 'string' || typeof x.i === 'number')); if (S.custom && typeof S.custom === 'object') for (const k of Object.keys(S.custom)) { if (Array.isArray(S.custom[k])) S.custom[k] = S.custom[k].filter(x => typeof x === 'string'); else delete S.custom[k]; }
  /* where a new village has a number there has to be a number, all the way down */
  const like = (o, f) => { for (const k in f) { if (!(k in o)) continue; if (typeof f[k] === 'number' && !(typeof o[k] === 'number' && isFinite(o[k])) && o[k] !== null) o[k] = f[k]; else if (f[k] && typeof f[k] === 'object' && !Array.isArray(f[k]) && o[k] && typeof o[k] === 'object') like(o[k], f[k]); } }; like(S, F);
  for (const k in F) if (F[k] && typeof F[k] === 'object' && (!S[k] || typeof S[k] !== 'object' || Array.isArray(F[k]) !== Array.isArray(S[k]))) S[k] = F[k]; if (S.ses && !(has(KINDS, S.ses.k) && typeof S.ses.acc === 'number' && typeof S.ses.a === 'string')) S.ses = null; if (S.ended !== undefined) S.ended = (Array.isArray(S.ended) ? S.ended : []).filter(x => typeof x === 'string' && x.length < 40).slice(-8); return S;
}
/* ---------- Two copies of one village ----------
   The same village can be open on a phone and on a computer, and both go on without the internet. When they meet they are joined here. Whatever the order, the outcome is the same:
   every finished session of both counts, a running clock goes on, and subjects, companies and rest days are added together. Buildings cannot be added together, so the village that was
   changed last stays; the other one is handed back, and the game puts it under Earlier versions. tools/check/devices.js plays this through thousands of times. */
/* what makes a village: a number that changes when something is built, bought or moved, but not when time passes or the clock ticks */
const sig = S => hash(JSON.stringify([S.name, S.age, S.land, S.wall, S.road, S.chestN, S.dev ? S.dev.t : 0, S.voy && S.voy.at ? S.voy.at.t0 : 0, S.spent, S.gate, S.herd, S.army, (S.b || []).map(b => [b.t, b.x, b.y, b.r, b.up && !b.up.fix ? b.up.to : b.l]), (S.deco || []).map(d => [d.t, d.x, d.y, d.r]), TT.map(id => ((S.tech || {})[id] || 0) + (S.res || []).filter(r => r.id === id).length)]));
/* called at every save: notes when the village itself was changed last */
const mark = (S, now) => { const g = sig(S); if (S.sg !== g) { S.sg = g; S.mt = Math.max(Math.floor(now), (S.mt || 0) + 1); } };
/* is the village in X newer than the one in Y? Where the time of the last change is not known, because an older version of the game saved it, the one that was saved more often counts as newer */
const newer = (X, Y) => { const known = S => S.mt && S.sg === sig(S), x = known(X) ? X.mt : 0, y = known(Y) ? Y.mt : 0; return x && y && x !== y ? x > y : (X.rev || 0) > (Y.rev || 0); };
/* two lists of sessions: each one once, and the later change of it */
const mergeLogs = (a, b) => { const m = new Map(a.map(l => [l.id, l])); let changed = false; for (const l of b) { const o = m.get(l.id); if (!o || (l.u || 0) > (o.u || 0)) { m.set(l.id, l); changed = true; } } return { list: [...m.values()].sort((x, y) => x.t - y.t), changed }; };
/* Which clock goes on? The one on this device if it has one, or else the other. A clock that was finished or dropped anywhere does not come back. Changes S, the copy that stays */
function joinClocks(S, mine, theirs, logs) {
  const ended = [...new Set([...(mine.ended || []), ...(theirs.ended || [])])].slice(-8), over = s => !s || ended.includes(s.id) || logs.some(l => l.id === 's' + s.id), a = mine.ses, b = theirs.ses; if (ended.length) S.ended = ended;
  return S.ses = over(a) ? over(b) ? null : b : over(b) || a.id !== b.id ? a : (b.at || 0) > (a.at || 0) ? b : a;
}
/* what a finished session does for a village apart from its pay: the fire, the builders, the chests. True if a chest is full */
function credit(S, l, now) { const m = mods(S); S.lit = Math.max(S.lit, Math.min(now, l.t) + m.hearth * H); helpAlong(S, l.m * MIN, now); if (l.m >= 10) S.marks++; if (S.marks < m.chest) return false; S.marks = 0; S.chests++; return true; }
/* mine and theirs: {S, logs}. base: when the village was changed last in the copy both started from, if that is known.
   Gives S and logs to go on with; moved: this device has something new to show; tell: the other side lacks something; lost: a village that was changed as well, and had to give way */
function join(mine, theirs, now, base) {
  const A = mine.S, R = theirs.S, on = S => !!(S.flags && S.flags.started), both = on(A) && on(R), ahead = (A.rev || 0) > (R.rev || 0) || (A.mt || 0) !== (R.mt || 0), clockA = A.ses, clockR = R.ses;
  const m = mergeLogs(mine.logs, theirs.logs), logs = m.list, lacks = mergeLogs(theirs.logs, mine.logs).changed, take = !on(A) || (on(R) && newer(R, A)), S = take ? R : A, L = take ? A : R; let extra = false;
  const lost = both && base !== undefined && base !== null && A.mt !== base && R.mt !== base && A.mt !== R.mt && A.sg !== R.sg ? JSON.parse(JSON.stringify(L)) : null;
  if (on(A)) joinClocks(S, A, R, logs);
  if (both) S.rev = Math.max(A.rev || 0, R.rev || 0);
  if (both && !A.dev === !R.dev) { /* nothing from Dev Mode gets into a real village */
    S.lit = Math.max(S.lit, L.lit); S.tips = { ...L.tips, ...S.tips }; S.story = { ...L.story, ...S.story }; S.tut = Math.max(S.tut || 0, L.tut || 0); S.bw = S.bw || L.bw || 0; if (L.raid && S.raid && (L.raid.n || 0) > (S.raid.n || 0)) S.raid = L.raid; for (const k of ['offered', 'toured', 'v37', 'v38', 'v39']) if (L.flags[k]) S.flags[k] = S.flags[k] || L.flags[k];
    for (const k in L.rest) if (!S.rest[k]) { S.rest[k] = 1; S.bonus.brawn += 10; extra = true; }
    for (const [k, id] of [['subs', 'n'], ['jobs', 'i']]) for (const x of L[k] || []) if (!(S[k] || []).some(y => y[id] === x[id])) { S[k] = [...(S[k] || []), x]; extra = true; }
    { const was = JSON.stringify(S.plan || []); S.plan = joinPlans(S.plan, L.plan); if (JSON.stringify(S.plan) !== was) extra = true; }
    for (const k in L.custom) for (const x of L.custom[k] || []) if (!(S.custom[k] || []).includes(x)) { S.custom[k] = [...(S.custom[k] || []), x]; extra = true; }
  }
  if (both) {
    /* the village that stays has not seen some of the sessions: they feed its fire, hurry its builders and fill its chest, as they did in the other one */
    const had = new Set((take ? theirs : mine).logs.map(l => l.id)), news = logs.filter(l => !had.has(l.id) && !l.del && !l.v); for (const l of news) credit(S, l, now); if (news.length) streakMark(S, streak(S, logs, now));
  }
  const clock = !S.ses !== !clockR || !!(S.ses && clockR && S.ses.id === clockR.id && S.ses !== clockR);
  return { S, logs, lost, moved: take || m.changed || S.ses !== clockA, tell: lacks || extra || clock || (!take && (!on(R) || ahead)) };
}
/* the clock is stopped without counting */
const dropClock = S => { if (S.ses) S.ended = [...(S.ended || []), S.ses.id].slice(-8); S.ses = null; };
/* One entry of the journal. A session is what somebody really did, so the rule is: mend it if it can be mended, and drop it only if it is not a session at all */
function soundLog(l) {
  if (!l || typeof l !== 'object' || !Object.prototype.hasOwnProperty.call(KINDS, l.k) || typeof l.d !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(l.d) || !(isFinite(l.m) && l.m !== null && l.m !== '')) return null;
  for (const k of ['m', 't', 'b', 'q', 'e', 'u', 'f', 'amt', 'bw']) if (l[k] !== undefined && l[k] !== null && typeof l[k] !== 'number') l[k] = isFinite(l[k]) && typeof l[k] !== 'object' ? +l[k] : 0;
  for (const k of ['a', 'n', 'g']) if (l[k] !== undefined && l[k] !== null && typeof l[k] !== 'string') l[k] = ''; for (const k of ['del', 'v']) if (l[k] && typeof l[k] !== 'number' && typeof l[k] !== 'boolean') l[k] = 1;
  if (typeof l.t !== 'number') l.t = Date.parse(l.d + 'T12:00'); if (typeof l.a !== 'string') l.a = '';
  if (typeof l.id !== 'string' || !l.id || l.id.length > 80 || /[<>"'&\s]/.test(l.id)) l.id = 'x' + hash(l.d + l.k + l.t + l.m + l.a).toString(36); return l;
}
const soundLogs = l => (Array.isArray(l) ? l : []).map(soundLog).filter(Boolean);
function heal(S, now) {
  const back = (o, a, b) => { if (o && o[a] > now + 6e4) { const d = o[a] - now; o[a] = now; if (b) o[b] -= d; } }; back(S, 'goodsAt'); back(S.ses, 'at'); if (S.ses) back(S.ses, 't0'); for (const b of S.b) back(b.up, 't0', 't1'); if (S.res.length && S.res[0].t0 > now + 6e4) { const d = S.res[0].t0 - now; for (const r of S.res) { r.t0 -= d; r.t1 -= d; } } if (S.voy && S.voy.at) back(S.voy.at, 't0', 't1');
  const day = dayKey(now); if (S.raid.day && S.raid.day > addDays(day, 2)) S.raid.day = addDays(day, -1); if (S.voy && S.voy.day && S.voy.day > addDays(day, 2)) S.voy.day = ''; for (const k in S.rest) if (k > addDays(day, 2)) delete S.rest[k]; if (!root.DEEDHOLM_KEY) S.lit = Math.min(S.lit, now + 8 * DAY);
}
function roll(S, now) { // new day, new week
  const day = dayKey(now), wk = weekKey(now); let changed = false;
  if (!S.today || later(day, S.today.day)) { S.today = { day, built: 0, settled: 0, poured: 0, feast: 0 }; changed = true; }
  if (!S.week || later(wk, S.week.key, 7)) { S.week = { key: wk, got: {}, fest: 0 }; changed = true; }
  if (!S.notices || later(day, S.notices.day)) {
    const r = rng(day + '|' + S.born), pool = g => NOTICES.filter(n => n.g === g), pick = (a, not) => { const c = a.filter(n => !not.includes(n.id)); return c[Math.floor(r() * c.length)].id; };
    const l = [pick(pool(0), []), pick(pool(1), [])]; l.push(pick(pool(2), [])); if (mods(S).notice > 3) { const one = NOTE[l[0]].c; l.push(pick(pool(0).filter(n => n.c !== one), l)); }
    S.notices = { day, list: l.map(id => ({ id, got: 0 })), swap: 1, cur: CURS[Math.floor(r() * 4)] }; changed = true;
  }
  if (!S.visit || later(day, S.visit.day)) { const C = root.CONTENT; if (C) { const r = rng('v' + day + S.born), last = S.visit && S.visit.id, c = C.visitors.filter(v => v.minAge <= S.age && v.id !== last); S.visit = { day, id: c[Math.floor(r() * c.length)].id, done: 0 }; changed = true; } }
  return changed;
}
function dayInfo(S, logs, now) { const d = dayKey(now), ls = paid(logs).filter(l => l.d === d), min = {}; for (const k of KIND) min[k] = ls.filter(l => l.k === k).reduce((s, l) => s + l.m, 0); return { S, logs: ls, min, kinds: new Set(ls.map(l => l.k)).size }; }
const noticeDone = (S, logs, now, n) => !!NOTE[n.id].k(dayInfo(S, logs, now));
const noticeCur = (S, n) => NOTE[n.id].c || S.notices.cur;
function claimNotice(S, logs, now, i) { const n = S.notices.list[i]; if (!n || n.got || !noticeDone(S, logs, now, n)) return null; n.got = 1; const c = noticeCur(S, n); S.bonus[c] += NOTICE_PAY; return { cur: c, v: NOTICE_PAY }; }
function swapNotice(S, i) { const l = S.notices.list, n = l[i]; if (!n || n.got || !S.notices.swap) return false; const g = NOTE[n.id].g, c = NOTICES.filter(x => x.g === g && !l.some(y => y.id === x.id)); l[i] = { id: c[Math.floor(Math.random() * c.length)].id, got: 0 }; S.notices.swap = 0; return true; }
const WEEK_PAY = 60, FEST_PAY = 100;
function claimWeek(S, logs, now, k) { roll(S, now); const w = weekStats(S, logs, S.week.key); if (S.week.got[k] || w[k].min < GOAL[k]) return null; S.week.got[k] = 1; const c = KINDS[k].cur; S.bonus[c] += WEEK_PAY; return { cur: c, v: WEEK_PAY }; }
function claimFestival(S, logs, now) { if (S.week.fest || !KIND.every(k => S.week.got[k])) return false; S.week.fest = 1; for (const c of CURS) S.bonus[c] += FEST_PAY; S.chests++; S.flags.fests = (S.flags.fests || 0) + 1; return true; }

/* ---------- The plan: what the player means to do ----------
   One thing in S.plan: {i, t: what it is called, k: kind, m: minutes (0: any length), r: weekdays as bits, Monday is 1 (0: only once), d: the day, for things done once ('' is whenever), at: 'HH:MM' or '',
   c: when it was written down, u: when it was changed last, del, x: {day: time}}. In x a time above 0 is a tick made by hand, and below 0 one that was taken back.
   A plan pays nothing. Only the clock does that, so ticking something off by hand is for the player's own list. Sessions started from a plan carry its id (log.pl) and tick it off themselves. */
const PLAN_MAX = 80, bitOf = day => 1 << (new Date(fromKey(day)).getDay() + 6) % 7;
function soundPlan(l) {
  const seen = new Set(), o = []; for (const p of Array.isArray(l) ? l : []) {
    if (!p || typeof p !== 'object' || typeof p.i !== 'string' || !/^[a-z0-9]{1,24}$/.test(p.i) || seen.has(p.i) || typeof p.t !== 'string' || !p.t.trim() || !Object.prototype.hasOwnProperty.call(KINDS, p.k)) continue; seen.add(p.i);
    const n = (v, hi) => typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(hi, Math.round(v))) : 0, q = { i: p.i, t: p.t.slice(0, 60), k: p.k, m: n(p.m, 720), r: n(p.r, 127), d: typeof p.d === 'string' && /^\d{4}-\d\d-\d\d$/.test(p.d) ? p.d : '', at: typeof p.at === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(p.at) ? p.at : '', c: n(p.c, 9e15), u: n(p.u, 9e15), x: {} };
    for (const k of Object.keys(p.x && typeof p.x === 'object' ? p.x : {}).filter(k => /^\d{4}-\d\d-\d\d$/.test(k) && typeof p.x[k] === 'number' && isFinite(p.x[k])).sort().slice(-120)) q.x[k] = Math.round(p.x[k]); if (p.del) q.del = 1; o.push(q);
  } return o.slice(-PLAN_MAX * 2);
}
/* two devices: the later change of each thing stays, and ticks are joined day by day */
function joinPlans(a, b) { const m = new Map(soundPlan(a).map(p => [p.i, p])); for (const p of soundPlan(b)) { const q = m.get(p.i); if (!q) { m.set(p.i, p); continue; } const x = { ...q.x }; for (const k in p.x) if (!(k in x) || Math.abs(p.x[k]) > Math.abs(x[k])) x[k] = p.x[k]; m.set(p.i, { ...(p.u > q.u ? p : q), x: Object.fromEntries(Object.entries(x).sort((c, d) => c[0] < d[0] ? -1 : 1)) }); } return [...m.values()].sort((p, q) => p.c - q.c || (p.i < q.i ? -1 : 1)); }
/* minutes on the clock for each planned thing, day by day */
function planTimes(logs) { const o = {}; for (const l of logs) if (!l.del && !l.j && l.pl) { const q = o[l.pl] = o[l.pl] || {}; q[l.d] = (q[l.d] || 0) + l.m; } return o; }
const planDone = (p, day, T) => (p.x[day] || 0) > 0 || (((T[p.i] || {})[day] || 0) > 0 && T[p.i][day] >= p.m && !((p.x[day] || 0) < 0));
const planOver = (p, T) => { if (p.r) return ''; for (const k of Object.keys({ ...p.x, ...(T[p.i] || {}) }).sort()) if (planDone(p, k, T)) return k; return ''; }; /* the day a thing that is done once was done */
/* what a day holds. Things done once stay on the list until they are done; whenever: those without a day */
function planDay(S, logs, day, today) {
  const T = planTimes(logs), o = []; today = today || day; for (const p of S.plan || []) { if (p.del) continue; let late = 0, open = 0; const over = planOver(p, T);
    if (p.r) { if (!(p.r & bitOf(day)) || dayKey(p.c) > day) continue; } else if (over) { if (over !== day) continue; } else if (!p.d) { if (day !== today) continue; open = 1; } else if (p.d !== day) { if (!(day === today && p.d < day)) continue; late = 1; }
    o.push({ p, done: planDone(p, day, T), min: (T[p.i] || {})[day] || 0, late, open }); }
  return o.sort((a, b) => a.done - b.done || a.open - b.open || (a.p.at || '99').localeCompare(b.p.at || '99') || a.p.c - b.p.c);
}
/* how many times in a row something regular was done. Today counts once it is done, and rest days are passed over */
function planRun(S, logs, p, now) { if (!p.r) return 0; const T = planTimes(logs); let n = 0, d = dayKey(now), first = true; for (let i = 0; i < 400; i++, d = addDays(d, -1), first = false) { if (!(p.r & bitOf(d))) continue; if (planDone(p, d, T)) n++; else if (!first && !S.rest[d]) break; } return n; }
function planPut(S, o, now) { /* writes something down, or changes it. Returns what is wrong, or '' */
  const t = String(o.t || '').trim().slice(0, 60); if (!t) return 'Give it a name first.'; S.plan = S.plan || []; const old = o.i && S.plan.find(p => p.i === o.i);
  if (!old && S.plan.filter(p => !p.del).length >= PLAN_MAX) return 'The list is full. Finish something, or cross something out.';
  const [q] = soundPlan([{ i: old ? old.i : 'p' + Math.floor(now).toString(36) + Math.floor(Math.random() * 1296).toString(36), c: old ? old.c : now, x: old ? old.x : {}, k: o.k, t, m: o.m, r: o.r, d: o.r ? '' : o.d, at: o.at, u: now }]); if (!q) return 'That does not work.';
  if (old) S.plan[S.plan.indexOf(old)] = q; else S.plan.push(q); const gone = S.plan.filter(p => p.del && p.u < now - 60 * DAY); if (gone.length) S.plan = S.plan.filter(p => !gone.includes(p)); o.i = q.i; return '';
}
function planTick(S, logs, i, day, now) { const p = (S.plan || []).find(q => q.i === i); if (!p) return false; const on = !planDone(p, day, planTimes(logs)); p.x[day] = on ? now : -now; p.u = Math.max(p.u, now); return on; }
function planDrop(S, i, now, back) { const p = (S.plan || []).find(q => q.i === i); if (!p) return; if (back) delete p.del; else p.del = 1; p.u = now; }

/* ---------- Milestones ---------- everything here is counted from the journal and the village, so there is nothing to save and nothing to lose */
function tally(S, logs, now) {
  const l = paid(logs).filter(x => !x.v), h = Object.fromEntries(KIND.map(k => [k, 0])), days = {}; let kg = 0, early = 0; for (const x of l) { h[x.k] += x.m / 60; (days[x.d] = days[x.d] || new Set()).add(x.k); if (dayKey(x.t) === x.d && new Date(x.t).getHours() < 9) early++; for (const e of x.x || []) if (typeOf(e) === 'w') for (const s of e.s) kg += (s[0] || 0) * (s[1] || 0); }
  const T = planTimes(logs); let kept = 0; for (const p of S.plan || []) kept += Object.keys({ ...p.x, ...(T[p.i] || {}) }).filter(d => planDone(p, d, T)).length;
  return { hours: KIND.reduce((s, k) => s + h[k], 0), ...h, sessions: l.length, streak: streak(S, logs, now).best || 0, four: Object.values(days).filter(d => d.size === KIND.length).length, early, kg, kept, rest: Object.keys(S.rest || {}).length, age: S.age, folk: S.pop, raids: (S.raid && S.raid.wins) || 0, sails: (S.voy && S.voy.wins) || 0, fests: (S.flags && S.flags.fests) || 0, shelf: Object.keys(S.ks || {}).length };
}

/* ---------- Village actions: each returns an error string, or '' when it worked ---------- */
const owned = (S, t) => S.b.filter(b => b.t === t).length;
const unlocked = (S, t) => S.age >= B[t].age && (!B[t].tech || S.tech[B[t].tech]);
function canPlace(S, t, x, y, skip, occ) {
  const size = B[t] ? B[t].size : 1, ts = []; for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) ts.push([x + i, y + j]);
  for (const [a, b] of ts) { if (tile(a, b) !== 'land') return 'That is water.'; if (ringOf(a, b) > S.land) return 'That land has not been cleared yet.'; occ = occ || occupancy(S, skip); if (occ[a + ',' + b]) return 'Something is already there.'; if (roadOn(S, a, b)) return 'A road runs here. Take it up first, or pick another spot.'; if (inSquare(a, b)) return 'Keep the ring around the Hearth clear.'; }
  const p = B[t] && B[t].place; if (p === 'shore' && !ts.some(([a, b]) => near(a, b, 'sea'))) return 'This needs a spot by the sea.'; if (p === 'stream' && !ts.some(([a, b]) => near(a, b, 'stream'))) return 'This needs a spot beside the stream.';
  return '';
}
/* a new building does best beside a road, and must not wall off ground that roads still have to cross */
const openGround = occ => { const seen = new Set(), q = []; for (let y = HY - 1; y <= HY + 2; y++) for (let x = HX - 1; x <= HX + 2; x++) { seen.add(x + ',' + y); q.push([x, y]); } while (q.length) { const [x, y] = q.pop(); for (const [a, b] of WAY) { const X = x + a, Y = y + b, k = X + ',' + Y; if (!seen.has(k) && tile(X, Y) !== 'sea' && !occ[k] && steps(x, y, X, Y)) { seen.add(k); q.push([X, Y]); } } } return seen; };
function roadside(S, t, x, y, occ, all) { const J = joins(S), own = tilesOf({ t, x, y }), o = { ...occ }; for (const [a, b] of own) o[a + ',' + b] = 1; const open = openGround(o); let v = 0; for (const k of all) if (!open.has(k) && !o[k]) v -= 1.5; if (!own.some(([a, b]) => WAY.some(([c, d]) => open.has((a + c) + ',' + (b + d))))) v -= 20; if (own.some(([a, b]) => WAY.some(([c, d]) => J.on.has((a + c) + ',' + (b + d))))) v += 2.5; return v; }
function spotFor(S, t) { // best free spot, preferring liked neighbours, then closeness to the Hearth
  const good = [], occ = occupancy(S), all = B[t] && S.road ? openGround(occ) : null; for (let y = LO; y < HI; y++) for (let x = LO; x < HI; x++) if (!canPlace(S, t, x, y, 0, occ)) {
    const d = Math.hypot(x - 7.5, y - 7.5), likes = B[t] ? liked(S, { i: -1, t, x, y }, occ) : 0, crowd = B[t] ? neighbours(S, { i: -1, t, x, y }, occ).length : 0, s = Math.min(2, likes) * 2.2 - d - crowd * 1.15 + (B[t] && S.road ? roadside(S, t, x, y, occ, all) : 0) - (B[t] && !B[t].place && near(x, y, 'stream') ? 2 : 0); good.push({ x, y, s });
  }
  good.sort((a, b) => b.s - a.s); if (!B[t] || !S.road) return good[0] || null;
  /* the best one that a road can still reach */
  const reach = p => { const b = { i: -1, t, x: p.x, y: p.y }, Q = { ...S, b: [...S.b, b] }; return joined(Q, b) || !!wayTo(Q, [b]); }; return good.slice(0, 40).find(reach) || good[0] || null;
}
const CREW_MSG = S => `All ${crews(S)} building crews are busy. Wait, or hurry one along with Brawn.`;
function raise(S, logs, t, x, y, now) {
  tick(S, now); roll(S, now); if (!unlocked(S, t)) return 'Not unlocked yet.'; const n = owned(S, t); if (n >= B[t].n[S.age - 1]) return 'You have as many as this age allows.';
  const e = canPlace(S, t, x, y); if (e) return e; const c = cost.raise(t, n + 1); if (!canPay(S, logs, c)) return 'Not enough yet.';
  if (busy(S).length >= crews(S)) return CREW_MSG(S);
  const ms = buildTime(S, t, 1); pay(S, c); S.b.push({ i: S.next++, t, x, y, l: 0, r: null, up: { to: 1, t0: now, t1: now + ms } }); S.today.built++; return '';
}
function improve(S, logs, i, now) { tick(S, now); roll(S, now); const b = S.b.find(q => q.i === i); if (!b || b.t === 'hearth') return 'Nothing to improve.'; if (b.up) return 'Work is already under way here.'; if (b.hurt) return 'Repair it first.'; if (!joined(S, b)) return 'Lay a road to it first.'; if (b.l >= cap(b.t, S.age)) return S.age < 7 ? 'The next age unlocks more levels.' : 'Fully built.'; const c = cost.level(b.t, b.l + 1); if (!canPay(S, logs, c)) return 'Not enough yet.'; if (busy(S).length >= crews(S)) return CREW_MSG(S); pay(S, c); b.up = { to: b.l + 1, t0: now, t1: now + buildTime(S, b.t, b.l + 1) }; S.today.built++; return ''; }
const fixCost = (S, b) => { const o = {}, g = S.age < 3 ? ['timber'] : ['timber', 'stone']; for (const k of g) o[k] = nice(REF[S.age][k] * 2); return o; };
function repair(S, logs, i, now) { tick(S, now); const b = S.b.find(q => q.i === i); if (!b || !b.hurt || b.up) return 'Nothing to repair.'; const c = fixCost(S, b); if (!canPay(S, logs, c)) return 'Not enough goods yet.'; pay(S, c); b.up = { to: b.l, fix: 1, t0: now, t1: now + [0, 2, 6, 12, 18, 24, 30, 36][S.age] * MIN }; return ''; }
function move(S, i, x, y) { const b = S.b.find(q => q.i === i) || S.deco.find(q => q.i === i); if (!b || b.t === 'hearth') return 'That stays put.'; const e = canPlace(S, b.t, x, y, i); if (e) return e; if (b.x !== x || b.y !== y) delete b.ok; b.x = x; b.y = y; return ''; }
function buyDeco(S, logs, t, x, y, now) { const c = { coin: DECO[t].cost }; if (S.age < DECO[t].age) return 'Not unlocked yet.'; if (S.deco.length >= 60) return 'That is plenty of decoration.'; const e = canPlace(S, t, x, y); if (e) return e; if (!canPay(S, logs, c)) return 'Not enough Coin yet.'; pay(S, c); S.deco.push({ i: S.next++, t, x, y }); return ''; }
function removeDeco(S, i) { const d = S.deco.find(q => q.i === i); if (!d) return; S.deco = S.deco.filter(q => q.i !== i); S.bonus.coin += Math.round(DECO[d.t].cost / 2); }
function settle(S, logs, now) { tick(S, now); roll(S, now); if (S.pop >= popCap(S)) return 'No spare beds. Raise or improve a home first.'; const c = cost.folk(S.pop + 1); if (!canPay(S, logs, c)) return 'Not enough yet.'; pay(S, c); S.pop++; S.today.settled++; return ''; }
function buyAnimal(S, logs, k, now) { tick(S, now); roll(S, now); if (!mods(S).animals[k] || S.age < ANIMALS[k].age) return 'Not unlocked yet.'; if ((S.herd[k] || 0) >= ANIMALS[k].n) return 'The herd is full.'; if (herdSize(S) >= herdCap(S)) return 'No room. Raise or improve a paddock first.'; const c = cost.herd(k); if (!canPay(S, logs, c)) return 'Not enough yet.'; pay(S, c); S.herd[k] = (S.herd[k] || 0) + 1; S.today.settled++; return ''; }
/* on the larger island the sea is further out: what needs the water and has lost it moves to the nearest free spot on the shore, for nothing. Where there is none it stays, and works as before */
function toShore(S) { const o = []; for (const b of S.b) { const p = B[b.t] && B[b.t].place; if (!p || tilesOf(b).some(([x, y]) => near(x, y, p === 'shore' ? 'sea' : p))) continue; let best = null; for (let y = LO; y < HI; y++) for (let x = LO; x < HI; x++) { const d = Math.hypot(x - b.x, y - b.y); if ((!best || d < best.d) && !canPlace(S, b.t, x, y, b.i)) best = { d, x, y }; } if (best) { b.x = best.x; b.y = best.y; o.push(b.i); } } return o; }
function clearLand(S, logs, now) { tick(S, now); roll(S, now); if (S.land >= RINGS) return 'The whole island is yours.'; if (S.land >= mods(S).ring) return S.land >= RINGS - 2 ? `That forest waits for the ${AGES[S.land + 1].name} Age.` : 'Research the next clearing first.'; const c = cost.ring(S.land + 1); if (!canPay(S, logs, c)) return 'Not enough yet.'; pay(S, c); S.land++; S.today.built++; return ''; }
const techRank = (S, id) => S.tech[id] || 0, techFull = (S, id) => techRank(S, id) >= (T[id].ranks || 1);
const inRes = (S, id) => S.res.some(r => r.id === id), techOpen = (S, id) => !inRes(S, id) && T[id].a <= S.age && (T[id].r || []).every(q => techRank(S, q) > 0) && !techFull(S, id);
function startTech(S, logs, id, now) { // a study is paid for in one go; returns {err} or {queued}
  roll(S, now); if (!techOpen(S, id)) return { err: 'Not open yet.' }; const c = { insight: cost.tech(id, techRank(S, id) + 1) }; if (!canPay(S, logs, c)) return { err: `You need ${Math.ceil(c.insight - balance(S, logs).insight)} more Insight for that.` };
  tick(S, now); pay(S, c); S.today.poured++; const t0 = S.res.length ? S.res[S.res.length - 1].t1 : now; S.res.push({ id, t0, t1: t0 + techTime(S, id) }); return { queued: S.res.length > 1 };
}
/* before version 3.5 Insight could be put into a study a little at a time, and all four currencies into the next age. Whatever was put in comes back to the purse */
function refund(S) { let n = 0; for (const k in S.pour) { n += S.pour[k]; S.spent.insight -= S.pour[k]; } S.pour = {}; for (const k of CURS) if (S.gate[k]) { n += S.gate[k]; S.spent[k] -= S.gate[k]; S.gate[k] = 0; } S.focus = null; return n; }
const ageTech = (S, a) => TT.filter(k => T[k].a === a), GATE_TECH = a => Math.ceil(TT.filter(k => T[k].a === a).length * .65), GATE_POP = a => Math.ceil(popMax(a) * .5);
/* the way to the next age: got is how much of the price the purse holds, and nothing is taken until all of it is there */
function gateInfo(S, logs) { const a = S.age; if (a >= 7) return null; const c = cost.gate(a), b = balance(S, logs), got = Object.fromEntries(CURS.map(k => [k, Math.max(0, Math.min(c[k], b[k]))])), tech = ageTech(S, a).filter(k => techRank(S, k)).length, full = CURS.every(k => got[k] >= c[k]); return { cost: c, got, tech, techNeed: GATE_TECH(a), pop: S.pop, popNeed: GATE_POP(a), full, ready: full && tech >= GATE_TECH(a) && S.pop >= GATE_POP(a) }; }
function advance(S, logs, now) { const g = gateInfo(S, logs); if (!g || !g.ready) return false; tick(S, now); pay(S, g.cost); S.age++; S.b[0].l = S.age; S.chests++; S.flags['age' + S.age] = now; if (S.age === 2) S.raid.from = now + 2 * DAY; S.raid.tier = Math.min(S.raid.tier, 0); return true; }
function feast(S, logs, now) { tick(S, now); roll(S, now); if (S.today.feast) return 'One feast a day is plenty.'; const c = cost.feast(S.age); if (!canPay(S, logs, c)) return 'Not enough food yet.'; pay(S, c); S.today.feast = 1; S.boost.feast = 1; return ''; }
/* ---------- Defence and the witch's raids ----------
   One raid a day at most, never on a logged rest day, never while the Hearth is out, and missed days do not pile up.
   Raids steal goods and damage buildings (repairable). They never touch deed currencies, levels, settlers or research. */
const barracksRoom = S => S.b.filter(b => b.t === 'barracks' && b.l && !idle(S, b)).reduce((s, b) => s + 2 + b.l, 0), armySize = S => Object.values(S.army).reduce((a, b) => a + b, 0), wallMax = a => a < 2 ? 0 : (a - 1) * 2;
const wallPow = l => Math.round(12 * l * (1 + .16 * l));
function defence(S) { const tw = S.b.filter(b => b.t === 'tower' && b.l && !idle(S, b)).reduce((s, b) => s + B.tower.def * lvMul(b.l) * (1 + .1 * (b.l > 5 ? b.l - 5 : 0)), 0), wall = wallPow(S.wall), army = Object.entries(S.army).reduce((s, [k, n]) => s + UNITS[k].pow * n, 0), yard = S.b.find(b => b.t === 'yard' && b.l && joined(S, b)), mul = 1 + mods(S).def + (yard ? yard.l * .01 : 0); return { tower: Math.round(tw * mul), wall: Math.round(wall * mul), army: Math.round(army * mul), all: Math.round((tw + wall + army) * mul) }; }
const DEFREF = [0, 0]; for (let a = 2; a <= 7; a++) { let v = B.tower.n[a - 1] * B.tower.def * lvMul(Math.max(1, Math.round(cap('tower', a) * .6))) + wallPow(Math.round(wallMax(a) * .75)); for (const k in UNITS) if (UNITS[k].age <= a) v += UNITS[k].pow * UNITS[k].n * (UNITS[k].age === a ? .4 : .75); DEFREF.push(v * (1 + .07 * (a - 1))); }
const isBoss = S => (S.raid.n + 1) % 7 === 0;
const raidPower = S => { const f = Math.max(.12, .42 + .055 * S.raid.tier); return Math.max(6, Math.round(DEFREF[S.age] * f * (isBoss(S) ? 1.25 : 1))); };
const raidAt = (S, day) => { const d = new Date(fromKey(day)); d.setHours(S.raid.hour, 0, 0, 0); return d.getTime(); };
function raidInfo(S, now) { // {due: day or null, next: time}
  if (S.age < 2) return null; const today = dayKey(now), yes = addDays(today, -1), free = d => S.raid.day >= d || S.rest[d] || raidAt(S, d) < S.raid.from; let due = null; const lit = raidAt(S, now >= raidAt(S, today) ? today : yes) <= S.lit;
  if (now >= raidAt(S, today)) { if (!free(today) && lit) due = today; } else if (!free(yes) && lit) due = yes; let n = now < raidAt(S, today) && !free(today) ? today : addDays(today, 1); while (raidAt(S, n) < S.raid.from) n = addDays(n, 1); return { due, next: raidAt(S, n), power: raidPower(S), boss: isBoss(S), def: defence(S) };
}
/* sparks: 0..1, how well you helped by throwing sparks from the Hearth */
function fightRaid(S, day, now, sparks, rand) {
  rand = rand || rng('raid' + day + '|' + S.born + '|' + S.raid.n); /* the same evening always goes the same way, so closing the game in the middle changes nothing */ tick(S, now); const def = defence(S), power = raidPower(S), boss = isBoss(S), force = def.all * (.94 + rand() * .12) * (1 + .25 * (sparks || 0)) + 3 * (sparks || 0), r = force / power, o = { day, def: def.all, power, boss, win: r >= 1, near: r < 1 && r >= .8, took: {}, got: {}, hurt: [], chest: 0 };
  S.raid.day = day; S.raid.n++;
  if (o.win) { S.raid.wins++; S.raid.tier = Math.min(14, S.raid.tier + 1); for (const g of ['timber', 'food', ...(S.age >= 3 ? ['stone'] : [])]) { const v = nice(REF[S.age][g] * (boss ? 6 : 3)); S.goods[g] += v; o.got[g] = v; } if (boss || S.raid.wins % 4 === 0) { S.chests++; o.chest = 1; } }
  else { S.raid.losses++; S.raid.tier = Math.max(-5, S.raid.tier - 2); const f = o.near ? .1 : .25; for (const g of GOOD) { const v = Math.floor(S.goods[g] * f); if (v > 0) { S.goods[g] -= v; o.took[g] = v; } } if (!o.near || rand() < .4) { const homes = S.b.filter(b => b.t === 'home' && b.l && !b.hurt).length, c = S.b.filter(b => b.l && !b.hurt && !b.up && b.t !== 'hearth' && b.t !== 'evertree' && !(b.t === 'home' && homes < 2)); for (let i = 0; i < (r < .4 && S.b.length > 6 ? 2 : 1) && c.length; i++) { const b = c.splice(Math.floor(rand() * c.length), 1)[0]; b.hurt = 1; o.hurt.push(b.i); } } }
  S.raid.last = { ...o, at: now }; return o;
}
function hire(S, logs, k, now) { tick(S, now); roll(S, now); if (S.age < UNITS[k].age) return 'Not in this age yet.'; if ((S.army[k] || 0) >= UNITS[k].n) return 'That company is full.'; if (armySize(S) >= barracksRoom(S)) return barracksRoom(S) ? 'The barracks are full. Improve them, or raise another.' : 'Raise a barracks first.'; const c = cost.unit(k); if (!canPay(S, logs, c)) return 'Not enough yet.'; pay(S, c); S.army[k] = (S.army[k] || 0) + 1; S.today.settled++; return ''; }
function buildWall(S, logs, now) { tick(S, now); roll(S, now); if (S.wall >= wallMax(S.age)) return S.age < 7 ? 'The next age allows higher walls.' : 'The walls are finished.'; const c = cost.wall(S.wall + 1); if (!canPay(S, logs, c)) return 'Not enough yet.'; pay(S, c); S.wall++; S.today.built++; return ''; }

/* ---------- Voyages ----------
   From the Iron Age, with a port and some fighters, one ship a day can sail to another village and try to raid it. The other village loses nothing. */
const portOf = S => S.b.find(b => b.t === 'port' && b.l && !idle(S, b)), RIVALS = ['Saltmarsh', 'Thistleby', 'Kettleness', 'Low Brindle', 'Otterwick', 'Mossgate', 'Harrowmere', 'Pebblecombe', 'Fennick', 'Dunnock Bay', 'Cold Ladle', 'Wickenshaw', 'Gullhaven', 'Tarn End', 'Nettlecliff', 'Oxbow', 'Rookhythe', 'Smoke Hollow'];
const fleet = S => { const p = portOf(S), a = Object.entries(S.army).reduce((s, [k, n]) => s + UNITS[k].pow * n, 0); return Math.round((a * 2 + wallPow(1)) * (1 + mods(S).def + (p ? p.l * .05 : 0))); };
const sailTime = S => { const p = portOf(S); return Math.round((110 - (p ? p.l : 1) * 6) * MIN); }, sailCost = S => ({ food: nice(REF[S.age].food * 5) });
/* three made-up villages a day, one easier, one even, one harder */
function rivals(S, day) { const f = Math.max(12, fleet(S)), r = rng('sea' + day + S.born), names = RIVALS.slice().sort(() => r() - .5); return [[.72, .7, 'Should be easy'], [.98, 1, 'An even match'], [1.12, 1.6, 'They are stronger']].map(([q, loot, say], i) => ({ id: 'n' + day + i, n: names[i], age: Math.max(2, Math.min(7, S.age + (i === 0 ? -1 : i === 2 ? 1 : 0))), def: Math.round(f * (q + r() * .06)), loot, say, seed: Math.floor(r() * 1e6) })); }
function rivalState(o) { const R = rng('v' + o.seed), Q = fresh(1); Q.road = null; Q.born = o.seed; Q.age = o.age; Q.land = Math.min(4, o.age - 1); Q.b[0].l = o.age; Q.pop = 6 + o.age * 4; Q.wall = Math.max(1, o.age); const l = ['home', 'home', 'home', 'tower', 'barracks', 'farm', 'school', 'mill', 'home', 'market', 'tower', 'smith', 'home', 'store', 'woodlot', 'circle', 'home', 'tower', 'light'].filter(t => B[t] && B[t].age <= o.age).sort(() => R() - .5).slice(0, 7 + o.age * 2); for (const t of l) { const p = spotFor(Q, t); if (p) Q.b.push({ i: Q.next++, t, x: p.x, y: p.y, l: 1 + Math.floor(R() * o.age), r: null }); } Q.army = { militia: 3, ...(o.age > 2 ? { archer: 3 } : {}), ...(o.age > 3 ? { shield: 2 } : {}) }; return Q; }
function setSail(S, to, now) { tick(S, now); if (!portOf(S)) return 'The port is not ready.'; if (S.voy.at) return 'The ship is already out.'; if (S.voy.day >= dayKey(now)) return 'The crew have sailed once today. Tomorrow, then.'; if (!armySize(S)) return 'Hire some fighters first. Look under Defence.'; const c = sailCost(S); if (S.goods.food < c.food) return `The crew need ${c.food} food for the trip.`; S.goods.food -= c.food; S.voy.day = dayKey(now); S.voy.at = { to, t0: now, t1: now + sailTime(S) }; return ''; }
function landing(S, now, cheer, rand) { rand = rand || rng('sail' + S.voy.at.t0 + '|' + S.born); const v = S.voy, to = v.at.to, f = fleet(S), force = f * (.93 + rand() * .14) * (1 + .25 * (cheer || 0)), k = force / to.def, o = { to, fleet: f, def: to.def, win: k >= 1, near: k < 1 && k >= .85, got: {}, chest: 0 }; tick(S, now); v.at = null; v.n++; if (o.win) { v.wins++; if (!v.flags.includes(to.n)) v.flags.push(to.n); for (const g of GOOD) if (GOODS[g].age <= S.age) { const q = nice(REF[S.age][g] * 5 * to.loot * (1 + .05 * portOf(S).l)); S.goods[g] += q; o.got[g] = q; } if (v.wins % 3 === 0) { S.chests++; o.chest = 1; } } v.met = [to.id, ...v.met].slice(0, 30); return o; }

/* Without a market people swap at the Hearth, at a worse rate. That way nobody is locked out of the next age because one kind of session is not part of their life: a pupil has no paid job */
const HEARTH_RATE = 4, barterRate = S => { const b = S.b.find(q => q.t === 'market' && q.l && joined(S, q)); return b ? 3.05 - .05 * b.l : HEARTH_RATE; };
function barter(S, logs, from, to, amt) { const r = barterRate(S); if (from === to || !(amt > 0)) return 'Pick two different currencies.'; if (balance(S, logs)[from] < amt) return 'Not enough to swap.'; S.spent[from] += amt; S.bonus[to] += Math.floor(amt / r); return ''; }
function openChest(S, now, rand) {
  rand = rand || Math.random; if (S.chests < 1) return null; S.chests--; S.chestN++; S.pity++;
  const u = rand(), rar = S.pity >= 10 ? (rand() < .25 ? 'epic' : 'rare') : u < .04 ? 'epic' : u < .15 ? 'rare' : u < .43 ? 'uncommon' : 'common'; if (rar === 'rare' || rar === 'epic') S.pity = 0;
  const pool = root.CONTENT.keepsakes.filter(k => k.rarity === rar), left = pool.filter(k => !S.ks[k.id]), from = left.length && rand() < .3 ? left : pool, k = from[Math.floor(rand() * from.length)], had = S.ks[k.id] || 0;
  const cur = CURS[Math.floor(rand() * 4)], v = had >= 3 ? 60 : 15 + Math.floor(rand() * 4) * 5; if (had < 3) S.ks[k.id] = had + 1; S.bonus[cur] += v;
  return { k, stars: Math.min(3, had + 1), isNew: !had, max: had >= 3, cur, v };
}
function applyFx(S, fx, now) { tick(S, now); const o = []; if (fx.good && fx.hrs) { const g = GOODS[fx.good].age <= S.age ? fx.good : 'timber', v = nice(Math.max(3, REF[S.age][g] * Math.abs(fx.hrs))) * Math.sign(fx.hrs); S.goods[g] = Math.max(0, S.goods[g] + v); o.push({ good: g, v }); } if (fx.boost) { S.boost[fx.boost] = 1; o.push({ boost: fx.boost }); } if (fx.chest) { S.chests++; o.push({ chest: 1 }); } return o; }
function visitChoice(S, which, now) { const v = root.CONTENT.visitors.find(q => q.id === S.visit.id); if (!v || S.visit.done) return null; const c = v[which], fx = c.fx; if (fx.hrs < 0) { const need = nice(Math.max(3, REF[S.age][fx.good] * -fx.hrs)); if (S.goods[fx.good] < need) return { err: 'You need ' + need + ' ' + GOODS[fx.good].name.toLowerCase() + ' for that.' }; } S.visit.done = 1; return { out: c.out, got: applyFx(S, fx, now) }; }

/* What is left to pay before the Evertree is full grown: used for the "at this pace" estimate. */
function remaining(S) {
  const o = { brawn: 0, insight: 0, craft: 0, coin: 0 }, add = c => { for (const k of CURS) o[k] += c[k] || 0; };
  for (const t of BT) { if (B[t].fixed) continue; const have = S.b.filter(b => b.t === t), max = B[t].n[6]; for (let n = 1; n <= max; n++) { const b = have[n - 1]; if (!b) add(cost.raise(t, n)); for (let l = (b ? b.l : 1) + 1; l <= 10; l++) add(cost.level(t, l)); } }
  for (const k of TT) for (let r = techRank(S, k) + 1; r <= (T[k].ranks || 1); r++) o.insight += cost.tech(k, r);
  for (let r = S.land + 1; r <= RINGS; r++) add(cost.ring(r)); for (let n = S.pop + 1; n <= popMax(7); n++) add(cost.folk(n));
  for (const k in ANIMALS) for (let n = (S.herd[k] || 0) + 1; n <= ANIMALS[k].n; n++) add(cost.herd(k));
  for (const k in UNITS) for (let n = ((S.army || {})[k] || 0) + 1; n <= UNITS[k].n; n++) add(cost.unit(k)); for (let l = (S.wall || 0) + 1; l <= wallMax(7); l++) add(cost.wall(l));
  for (let a = S.age; a < 7; a++) { const c = cost.gate(a); for (const k of CURS) o[k] += c[k]; } return o;
}
const TOTAL = (() => { const r = remaining(fresh(0)); return CURS.reduce((s, k) => s + r[k], 0); })();
const progress = S => { const r = remaining(S); return 1 - CURS.reduce((s, k) => s + r[k], 0) / TOTAL; };

root.G = { sig, mark, newer, mergeLogs, join, joinClocks, dropClock, nameKey, sound, soundLog, soundLogs, NO_ROAD, ROAD_COST, inSquare, roadOn, withRoad, roadList, goodRoad, roadPrice, canRoad, joins, joined, idle, cutOff, layRoad, liftRoad, wayTo, autoRoads, mendRoads, steps, heal, rateOf, GOAL, H, DAY, KINDS, KIND, CURS, CUR, GOODS, GOOD, AGES, B, BT, ANIMALS, DECO, T, TT, LO, HI, RINGS, roadsOf, WEEKLY, DAY_FULL, tired, tile, near, ringOf, cap, levelAge, cost, REF, popMax, homeRoom, dayKey, fromKey, weekKey, addDays, rng, hash, fresh, mods, tilesOf, occupancy, neighbours, liked, workers, popCap, herdCap, herdSize, rates, caps, tick, live, paid, UNITS, MIN, STRETCH, SES_MIN, sesStart, sesMs, sesLeft, sesBeat, sesTick, pomGo, EXER, typeOf, norm, score, unitOf, BIG, bigThree, payMonth, portOf, fleet, sailTime, sailCost, rivals, rivalState, setSail, landing, buildTime, techTime, crews, busy, takeDone, left, rushCost, rushTechCost, rush, rushTech, inRes, fixCost, repair, barracksRoom, armySize, wallMax, wallPow, defence, DEFREF, raidPower, raidAt, raidInfo, isBoss, fightRaid, hire, buildWall, HEARTH_RATE, PLAN_MAX, bitOf, soundPlan, joinPlans, planDay, planRun, planPut, planTick, planDrop, planTimes, planDone, planOver, tally, balance, wallet, canPay, lacking, weekStats, rhythm, streak, streakMark, MARKS, JARS, baseFor, bonuses, bests, oneRM, addLog, editLog, restDay, NOTICES, NOTE, NOTICE_PAY, WEEK_PAY, FEST_PAY, roll, dayInfo, noticeDone, noticeCur, claimNotice, swapNotice, claimWeek, claimFestival, owned, unlocked, canPlace, spotFor, raise, improve, move, buyDeco, removeDeco, settle, buyAnimal, clearLand, toShore, techRank, techFull, techOpen, startTech, refund, gateInfo, advance, feast, barterRate, barter, openChest, visitChoice, applyFx, remaining, progress, TOTAL, lvMul };
})(typeof window !== 'undefined' ? window : globalThis);
