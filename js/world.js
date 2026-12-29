/* Deedholm world: draws the island from the game state. It never changes the state; it reports taps through World.onTap. */
(function () {
'use strict';
const V = THREE, { Kit, PAL, MODEL, DECOR, BEAST, tree } = window.Models, TILE = 2, N = G.N, W = {};
const wx = t => (t - 7.5) * TILE, key = (x, y) => x + ',' + y, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => t * t * (3 - 2 * t);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let R, scene, cam, sun, hemi, fireLight, matLand, matGlow, sea, seaU, ground, trees, paths, glowPts, glowMat, S = null, opts = {}, season = 'winter', ready = false, W0 = 1, H0 = 1, padB = 0, padR = 0, last = 0, clock = 0, nightK = 0, lit = true, shadowDirty = true;
const items = new Map(), fx = [], puffs = [], walkers = [], beasts = {}; let net = { tiles: [], next: {} }, hourOverride = null, weather = 'clear';
const view = { x: 0, z: .6, span: 17, yaw: .62, pitch: .86, tx: 0, tz: .6, tspan: 17, tyaw: .62 };
const glowTex = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,140,.95)'); r.addColorStop(.3, 'rgba(255,178,84,.4)'); r.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new V.CanvasTexture(c); };

/* ---------- Land and sea ---------- */
const noise = (x, z) => Math.sin(x * 1.3 + z * .7) * .5 + Math.sin(x * .6 - z * 1.7 + 2) * .35 + Math.sin(x * 2.9 + z * 2.3 + 5) * .15;
function shore(x, z) { // signed distance to the nearest land tile, a little wobbly
  const tx = Math.round(x / TILE + 7.5), ty = Math.round(z / TILE + 7.5); let d = 9;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (G.tile(tx + i, ty + j) === 'land') { const ax = Math.abs(x - wx(tx + i)) - 1, az = Math.abs(z - wx(ty + j)) - 1, q = Math.hypot(Math.max(ax, 0), Math.max(az, 0)) + Math.min(Math.max(ax, az), 0); if (q < d) d = q; }
  return d + noise(x, z) * .16;
}
const inStream = (x, z) => { const ty = clamp(Math.round(z / TILE + 7.5), 0, N - 1), tx = Math.round(x / TILE + 7.5); return Math.abs(tx - G.STREAM[ty]) <= 1 && Math.hypot(x, z) < 15; };
const heightAt = (x, z) => { const d = shore(x, z); return d < .12 ? 0 : d < 1.1 ? -.55 * smooth((d - .12) / .98) : -.55 - Math.min(1.4, (d - 1.1) * .6); };
const GRASS = { winter: ['#cfe0e8', '#dce9ef', '#bfd3dd'], spring: ['#86c259', '#94cb62', '#79b550'], summer: ['#7cb94f', '#8bc258', '#6fad48'], autumn: ['#a9b04e', '#b8ae52', '#9aa548'] };
function buildGround() {
  if (ground) { scene.remove(ground); ground.geometry.dispose(); } const q = .55, n = Math.ceil(44 / q), pos = [], col = [], c = new V.Color(), g = GRASS[season], X = i => -22 + i * q, hs = [];
  for (let i = 0; i <= n; i++) { hs.push([]); for (let j = 0; j <= n; j++) hs[i].push(heightAt(X(i), X(j))); }
  const tri = (a, b, d) => { const h = (hs[a[0]][a[1]] + hs[b[0]][b[1]] + hs[d[0]][d[1]]) / 3, x = X((a[0] + b[0] + d[0]) / 3), z = X((a[1] + b[1] + d[1]) / 3), r = Math.abs(noise(x * 1.9, z * 1.9)); if (h < -1.7) return; h > -.05 ? c.set(g[r > .5 ? 1 : r > .22 ? 0 : 2]) : h > -.3 ? c.set(season === 'winter' ? '#d9cfb4' : '#ecd9a4') : c.set(h > -.62 ? '#c9b684' : '#5d8f8c'); if (h > -.05 && inStream(x, z) && shore(x, z) > -.25) c.lerp(new V.Color('#8a9a5a'), .25); for (const p of [a, b, d]) { pos.push(X(p[0]), hs[p[0]][p[1]], X(p[1])); col.push(c.r, c.g, c.b); } };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { (i + j) % 2 ? (tri([i, j], [i, j + 1], [i + 1, j]), tri([i + 1, j], [i, j + 1], [i + 1, j + 1])) : (tri([i, j], [i, j + 1], [i + 1, j + 1]), tri([i, j], [i + 1, j + 1], [i + 1, j])); }
  const geo = new V.BufferGeometry(); geo.setAttribute('position', new V.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new V.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); ground = new V.Mesh(geo, matLand); ground.receiveShadow = true; scene.add(ground);
}
function buildSea() {
  const m = 160, data = new Uint8Array(m * m * 3); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const d = clamp(shore((i / m - .5) * 52, (j / m - .5) * 52) / 7, 0, 1); data[(j * m + i) * 3] = d * 255; } const t = new V.DataTexture(data, m, m, V.RGBFormat); t.magFilter = t.minFilter = V.LinearFilter; t.needsUpdate = true;
  seaU = { map: { value: t }, t: { value: 0 }, light: { value: new V.Color(1, 1, 1) }, deep: { value: new V.Color('#1f7f9c') }, shal: { value: new V.Color('#63c7c4') }, sky: { value: new V.Color('#bfe6f0') }, glit: { value: 1 } };
  sea = new V.Mesh(new V.PlaneGeometry(260, 260, 1, 1).rotateX(-Math.PI / 2), new V.ShaderMaterial({ uniforms: seaU, transparent: true, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: `precision highp float; varying vec3 w; uniform sampler2D map; uniform float t,glit; uniform vec3 light,deep,shal,sky;
    float n(vec2 p){ return sin(p.x*1.1+t*.6)*.5+sin(p.y*1.7-t*.5+p.x*.6)*.3+sin((p.x+p.y)*2.3+t*.9)*.2; }
    void main(){ vec2 uv=w.xz/52.+.5; float d=(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)?1.:texture2D(map,uv).r; float k=n(w.xz); vec3 c=mix(shal,deep,smoothstep(.02,.62,d+k*.025)); float f=sin(d*58.-t*1.1+k*1.4); float foam=smoothstep(.72,.9,f)*(1.-smoothstep(.06,.3,d)); c=mix(c,vec3(1.),foam*.55); float gl=smoothstep(.86,.98,n(w.xz*2.6+vec2(t*.3,0.))); c+=gl*.13*glit; c*=light; float far=smoothstep(24.,92.,length(w.xz)); c=mix(c,sky,far); gl_FragColor=vec4(c,mix(.82,1.,smoothstep(.0,.35,d))); }` }));
  sea.position.y = -.24; sea.renderOrder = 1; scene.add(sea);
}
/* ---------- Trees on wild land, tufts on tame land ---------- */
function buildTrees(occ, pathSet) {
  if (trees) { scene.remove(trees); trees.geometry.dispose(); } const k = new Kit(season === 'winter' ? .8 : 0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (G.tile(x, y) !== 'land') continue; const r = G.rng('t' + x + '_' + y), wild = G.ringOf(x, y) > S.land, busy = occ[key(x, y)] || pathSet.has(key(x, y)), leaf = season === 'autumn' ? 'autumn' : season === 'spring' && r() < .12 ? 'blossom' : 'leaf';
    if (wild) { const n = 2 + (r() < .5 ? 1 : 0); for (let i = 0; i < n; i++) tree(k, wx(x) + (r() - .5) * 1.7, wx(y) + (r() - .5) * 1.7, .85 + r() * .75, r() < .62 ? 'pine' : leaf, r); if (r() < .16) k.ball(wx(x) + (r() - .5) * 1.4, .02, wx(y) + (r() - .5) * 1.4, .16 + r() * .22, '#9a968e', .8, { ry: r() * 6 }); }
    else if (!busy) { if (r() < .3) tree(k, wx(x) + (r() - .5) * 1.1, wx(y) + (r() - .5) * 1.1, .7 + r() * .5, r() < .4 ? 'pine' : leaf, r); for (let i = 0; i < 3; i++) if (r() < .55) k.cone(wx(x) + (r() - .5) * 1.8, 0, wx(y) + (r() - .5) * 1.8, .06, .13 + r() * .1, season === 'winter' ? '#b9b38c' : '#5f9c3f', 4, { ry: r() * 6 }); if (season !== 'winter' && r() < .35) k.ball(wx(x) + (r() - .5) * 1.6, .05, wx(y) + (r() - .5) * 1.6, .055, ['#fff3e0', '#f3b93f', '#e8536b'][Math.floor(r() * 3)]); }
  }
  trees = new V.Mesh(k.geo(), matLand); trees.castShadow = trees.receiveShadow = true; scene.add(trees);
}
/* ---------- Paths: shortest walks from the Hearth to every door ---------- */
const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]];
function buildPaths(occ) {
  const dist = {}, prev = {}, q = [], ok = (x, y) => { const t = G.tile(x, y); return t !== 'sea' && !occ[key(x, y)] && (t === 'stream' || G.ringOf(x, y) <= S.land); };
  for (const [x, y] of G.tilesOf(S.b[0])) for (const [a, b] of DIR) if (ok(x + a, y + b)) { const k = key(x + a, y + b); if (dist[k] === undefined) { dist[k] = 1; q.push([x + a, y + b]); } }
  while (q.length) { q.sort((a, b) => dist[key(...a)] - dist[key(...b)]); const [x, y] = q.shift(); for (const [a, b] of DIR) { const X = x + a, Y = y + b; if (!ok(X, Y)) continue; const w = G.tile(X, Y) === 'stream' ? 4 : 1; if (G.tile(x, y) === 'stream' && a === 0) continue; if (G.tile(X, Y) === 'stream' && a === 0) continue; const d = dist[key(x, y)] + w; if (dist[key(X, Y)] === undefined || d < dist[key(X, Y)] - .01) { dist[key(X, Y)] = d; prev[key(X, Y)] = [x, y]; q.push([X, Y]); } } }
  const set = new Set(), face = {}; for (const b of S.b) {
    let best = null; for (const [x, y] of G.tilesOf(b)) DIR.forEach(([a, c], i) => { const k = key(x + a, y + c), d = dist[k]; if (d !== undefined && (!best || d < best.d)) best = { d, i, x: x + a, y: y + c }; }); if (!best) continue; face[b.i] = best.i; if (b.t === 'hearth') continue; let c = [best.x, best.y]; while (c) { set.add(key(...c)); c = prev[key(...c)]; }
  }
  if (paths) { scene.remove(paths); paths.geometry.dispose(); } const a = S.age, k = new Kit(0), base = new V.Color(PAL[a].path); if (season === 'winter') base.lerp(new V.Color('#dfe8ec'), .16); const c1 = '#' + base.getHexString(), next = {};
  for (const id of set) { const [x, y] = id.split(',').map(Number), stream = G.tile(x, y) === 'stream', r = G.rng('p' + id); next[id] = [];
    if (stream) { k.box(wx(x), .02, wx(y), 2.3, .09, .95, '#a5764a'); for (const s of [-1, 1]) { k.box(wx(x), .3, wx(y) + s * .46, 2.2, .06, .06, '#6b4a2f'); for (const u of [-.95, 0, .95]) k.box(wx(x) + u, 0, wx(y) + s * .46, .08, .36, .08, '#6b4a2f'); } }
    else k.cyl(wx(x), -.05, wx(y), .54, .065, c1, 9, 1, { ry: r() * 6, bare: 1 });
    DIR.forEach(([u, w]) => { const o = key(x + u, y + w); if (set.has(o)) { next[id].push(o); if (!stream) k.box(wx(x) + u * .55, -.05, wx(y) + w * .55, u ? 1.1 : .82, .06, w ? 1.1 : .82, c1, { bare: 1 }); } else if (occ[o] && !stream) k.box(wx(x) + u * .6, -.05, wx(y) + w * .6, u ? 1 : .5, .058, w ? 1 : .5, c1, { bare: 1 }); });
    if (a >= 3 && !stream) for (let i = 0; i < 5; i++) k.cyl(wx(x) + (r() - .5) * .8, -.04, wx(y) + (r() - .5) * .8, .09 + r() * .06, .066, '#' + base.clone().offsetHSL(0, 0, (r() - .5) * .14).getHexString(), 6, 1, { bare: 1 }); }
  const edge = []; for (const [x, y] of G.tilesOf(S.b[0])) for (const [u, w] of DIR) { const o = key(x + u, y + w); if (set.has(o)) edge.push(o); } for (const o of edge) for (const p of edge) if (o !== p) next[o].push(p);
  paths = new V.Mesh(k.geo(), matLand); paths.receiveShadow = true; scene.add(paths); net = { tiles: [...set], next }; return { set, face };
}

/* ---------- Buildings ---------- */
function makeItem(b, face) {
  const deco = !!G.DECO[b.t], a = S.age, size = deco ? 1 : G.B[b.t].size, k = new Kit(season === 'winter' ? .46 : 0), r = G.rng('b' + b.i + b.t), g = new V.Group(); let dir = b.r === null || b.r === undefined ? face || 0 : b.r;
  if (b.t === 'watermill') { dir = 0; for (const [i, [u, w]] of DIR.entries()) if (G.tile(b.x + u, b.y + w) === 'stream') dir = (i + 3) % 4; } if (b.t === 'jetty') for (const [i, [u, w]] of DIR.entries()) if (G.tile(b.x + u, b.y + w) === 'sea') dir = i;
  deco ? DECOR[b.t](k, PAL[a], r) : MODEL[b.t](k, PAL[a], b.l, a, r);
  const m = new V.Mesh(k.geo(), matLand); m.castShadow = m.receiveShadow = true; m.userData.id = b.i; g.add(m); const gg = k.glowGeo(); if (gg) g.add(new V.Mesh(gg, matGlow));
  const anim = []; for (const p of k.parts) { const h = new V.Group(); h.position.set(p.x, p.y, p.z); h.rotation.y = p.ry; h.scale.setScalar(p.s); if (p.k.p.length) { const q = new V.Mesh(p.k.geo(), matLand); q.castShadow = true; h.add(q); } if (p.kind === 'fire') h.add(makeFire(p.big)); if (p.kind === 'beam') h.add(makeBeam()); g.add(h); anim.push({ ...p, h, k: 0 }); }
  g.position.set(wx(b.x) + (size - 1), 0, wx(b.y) + (size - 1)); g.rotation.y = dir * Math.PI / 2; g.updateMatrixWorld(true); const world = l => l.map(p => { const q = new V.Vector3(p[0], p[1], p[2]).applyMatrix4(g.matrixWorld); return [q.x, q.y, q.z, p[3]]; });
  return { b, g, anim, smoke: world(k.smoke), lamps: world(k.lamps), pop: 0, size };
}
let fireMats; function makeFire(big) { const g = new V.Group(); fireMats = fireMats || ['#ff7a1f', '#ffb02e', '#fff0a8'].map((c, i) => new V.MeshBasicMaterial({ color: c, transparent: true, opacity: [.62, .85, 1][i], depthWrite: i === 2 })); [[.42, 1.05], [.29, .78], [.15, .5]].forEach(([r, h], i) => { const m = new V.Mesh(new V.ConeGeometry(r * big, h * big, 6).translate(0, h * big / 2, 0), fireMats[i]); m.position.z = i * .04; g.add(m); }); return g; }
function makeBeam() { const m = new V.Mesh(new V.ConeGeometry(1.5, 13, 12, 1, true).translate(0, -6.5, 0).rotateX(-Math.PI / 2 + .06), new V.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0, depthWrite: false, side: V.DoubleSide, blending: V.AdditiveBlending })); return m; }
const sig = b => [b.t, b.l || 0, S.age, b.x, b.y, b.r, season].join('|');
W.sync = function (state, o) {
  S = state; if (!ready) return; o = o || {}; const s = seasonNow(); if (s !== season || !ground) { season = s; buildGround(); }
  const occ = G.occupancy(S), { set, face } = buildPaths(occ); buildTrees(occ, set); const seen = new Set(), all = [...S.b, ...S.deco]; let n = 0;
  for (const b of all) { seen.add(b.i); const h = sig(b) + '|' + face[b.i], old = items.get(b.i); if (old && old.h === h) { old.b = b; continue; } const it = makeItem(b, face[b.i]); it.h = h; if (old) { scene.remove(old.g); drop(old.g); } scene.add(it.g); items.set(b.i, it);
    const changed = !old || old.b0 !== b.t + (b.l || 0) + S.age; it.b0 = b.t + (b.l || 0) + S.age; if (o.animate && changed) { it.pop = 1; it.wait = o.wave ? .05 * n++ + Math.hypot(it.g.position.x, it.g.position.z) * .05 : 0; if (!calm.matches) it.g.scale.setScalar(.001); else it.pop = 0; } }
  for (const [i, it] of items) if (!seen.has(i)) { scene.remove(it.g); drop(it.g); items.delete(i); }
  buildLamps(); syncFolk(); shadowDirty = true;
};
const drop = g => g.traverse(m => m.geometry && m.geometry.dispose());
function buildLamps() { const p = []; for (const it of items.values()) for (const l of it.lamps) p.push(l); const pos = new Float32Array(p.length * 3), sz = new Float32Array(p.length); p.forEach((l, i) => { pos.set(l.slice(0, 3), i * 3); sz[i] = l[3]; }); if (glowPts) { scene.remove(glowPts); glowPts.geometry.dispose(); } const g = new V.BufferGeometry(); g.setAttribute('position', new V.BufferAttribute(pos, 3)); g.setAttribute('size', new V.BufferAttribute(sz, 1)); glowPts = new V.Points(g, glowMat); glowPts.frustumCulled = false; glowPts.renderOrder = 5; scene.add(glowPts); }

/* ---------- People and animals ---------- */
let bodyM, headM, hatM, blobM; const dummy = new V.Object3D(), CLOTH = ['#d2473f', '#3f6688', '#e8a33a', '#2f8f8b', '#7a4bb0', '#5fa64a', '#b5523c', '#f0dcc0'], SKIN = ['#f2c9a4', '#d99f73', '#a56b45', '#7a4a30', '#e8b68c'], MAXF = 44;
function makeFolk() {
  const m = new V.MeshLambertMaterial(), inst = (g, n) => { const i = new V.InstancedMesh(g, m, n); i.instanceMatrix.setUsage(V.DynamicDrawUsage); i.castShadow = false; i.frustumCulled = false; i.setColorAt(0, new V.Color()); scene.add(i); return i; }; // colours must be made while count is still n
  bodyM = inst(new V.CylinderGeometry(.07, .13, .34, 7).translate(0, .2, 0), MAXF); headM = inst(new V.IcosahedronGeometry(.085, 1).translate(0, .45, 0), MAXF); hatM = inst(new V.ConeGeometry(.1, .13, 7).translate(0, .56, 0), MAXF);
  blobM = new V.InstancedMesh(new V.CircleGeometry(.15, 10).rotateX(-Math.PI / 2), new V.MeshBasicMaterial({ color: '#10202a', transparent: true, opacity: .22, depthWrite: false }), MAXF); blobM.frustumCulled = false; scene.add(blobM);
  for (const k in BEAST) { const q = new Kit(0); BEAST[k](q); const i = new V.InstancedMesh(q.geo(), matLand, G.ANIMALS[k].n); i.castShadow = true; i.frustumCulled = false; i.count = 0; scene.add(i); beasts[k] = { m: i, l: [] }; }
}
function syncFolk() {
  const n = Math.min(MAXF, S.pop); while (walkers.length < n) { const i = walkers.length, r = G.rng('w' + i + S.born), names = (window.CONTENT || {}).names || ['Maren']; walkers.push({ i, name: names[(G.hash('' + S.born) + i * 7) % names.length], a: null, b: null, t: r(), sp: .32 + r() * .22, off: (r() - .5) * .5, ph: r() * 6, wait: r() * 4, x: 0, z: 0, ry: 0 }); const c = new V.Color(); bodyM.setColorAt(i, c.set(CLOTH[Math.floor(r() * 8)])); headM.setColorAt(i, c.set(SKIN[Math.floor(r() * 5)])); hatM.setColorAt(i, c.set(CLOTH[Math.floor(r() * 8)])); }
  walkers.length = n; for (const m of [bodyM, headM, hatM, blobM]) { m.count = n; if (m.instanceColor) m.instanceColor.needsUpdate = true; } for (const w of walkers) if (w.a && !net.next[w.a]) w.a = w.b = null;
  const pads = S.b.filter(b => b.t === 'paddock'); let idx = 0; for (const k in beasts) { const B = beasts[k], c = pads.length ? S.herd[k] || 0 : 0; B.m.count = c; B.l.length = Math.min(B.l.length, c); for (let i = 0; i < c; i++, idx++) { const p = pads[idx % pads.length], cx = wx(p.x) + 1, cz = wx(p.y) + 1; const o = B.l[i]; if (!o || o.cx !== cx || o.cz !== cz) { const r = G.rng(k + i); B.l[i] = { cx, cz, x: cx + (r() - .5) * 2.6, z: cz + (r() - .3) * 2, ry: r() * 6, tx: null, wait: r() * 5, ph: r() * 6 }; } } }
}
function stepFolk(dt) {
  const still = calm.matches; for (const w of walkers) {
    if (!w.a) { if (!net.tiles.length) { w.x = Math.sin(w.i * 2.4) * 2; w.z = Math.cos(w.i * 2.4) * 2; w.ry = w.i * 2.4 + Math.PI; } else { w.a = net.tiles[Math.floor(Math.random() * net.tiles.length)]; w.b = pick(net.next[w.a]) || w.a; w.t = Math.random(); } }
    if (w.a) { if (w.wait > 0) w.wait -= dt; else if (!still) w.t += dt * w.sp; if (w.t >= 1) { const from = w.a; w.a = w.b; const c = (net.next[w.a] || []).filter(o => o !== from); w.b = pick(c.length ? c : net.next[w.a]) || w.a; w.t = 0; if (Math.random() < .22) w.wait = 1 + Math.random() * 4; if (!net.next[w.a]) { w.a = null; continue; } }
      const [ax, ay] = w.a.split(',').map(Number), [bx, by] = w.b.split(',').map(Number), dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1; w.x = wx(lerp(ax, bx, w.t)) - dy / L * w.off; w.z = wx(lerp(ay, by, w.t)) + dx / L * w.off; if (dx || dy) w.ry = Math.atan2(dx, dy); }
    const hop = w.wait > 0 || still ? 0 : Math.abs(Math.sin(clock * 9 + w.ph)) * .045; dummy.position.set(w.x, .03 + hop, w.z); dummy.rotation.set(0, w.ry, hop * 1.2); dummy.scale.setScalar(1.12); dummy.updateMatrix(); bodyM.setMatrixAt(w.i, dummy.matrix); headM.setMatrixAt(w.i, dummy.matrix); hatM.setMatrixAt(w.i, dummy.matrix); dummy.position.y = .035; dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); blobM.setMatrixAt(w.i, dummy.matrix);
  } for (const m of [bodyM, headM, hatM, blobM]) m.instanceMatrix.needsUpdate = true;
  for (const k in beasts) { const B = beasts[k]; B.l.forEach((o, i) => { if (!still) { if (o.wait > 0) o.wait -= dt; else if (o.tx === null) { o.tx = o.cx + (Math.random() - .5) * 2.9; o.tz = o.cz + (Math.random() - .35) * 2.3; } else { const dx = o.tx - o.x, dz = o.tz - o.z, d = Math.hypot(dx, dz); if (d < .08) { o.tx = null; o.wait = 2 + Math.random() * 6; } else { o.x += dx / d * dt * .35; o.z += dz / d * dt * .35; let t = Math.atan2(dx, dz) - o.ry; t = Math.atan2(Math.sin(t), Math.cos(t)); o.ry += t * dt * 4; } } } dummy.position.set(o.x, .03 + (o.tx !== null && !still ? Math.abs(Math.sin(clock * 8 + o.ph)) * .03 : 0), o.z); dummy.rotation.set(o.wait > 0 && k !== 'hen' ? Math.max(0, Math.sin(clock * .7 + o.ph)) * .12 : 0, o.ry, 0); dummy.scale.setScalar(1.15); dummy.updateMatrix(); B.m.setMatrixAt(i, dummy.matrix); }); B.m.instanceMatrix.needsUpdate = true; }
}
const pick = a => a && a.length ? a[Math.floor(Math.random() * a.length)] : null;

/* ---------- Smoke, weather, sparkles ---------- */
let puffM, flakes, burstM; const MAXP = 90, MAXS = 420, sparks = [];
function makeFx() {
  puffM = new V.InstancedMesh(new V.IcosahedronGeometry(.13, 0), new V.MeshLambertMaterial({ color: '#f3f3f0', transparent: true, opacity: .55, depthWrite: false }), MAXP); puffM.count = 0; puffM.frustumCulled = false; scene.add(puffM);
  burstM = new V.InstancedMesh(new V.BoxGeometry(.1, .1, .035), new V.MeshBasicMaterial(), MAXS); burstM.setColorAt(0, new V.Color()); burstM.count = 0; burstM.frustumCulled = false; scene.add(burstM);
  const n = 520, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = (Math.random() - .5) * (i % 3 === 1 ? 14 : 36) + (i % 3 === 1 ? 7 : 0); const g = new V.BufferGeometry(); g.setAttribute('position', new V.BufferAttribute(p, 3)); flakes = new V.Points(g, new V.PointsMaterial({ color: '#ffffff', size: .13, transparent: true, opacity: .85, depthWrite: false })); flakes.frustumCulled = false; scene.add(flakes);
}
const spark = (x, y, z, o) => { if (sparks.length < MAXS) sparks.push({ x, y, z, vx: 0, vy: 0, vz: 0, g: 5, life: 1.4, c: new V.Color('#fff'), s: 1, r: Math.random() * 6, ...o }); };
W.burst = function (id, cols, n) { const it = items.get(id), p = it ? it.g.position : { x: 0, z: 0 }; if (calm.matches) return; for (let i = 0; i < (n || 34); i++) { const t = Math.random() * 6.283, v = 1 + Math.random() * 2.2; spark(p.x, .5, p.z, { vx: Math.sin(t) * v, vz: Math.cos(t) * v, vy: 2.6 + Math.random() * 3, c: new V.Color(pick(cols || ['#E4572E', '#7B5BD6', '#1FA39A', '#E9A820', '#fff7e6'])) }); } for (let i = 0; i < 9; i++) { const t = i * .7; puffs.push({ x: p.x + Math.sin(t) * .8, y: .2, z: p.z + Math.cos(t) * .8, vx: Math.sin(t) * .8, vz: Math.cos(t) * .8, vy: .35, s: 1.6, life: 1, max: 1 }); } };
W.fireworks = function (secs) { if (calm.matches) return; let n = Math.round(secs * 2.4); const go = () => { if (n-- <= 0) return; const x = view.x + (Math.random() - .5) * 13, z = view.z - 3 + (Math.random() - .5) * 8, y = 4.5 + Math.random() * 3, c = pick(['#E4572E', '#9b80f0', '#36c9be', '#ffc845', '#ff8fb0', '#ffffff']); for (let i = 0; i < 42; i++) { const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), v = 3.1 + Math.random() * .7; spark(x, y, z, { vx: Math.sin(b) * Math.cos(a) * v, vy: Math.cos(b) * v, vz: Math.sin(b) * Math.sin(a) * v, g: 1.7, life: 1.5, c: new V.Color(c), s: .9 }); } setTimeout(go, 260 + Math.random() * 320); }; go(); };
function stepFx(dt) {
  if (!calm.matches && S) for (const it of items.values()) if (lit || it.b.t === 'bath') for (const s of it.smoke) if (puffs.length < MAXP - 14 && Math.random() < dt * .75) puffs.push({ x: s[0], y: s[1], z: s[2], vx: .18, vz: .06, vy: .42, s: .55 * s[3], life: 3.2, max: 3.2 });
  let n = 0; for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.life -= dt; if (p.life <= 0) { puffs.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (n < MAXP) { const k = 1 - p.life / p.max; dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.x, p.y, 0); dummy.scale.setScalar(p.s * (.5 + k * 1.6) * Math.min(1, p.life * 2)); dummy.updateMatrix(); puffM.setMatrixAt(n++, dummy.matrix); } } puffM.count = n; puffM.instanceMatrix.needsUpdate = true;
  n = 0; for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.life -= dt; if (p.life <= 0) { sparks.splice(i, 1); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .05) { p.y = .05; p.vx = p.vz = p.vy = 0; } dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.r + clock * 6, p.r, clock * 5); dummy.scale.setScalar(p.s * Math.min(1, p.life * 2)); dummy.updateMatrix(); burstM.setMatrixAt(n, dummy.matrix); burstM.setColorAt(n++, p.c); } burstM.count = n; if (n) { burstM.instanceMatrix.needsUpdate = true; burstM.instanceColor.needsUpdate = true; }
  flakes.visible = weather !== 'clear' && !calm.matches; if (flakes.visible) { const a = flakes.geometry.attributes.position, sp = weather === 'rain' ? 13 : weather === 'snow' ? 1.1 : .7; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - sp * dt * (.7 + (i % 7) * .09); if (y < 0) y += 14; a.setY(i, y); if (weather !== 'rain') a.setX(i, a.getX(i) + Math.sin(clock + i) * dt * .3); } a.needsUpdate = true; flakes.position.set(view.x, 0, view.z); }
}

/* ---------- Time of day ---------- */
const TOD = [[0, '#0f2338', '#93afe0', .6, '#48699e', .82, '#86a5cf'], [5.5, '#22384f', '#98a9d2', .55, '#506b96', .76, '#9fb0cc'], [7.2, '#f0b48c', '#ffc890', .75, '#c7b7bd', .62, '#ffe0c4'], [9.5, '#c4e7f1', '#fff2d8', .86, '#cfe2ea', .58, '#ffffff'], [16, '#c4e7f1', '#ffedcc', .86, '#cfe2ea', .58, '#ffffff'], [18.2, '#f2a679', '#ffae70', .78, '#c3a9b6', .6, '#ffd3b0'], [20, '#2f4263', '#9aa6d8', .55, '#52689a', .78, '#98a7cc'], [24, '#0f2338', '#93afe0', .6, '#48699e', .82, '#9ab6dc']];
const ca = new V.Color(), cb = new V.Color(), mix = (a, b, t) => ca.set(a).lerp(cb.set(b), t);
function hourNow() { if (hourOverride !== null) return hourOverride; if (opts.time === 'day') return 12; if (opts.time === 'night') return 22; const d = new Date(); return d.getHours() + d.getMinutes() / 60; }
function seasonNow() { if (opts.season && opts.season !== 'auto') return opts.season; const m = new Date().getMonth(); return m === 11 || m < 2 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn'; }
function setLight() {
  const h = hourNow(); let i = 0; while (h > TOD[i + 1][0]) i++; const a = TOD[i], b = TOD[i + 1], t = (h - a[0]) / (b[0] - a[0]);
  scene.background = mix(a[1], b[1], t).clone(); seaU.sky.value.copy(scene.background); scene.fog.color.copy(scene.background); document.documentElement.style.setProperty('--sky', '#' + scene.background.getHexString());
  sun.color.copy(mix(a[2], b[2], t)); sun.intensity = lerp(a[3], b[3], t) * .84; hemi.color.copy(mix(a[4], b[4], t)).multiplyScalar(1); hemi.groundColor.copy(mix(a[4], b[4], t)).lerp(cb.set('#8a7a5a'), .35); hemi.intensity = lerp(a[5], b[5], t) * (1 - .12 * (1 - nightK)); seaU.light.value.copy(mix(a[6], b[6], t)); nightK = clamp(h < 12 ? (7.4 - h) / 1.8 : (h - 17.2) / 1.9, 0, 1); seaU.glit.value = lerp(1, 2.4, nightK);
  if (nightK > .5) seaU.light.value.multiplyScalar(.62); matGlow.color.copy(mix('#5d7f8f', '#ffd27a', lit ? nightK : 0)); glowMat.uniforms.k.value = lit ? nightK : 0;
  const ang = nightK > .5 ? .9 : lerp(-1.05, 1.05, clamp((h - 7) / 11, 0, 1)); sun.position.set(Math.sin(ang) * -16 + 4, 17, 9 + Math.cos(ang) * 5); fireLight.intensity = 0;
  const day = G.dayKey(Date.now()), r = G.rng('sky' + day)(); weather = opts.weather === false ? 'clear' : season === 'winter' ? (r < .62 ? 'snow' : 'clear') : r < .2 ? 'rain' : season === 'autumn' && r > .5 ? 'leaves' : season === 'spring' && r > .5 ? 'petals' : 'clear'; const fm = flakes.material; fm.color.set({ snow: '#ffffff', rain: '#a9cfe0', leaves: '#e39b37', petals: '#f7bccd' }[weather] || '#fff'); fm.size = { rain: .07, leaves: .2, petals: .15 }[weather] || .12; shadowDirty = true;
}
W.weather = () => weather; W.season = () => season; W.night = () => nightK > .5;
W.options = o => { Object.assign(opts, o); if (ready) { setLight(); if (S) W.sync(S); setLight(); } }; W.hour = h => { hourOverride = h; if (ready) setLight(); }; W.setLit = v => { if (v !== lit) { lit = v; if (ready) setLight(); } };

/* ---------- Placement ---------- */
let place = null, ghost = null, pads = null;
W.place = function (p) { // {t, x, y, move}
  if (ghost) { scene.remove(ghost); drop(ghost); ghost = null; } if (pads) { scene.remove(pads); drop(pads); pads = null; } if (place && place.move && items.get(place.move)) items.get(place.move).g.visible = true; place = p; if (!p || !ready) return;
  if (p.move && items.get(p.move)) items.get(p.move).g.visible = false; const size = G.B[p.t] ? G.B[p.t].size : 1, k = new Kit(0); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!G.canPlace(S, p.t, x, y, p.move)) k.box(wx(x) + size - 1, .03, wx(y) + size - 1, size === 2 ? .7 : 1.72, .02, size === 2 ? .7 : 1.72, '#ffffff');
  pads = new V.Mesh(k.geo(), new V.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: .42, depthWrite: false })); scene.add(pads); const f = { i: -9, t: p.t, x: p.x, y: p.y, l: p.l || 1, r: p.r }; const it = makeItem(f, 0); ghost = it.g; const ring = new V.Mesh(new V.RingGeometry(size * 1.02, size * 1.02 + .13, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new V.MeshBasicMaterial({ color: '#E4572E' })); ring.position.y = .06; ghost.add(ring); ghost.scale.setScalar(1.04); scene.add(ghost); W.look(p.x + (size - 1) / 2, p.y + (size - 1) / 2);
};

/* ---------- Camera and touch ---------- */
W.look = (x, y, span) => { view.tx = wx(x); view.tz = wx(y); if (span) view.tspan = span; }; W.home = () => { view.tx = 0; view.tz = .6; view.tspan = baseSpan(); };
const baseSpan = () => 13.5 + (S ? S.land * 2.2 : 0);
W.pad = (bottom, right) => { padB = bottom; padR = right || 0; };
function aim() { const asp = W0 / H0, d = view.span / (2 * Math.tan(cam.fov * Math.PI / 360) * Math.min(1, Math.max(.55, asp))); cam.position.set(view.x + Math.sin(view.yaw) * Math.cos(view.pitch) * d, Math.sin(view.pitch) * d, view.z + Math.cos(view.yaw) * Math.cos(view.pitch) * d); cam.lookAt(view.x, 0, view.z); cam.far = d + 120; cam.near = Math.max(1, d - 40); cam.setViewOffset(W0, H0, view.pr / 2, view.pb / 2, W0, H0); cam.updateProjectionMatrix(); }
view.pb = 0; view.pr = 0;
const ray = new V.Raycaster(), pt = new V.Vector2(), plane = new V.Plane(new V.Vector3(0, 1, 0), 0), hit = new V.Vector3();
function cast(cx, cy) { const r = R.domElement.getBoundingClientRect(); pt.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1); ray.setFromCamera(pt, cam); }
function tap(cx, cy) {
  cast(cx, cy); ray.ray.intersectPlane(plane, hit); const gx = Math.round(hit.x / TILE + 7.5), gy = Math.round(hit.z / TILE + 7.5);
  if (place) { const s = G.B[place.t] ? G.B[place.t].size : 1, x = Math.round(hit.x / TILE + 7.5 - (s - 1) / 2), y = Math.round(hit.z / TILE + 7.5 - (s - 1) / 2); return W.onTap({ kind: 'place', x, y }); }
  let near = null; const v = new V.Vector3(), r = R.domElement.getBoundingClientRect(); for (const w of walkers) { v.set(w.x, .3, w.z).project(cam); const d = Math.hypot((v.x + 1) / 2 * r.width + r.left - cx, (1 - v.y) / 2 * r.height + r.top - cy); if (d < 17 && (!near || d < near.d)) near = { d, w }; } v.set(0, .8, 0).project(cam); const fire = Math.hypot((v.x + 1) / 2 * r.width + r.left - cx, (1 - v.y) / 2 * r.height + r.top - cy) < 30; // the fire beats anyone walking past it
  if (fire) return W.onTap({ kind: 'item', id: S.b[0].i }); if (near) return W.onTap({ kind: 'folk', w: near.w });
  const ms = [...items.values()].map(i => i.g.children[0]), h = ray.intersectObjects(ms, false)[0]; if (h) return W.onTap({ kind: 'item', id: h.object.userData.id }); const o = G.occupancy(S)[key(gx, gy)]; if (o) return W.onTap({ kind: 'item', id: o.i }); W.onTap({ kind: 'land', x: gx, y: gy, wild: G.tile(gx, gy) === 'land' && G.ringOf(gx, gy) > S.land });
}
W.onTap = () => {};
W.screen = (x, y, z) => { const v = new V.Vector3(x, y, z).project(cam), r = R.domElement.getBoundingClientRect(); return { x: (v.x + 1) / 2 * r.width + r.left, y: (1 - v.y) / 2 * r.height + r.top, on: Math.abs(v.x) < .95 && Math.abs(v.y) < .92 }; };
W.folk = () => walkers; W.itemPos = id => { const i = items.get(id); return i ? { x: i.g.position.x, z: i.g.position.z } : null; };
function touch(el) {
  const ps = new Map(); let moved = 0, t0 = 0, pinch = null; const mid = () => { const a = [...ps.values()]; return { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), r: Math.atan2(a[0].y - a[1].y, a[0].x - a[1].x) }; };
  const pan = (dx, dy) => { const k = view.span / Math.min(W0, H0 * 1.0) * 1.0, c = Math.cos(view.yaw), s = Math.sin(view.yaw), fy = dy / Math.sin(view.pitch); view.tx -= (dx * c + fy * s) * k; view.tz -= (-dx * s + fy * c) * k; view.tx = clamp(view.tx, -16, 16); view.tz = clamp(view.tz, -16, 16); view.x = view.tx; view.z = view.tz; };
  el.addEventListener('pointerdown', e => { try { el.setPointerCapture(e.pointerId); } catch (_) { } ps.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); if (ps.size === 1) { moved = 0; t0 = e.timeStamp; } else { moved = 99; pinch = mid(); } });
  el.addEventListener('pointermove', e => { const p = ps.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; if (ps.size === 1) { moved += Math.hypot(dx, dy); if (moved > 7) { if (p.b === 2 || e.shiftKey) { view.tyaw -= dx * .008; view.pitch = clamp(view.pitch + dy * .005, .55, 1.25); } else pan(dx, dy); } p.x = e.clientX; p.y = e.clientY; } else { p.x = e.clientX; p.y = e.clientY; const m = mid(); if (pinch) { pan(m.x - pinch.x, m.y - pinch.y); view.tspan = clamp(view.tspan * pinch.d / Math.max(20, m.d), 6, 46); view.span = view.tspan; let r = m.r - pinch.r; r = Math.atan2(Math.sin(r), Math.cos(r)); view.tyaw += r; view.yaw = view.tyaw; } pinch = m; } });
  const up = e => { const p = ps.get(e.pointerId); ps.delete(e.pointerId); if (ps.size < 2) pinch = null; if (p && ps.size === 0 && moved < 8 && e.type === 'pointerup' && p.b !== 2) tap(e.clientX, e.clientY); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('wheel', e => { e.preventDefault(); view.tspan = clamp(view.tspan * Math.exp(e.deltaY * .0011), 6, 46); }, { passive: false });
}
W.stats = () => R.info.render; W.zoom = f => { view.tspan = clamp(view.tspan * f, 6, 46); }; W.turn = d => { view.tyaw += d; };

/* ---------- Loop ---------- */
function resize() { const p = R.domElement.parentElement; W0 = p.clientWidth || 1; H0 = p.clientHeight || 1; R.setPixelRatio(Math.min(devicePixelRatio || 1, W0 > 900 ? 1.75 : 2)); R.setSize(W0, H0, false); cam.aspect = W0 / H0; cam.updateProjectionMatrix(); }
let lightT = 0, shT = 0, slow = 0; W.idle = false;
function frame(ts) {
  requestAnimationFrame(frame); if (document.hidden) return; const gap = W.idle ? 80 : slow > 40 ? 32 : 15; if (ts - last < gap) return; const raw = (ts - last) / 1000, dt = Math.min(.08, raw); if (raw > .03 && raw < .3 && !W.idle) slow = Math.min(60, slow + 1); else if (slow) slow -= .25; last = ts; clock += dt;
  const e = 1 - Math.exp(-dt * 7); for (const [a, b] of [['x', 'tx'], ['z', 'tz'], ['span', 'tspan'], ['yaw', 'tyaw']]) view[a] = lerp(view[a], view[b], calm.matches ? 1 : e); view.pb = lerp(view.pb, padB, e); view.pr = lerp(view.pr, padR, e); aim();
  if ((lightT += dt) > 45) { lightT = 0; setLight(); } seaU.t.value = calm.matches ? 0 : clock; const flick = 1 + Math.sin(clock * 11) * .07 + Math.sin(clock * 7.3) * .06;
  for (const it of items.values()) { if (it.pop) { if (it.wait > 0) it.wait -= dt; else { it.pop -= dt * 1.7; const t = 1 - Math.max(0, it.pop), s = t >= 1 ? 1 : 1 + Math.pow(2, -9 * t) * Math.sin((t * 9 - .75) * 2.1) * -1; it.g.scale.set(s, s * (t < 1 ? 1 + Math.sin(t * 9) * .05 : 1), s); if (it.pop <= 0) { it.pop = 0; it.g.scale.setScalar(1); shadowDirty = true; } } }
    for (const a of it.anim) { const h = a.h; if (a.kind === 'fire') { h.visible = lit; if (!calm.matches) h.children[0].children.forEach((m, i) => { m.scale.set(1 + Math.sin(clock * 9 + i * 2) * .1, flick + Math.sin(clock * 13 + i) * .12, 1 + Math.cos(clock * 8 + i) * .1); m.rotation.y = clock * (1 + i); }); continue; } if (a.kind === 'beam') { h.rotation.y = clock * .5; h.children[0].material.opacity = nightK * .075 * (lit ? 1 : 0); continue; } if (calm.matches || !lit) continue;
      if (a.kind === 'spin') h.rotation[a.ax] = (a.ax === 'z' ? -1 : 1) * clock * a.sp; else if (a.kind === 'bob') { h.position.y = a.y + Math.sin(clock * 1.4) * .04; h.rotation.z = Math.sin(clock) * .05; } else if (a.kind === 'float') { h.position.y = a.y + Math.sin(clock * .6) * .15 + .3; h.rotation.y = clock * .1; } else if (a.kind === 'train') { const c = (clock * .11 + it.b.i) % 1, s = c < .35 ? 0 : c < .65 ? smooth((c - .35) / .3) : 1 - (c < .7 ? 0 : smooth((c - .7) / .3)); h.position.x = a.x + (s - .2) * .9; } else if (a.kind === 'cart') h.position.z = a.z + Math.sin(clock * .5) * .28; else if (a.kind === 'airship') { h.position.set(Math.sin(clock * .12) * 3.4, a.y + 1.1 + Math.sin(clock * .7) * .15, Math.cos(clock * .12) * 3.4); h.rotation.y = clock * .12 + Math.PI / 2; } } }
  if (ghost && !calm.matches) ghost.position.y = .12 + Math.sin(clock * 4) * .07; fireLight.intensity = lit ? (.25 + nightK * (season === 'winter' ? .62 : 1)) * flick : 0; if (S) stepFolk(dt); stepFx(dt); if ((shT += dt) > (slow > 40 ? 1.2 : .3) || shadowDirty) { shT = 0; shadowDirty = false; R.shadowMap.needsUpdate = true; } glowMat.uniforms.px.value = H0 * R.getPixelRatio() / view.span; R.render(scene, cam); if (W.onFrame) W.onFrame(dt);
}
W.init = function (canvas, o) {
  Object.assign(opts, o || {}); try { R = new V.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' }); } catch (e) { return false; } if (!R.getContext()) return false;
  R.shadowMap.enabled = true; R.shadowMap.type = V.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; scene = new V.Scene(); scene.fog = new V.Fog('#c4e7f1', 400, 500); cam = new V.PerspectiveCamera(26, 1, 1, 200); matLand = new V.MeshLambertMaterial({ vertexColors: true }); matGlow = new V.MeshBasicMaterial({ color: '#ffd27a' });
  sun = new V.DirectionalLight('#fff', .9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 60 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03; hemi = new V.HemisphereLight('#fff', '#998', .7); fireLight = new V.PointLight('#ff9a3c', 1, 13, 1.6); fireLight.position.set(0, 1.9, 0); scene.add(sun, hemi, fireLight);
  glowMat = new V.ShaderMaterial({ uniforms: { map: { value: glowTex() }, k: { value: 0 }, px: { value: 40 } }, transparent: true, depthWrite: false, depthTest: true, blending: V.AdditiveBlending, vertexShader: 'attribute float size; uniform float px; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); m.z+=.6; gl_Position=projectionMatrix*m; gl_PointSize=size*px*1.5; }', fragmentShader: 'uniform sampler2D map; uniform float k; void main(){ vec4 c=texture2D(map,gl_PointCoord); gl_FragColor=vec4(c.rgb,c.a*k*.62); }' });
  season = seasonNow(); buildSea(); makeFx(); makeFolk(); ready = true; resize(); setLight(); touch(canvas); new ResizeObserver(resize).observe(canvas.parentElement); view.span = view.tspan = 24; requestAnimationFrame(frame); return true;
};
/* ---------- Little portraits for the menus ---------- */
const shots = {}; let TR, TS, TC, TL; W.thumb = function (t, l, a) {
  const id = [t, l, a, season].join('_'); if (shots[id] !== undefined) return shots[id]; if (!ready) return ''; try {
    if (!TR) { TR = new V.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); TR.setSize(168, 168, false); TS = new V.Scene(); TC = new V.PerspectiveCamera(24, 1, 1, 60); TL = new V.DirectionalLight('#fff4de', .78); TL.position.set(-4, 9, 7); TS.add(TL, new V.HemisphereLight('#e4f0f6', '#b9a98a', .62)); }
    const k = new Kit(0), r = G.rng('b1' + t); BEAST[t] ? BEAST[t](k) : DECOR[t] ? DECOR[t](k, PAL[a], r) : MODEL[t](k, PAL[a], l, a, r); const g = new V.Group(); g.add(new V.Mesh(k.geo(), matLand)); const gg = k.glowGeo(); if (gg) g.add(new V.Mesh(gg, new V.MeshBasicMaterial({ color: '#7fb0c4' }))); for (const p of k.parts) { if (p.kind === 'fire') { const f = makeFire(p.big); f.position.set(p.x, p.y, p.z); g.add(f); } else if (p.k.p.length && p.kind !== 'airship') { const m = new V.Mesh(p.k.geo(), matLand); m.position.set(p.x, p.y, p.z); m.rotation.y = p.ry; g.add(m); } }
    TS.add(g); const b = new V.Box3().setFromObject(g), c = b.getCenter(new V.Vector3()), s = b.getSize(new V.Vector3()), d = Math.max(s.x, s.z * .9, s.y * 1.05) * 3.05; TC.position.set(c.x + d * .42, c.y + d * .5, c.z + d * .76); TC.lookAt(c); TR.render(TS, TC); shots[id] = TR.domElement.toDataURL(); TS.remove(g); drop(g);
  } catch (e) { shots[id] = ''; } return shots[id];
};
window.World = W;
})();
