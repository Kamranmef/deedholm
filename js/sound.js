/* The sounds of the village: real recordings, placed on the map.
   From high up you hear one soft, far-away murmur. As you zoom in the muffling lifts, each thing gets louder
   as you come near it, and it moves to the left or right ear with the picture.
   The recordings live in sound/voices.js and sound/place.js, and are only fetched once somebody turns the sound on. */
(() => {
'use strict';
const N = { list: null, on: false, vol: .6, quiet: false }, buf = {}, len = {}, L = {}; let ac = null, out = null, soft = null, asked = false, ready = null, T = 0, near = 0, far = 1; const due = {}; let last = null;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), pick = a => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + Math.random() * (b - a);

/* ---------- Loading ---------- */
const script = u => new Promise(done => { const s = document.createElement('script'); s.src = u; s.onload = s.onerror = () => done(); document.head.appendChild(s); });
const bytes = t => { const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const decode = d => new Promise(done => { try { const p = ac.decodeAudioData(d, done, () => done(null)); if (p && p.catch) p.catch(() => done(null)); } catch (e) { done(null); } });
async function part(n) { await script(`sound/${n}.js`); const l = window.SOUNDS || []; for (const [k, n, d] of l.splice(0).flat()) { const b = await decode(bytes(d)); if (b) { buf[k] = b; len[k] = n; } } }
/* voices come first, so that the story has them early */
N.load = c => { if (asked || !c) return ready; asked = true; ac = c; ready = (async () => { await (N.first = part('voices')); N.on = true; await part('place'); N.all = true; })(); return ready; };
N.has = k => !!buf[k];
/* a hammer has just come down on the map */
let struck = -9; N.hit = (x, z, E) => { if (!N.on || !out || !ac || N.quiet) return; struck = ac.currentTime; const [v, p] = at(E || last, x, z, 1.6); if (v * near < .03 && far > .8 && Math.random() < .5) return; N.shot(pick(['ham1', 'ham2', 'ham3']), out, { v: v * (.16 + near * near * .95) * rnd(.42, .62), pan: p, cut: 1100 * Math.pow(18, near), rate: rnd(.92, 1.05) }); };

/* a cat says something */
/* ducks have no recording of their own: a quack is a buzz in the throat, shaped by the bill, and a duckling only whistles */
const made = {}; function quack(k) { if (made[k]) return made[k]; const R = ac.sampleRate, kit = k === 'peep', n = kit ? 2 : 3, one = kit ? .11 : .17, b = ac.createBuffer(1, Math.ceil(R * n * one * 1.25), R), d = b.getChannelData(0); let ph = 0, l1 = 0, b1 = 0, l2 = 0, b2 = 0; for (let i = 0; i < d.length; i++) { const t = i / R, j = Math.floor(t / (one * 1.25)), u = (t - j * one * 1.25) / one; if (u > 1) { l1 *= .99; l2 *= .99; continue; } const e = Math.sin(Math.PI * Math.pow(u, .55)) * (1 - j * .18); if (kit) { ph += (3900 - 1500 * u * u - j * 200) / R; d[i] = Math.sin(ph * 6.283) * e * .30; continue; } ph += (265 - 70 * u - j * 14) / R; const saw = (ph % 1) * 2 - 1 + (Math.random() - .5) * .35, f1 = 2 * Math.sin(3.1416 * (1050 - 250 * u) / R), f2 = 2 * Math.sin(3.1416 * 2350 / R); b1 += f1 * (saw - l1 - .22 * b1); l1 += f1 * b1; b2 += f2 * (saw - l2 - .3 * b2); l2 += f2 * b2; d[i] = (b1 * .34 + b2 * .30) * e; } return made[k] = b; }
let called = -9; N.bird = (k, x, z, size) => { if (!N.on || !out || !ac || N.quiet || ac.currentTime - called < 1.2) return; const [v, p] = at(last, x, z, 2.4); if (v * near < .04) return; called = ac.currentTime; const o = { v: v * (.06 + near * .2), pan: p, cut: 1700 * Math.pow(9, near), rate: rnd(.94, 1.08) }; if (k === 'gull') return N.shot(pick(['gull1', 'gull2']), out, o); buf[k] = buf[k] || quack(k); N.shot(k, out, o); };
let mewed = -9; N.pet = (k, x, z, size) => { if (/quack|peep|gull/.test(k)) return N.bird(k, x, z, size); if (k === 'purr') return purring(x, z); if (k !== 'mew' || !N.on || !out || !ac || N.quiet || ac.currentTime - mewed < 2.5) return; const [v, p] = at(last, x, z, 2); if (v * near < .05) return; mewed = ac.currentTime; N.shot(pick(['mew1', 'mew2', 'mew3']), out, { v: v * (.1 + near * .34), pan: p, cut: 1500 * Math.pow(10, near), rate: rnd(1, 1.14) * (size < 1 ? 1.28 : 1) }); };
/* a cat being stroked: the purr runs for as long as somebody keeps saying so */
let purrT = 0; function purring(x, z) { if (!N.on || !out || N.quiet) return; const [v, p] = at(last, x, z, 1.5); purrT = ac.currentTime; set('purr', v * near * near * .85, 700 + near * 6000, p); }

/* ---------- Playing one recording ---------- */
N.shot = (k, to, o) => { o = o || {}; const b = buf[k]; if (!b || !ac) return false; const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(), p = ac.createStereoPanner ? ac.createStereoPanner() : null; s.buffer = b; s.playbackRate.value = o.rate || 1; g.gain.value = o.v === undefined ? 1 : o.v; f.type = 'lowpass'; f.frequency.value = o.cut || 18000; s.connect(f); f.connect(g); if (p) { p.pan.value = clamp(o.pan || 0, -.85, .85); g.connect(p); p.connect(to); } else g.connect(to); s.start(ac.currentTime + (o.at || 0)); return true; };
function loop(k) {
  if (L[k]) return L[k]; const b = buf[k]; if (!b) return null; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null; s.buffer = b; s.loop = true; s.loopStart = .15; s.loopEnd = .15 + len[k]; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; s.connect(f); f.connect(g); if (p) { g.connect(p); p.connect(out); } else g.connect(out); s.start(0, rnd(.15, len[k])); return L[k] = { s, f, g, p, v: 0 };
}
/* v how loud, cut how clear, pan which ear */
function set(k, v, cut, pan) { if (v < .002 && !L[k]) return; const l = loop(k); if (!l) return; const t = ac.currentTime; l.v = v; l.g.gain.setTargetAtTime(v, t, .35); l.f.frequency.setTargetAtTime(cut, t, .3); if (l.p) l.p.pan.setTargetAtTime(clamp(pan || 0, -.85, .85), t, .3); if (v < .002) { l.idle = (l.idle || 0) + 1; if (l.idle > 40) { try { l.s.stop(); } catch (e) { } l.g.disconnect(); delete L[k]; } } else l.idle = 0; }

/* ---------- Where things are ---------- */
/* how strongly a thing at (x, z) is heard: loud under the middle of the picture, gone well outside it. r is how far it carries */
const at = (E, x, z, r) => { const dx = x - E.x, dz = z - E.z, d = Math.hypot(dx, dz), R = r + E.span * .3, side = (dx * Math.cos(E.yaw) - dz * Math.sin(E.yaw)) / Math.max(3, E.span * .6); return [1 / (1 + Math.pow(d / R, 3)), side]; };
/* the strongest of many, with the ear it belongs to */
const most = (E, l, r) => { let v = 0, s = 0, sum = 0; for (const [x, z, w] of l) { const [a, p] = at(E, x, z, r), q = a * (w || 1); sum += q; v = Math.max(v, q); s += p * q; } return [Math.min(1.25, v + (sum - v) * .12), sum ? s / sum : 0]; };
const every = (k, a, b, dt, f) => { due[k] = due[k] === undefined ? rnd(a * .3, b * .6) : due[k] - dt; if (due[k] <= 0) { due[k] = rnd(a, b); f(); } };

/* ---------- Every quarter of a second ---------- */
N.step = (E, dt) => {
  if (!ac || !N.on || ac.state !== 'running') return; T += dt; if (T < .2) return; dt = T; T = 0; last = E;
  if (!out) { out = ac.createGain(); out.gain.value = 0; soft = ac.createDynamicsCompressor(); soft.threshold.value = -20; soft.ratio.value = 3; const lid = ac.createDynamicsCompressor(); lid.threshold.value = -7; lid.ratio.value = 20; lid.knee.value = 3; lid.attack.value = .001; lid.release.value = .08; out.connect(soft); soft.connect(lid); lid.connect(ac.destination); }
  const now = ac.currentTime, vol = E.off || N.quiet ? 0 : N.vol * (E.dim ? .4 : 1); out.gain.setTargetAtTime(vol, now, vol ? .8 : .35); if (vol < .01) { for (const k in L) set(k, 0, 900, 0); return; }
  near = clamp((22 - E.span) / 18, 0, 1); far = 1 - near; N.near = near; const cut = 750 * Math.pow(18, near), up = .16 + near * near * .95, day = 1 - E.night, wet = E.weather === 'rain' ? 1 : 0, say = (k, v, p, o) => N.shot(k, out, Object.assign({ v: v, pan: p, cut: cut * 1.4, rate: rnd(.95, 1.06) }, o));
  if (E.raid) { /* boats, shouting, everybody out of doors */
    set('shore', .5, 9000, -.2); set('crowd', E.raid > 1 ? 1 : .6, 7000, 0); set('fire', .7, 9000, .1); for (const k of ['sea', 'dawn', 'crickets', 'saw', 'wind', 'rain']) set(k, 0, 900, 0);
    every('shout', .35, E.raid > 1 ? 1.1 : 2.4, dt, () => say(pick(['shout1', 'shout2', 'shout3', 'shout4', 'shout2']), rnd(.25, .6), rnd(-.8, .8), { rate: rnd(.85, 1.12), cut: 6000 })); return;
  }
  /* water: one wide wash from above, waves turning over when you stand on the beach */
  const [sh, shp] = most(E, E.shore, 2.2); set('sea', (.05 + far * .12 + E.open * E.open * .34) * (1 - wet * .3), 500 + near * 2600, 0); set('shore', sh * sh * up * .95, cut, shp * .7);
  /* the fire: crackle up close, only a breath of it from the sky */
  const [fi, fip] = E.fires.length ? most(E, E.fires, 1.5) : [0, 0]; set('fire', fi * up * 1.6, cut, fip); set('fire2', fi * Math.pow(near, 1.6) * 1.1, cut, fip);
  /* people: a murmur that turns into voices */
  const [pe, pep] = most(E, E.folk, 1.7), crowd = Math.min(1, E.folk.filter(q => at(E, q[0], q[1], 2)[0] > .4).length / 7); set('crowd', (.05 * far + crowd * (.1 + near * .2)) * (.25 + day * .75), 600 + near * near * 5200, pep * .4);
  if (near > .35 && pe > .35) every('talk', 2.2, 7, dt, () => { const q = E.folk.filter(w => at(E, w[0], w[1], 1.3)[0] > .35); if (!q.length) return; const w = pick(q), [v, p] = at(E, w[0], w[1], 1.3); say(pick(['talk1', 'talk2', 'talk3', 'talk4', 'hum', 'laugh1', 'laugh2']), v * near * .34, p, { rate: rnd(.96, 1.16) }); });
  /* building work: hammers that keep time, a saw, a plank put down */
  if (E.sites.length && !E.sleep) { const [si, sip] = most(E, E.sites, 1.6), v = si * up; set('saw', Math.sin(now * .22) > .45 ? v * .38 : 0, cut, sip); if (now - struck > 5) every('ham', 1.6, 3.6, dt, () => { const n = 3 + Math.floor(Math.random() * 4), b = rnd(.36, .48); for (let i = 0; i < n; i++) say(pick(['ham1', 'ham2', 'ham3']), v * rnd(.42, .62), sip, { at: i * b + rnd(0, .02), rate: rnd(.92, 1.05) }); }); every('plank', 6, 14, dt, () => say('plank', v * .5, sip, { rate: rnd(.6, .8) })); if (E.age > 2) every('chis', 3, 8, dt, () => { for (let i = 0; i < 4; i++) say('chisel', v * .22, sip, { at: i * .3 }); }); } else set('saw', 0, 900, 0);
  /* birds by day, crickets by night, gulls over the water */
  const song = { spring: 1, summer: .75, autumn: .45, winter: .16 }[E.season] * day * (1 - wet), [tr, trp] = E.trees.length ? most(E, E.trees, 2.4) : [0, 0]; set('dawn', song * (.11 + tr * up * .34) * (1 - sh * near * .5), 1800 + near * 12000, trp * .5);
  if (song > .1) every('bird', 3 / (.4 + song), 9 / (.4 + song), dt, () => { const t = E.trees.length ? pick(E.trees) : [E.x, E.z], [v, p] = at(E, t[0], t[1], 3); say(pick(['bird1', 'bird2', 'bird3', 'bird1', 'coo']), (.1 + v * up * .36) * (E.season === 'winter' ? .5 : 1), p, { rate: rnd(.92, 1.1) }); });
  if (day > .4 && E.season === 'winter') every('crow', 14, 34, dt, () => say('crow', .08 + near * .12, rnd(-.8, .8))); if (day > .4 && !wet) every('gull', 9, 26, dt, () => say(pick(['gull1', 'gull2']), (.05 + sh * .2) * (.5 + near * .6), rnd(-.8, .8), { cut: 2500 + near * 6000 }));
  set('crickets', E.season === 'winter' || wet ? 0 : E.night * (.1 + near * .22) * (E.season === 'summer' ? 1.2 : .8), 5000 + near * 9000, trp * .3);
  if (L.purr && now - purrT > .3) set('purr', 0, 900, 0);
  /* wind in the trees, following the same gusts that bend them */
  const gust = .5 + .5 * Math.sin(E.x * .37 + E.z * .23 - E.clock * 1.15); set('wind', (.07 + far * .07 + tr * near * .16) * (.55 + gust * .9) * (E.season === 'winter' || E.season === 'autumn' ? 1.35 : 1), 500 + near * 1500 + gust * 900, Math.sin(E.clock * .2) * .4); set('rain', wet * (.22 + near * .2), 1600 + near * 7000, 0);
  /* animals in their pens */
  if (E.pens.length && !E.sleep) every('beast', 3.5, 11, dt, () => { const b = pick(E.pens), [v, p] = at(E, b[0], b[1], 1.6), k = { hen: ['hen'], sheep: ['sheep1', 'sheep2'], pony: ['horse'], cow: ['cow'], alpaca: ['hum'], deer: [] }[b[2]] || []; if (k.length && v * up > .04) say(pick(k), v * up * .55, p); });
};
N.levels = () => Object.fromEntries(Object.entries(L).map(([k, l]) => [k, +l.v.toFixed(3)])); window.Place = N;
})();
