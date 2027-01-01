/* Deedholm marks: what weather and feet leave on the ground. Prints in the snow that slowly fill up again, puddles that grow while it rains, and the splash when somebody lands in one.
   Nothing here is saved. */
(function () {
'use strict';
const V = window.THREE, M = window.Marks = { puddles: [], wet: 0 }; const no = () => { }; if (!V) { M.print = M.splash = M.step = no; M.puddle = () => null; return; }
const TILE = 2, N = G.N, wx = t => (t - 7.5) * TILE, tt = v => Math.round(v / TILE + 7.5), o3 = new V.Object3D(), col = new V.Color();
let scene = null;

/* ---------- Prints in the snow ---------- */
const LIFE = 55, KIND = { cat: [.062, .062, 150], bun: [.046, .088, 110], toe: [.036, .036, 110], shoe: [.085, .15, 110] }, sets = {}, FRESH = new V.Color('#7d96ad'), FULL = new V.Color('#e2ebf1');
function art(k) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), e = (x, y, a, b, r) => { g.save(); g.translate(x, y); g.rotate(r || 0); g.scale(a, b); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.68, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
  if (k === 'cat') { e(32, 41, 15, 12); e(24, 45, 8, 7); e(40, 45, 8, 7); e(12, 27, 6.5, 8.5, -.35); e(24, 15, 6.8, 9, -.12); e(40, 15, 6.8, 9, .12); e(52, 27, 6.5, 8.5, .35); } else if (k === 'bun') { e(32, 34, 17, 29); e(24, 10, 6, 8); e(32, 7, 6, 8); e(40, 10, 6, 8); } else if (k === 'toe') e(32, 32, 24, 27); else { e(32, 21, 17, 20); e(32, 50, 13, 12); } return new V.CanvasTexture(c);
}
function set(k) { if (sets[k]) return sets[k]; const [w, l, n] = KIND[k], m = new V.InstancedMesh(new V.PlaneGeometry(w, l).rotateX(-Math.PI / 2).rotateY(Math.PI), new V.MeshLambertMaterial({ map: art(k), transparent: true, opacity: .74, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 }), n); m.instanceColor = new V.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.frustumCulled = false; m.renderOrder = -1; m.count = 0; m.receiveShadow = true; scene.add(m); return sets[k] = { m, n, i: 0, l: [] }; }
/* kind: cat, bun (a long hind foot), toe (a rabbit's front foot), shoe. Only snow keeps a print: roads are trodden */
M.print = (kind, x, z, ry, size) => { if (!scene || World.season() !== 'winter') return; const X = tt(x), Y = tt(z), S = World._.S; if (G.tile(X, Y) !== 'land' || G.roadOn(S, X, Y) || Math.hypot(x, z) < 1.7) return; const h = World._.heightAt(x, z); if (h < -.04) return; const s = set(kind), i = s.i++ % s.n; s.l[i] = { t: 0, x, z, h, ry, k: size || 1 }; s.m.count = Math.min(s.n, s.i); put(s, i); };
function put(s, i) { const p = s.l[i]; o3.position.set(p.x, p.h + .016, p.z); o3.rotation.set(0, p.ry, 0); o3.scale.setScalar(p.k); o3.updateMatrix(); s.m.setMatrixAt(i, o3.matrix); s.m.instanceMatrix.needsUpdate = true; }

/* ---------- Puddles ---------- */
const U = { t: { value: 0 }, wet: { value: 0 }, rain: { value: 0 }, night: { value: 0 }, sky: { value: new V.Color() }, hit: { value: [0, 1, 2, 3].map(() => new V.Vector4(0, 0, 9, 0)) } }; let pool = null, spotKey = '', hitN = 0;
function makePool() {
  const g = new V.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new V.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4, vertexShader: 'attribute vec2 seed; varying vec2 vU, vS, vW; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vU = uv * 2. - 1.; vS = seed; vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `precision highp float; varying vec2 vU, vS, vW; uniform float t, wet, rain, night; uniform vec3 sky; uniform vec4 hit[4];
float h(float n){ return fract(sin(n * 127.1) * 43758.55); } float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.55); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
void main(){
  float r = length(vU) + (vn(vU * 1.7 + vS * 9.) - .5) * .62 + (vn(vU * 4.3 + vS * 5.) - .5) * .16, R = .78 * wet, d = R - r; float damp = smoothstep(-.17, .0, d), water = smoothstep(.0, .035, d); if (damp < .01) discard;
  float rip = 0.; for (int i = 0; i < 6; i++) { float fi = float(i), k = t * .9 + h(fi + vS.x * 7.) * 5., n = floor(k), a = k - n; vec2 c = vec2(h(n + fi * 3.1 + vS.x), h(n * 1.7 + fi * 5.3 + vS.y)) * 1.5 - .75; float q = length(vU - c); rip += sin((q - a * .42) * 62.) * smoothstep(.12, .0, abs(q - a * .42)) * (1. - a) * rain; }
  for (int i = 0; i < 4; i++) { float q = length(vW - hit[i].xy), a = hit[i].z; rip += sin((q - a * .75) * 46.) * smoothstep(.20, .0, abs(q - a * .75)) * max(0., 1. - a) * hit[i].w; }
  float slow = vn(vW * 2.2 + t * .22) + vn(vW * 3.7 - t * .17); vec3 deep = vec3(.17, .25, .30), c = mix(deep, sky, .52 + .16 * (slow - 1.) + .22 * rip); c += max(0., rip) * .22 * (1. - .6 * night); c = mix(c, sky * 1.25 + .08, smoothstep(.0, .05, .05 - abs(d - .045)) * .45);
  vec3 mud = vec3(.20, .17, .12) * (1. - .6 * night); gl_FragColor = vec4(mix(mud, c, water), mix(damp * .42, .86, water)); }` });
  pool = new V.InstancedMesh(g, m, 12); pool.geometry.setAttribute('seed', new V.InstancedBufferAttribute(new Float32Array(24), 2)); pool.frustumCulled = false; pool.renderOrder = -1; scene.add(pool);
}
/* where the water gathers: the same hollows all day, and only on open ground */
function hollows() {
  const S = World._.S, k = [S.born, S.land, S.b.length, S.b.reduce((a, b) => a * 31 + b.x * 16 + b.y | 0, 7), G.dayKey(World.now())].join(); if (k === spotKey) return; spotKey = k; const r = G.rng('rain' + k.split(',')[0] + G.dayKey(World.now())), occ = G.occupancy(S), l = []; for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (G.tile(x, y) === 'land' && !occ[x + ',' + y] && G.ringOf(x, y) <= S.land && !G.near(x, y, 'sea') && !G.near(x, y, 'stream')) l.push([x, y]);
  M.puddles.length = 0; const a = pool.geometry.attributes.seed; for (let i = 0; i < Math.min(10, Math.ceil(l.length / 5)) && l.length; i++) { const [x, y] = l.splice(Math.floor(r() * l.length), 1)[0], X = wx(x) + (r() - .5) * .9, Z = wx(y) + (r() - .5) * .9, s = .5 + r() * .55; if (Math.hypot(X, Z) < 2.5) continue; a.setXY(M.puddles.length, r() * 9, r() * 9); M.puddles.push({ x: X, z: Z, r: s }); } a.needsUpdate = true;
  pool.count = M.puddles.length; M.puddles.forEach((p, i) => { o3.position.set(p.x, .044, p.z); o3.rotation.set(0, i * 1.7, 0); o3.scale.set(p.r * 2.3, 1, p.r * 1.8); o3.updateMatrix(); pool.setMatrixAt(i, o3.matrix); }); pool.instanceMatrix.needsUpdate = true;
}
/* the puddle at a spot, if there is water in it */
M.puddle = (x, z) => M.wet < .35 ? null : M.puddles.find(p => Math.hypot(p.x - x, p.z - z) < p.r * .68 * M.wet) || null;
const DROP = ['#d8eef7', '#a9cfe0', '#ffffff'].map(c => new V.Color(c));
/* somebody lands in it. s: how hard, from .2 (a step) to 1 (a real jump) */
M.splash = (x, z, s) => { const h = U.hit.value[hitN++ % 4]; h.set(x, z, 0, s); const n = Math.round(4 + s * 20), spark = World._.spark; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (.35 + Math.random() * .95) * (.45 + s * .75); spark(x + Math.sin(a) * .06, .08, z + Math.cos(a) * .06, { vx: Math.sin(a) * v, vy: (.9 + Math.random() * 1.5) * (.45 + s * .7), vz: Math.cos(a) * v, life: .55, s: .16 + Math.random() * .2, c: DROP[i % 3], g: 6 }); } };
const SNOW = new V.Color('#ffffff'); M.puff = (x, y, z, n, v) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283; World._.spark(x, y + .03, z, { vx: Math.sin(a) * v * (.3 + Math.random()), vy: v * (.7 + Math.random() * 1.3), vz: Math.cos(a) * v * (.3 + Math.random()), life: .6, s: .16 + Math.random() * .22, c: SNOW, g: 3.4 }); } };

let tick = 0, feet = 0;
M.step = function (dt, clock) {
  const S = World._.S; if (!S) return; if (!scene) { scene = World._.scene; if (!scene) return; makePool(); } const show = !World.stage, rain = World.weather() === 'rain' && show, snow = World.season() === 'winter';
  M.wet = Math.max(0, Math.min(1, M.wet + dt * (rain ? .05 : -.008))); pool.visible = show && M.wet > .02; if (pool.visible) { hollows(); U.t.value = World._.calm.matches ? 0 : clock; U.wet.value = M.wet < .999 ? M.wet * M.wet * (3 - 2 * M.wet) : 1; U.rain.value = rain ? 1 : 0; U.night.value = World._.night; U.sky.value.set('#a9c6d2').lerp(col.set('#22344a'), World._.night); for (const h of U.hit.value) h.z += dt; }
  if ((tick -= dt) < 0) { tick = .5; for (const k in sets) { const s = sets[k]; s.m.visible = snow && show; if (!snow) { s.m.count = s.i = 0; continue; } const fast = World.weather() === 'snow' ? 1.7 : 1; for (let i = 0; i < s.m.count; i++) { const p = s.l[i]; p.t += .5 * fast; s.m.setColorAt(i, col.copy(FRESH).lerp(FULL, Math.min(1, p.t / LIFE))); } s.m.instanceColor.needsUpdate = true; } }
  /* people leave prints too, and get wet feet */
  if (show && (snow || M.wet > .35) && (feet -= dt) < 0) { feet = .05; for (const w of World.folk()) { if (w.in || !(w.go1 > .3)) continue; const k = Math.floor(w.step / Math.PI); if (k === w.foot) continue; w.foot = k; const s = k % 2 ? 1 : -1, x = w.x + Math.cos(w.ry) * .055 * s, z = w.z - Math.sin(w.ry) * .055 * s; if (snow) M.print('shoe', x, z, w.ry); else if (M.puddle(x, z)) M.splash(x, z, .22); } }
};
})();
