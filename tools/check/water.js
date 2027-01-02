/* Checks where the water lies: every square of land stays dry where a building may stand, the river is one stream without a break, and nowhere is there a sharp corner.
   node tools/check/water.js */
'use strict';
global.window = global; require('../../js/data.js'); const R = require('../../js/rules.js'); global.G = global.G || R; const t0 = Date.now(); require('../../js/water.js');
const W = global.Water, G = global.G, wx = t => (t - 7.5) * 2, ms = Date.now() - t0; let bad = 0, land = 0; const say = (ok, t) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'WRONG ') + t); };
let low = 0, where = ''; for (let y = G.LO; y < G.HI; y++) for (let x = G.LO; x < G.HI; x++) if (G.tile(x, y) === 'land') { land++; for (let a = -.85; a < .9; a += .17) for (let b = -.85; b < .9; b += .17) { const h = W.height(wx(x) + a, wx(y) + b); if (h < low) { low = h; where = x + ',' + y; } } }
say(low > -.08, `${land} squares of land, the lowest corner of a building plot lies at ${low.toFixed(3)} (${where}), the water at ${W.LEVEL}`);
let ports = 0, far = 0; for (let y = G.LO; y < G.HI; y++) for (let x = G.LO; x < G.HI; x++) if (G.tile(x, y) === 'land') for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (G.tile(x + a, y + b) === 'sea') { ports++; if (W.height(wx(x) + a * 2.25, wx(y) + b * 2.25) > W.LEVEL) far++; }
say(!far, `${ports} places for a jetty, ${far} of them end on the sand`);
let dry = 0, thin = 9, wide = 0; for (let z = wx(G.LO); z <= wx(G.HI - 1); z += .1) { const m = W.mid(z); if (W.height(m, z) > W.LEVEL - .1) dry++; let n = 0; for (let x = m - 3; x < m + 3; x += .05) if (W.height(x, z) < W.LEVEL) n++; if (Math.abs(z) < 17) { thin = Math.min(thin, n * .05); wide = Math.max(wide, n * .05); } }
say(!dry && thin > .8 && wide < 2.6, `the river runs through, between ${thin.toFixed(2)} and ${wide.toFixed(2)} wide from west to east`);
let most = 0; for (let z = -20; z < 20; z += .05) { const f = q => Math.atan((W.mid(q + .05) - W.mid(q - .05)) / .1); most = Math.max(most, Math.abs(f(z + .25) - f(z - .25)) / .5); } say(1 / most > 1, `the tightest bend of the river has a radius of ${(1 / most).toFixed(2)}`);
let jump = 0; for (let x = -25; x < 25; x += .37) for (let z = -25; z < 25; z += .37) jump = Math.max(jump, Math.abs(W.shore(x + .1, z) - W.shore(x, z)), Math.abs(W.shore(x, z + .1) - W.shore(x, z))); say(jump < .2, `the banks are smooth: at most ${jump.toFixed(3)} for a step of 0.1`);
console.log(`made in ${ms} ms`); process.exit(bad ? 1 : 0);
