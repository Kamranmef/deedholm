/* Deedholm roads: how they are drawn, and how a player lays them. What counts as joined to the Hearth, and the price, is decided in rules.js.
   The roads are one flat shape on the ground. Every corner of it knows how far it is from the edge of the road, and the graphics chip draws the rest from that:
   a soft edge, and earth, cobbles, setts or slabs, depending on the age. So there are no gaps and no seams, however the tiles lie. */
(function () {
'use strict';
const V = window.THREE, R = window.Roads = {}, TILE = 2, { LO, HI } = G, WAY = [[0, 1], [1, 0], [0, -1], [-1, 0]], wx = t => (t - 7.5) * TILE, key = (x, y) => x + ',' + y;
const HALF = .5, LANE = .29, SQUARE = 1.72, CELL = .25;

/* ---------- The surface ---------- */
let mat = null; const U = { c1: { value: null }, c2: { value: null }, style: { value: 0 }, far: { value: 0 }, snow: { value: 0 }, night: { value: 0 } };
function surface() {
  if (mat) return mat; U.c1.value = new V.Color(); U.c2.value = new V.Color(); mat = new V.MeshPhongMaterial({ color: '#ffffff', shininess: 6, specular: '#0a0a0a', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  mat.onBeforeCompile = s => {
    for (const k in U) s.uniforms['u_' + k] = U[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sd; varying float vSd; varying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSd = sd; vQ = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vSd; varying vec2 vQ; uniform vec3 u_c1, u_c2; uniform float u_style, u_far, u_snow, u_night; float glowing = 0.;
float hs(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1., 0.)), f.x), mix(hs(i + vec2(0., 1.)), hs(i + vec2(1., 1.)), f.x), f.y); }
vec3 vor(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(float(x), float(y)), q = i + g; vec2 o = vec2(hs(q), hs(q + 71.7)) * .7 + .15; float d = length(g + o - f); if (d < a) { b = a; a = d; id = hs(q + 13.1); } else if (d < b) b = d; } return vec3(a, b - a, id); }`)
      .replace('#include <color_fragment>', `
float paved = step(1.5, u_style), rag = mix(.17, .05, paved), rs = vSd + (vn(vQ * 2.1) - .5) * rag + (vn(vQ * 6.7) - .5) * rag * .55, soft = mix(.055, .03, paved), al = 1. - smoothstep(-soft, soft, rs); if (al < .01) discard;
float fine = 1. - smoothstep(15., 34., u_far); vec3 c = u_c1 * (.90 + .17 * vn(vQ * 1.3) + .07 * (vn(vQ * 8.) - .5) * fine);
if (u_style < .5) { c *= 1. + .08 * smoothstep(-.12, -.44, vSd); vec3 v = vor(vQ * 4.4); float peb = step(.66, v.z) * (1. - smoothstep(.16, .22, v.x)); c = mix(c, u_c2 * (.82 + .3 * fract(v.z * 9.)), peb * .75 * fine); }
else if (u_style < 1.5) { vec3 v = vor(vQ * 2.9); float j = smoothstep(.05, .17, v.y); vec3 st = u_c2 * (.84 + .26 * v.z) * (1.07 - .3 * v.x); c = mix(c, mix(u_c1 * .66, st, j), .35 + .65 * fine); }
else if (u_style < 2.5) { vec2 b = vQ * vec2(2.3, 3.9); float row = floor(b.y); b.x += .5 * mod(row, 2.); vec2 g = fract(b); float j = smoothstep(0., .09, g.x) * smoothstep(0., .09, 1. - g.x) * smoothstep(0., .13, g.y) * smoothstep(0., .13, 1. - g.y); vec3 st = u_c2 * (.86 + .22 * hs(vec2(floor(b.x), row))); c = mix(c, mix(u_c1 * .62, st, j), .3 + .7 * fine); c = mix(c, u_c2 * 1.13 * (.95 + .08 * vn(vQ * 5.)), smoothstep(-.14, -.11, vSd) * .9); }
else { vec2 g = fract(vQ * .82); float j = smoothstep(0., .03, g.x) * smoothstep(0., .03, 1. - g.x) * smoothstep(0., .03, g.y) * smoothstep(0., .03, 1. - g.y); c = mix(u_c2 * .74, u_c2 * (.95 + .07 * hs(floor(vQ * .82))), mix(1., j, fine)); float l = smoothstep(.045, .012, abs(vSd + .13)); c = mix(c, vec3(.45, .90, .88), l * .55); glowing = l * u_night; }
c *= mix(.80, 1., smoothstep(.02, -.15, rs)); float sn = vn(vQ * .9 + 7.) * .6 + vn(vQ * 3.1) * .4; c = mix(c, vec3(.86, .90, .94), u_snow * clamp(smoothstep(.50, .74, sn) * .8 + smoothstep(-.22, .03, rs) * .35, 0., .85));
diffuseColor = vec4(c, al);`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.25, .85, .80) * glowing;');
  };
  return mat;
}
/* the picture changes with the distance of the camera and with nightfall */
R.look = (span, night) => { U.far.value = span; U.night.value = night; };

/* ---------- The shape ---------- */
const soft = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
/* how far a spot is from the edge of the road: below nought on it, above nought beside it */
function shape(Q, fronts) {
  const on = (x, y) => G.roadOn(Q, x, y), H = {}, Z = {}, boxes = new Set(), put = (o, k, s) => (o[k] = o[k] || []).push(s), tiles = G.roadList(Q);
  for (let y = LO; y < HI; y++) for (let x = LO; x < HI; x++) if (on(x, y) && !(on(x - 1, y) && G.steps(x - 1, y, x, y))) { let e = x; while (on(e + 1, y) && G.steps(e, y, e + 1, y)) e++; for (let i = x; i <= e; i++) put(H, key(i, y), [wx(x), wx(e), wx(y)]); }
  for (let x = LO; x < HI; x++) for (let y = LO; y < HI; y++) if (on(x, y) && !(on(x, y - 1) && G.steps(x, y - 1, x, y))) { let e = y; while (on(x, e + 1) && G.steps(x, e, x, e + 1)) e++; for (let i = y; i <= e; i++) put(Z, key(x, i), [wx(y), wx(e), wx(x)]); }
  for (const [x, y] of tiles) if (on(x + 1, y) && on(x, y + 1) && on(x + 1, y + 1) && [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].every(([a, b]) => G.tile(a, b) !== 'stream')) boxes.add(key(x, y));
  const lanes = {}; for (const f of fronts) put(lanes, key(f.x, f.y), [wx(f.x), wx(f.y), wx(f.x) - WAY[f.i][0] * 1.32, wx(f.y) - WAY[f.i][1] * 1.32, LANE]);
  for (const [x, y] of tiles) for (const [a, b] of WAY) if (x + a > 6 && x + a < 9 && y + b > 6 && y + b < 9) put(lanes, key(x, y), [wx(x), wx(y), wx(x) + a * 1.9, wx(y) + b * 1.9, HALF]);
  const seg = (x, z, a) => { const dx = a[2] - a[0], dz = a[3] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - a[4]; };
  return (x, z) => {
    const tx = Math.round(x / TILE + 7.5), ty = Math.round(z / TILE + 7.5); let h = 9, v = 9, l = 9, b = 9;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = key(tx + i, ty + j), A = H[k], B = Z[k], L = lanes[k]; if (A) for (const q of A) h = Math.min(h, Math.hypot(x - Math.max(q[0], Math.min(q[1], x)), z - q[2]) - HALF); if (B) for (const q of B) v = Math.min(v, Math.hypot(z - Math.max(q[0], Math.min(q[1], z)), x - q[2]) - HALF); if (L) for (const q of L) l = Math.min(l, seg(x, z, q)); if (boxes.has(k)) { const ox = Math.abs(x - wx(tx + i) - 1) - 1, oz = Math.abs(z - wx(ty + j) - 1) - 1; b = Math.min(b, Math.hypot(Math.max(ox, 0), Math.max(oz, 0)) + Math.min(Math.max(ox, oz), 0) - HALF * .6); } }
    return Math.min(b, soft(soft(soft(h, v, .7), Math.hypot(x, z) - SQUARE, .6), l, .32));
  };
}
/* the same, but quick where there is no road anywhere near */
function near(Q, fronts) { const d = shape(Q, fronts), by = new Set(), t = v => Math.round(v / TILE + 7.5), add = (x, y) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) by.add(key(x + i, y + j)); }; for (const [x, y] of G.roadList(Q)) add(x, y); for (const [x, y] of [[7, 7], [8, 7], [7, 8], [8, 8]]) add(x, y); return (x, z) => by.has(key(t(x), t(z))) ? d(x, z) : 9; }
function flat(Q, fronts) {
  const d = shape(Q, fronts), val = new Map(), id = new Map(), pos = [], sd = [], ix = [], seen = new Set(), at = (i, j) => { const k = i * 4096 + j; let v = val.get(k); if (v === undefined) { v = d(i * CELL, j * CELL); val.set(k, v); } return v; };
  const vert = (i, j) => { const k = i * 4096 + j; let v = id.get(k); if (v === undefined) { v = pos.length / 3; id.set(k, v); pos.push(i * CELL, .03, j * CELL); sd.push(at(i, j)); } return v; };
  const block = (x, z) => { const a = Math.round((x - 1.25) / CELL), b = Math.round((x + 1.25) / CELL), c = Math.round((z - 1.25) / CELL), e = Math.round((z + 1.25) / CELL); for (let i = a; i < b; i++) for (let j = c; j < e; j++) { const k = i * 4096 + j; if (seen.has(k)) continue; seen.add(k); if (Math.min(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)) > .16) continue; const X = (i + .5) * CELL, Y = (j + .5) * CELL, tx = Math.round(X / TILE + 7.5), ty = Math.round(Y / TILE + 7.5); if (G.tile(tx, ty) === 'stream' && Math.abs(X - wx(tx)) < .95) continue; const p = vert(i, j), q = vert(i, j + 1), r = vert(i + 1, j), s = vert(i + 1, j + 1); (i + j) & 1 ? ix.push(p, q, r, r, q, s) : ix.push(p, q, s, p, s, r); } };
  for (const x of [-1, 1]) for (const z of [-1, 1]) block(x, z); for (const [x, y] of G.roadList(Q)) block(wx(x), wx(y));
  const g = new V.BufferGeometry(), nor = new Float32Array(pos.length); for (let i = 1; i < nor.length; i += 3) nor[i] = 1; g.setAttribute('position', new V.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new V.BufferAttribute(nor, 3)); g.setAttribute('sd', new V.Float32BufferAttribute(sd, 1)); g.setIndex(ix); return g;
}
/* a village without roads of its own (a made-up one, or one sent by an older version) is shown with the roads it would need */
let autoKey = '', autoRoad = ''; const own = S => { if (S.road) return S; const k = S.land + '|' + S.b.map(b => b.i + ',' + b.t + ',' + b.x + ',' + b.y).join() + S.deco.map(d => d.x + ',' + d.y).join(); if (k !== autoKey) { autoRoad = G.autoRoads(S).road; autoKey = k; } return { ...S, road: autoRoad }; };
/* everything the scene needs: the picture, which way each building faces, where people can walk, and where no tree may stand */
R.build = function (S, occ, o) { // o: {Kit, pal, season, mat}
  const Q = own(S), J = G.joins(Q), dist = { }, q = [[7, 7, 0], [8, 7, 0], [7, 8, 0], [8, 8, 0]]; for (const [x, y] of q) dist[key(x, y)] = 0;
  while (q.length) { const [x, y, n] = q.shift(); for (const [a, b] of WAY) { const k = key(x + a, y + b); if (J.on.has(k) && dist[k] === undefined && G.steps(x, y, x + a, y + b)) { dist[k] = n + 1; q.push([x + a, y + b, n + 1]); } } }
  /* the door looks at the nearest road; without one, at open ground on the side of the Hearth */
  const face = {}, fronts = []; for (const b of S.b) { if (b.t === 'hearth') continue; let best = null; for (const [x, y] of G.tilesOf(b)) WAY.forEach(([a, c], i) => { const X = x + a, Y = y + c, k = key(X, Y), has = G.roadOn(Q, X, Y) && G.steps(x, y, X, Y); if (occ[k] && occ[k].i === b.i) return; const d = has ? (dist[k] === undefined ? 500 : dist[k]) : 1000 + Math.hypot(X - 7.5, Y - 7.5) + (occ[k] || G.tile(X, Y) !== 'land' ? 100 : 0) + (G.inSquare(X, Y) ? -50 : 0); if (!best || d < best.d) best = { d, i, x: X, y: Y }; }); face[b.i] = best.i; if (best.d < 1000) fronts.push(b.r === null || b.r === undefined ? best : (front(Q, b) || best)); }
  const set = new Set(), next = {}; for (const [x, y] of G.roadList(Q)) { const k = key(x, y); set.add(k); if (!J.on.has(k)) continue; next[k] = []; for (const [a, b] of WAY) { const c = key(x + a, y + b); if (J.on.has(c) && !(occ[c] && occ[c].t === 'hearth') && G.steps(x, y, x + a, y + b)) next[k].push(c); } }
  const loop = []; for (let i = 0; i < 3; i++) loop.push([6 + i, 6]); for (let i = 0; i < 3; i++) loop.push([9, 6 + i]); for (let i = 3; i > 0; i--) loop.push([6 + i, 9]); for (let i = 3; i > 0; i--) loop.push([6, 6 + i]); /* people go round the Hearth, never across it */
  loop.forEach(([x, y], i) => { const k = key(x, y); next[k] = next[k] || []; for (const p of [loop[(i + 1) % 12], loop[(i + 11) % 12]]) if (!next[k].includes(key(...p))) next[k].push(key(...p)); });
  const g = new V.Group(), m = new V.Mesh(flat(Q, fronts), surface()); m.receiveShadow = true; m.renderOrder = -2; g.add(m);
  const c = new V.Color(o.pal.path), snow = o.season === 'winter'; U.c1.value.copy(c).multiplyScalar(S.age < 3 ? .86 : .95); U.c2.value.copy(new V.Color(S.age < 3 ? '#c9bda6' : S.age > 6 ? '#dfe7ea' : o.pal.base)).lerp(c, S.age < 3 ? .1 : S.age > 6 ? 0 : .35); U.style.value = S.age < 3 ? 0 : S.age < 5 ? 1 : S.age < 7 ? 2 : 3; U.snow.value = snow ? 1 : 0;
  const k = new o.Kit(0); for (const [x, y] of G.roadList(Q)) if (G.tile(x, y) === 'stream') { const X = wx(x), Y = wx(y), L = G.tile(x - 1, y) === 'stream' ? 0 : .22, E = G.tile(x + 1, y) === 'stream' ? 0 : .22, mid = X + (E - L) / 2, w = 2 + L + E; for (let i = 0; i < 9; i++) k.box(mid - w / 2 + (i + .5) * w / 9, .03, Y, w / 9 - .025, .07, .98, i % 2 ? '#a5764a' : '#996a40'); for (const s of [-1, 1]) { k.box(mid, .34, Y + s * .47, w, .055, .055, '#6b4a2f'); k.box(mid, .02, Y + s * .44, w, .05, .09, '#7c5534'); for (const u of [-.42, 0, .42]) k.box(mid + u * w, -.1, Y + s * .47, .08, .52, .08, '#6b4a2f'); } }
  if (k.p.length) { const b = new V.Mesh(k.geo(), o.mat); b.castShadow = b.receiveShadow = true; g.add(b); }
  return { g, set, face, edge: near(Q, fronts), net: { tiles: Object.keys(next), next, doors: {} } };
};
/* where the lane goes when the player has turned the building himself */
function front(Q, b) { const [a, c] = WAY[b.r]; for (const [x, y] of G.tilesOf(b)) if (G.roadOn(Q, x + a, y + c) && G.steps(x, y, x + a, y + c)) return { i: b.r, x: x + a, y: y + c }; return null; }

/* ---------- Laying them ---------- */
const S = () => UI.S, now = () => UI.now(), $ = UI.$; let on = null, stroke = null, due = 0, tags = new Map();
Object.defineProperty(R, 'on', { get: () => !!on });
const nm = b => G.B[b.t].name, cut = () => G.cutOff(S()), names = l => { const o = {}; for (const b of l) o[nm(b)] = (o[nm(b)] || 0) + 1; return Object.keys(o).map(k => o[k] > 1 ? `${k} (${o[k]})` : k); }, list = l => { const o = names(l); return o.length > 3 ? `${o.slice(0, 2).join(', ')} and ${o.length - 2} more kinds` : o.join(', '); };
/* id: the building that needs a road. When it has one, the village comes back by itself */
R.open = function (id, auto) {
  const s = S(); if (!s.road) s.road = G.NO_ROAD; if (!UI.has3D) return lay2D(id); if (UI.V.v) UI.close(); on = { id: id ? +id : 0, auto: !!auto, hint: null }; if (on.id || cut().length) way(); World.paint = { start: begin, to: along, end: finish }; if (on.id) { const b = UI.find(on.id); if (b) World.look((b.x + 7.5) / 2, (b.y + 7.5) / 2 - (window.Story && Story.teaching() ? 1.3 : 0), 14); } show(); bar(); UI.hud(); return true;
};
R.close = function () { if (!on) return; finish(); on = null; World.paint = null; World.plan(null); $('#placeBar').hidden = true; $('#nav').hidden = false; World.sync(S(), { animate: true }); UI.save(); UI.render(); };
const aim = () => on && on.id ? [UI.find(on.id)].filter(b => b && !G.joined(S(), b)) : cut();
function way() { const l = aim(); on.hint = l.length ? G.wayTo(S(), l) : null; }
function show() { if (on) World.plan({ hint: on.hint, cut: cut().map(b => b.i) }); }
function bar() {
  if (!on) return; const l = cut(), t = Math.floor(S().goods.timber), h = on.hint, n = h ? h.reduce((a, [x, y]) => a + G.roadPrice(x, y), 0) : 0; $('#placeBar').hidden = false; $('#nav').hidden = true;
  $('#placeBar').innerHTML = `<div><h3>Roads</h3><p class="small">${l.length ? `<b>No road yet:</b> ${UI.esc(list(l))}.${h ? ` The bright squares are the shortest way, ${n} timber.` : l.length && !h ? ' No road can reach it there. Move it, or make room.' : ''}` : 'Every building has a road to the fire.'}</p><p class="small mute">Tap a square or drag along the ground. ${G.ROAD_COST.land} timber each, ${G.ROAD_COST.stream} for a bridge. Tap a road to take it up and get the timber back. You have <b class="num">${UI.fmt(t)}</b>.</p></div><div class="row">${h && h.length && !(window.Story && Story.teaching()) ? '<button class="btn grow" data-act="roadLay">Lay the bright squares</button>' : ''}<button class="btn main grow" data-act="roadDone">Done</button></div>`;
}
/* after every change: the road at once, and the whole scene a moment later */
function changed() { way(); show(); World.roads(); bar(); UI.hud(); clearTimeout(due); due = setTimeout(() => { if (!on) return; World.sync(S(), { animate: true }); UI.save(); }, 420); if (on.auto && on.id && !aim().length) { const b = UI.find(on.id); setTimeout(() => { if (on && on.auto && !aim().length) { R.close(); UI.toast(`${UI.esc(nm(b))}: joined to the fire.`); UI.play('coin'); if (window.Story) Story.guide(); } }, 650); } }
let told = 0; const no = e => { if (Date.now() - told > 1800) { told = Date.now(); UI.toast(UI.esc(e)); UI.play('no'); } };
function put(x, y) { const e = G.layRoad(S(), UI.logs, x, y, now()); if (e) { no(e); return false; } return true; }
const fits = (x, y) => G.roadOn(S(), x, y) || !G.canRoad(S(), x, y);
/* a tap lays one square, or takes one up */
R.tap = (x, y) => { const s = S(); if (G.roadOn(s, x, y)) { G.liftRoad(s, x, y, now()); UI.play('pop'); UI.buzz(10); return changed(); } if (put(x, y)) { UI.play('build'); UI.buzz(14); changed(); } };
/* a drag paints. It starts only on ground that can take a road, so that dragging the sea or the forest still moves the map */
function begin(x, y) { if (!fits(x, y)) return false; stroke = { x, y, n: 0, stop: 0 }; return true; }
function along(x, y) {
  if (!stroke || stroke.stop) return; let moved = 0; const one = (a, b) => { if (G.roadOn(S(), a, b) || stroke.stop) return; if (G.canRoad(S(), a, b)) return; if (!put(a, b)) { stroke.stop = 1; return; } moved++; }; if (!stroke.n) { stroke.n = 1; one(stroke.x, stroke.y); }
  let { x: a, y: b } = stroke; while ((a !== x || b !== y) && !stroke.stop) { if (Math.abs(x - a) >= Math.abs(y - b)) a += Math.sign(x - a); else b += Math.sign(y - b); one(a, b); } stroke.x = x; stroke.y = y; if (moved) { UI.play('pop'); UI.buzz(8); changed(); }
}
function finish() { stroke = null; }
/* without 3D there is no ground to draw on, so the shortest road is laid for the player at the usual price */
function lay2D(id) { const l = id ? [UI.find(+id)] : cut(); let n = 0, bad = ''; for (const b of l) { const w = b && !G.joined(S(), b) ? G.wayTo(S(), [b]) : []; if (!w) { bad = `No road can reach the ${nm(b)} there.`; continue; } for (const [x, y] of w) { const e = G.layRoad(S(), UI.logs, x, y, now()); if (e) { bad = e; break; } n++; } } UI.save(); UI.render(); UI.toast(bad ? UI.esc(bad) : n ? `Road laid: ${UI.plural(n, 'square')}.` : 'Every building has a road.'); return true; }
/* the whole of the shortest way in one go, for what it costs to lay it square by square. It stops where the timber runs out */
R.lay = () => { if (!on || !on.hint) return; let n = 0; for (const [x, y] of on.hint) { if (G.roadOn(S(), x, y)) continue; if (!put(x, y)) break; n++; } if (n) { UI.play('build'); UI.buzz(14); changed(); } };
Object.assign(UI.A, { road(d) { R.open(d.id); }, roadDone() { R.close(); }, roadLay() { R.lay(); } });

/* the sign above a building that has no road */
const was = Play.frame; Play.frame = dt => {
  was(dt); const s = S(), off = !s || on || World.stage || UI.visiting || Story.active || Scenes.active() || (UI.V.v && innerWidth < 900), l = off ? [] : cut().filter(b => b.l && !b.up), box = $('#sites'); for (const [i, e] of tags) if (!l.some(b => b.i === i)) { e.remove(); tags.delete(i); }
  for (const b of l) { let e = tags.get(b.i); if (!e) { e = document.createElement('div'); e.className = 'site cut'; e.innerHTML = `${UI.ic('road')}<span>No road</span>`; box.append(e); tags.set(b.i, e); } const q = World.itemPos(b.i); if (!q) continue; const p = World.screen(q.x, 2.1, q.z); e.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)`; e.style.visibility = p.on ? '' : 'hidden'; }
};
/* the page under Build */
UI.VIEW.b_road = () => { const l = cut(), n = G.roadList(S()).length; return `<p>A building works only when a road joins it to the fire. You lay the roads yourself, square by square. They cost a little timber, and nothing you earned with your sessions.</p><div class="say" style="margin-top:14px">${l.length ? `<b>Without a road</b><p class="small mute">${names(l).map(UI.esc).join(', ')}. Nothing happens there until a road reaches the door.</p>` : `<b>Every building has a road</b><p class="small mute">${n ? `${UI.plural(n, 'square')} of road so far.` : 'Nothing is built yet.'}</p>`}<button class="btn main wide" style="margin-top:12px" data-act="road">${UI.ic('road')}${UI.has3D ? 'Lay roads' : 'Lay what is missing'}</button></div><p class="small mute" style="margin-top:14px">${G.ROAD_COST.land} timber for a square, ${G.ROAD_COST.stream} for a bridge over the stream. Take a road up and you get the timber back.</p>`; };
R.warn = () => { const l = cut(); return l.length ? `<button class="say row cutOff" data-act="road">${UI.ic('road')}<span class="grow"><b>${l.length > 1 ? l.length + ' buildings have no road' : UI.esc(nm(l[0])) + ': no road yet'}</b><span class="small mute" style="display:block">Nothing happens there until a road reaches the door. Tap to lay one.</span></span></button>` : ''; };
})();
