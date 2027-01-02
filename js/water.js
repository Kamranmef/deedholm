/* Deedholm water: where the sea and the river lie, and how they look.
   One picture of distances, made once from the map of the island, decides everything: where the banks slope, where people may walk, and where the waves break. So what you see and what stops a villager is always the same line.
   The squares in rules.js stay square. Here their corners are rounded: a coast without steps, and a river that winds. */
(function () {
'use strict';
const V = window.THREE, W = window.Water = {}, TILE = 2, ISLE = (G.HI - G.LO) * TILE, WIDE = ISLE + 20, CELL = .2, N = Math.round(WIDE / CELL) + 1, LEVEL = -.24; /* WIDE: how far the distances are known, CELL: how finely, LEVEL: how high still water stands */
const wx = t => (t - 7.5) * TILE, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => t * t * (3 - 2 * t), step = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1)), at = i => i * CELL - WIDE / 2;
W.LEVEL = LEVEL;

/* ---------- The river ---------- it runs from north to south, so one number says where its middle lies: the x for a given z */
const bed = []; for (let y = G.LO; y < G.HI; y++) { const c = []; for (let x = G.LO; x < G.HI; x++) if (G.tile(x, y) === 'stream') c.push(wx(x)); bed.push(c); }
/* where a row has two squares of water the river crosses over from the one to the other, in a long soft bend. Elsewhere it swings a little from side to side */
const one = bed.map(c => c.length === 1 ? c[0] : null), before = i => { for (; i >= 0; i--) if (one[i] !== null) return one[i]; return null; }, after = i => { for (; i < one.length; i++) if (one[i] !== null) return one[i]; return null; };
const bends = bed.map((c, i) => { if (c.length < 2) return null; let a = before(i), b = after(i); if (a === null) a = c[0] === b ? c[1] : c[0]; if (b === null) b = c[0] === a ? c[1] : c[0]; return { z: wx(i + G.LO), d: b - a }; }).filter(Boolean), start = (() => { const c = bed[0]; return c.length === 1 ? c[0] : bends.length ? after(0) - bends[0].d : 0; })();
const mid = z => { let x = start; for (const b of bends) x += b.d * step(-1.75, 1.75, z - b.z); return x + Math.sin(z * .62 + 1.2) * .11 + Math.sin(z * .27) * .09; };
const lean = z => (mid(z + .1) - mid(z - .1)) / .2, broad = z => 1.07 + Math.sin(z * .41 + 2) * .05; /* lean: how far it moves sideways on its way, broad: half its width, from grass to grass */
const river = (x, z) => { let d = 9; for (let k = -6; k <= 6; k++) { const q = z + k * .25; d = Math.min(d, Math.hypot(x - mid(q), z - q)); } const l = lean(z), s = Math.abs(x - mid(z)) / Math.hypot(1, l); return (broad(z) - Math.min(d, s)) * 1.35; }; /* above nought in the water, steeper than a beach */
W.mid = mid;

/* ---------- The coast ---------- */
/* the distance from every dot to the nearest dot that is set: first along the rows, then down the columns */
function far(set) {
  const INF = 1e9, D = new Float64Array(N * N), v = new Int32Array(N), z = new Float64Array(N + 1), f = new Float64Array(N), pass = (o, s) => { for (let i = 0; i < N; i++) f[i] = D[o + i * s]; let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < N; q++) { let c; while ((c = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])) <= z[k]) k--; v[++k] = q; z[k] = c; z[k + 1] = INF; } k = 0; for (let q = 0; q < N; q++) { while (z[k + 1] < q) k++; D[o + q * s] = (q - v[k]) * (q - v[k]) + f[v[k]]; } };
  for (let i = 0; i < N * N; i++) D[i] = set(i) ? 0 : 1e6; for (let j = 0; j < N; j++) pass(j * N, 1); for (let i = 0; i < N; i++) pass(i, N); for (let i = 0; i < N * N; i++) D[i] = Math.sqrt(D[i]) * CELL; return D;
}
function soften(A, s) { const r = Math.ceil(s * 2.6), k = []; let t = 0; for (let i = -r; i <= r; i++) { k.push(Math.exp(-i * i / (2 * s * s))); t += k[i + r]; } for (const [a, b] of [[1, N], [N, 1]]) { const B = A.slice(); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let v = 0; for (let q = -r; q <= r; q++) v += B[j * b + clamp(i + q, 0, N - 1) * a] * k[q + r]; A[j * b + i * a] = v / t; } } return A; }
const wob = (x, z) => Math.sin(x * .47 + Math.sin(z * .31) * 1.7) * .5 + Math.sin(z * .53 - x * .21 + 2) * .35 + Math.sin(x * 1.3 + z * .9 + 5) * .15;
const field = (() => {
  const CLOSE = 2.4, isle = i => G.tile(Math.round(at(i % N) / TILE + 7.5), Math.round(at(i / N | 0) / TILE + 7.5)) !== 'sea'; /* notches narrower than this fill up with sand */
  const out = far(isle), back = far(i => out[i] >= CLOSE), firm = i => back[i] > CLOSE - .06 && out[i] < CLOSE || isle(i), a = far(firm), b = far(i => !firm(i)), D = new Float32Array(N * N); for (let i = 0; i < N * N; i++) D[i] = a[i] > 0 ? a[i] - CELL / 2 : CELL / 2 - b[i]; soften(D, .62 / CELL);
  const coves = {}; for (let y = G.LO - 1; y <= G.HI; y++) for (let x = G.LO - 1; x <= G.HI; x++) if (G.tile(x, y) === 'sea') { let a = 0, b = 0, n = 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (G.tile(x + u, y + v) === 'land') { a -= u; b -= v; n++; } if (n) coves[x + ',' + y] = [wx(x) + a * .42, wx(y) + b * .42]; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = at(i), z = at(j), k = j * N + i; let d = D[k] - .10 + wob(x, z) * .15; if (Math.abs(z) < ISLE / 2 + 3 && Math.abs(x - mid(z)) < 4) { const r = river(x, z), h = Math.max(1.5 - Math.abs(d - r), 0) / 1.5; d = Math.max(d, r) + h * h * .375; }
    /* a building may stand on any square of land, so the middle of the square stays level whatever the bank does */
    const tx = Math.round(x / TILE + 7.5), ty = Math.round(z / TILE + 7.5); let e = 9;
    /* and a jetty may stand on any square by the sea, so the sea comes in as far as its boat */
    for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const c = coves[(tx + u) + ',' + (ty + v)]; if (c) e = Math.min(e, Math.hypot(x - c[0], z - c[1])); } { const in0 = .97 - e * .85, q = Math.max(.9 - Math.abs(d - in0), 0) / .9; if (e < 9) d = Math.max(d, in0) + q * q * .225; } e = 9; if (d > -.5 && d < 3) for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) if (G.tile(tx + u, ty + v) === 'land') e = Math.min(e, Math.hypot(Math.max(Math.abs(x - wx(tx + u)) - .62, 0), Math.max(Math.abs(z - wx(ty + v)) - .62, 0)));
    const top = e * 1.35 - .22, q = Math.max(.5 - Math.abs(d - top), 0) / .5; D[k] = clamp(Math.min(d, top) - (e < 9 ? q * q * .125 : 0), -1.6, 12); }
  return D;
})();
/* how far a spot lies from the water's edge: below nought on dry land, above it on the way down. The water itself is met at about .55 */
W.shore = (x, z) => { const u = clamp((x + WIDE / 2) / CELL, 0, N - 1.001), v = clamp((z + WIDE / 2) / CELL, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (field[k] * (1 - a) + field[k + 1] * a) * (1 - b) + (field[k + N] * (1 - a) + field[k + N + 1] * a) * b; };
/* 1 beside and in the river, 0 by the sea */
W.fresh = (x, z) => step(3.4, 1.9, Math.abs(x - mid(z))) * step(ISLE / 2 + .5, ISLE / 2 - 3, Math.abs(z));
W.height = (x, z) => { const d = W.shore(x, z); return d < .12 ? 0 : d < 1.1 ? -.55 * smooth((d - .12) / .98) : -.55 - Math.min(1.4, (d - 1.1) * .6); };

/* ---------- The swell ---------- [direction, length of a wave, height]: the same numbers move the water here and in the shader */
const SWELL = [[.52, .85, 5.6, .055], [.93, .36, 3.7, .034], [-.24, .97, 2.5, .019]].map(([x, z, l, a]) => { const k = 6.2832 / l; return { x: x * k, z: z * k, a, w: Math.sqrt(k) * 1.25 }; });
const bent = (x, z) => 1.2 * Math.sin(x * .13 + z * .09) + .9 * Math.sin(z * .17 - x * .07 + 1.3), deepish = s => step(.5, 3.2, s);
/* how high the water stands at a spot just now, for whatever floats there */
W.at = (x, z) => { const t = U.t.value, s = W.shore(x, z), e = (1 - .88 * W.fresh(x, z)) * (.12 + .88 * deepish(s)); let y = 0; for (const q of SWELL) y += q.a * Math.sin(q.x * x + q.z * z - q.w * t + bent(x, z)); return LEVEL + y * e + .05 * step(1.5, .6, s); };

/* ---------- The picture ---------- */
/* foam like lace (red), soft hills (green) and their slopes (blue, alpha). It repeats without a seam */
function lace() {
  const n = 256, r = G.rng('lace'), d = new Uint8Array(n * n * 4), Q = 9, pt = []; for (let i = 0; i < Q * Q; i++) pt.push([r(), r()]); const H = new Float32Array(n * n), w = []; for (let i = 0; i < 26; i++) { const a = Math.round(r() * 14 - 7), b = Math.round(r() * 14 - 7); if (a || b) w.push([a, b, r() * 6.28, 1 / Math.pow(Math.hypot(a, b), .9)]); } let m = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let h = 0; for (const [a, b, p, k] of w) h += k * Math.sin((a * i + b * j) / n * 6.2832 + p); H[j * n + i] = h; m = Math.max(m, Math.abs(h)); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const h = H[j * n + i] / m, u = i / n * Q + h * .35, v = j / n * Q - h * .3, a = Math.floor(u), b = Math.floor(v); let f = 9, g = 9; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) { const p = pt[((b + y + Q * 2) % Q) * Q + (a + x + Q * 2) % Q], e = Math.hypot(a + x + p[0] - u, b + y + p[1] - v); if (e < f) { g = f; f = e; } else if (e < g) g = e; }
    const k = (j * n + i) * 4, sx = (H[j * n + (i + 1) % n] - H[j * n + (i + n - 1) % n]) / m, sy = (H[((j + 1) % n) * n + i] - H[((j + n - 1) % n) * n + i]) / m; d[k] = 255 * clamp(1 - (g - f) * 1.9, 0, 1); d[k + 1] = 127.5 + 127 * h; d[k + 2] = 127.5 + 127 * clamp(sx * 9, -1, 1); d[k + 3] = 127.5 + 127 * clamp(sy * 9, -1, 1); }
  const t = new V.DataTexture(d, n, n, V.RGBAFormat); t.wrapS = t.wrapT = V.RepeatWrapping; t.magFilter = V.LinearFilter; t.minFilter = V.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/* the distances once more, as a picture for the shader: fine near the edge (red), coarse far out (green), and where the water is fresh (blue) */
function chart() { const d = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, s = field[k]; d[k * 4] = clamp((s + 1) / 4, 0, 1) * 255; d[k * 4 + 1] = clamp(s / 12, 0, 1) * 255; d[k * 4 + 2] = W.fresh(at(i), at(j)) * 255; d[k * 4 + 3] = 255; } const t = new V.DataTexture(d, N, N, V.RGBAFormat); t.magFilter = t.minFilter = V.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }
/* a net over the sea: close meshes round the island, wide ones towards the horizon */
function net() {
  const c = [], M = ISLE / 2 + 12, q = .7; for (let v = -M; v < M + .01; v += q) c.push(v); for (let v = M + 2, s = 2; v < 130; s *= 1.5, v += s) { c.push(v); c.unshift(-v); } c.push(134); c.unshift(-134); const n = c.length, P = new Float32Array(n * n * 3), A = new Float32Array(n * n * 3), I = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 3, x = c[i], z = c[j], s = W.shore(x, z); P[k] = x; P[k + 2] = z; A[k] = s; A[k + 1] = clamp(x - mid(z), -9, 9); A[k + 2] = W.fresh(x, z); }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const k = j * n + i, t = [k, k + 1, k + n, k + n + 1]; if (t.every(q => A[q * 3] < -.1)) continue; I.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
  const g = new V.BufferGeometry(); g.setAttribute('position', new V.BufferAttribute(P, 3)); g.setAttribute('lie', new V.BufferAttribute(A, 3)); g.setIndex(I); return g;
}
const num = v => { const s = String(+v.toFixed(5)); return /[.e]/.test(s) ? s : s + '.'; }, wave = f => SWELL.map(q => f(q)).join(' ');
const BENT = 'float bent(vec2 p){ return 1.2*sin(p.x*.13+p.y*.09)+.9*sin(p.y*.17-p.x*.07+1.3); }';
const U = W.U = { map: { value: null }, tex: { value: null }, t: { value: 0 }, light: { value: V ? new V.Color(1, 1, 1) : 0 }, sky: { value: V ? new V.Color('#bfe6f0') : 0 }, sun: { value: V ? new V.Vector3(.3, .8, .4) : 0 }, glit: { value: 1 }, night: { value: 0 }, ice: { value: 0 }, thin: { value: 0 } }; /* thin: 1 on a slow device, where the finest ripples are left out */
W.make = function () {
  U.map.value = chart(); U.tex.value = lace();
  const m = new V.Mesh(net(), new V.ShaderMaterial({ uniforms: U, transparent: true,
    vertexShader: `attribute vec3 lie; uniform float t; uniform sampler2D tex; varying vec3 w; varying vec3 vL; varying vec4 vS; ${BENT}
void main(){ vec3 p=position; vec2 q=p.xz; float b=bent(q), e=(1.-.88*lie.z)*(.12+.88*smoothstep(.5,3.2,lie.x))*(1.-smoothstep(34.,60.,length(q))), y=0.; ${wave(s => `y+=${num(s.a)}*sin(dot(vec2(${num(s.x)},${num(s.z)}),q)-${num(s.w)}*t+b);`)}
  p.y=y*e+.05*(1.-smoothstep(.6,1.5,lie.x)); w=(modelMatrix*vec4(p,1.)).xyz; vL=lie;
  /* what changes slowly is asked once for every corner of the net and not for every dot of the picture */
  vS=vec4(texture2D(tex,q*.014+.2).g,texture2D(tex,q*.023+vec2(-t*.004,t*.003)+.5).g,texture2D(tex,q*.021+vec2(t*.0021,0.)).g,texture2D(tex,q*.031+vec2(.37,t*.006)).g); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `precision highp float; varying vec3 w; varying vec3 vL; varying vec4 vS; uniform sampler2D map, tex; uniform float t,glit,night,ice,thin; uniform vec3 light,sky,sun; ${BENT}
void main(){ vec2 p=w.xz, uv=p/${num(CELL * N)}+.5; vec3 M=texture2D(map,clamp(uv,.002,.998)).rgb; float s=M.r<.98?M.r*4.-1.:max(3.,M.g*12.), fresh=M.b, sea=1.-fresh;
  /* two layers of the same small picture, drifting apart: ripples. In the river they run with the stream */
  vec2 fl=vec2(vL.y*.34,p.y*.13-t*.085), fl2=vec2(vL.y*.21+.4,p.y*.085-t*.12);
  vec4 A=vec4(.5), B=vec4(.5), R1=vec4(.5), R2=vec4(.5); float th=0., fl3=0.; if(fresh<.98){ A=texture2D(tex,p*.105+t*vec2(.008,-.013)); B=texture2D(tex,p.yx*.063+t*vec2(-.011,.006)+.3); }
  if(fresh>.02){ R1=texture2D(tex,fl); R2=texture2D(tex,fl2); th=texture2D(tex,vec2(vL.y*.62,p.y*.055-t*.075)).g; if(ice>0.) fl3=texture2D(tex,p*.05+.13).g; } A=mix(A,R1,fresh); B=mix(B,R2,fresh);
  /* small, crisp ripples across the wind */
  vec2 rp=mat2(.85,-.52,.52,.85)*p; vec4 C=vec4(.5), D=vec4(.5); if(thin<1.&&fresh<.98){ C=texture2D(tex,rp*vec2(.15,.33)+(A.ba-.5)*.10+t*vec2(.006,-.031)); D=texture2D(tex,rp*vec2(.24,.43)+(B.ba-.5)*.08+t*vec2(-.014,-.022)+.5); C=mix(C,vec4(.5),thin); D=mix(D,vec4(.5),thin); } float rip=(C.g+D.g-1.)*sea, run=(A.g+B.g-1.)*fresh;
  float big=vS.x-.5;
  /* the swell */
  float b=bent(p), c1=dot(vec2(${num(SWELL[0].x)},${num(SWELL[0].z)}),p)-${num(SWELL[0].w)}*t+b, e=sea*(.10+.90*smoothstep(.6,3.4,s)), h=0., c0; vec2 g=vec2(0.); float gr=vS.y; ${wave(q => `c0=dot(vec2(${num(q.x)},${num(q.z)}),p)-${num(q.w)}*t+b; h+=${num(q.a * 9.26)}*sin(c0); g+=vec2(${num(q.x)},${num(q.z)})*${num(q.a)}*cos(c0);`)}
  /* white horses: only where the waves come together. A sharp front, and lace left behind */
  float cw=fract((c1+(gr-.5)*5.+(A.g-.5)*.9)/6.2832), fine=texture2D(tex,p*.34+(A.ba-.5)*.16).r, grp=smoothstep(.56,.74,gr+.10*big), cap=smoothstep(.02,.24,cw)*smoothstep(.275,.245,cw), ridge=smoothstep(.10,.24,cw)*smoothstep(.36,.25,cw);
  g=g*e*(.7+1.1*gr)+((A.ba+B.ba)-1.)*(.085+.09*fresh)+((C.ba+D.ba)-1.)*.10*sea; vec3 n=normalize(vec3(-g.x*1.6,1.,-g.y*1.6)), v=normalize(cameraPosition-w);
  /* deep and shallow */
  float dep=max(s-.5,0.)+(A.g-.5)*.10, k1=1.-exp(-dep*1.5), k2=smoothstep(1.,7.5,dep+big*1.3);
  vec3 c=mix(vec3(.56,.86,.79),vec3(.17,.62,.69),k1); c=mix(c,vec3(.085,.40,.57),k2); c=mix(c,mix(vec3(.50,.76,.70),vec3(.13,.49,.55),smoothstep(.05,.9,dep)),fresh);
  c*=1.+big*.12*sea; c*=1.+clamp(dot(vec2(-g.x,-g.y),normalize(sun.xz+.001))*1.5,-.24,.34); c+=vec3(.06,.15,.15)*smoothstep(.16,.34,rip)*(.35+.65*smoothstep(.35,.65,gr))*(.4+.6*smoothstep(.2,1.5,dep)); c-=vec3(.02,.05,.05)*smoothstep(-.10,-.34,rip); c+=vec3(.05,.15,.14)*(smoothstep(.15,.9,h)*.6+ridge*(.25+.75*grp)*.75)*e; c-=vec3(.03,.06,.06)*smoothstep(.36,.60,cw)*smoothstep(.95,.62,cw)*e;
  /* light that dances on the bottom */
  float web=0.; if(thin<1.&&s<3.) web=min(A.r,texture2D(tex,p*.16-t*vec2(.017,.011)+.6).r); c+=(1.-thin)*vec3(.20,.22,.14)*smoothstep(.5,1.,web)*smoothstep(.05,.3,dep)*(1.-smoothstep(.7,2.1,dep))*(1.-night)*(1.-ice*.5);
  /* waves roll up the beach: a crest, lace behind it, and a thin edge that comes and goes */
  float al=vS.z, ph=s*2.35+t*.85+al*9., cy=fract(ph/6.2832), near=smoothstep(3.1,1.5,s)*sea, force=smoothstep(.30,.62,vS.w);
  float crest=smoothstep(.0,.05,cy)*smoothstep(.20,.07,cy), trail=smoothstep(.02,.10,cy)*pow(1.-cy,2.2), wash=.5+.5*cos(ph-s*2.35+.6); float edge=mix(.66-.13*wash,.56,fresh)+(B.g-.5)*.10;
  float ln=fine; if(s<3.2&&thin<1.) ln=max(fine,texture2D(tex,p*.17+(B.ba-.5)*.10).r*.9*(1.-thin)); float foam=near*(.35+.65*force)*max(crest*smoothstep(.10,.55,ln+crest*.55),trail*.95*smoothstep(.55,.85,ln));
  foam=max(foam,sea*smoothstep(edge+.17,edge+.02,s)*(.45+.55*smoothstep(.25,.7,ln))); foam=max(foam,e*grp*cap*mix(smoothstep(.45,.85,fine),1.,smoothstep(.17,.245,cw))*.9);
  c-=vec3(.05,.07,.05)*near*smoothstep(.86,1.,cy); /* the dark hollow before a crest */
  /* the river: long threads on the stream, froth along the banks */
  th=smoothstep(.60,.86,th)*smoothstep(.62,1.,s); foam=max(foam,fresh*max(th*.42,smoothstep(edge+.15,edge+.02,s)*smoothstep(.35,.75,A.r)*.6)); c+=vec3(.10,.15,.14)*smoothstep(.10,.30,run); c-=vec3(.03,.06,.06)*smoothstep(-.08,-.30,run)*smoothstep(.1,.5,dep);
  c=mix(c,vec3(.95,.99,1.),clamp(foam,0.,1.)*.92);
  /* in winter thin ice grows out from the banks */
  float fz=ice*(.25+.75*fresh)*smoothstep(.05,-.03,s-edge-.10-.46*smoothstep(.3,.7,fl3)*fresh); c=mix(c,vec3(.83,.91,.95)+.07*(ln-.5),fz*.88);
  c*=light; c+=night*(1.-fz)*vec3(.30,.42,.58)*(clamp(foam,0.,1.)*.34+smoothstep(.10,.42,rip)*.13+smoothstep(.14,.32,run)*.26)+fz*night*vec3(.12,.17,.24); float fr=pow(1.-max(dot(n,v),0.),3.); c=mix(c,sky,clamp(fr*1.1,0.,.45)*(1.-fz));
  vec3 H=normalize(normalize(sun)+v), n2=normalize(vec3(n.x*1.5+(A.b-.5)*.5,1.,n.z*1.5+(B.a-.5)*.5)); float sp=pow(max(dot(n2,H),0.),150.); c+=mix(vec3(1.,.95,.82),vec3(.72,.83,1.),night)*smoothstep(.25,.8,sp)*.42*(1.-fz)*min(glit,1.4)*(1.-.45*night);
  c=mix(c,sky,smoothstep(34.,98.,length(p))); float a=mix(.42,.94,smoothstep(.0,.75,dep)); a=mix(a,1.,max(max(clamp(foam,0.,1.)*.9,fz*.9),smoothstep(1.4,2.3,s))); gl_FragColor=vec4(c,a*smoothstep(edge-.045,edge+.03,s)); }` }));
  m.position.y = LEVEL; m.renderOrder = 1; m.frustumCulled = false; return m;
};
})();
