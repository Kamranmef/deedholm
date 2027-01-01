/* Deedholm bones: one soft skin over a skeleton, for many animals at once.
   Each animal's bones are worked out in its own space (y = 0 is the ground it stands on) and sent to the graphics chip as one row of a small table. The chip bends the skin,
   lays the fur over it, and presses whatever would go through the floor flat against it, the way a soft belly does. */
(function () {
'use strict';
const V = window.THREE, B = window.Bones = {}; if (!V) return;
const q1 = new V.Quaternion(), q2 = new V.Quaternion(), e1 = new V.Euler(), v1 = new V.Vector3(), v2 = new V.Vector3(), v3 = new V.Vector3(), v4 = new V.Vector3(), SHELLS = 8;

/* ---------- On the graphics chip ---------- */
const HEAD = `attribute vec4 bi, bw, xt; attribute float inst; uniform sampler2D uB; uniform vec2 uBS;
mat4 bone(float i){ float v = (inst + .5) * uBS.y, u = (i * 3. + .5) * uBS.x; vec4 a = texture2D(uB, vec2(u, v)), b = texture2D(uB, vec2(u + uBS.x, v)), c = texture2D(uB, vec2(u + 2. * uBS.x, v)); return mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.); }
mat4 bend(){ return bone(bi.x) * bw.x + bone(bi.y) * bw.y + bone(bi.z) * bw.z + bone(bi.w) * bw.w; }
vec3 press(vec3 p, vec3 n){ float g = texture2D(uB, vec2(1. - .5 * uBS.x, (inst + .5) * uBS.y)).x + .0045, d = g - p.y; if (d > 0.) { p.xz += n.xz * min(d, .03) * .55; p.y = g - .004 * (1. - exp(-d * 90.)); } return p; }
`;
function soft(mat, u, shell) { const old = mat.onBeforeCompile; mat.onBeforeCompile = s => { if (old) old.call(mat, s); Object.assign(s.uniforms, u);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD + (shell ? 'uniform float uH; varying vec3 vRoot; varying float vLen;' : '')).replace('#include <beginnormal_vertex>', 'mat4 skin = bend(); vec3 objectNormal = normalize(mat3(skin) * normal);').replace('#include <begin_vertex>', `vec3 transformed = (skin * vec4(position, 1.)).xyz; ${shell ? 'vRoot = position; vLen = xt.x; transformed += normalize(objectNormal + mat3(skin) * vec3(0., -.30, -.55) * uH) * .0135 * xt.x * uH;' : ''} transformed = press(transformed, objectNormal);`);
  if (shell) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uH; varying vec3 vRoot; varying float vLen; float hr(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hr(i), hr(i + vec3(1., 0., 0.)), f.x), mix(hr(i + vec3(0., 1., 0.)), hr(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(hr(i + vec3(0., 0., 1.)), hr(i + vec3(1., 0., 1.)), f.x), mix(hr(i + vec3(0., 1., 1.)), hr(i + vec3(1.)), f.x), f.y), f.z); }`).replace('#include <color_fragment>', `#include <color_fragment>
float tuft = hn(vRoot * 95.) * .55 + hn(vRoot * 235.) * .45, hair = smoothstep(uH * .62 - .10, uH * .62 + .34, tuft) * (1. - uH * .42); if (hair < .03) discard; diffuseColor.rgb *= .93 + .11 * uH + .05 * (tuft - .5); diffuseColor.a = hair;`);
}; return mat; }

/* kind: cat or bun. n: how many at most */
B.make = function (kind, n, scene) {
  const rig = window.RIGS[kind], nb = rig.length, W = nb * 3 + 1, data = new Float32Array(W * n * 4), tex = new V.DataTexture(data, W, n, V.RGBAFormat, V.FloatType), geo = Clay.geo[kind], u = { uB: { value: tex }, uBS: { value: new V.Vector2(1 / W, 1 / n) } }; tex.minFilter = tex.magFilter = V.NearestFilter; tex.generateMipmaps = false; geo.setAttribute('inst', new V.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1));
  const key = (m, k) => { m.customProgramCacheKey = () => k; return m; }, body = new V.InstancedMesh(geo, key(soft(Clay.soft({ shine: 6, gloss: .015, rim: .75, rigged: 1 }), u), 'rig-body'), n); body.instanceColor = new V.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); body.castShadow = body.receiveShadow = true; body.frustumCulled = false;
  const dm = new V.MeshDepthMaterial({ depthPacking: V.RGBADepthPacking }); dm.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <begin_vertex>', 'mat4 skin = bend(); vec3 transformed = press((skin * vec4(position, 1.)).xyz, normalize(mat3(skin) * normal));'); }; body.customDepthMaterial = key(dm, 'rig-depth'); scene.add(body);
  const shells = Array.from({ length: SHELLS }, (_, k) => { const m = Clay.soft({ shine: 4, gloss: .008, rim: .85, rigged: 2 }); m.transparent = true; m.depthWrite = false; const f = new V.InstancedMesh(geo, key(soft(m, { ...u, uH: { value: (k + 1) / SHELLS } }, true), 'rig-fur'), n); f.instanceMatrix = body.instanceMatrix; f.instanceColor = body.instanceColor; f.frustumCulled = false; f.receiveShadow = true; f.renderOrder = 3 + k * .01; f.visible = false; scene.add(f); return f; });
  const at = {}; rig.forEach((b, i) => { at[b[0]] = i; }); const rest = rig.map(b => new V.Vector3(b[2], b[3], b[4])), par = rig.map(b => b[1]), off = rest.map((r, i) => par[i] < 0 ? r.clone() : r.clone().sub(rest[par[i]]));
  return { kind, rig, nb, at, rest, par, off, body, shells, tex, data, W, row: W * 4, new: () => ({ p: rest.map(r => r.clone()), q: rest.map(() => new V.Quaternion()), s: rest.map(() => [1, 1, 1]) }) };
};
/* writes one animal into the table. ground: how high the floor is, in the animal's own space */
B.send = function (R, i, P, ground) {
  const d = R.data; let o = i * R.row; for (let k = 0; k < R.nb; k++) { const p = P.p[k], q = P.q[k], r = R.rest[k], s = P.s[k], x2 = q.x + q.x, y2 = q.y + q.y, z2 = q.z + q.z, xx = q.x * x2, xy = q.x * y2, xz = q.x * z2, yy = q.y * y2, yz = q.y * z2, zz = q.z * z2, wx = q.w * x2, wy = q.w * y2, wz = q.w * z2, a = (1 - yy - zz) * s[0], b = (xy - wz) * s[1], c = (xz + wy) * s[2], e = (xy + wz) * s[0], f = (1 - xx - zz) * s[1], g = (yz - wx) * s[2], h = (xz - wy) * s[0], m = (yz + wx) * s[1], n = (1 - xx - yy) * s[2]; d[o++] = a; d[o++] = b; d[o++] = c; d[o++] = p.x - a * r.x - b * r.y - c * r.z; d[o++] = e; d[o++] = f; d[o++] = g; d[o++] = p.y - e * r.x - f * r.y - g * r.z; d[o++] = h; d[o++] = m; d[o++] = n; d[o++] = p.z - h * r.x - m * r.y - n * r.z; } d[o] = ground; R.tex.needsUpdate = true;
};

/* ---------- Posing ---------- all of it in the animal's own space; turns are around x (nodding), y (left and right) and z (tilting) */
B.turn = (q, x, y, z) => q.setFromEuler(e1.set(x, y, z, 'YXZ'));
/* where a bone begins, from its parent */
B.place = (R, P, i) => { const a = R.par[i]; return P.p[i].copy(R.off[i]).applyQuaternion(P.q[a]).add(P.p[a]); };
/* a bone turned by angles, seen from its parent */
B.local = (R, P, i, x, y, z) => { B.place(R, P, i); P.q[i].copy(P.q[R.par[i]]).multiply(B.turn(q1, x, y, z)); };
/* turns bone i so that it points at `to`, starting from how its parent lies; longer or shorter than it was sculpted if need be */
const aim = (R, P, i, j, to, base) => { v1.copy(R.off[j]); const L = v1.length(); v1.multiplyScalar(1 / L).applyQuaternion(base); v2.copy(to).sub(P.p[i]); const d = v2.length() || 1e-6; v2.multiplyScalar(1 / d); P.q[i].copy(q2.setFromUnitVectors(v1, v2)).multiply(base); P.s[i][1] = d / L; }; B.aim = aim;
/* a leg of two bones and a paw: from the hip or shoulder, over a knee that bends towards `pole`, to the paw at `to`. flat: how much the paw lies level (1) or follows the leg (0) */
B.leg = function (R, P, a, b, c, to, pole, flat, tip) {
  const base = P.q[R.par[a]]; B.place(R, P, a); const S = P.p[a], l1 = R.off[b].length(), l2 = R.off[c].length(); v3.copy(to).sub(S); let d = v3.length() || 1e-6; v3.multiplyScalar(1 / d); const k = Math.max(1, Math.min(1.42, d / (l1 + l2 - .0006))), A = l1 * k, C = l2 * k; d = Math.min(d, A + C - .0005); d = Math.max(d, Math.abs(A - C) + .001); const cs = Math.max(-1, Math.min(1, (A * A + d * d - C * C) / (2 * A * d))), sn = Math.sqrt(1 - cs * cs); v4.copy(pole); v4.addScaledVector(v3, -v4.dot(v3)).normalize();
  const K = P.p[b].copy(S).addScaledVector(v3, cs * A).addScaledVector(v4, sn * A), F = P.p[c].copy(S).addScaledVector(v3, d); aim(R, P, a, b, K, base); aim(R, P, b, c, F, base); P.q[c].copy(P.q[b]).slerp(B.turn(q1, tip || 0, 0, 0), flat);
};
/* a tail or an ear: every joint that would go under the floor is laid on it, and the next one starts from there. fall: a tail at rest also drops down onto the floor (1) */
B.floor = function (R, P, list, r, g, fall) {
  for (let n = 1; n < list.length; n++) { const i = list[n - 1], j = list[n], a = P.p[i], L = R.off[j].length(); v1.copy(P.p[j]); const low = g + r, on = v1.y >= low; if (on && !(fall > .01)) continue; v1.y = on ? low + (v1.y - low) * (1 - fall) : low; v2.copy(v1).sub(a); v2.y = Math.max(-L * .96, Math.min(L * .96, v2.y)); const flat = Math.sqrt(Math.max(0, L * L - v2.y * v2.y)), h = Math.hypot(v2.x, v2.z) || 1e-6; v2.x *= flat / h; v2.z *= flat / h; v3.copy(P.p[j]).sub(a).normalize(); v4.copy(v2).normalize(); q2.setFromUnitVectors(v3, v4); for (let m = n - 1; m < list.length; m++) { const k = list[m]; if (m >= n) { P.p[k].sub(a).applyQuaternion(q2).add(a); } P.q[k].premultiply(q2); } }
};
/* ---------- People ---------- one skin of clothes for everybody who wears them. Their joints are worked out in folk.js and arrive here as matrices; three colours per person: coat, sleeves, trousers */
const ZONE = ' vec3 zoneCol(){ float z = floor(xt.y * 255. + .5); return texture2D(uB, vec2(1. - (3.5 - min(z, 2.)) * uBS.x, (inst + .5) * uBS.y)).rgb; }';
B.cloth = function (kind, n, scene, shadow) {
  const nb = window.RIGS.person.length, W = nb * 3 + 4, data = new Float32Array(W * n * 4), tex = new V.DataTexture(data, W, n, V.RGBAFormat, V.FloatType), g0 = Clay.geo[kind], geo = new V.InstancedBufferGeometry(), u = { uB: { value: tex }, uBS: { value: new V.Vector2(1 / W, 1 / n) } }; for (const k in g0.attributes) geo.setAttribute(k, g0.attributes[k]); geo.setIndex(g0.index); tex.minFilter = tex.magFilter = V.NearestFilter; tex.generateMipmaps = false; geo.setAttribute('inst', new V.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1)); for (let i = 0; i < n; i++) data[(i + 1) * W * 4 - 4] = -9;
  const m = soft(Clay.soft({ rigged: 3, rim: .62, weave: 1 }), u), old = m.onBeforeCompile; m.onBeforeCompile = s => { old(s); s.vertexShader = s.vertexShader.replace('mat4 bend()', ZONE + '\nmat4 bend()').replace(' instanceColor.xyz', ' zoneCol()'); }; m.customProgramCacheKey = () => 'rig-cloth';
  const mesh = new V.InstancedMesh(geo, m, n); mesh.instanceColor = new V.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); mesh.instanceMatrix.setUsage(V.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = !!shadow; mesh.receiveShadow = true; mesh.count = 0;
  if (shadow) { const dm = new V.MeshDepthMaterial({ depthPacking: V.RGBADepthPacking }); dm.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <begin_vertex>', 'vec3 transformed = (bend() * vec4(position, 1.)).xyz;'); }; dm.customProgramCacheKey = () => 'rig-cloth-depth'; mesh.customDepthMaterial = dm; }
  scene.add(mesh); return { mesh, tex, data, W, nb };
};
/* bone k of person i: where it is now, seen from where it was sculpted */
B.fit = (R, i, k, m) => { const e = m.elements, d = R.data; let o = (i * R.W + k * 3) * 4; for (let r = 0; r < 3; r++) { d[o++] = e[r]; d[o++] = e[4 + r]; d[o++] = e[8 + r]; d[o++] = e[12 + r]; } R.tex.needsUpdate = true; };
B.dye = (R, i, z, c) => { const o = (i * R.W + R.nb * 3 + z) * 4; R.data[o] = c.r; R.data[o + 1] = c.g; R.data[o + 2] = c.b; R.tex.needsUpdate = true; };
B.SHELLS = SHELLS;
})();
