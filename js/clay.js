/* Deedholm clay: unpacks the sculpted models in models/ and holds the soft look they are drawn with, and the fire.
   The sculptures are made in Blender by the scripts in tools/art. */
(function () {
'use strict';
const V = THREE, geo = {}, time = { value: 0 }, wind = { value: 1 }, snow = { value: 0 };
/* each model: points (16 bit), directions (8 bit), colour and how much of it takes the wearer's own colour, triangles */
const unpack = () => { for (const [head, text] of window.MESHES || []) {
  const raw = atob(text), u = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i); let o = 0;
  for (const k in head) {
    const [n, f, x, y, z, s, rig] = head[k], q = new Uint16Array(u.buffer, o, n * 3), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Uint8Array(n * 3), T = new Uint8Array(n); o += n * 6; const e = new Int8Array(u.buffer, o, n * 2); o += n * 2;
    for (let i = 0; i < n; i++) { P[i * 3] = x + q[i * 3] / 65535 * s; P[i * 3 + 1] = y + q[i * 3 + 1] / 65535 * s; P[i * 3 + 2] = z + q[i * 3 + 2] / 65535 * s; let a = e[i * 2] / 127, b = e[i * 2 + 1] / 127; const w = 1 - Math.abs(a) - Math.abs(b); if (w < 0) { const t = a; a = (1 - Math.abs(b)) * (a >= 0 ? 1 : -1); b = (1 - Math.abs(t)) * (b >= 0 ? 1 : -1); } const l = Math.hypot(a, b, w) || 1; N[i * 3] = a / l; N[i * 3 + 1] = b / l; N[i * 3 + 2] = w / l; const c = o + i * 4; C[i * 3] = u[c]; C[i * 3 + 1] = u[c + 1]; C[i * 3 + 2] = u[c + 2]; T[i] = u[c + 3]; }
    o += n * 4; const bytes = () => { const b = u.slice(o, o + n * 4); o += n * 4; return b; }, bi = rig && bytes(), bw = rig && bytes(), xt = rig && bytes(); const g = new V.BufferGeometry(); if (rig) { g.setAttribute('bi', new V.BufferAttribute(bi, 4)); g.setAttribute('bw', new V.BufferAttribute(bw, 4, true)); g.setAttribute('xt', new V.BufferAttribute(xt, 4, true)); } g.setAttribute('position', new V.BufferAttribute(P, 3)); g.setAttribute('normal', new V.BufferAttribute(N, 3)); g.setAttribute('color', new V.BufferAttribute(C, 3, true)); g.setAttribute('tint', new V.BufferAttribute(T, 1, true)); g.setIndex(new V.BufferAttribute(new Uint16Array(u.buffer.slice(o, o + f * 6)), 1)); o += f * 6; geo[k] = g;
  }
} window.MESHES = null; }; unpack();
/* hands are sculpted once, for the left; a right hand is the mirror image */
for (const k of ['hand', 'grip', 'flat', 'pinch', 'glove']) { const g = geo[k]; if (!g) continue; geo[k + 'L'] = g; const r = geo[k + 'R'] = g.clone(), p = r.attributes.position.array, n = r.attributes.normal.array, x = r.index.array; for (let i = 0; i < p.length; i += 3) { p[i] *= -1; n[i] *= -1; } for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } }
/* A soft, toy-like surface: light wraps round it and the edges catch a little sky.
   sway moves things in the wind, grain breaks up big flat areas, linear is for scenes drawn in linear colour */
function soft(o) {
  o = o || {}; const m = new V.MeshPhongMaterial({ vertexColors: true, shininess: o.shine === undefined ? 14 : o.shine, specular: new V.Color(o.gloss === undefined ? .07 : o.gloss, o.gloss === undefined ? .07 : o.gloss, o.gloss === undefined ? .08 : o.gloss), side: o.both ? V.DoubleSide : V.FrontSide, ...(o.leaf ? { map: Trees.leaves(), alphaTest: .5 } : {}) }), tint = m.tint = { value: new V.Color('#fff') };
  m.onBeforeCompile = s => {
    s.uniforms.uT = tint; s.uniforms.uTime = time; s.uniforms.uWind = wind; s.uniforms.uSnow = snow;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float tint;${o.leaf ? ' attribute float ph;' : ''}${o.weave ? ' varying vec3 vB;' : ''} uniform vec3 uT; uniform float uTime, uWind; varying vec3 vAt;`).replace('#include <color_vertex>', `vec3 dye = ${o.plain ? 'vec3(1.)' : `mix(vec3(1.),
#ifdef USE_INSTANCING_COLOR
 instanceColor.xyz
#else
 uT
#endif
 , tint)`}; vColor = color.xyz * dye;${o.weave ? ' vB = position;' : ''}${o.linear ? ' vColor = pow(vColor, vec3(2.2));' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 root = modelMatrix[3].xyz;
#ifdef USE_INSTANCING
 root = instanceMatrix[3].xyz;
#endif
${o.sway ? `vec3 dir = vec3(.88, 0., .47);
#ifdef USE_INSTANCING
 dir = normalize(vec3(dot(instanceMatrix[0].xyz, dir), 0., dot(instanceMatrix[2].xyz, dir)));
#endif
${o.leaf ? 'float ph1 = ph;' : ''} float gp = root.x * .37 + root.z * .23, gust = .5 + .5 * sin(gp - uTime * 1.15) * (.7 + .3 * sin(gp * .43 + uTime * .37)); gust = (.28 + 1.05 * gust * gust) * uWind; float own = fract(sin(dot(root.xz, vec2(12.9, 78.2))) * 437.5) * 6.28;
${o.sway === 'wing' ? `float w = abs(position.x), beat = sin(uTime * 7.5 + gp * 4.) * (.35 + .65 * smoothstep(-.2, .5, sin(uTime * .8 + gp * 2.))); transformed.y += beat * w * (.55 + w * 1.6); transformed.x -= sign(position.x) * beat * beat * w * .22;` : o.sway === 'grass' ? `float up = max(position.y, 0.), b = up * up * 5.5; float push = gust * .62 + (.16 + .3 * gust) * sin(uTime * 5.2 + own + position.x * 9.); transformed += dir * push * b * 1.35; transformed.y -= abs(push) * b * .55; vColor *= 1. + max(0., gust - .35) * .2 * min(1., up * 9.);`
    : `float up = max(position.y - .1, 0.), b = up * up; float lean = gust * .050 + (.010 + .024 * gust) * sin(uTime * 1.9 + own); transformed += dir * lean * b; transformed.y -= abs(lean) * b * .12; float rr = length(position.xz);
transformed.y += sin(uTime * 2.7 + own + position.x * 2.1 + position.z * 1.7) * rr * (.008 + .042 * gust); transformed += dir * sin(uTime * 3.3 + own + position.y * 1.8) * rr * .035 * gust;${o.leaf ? ` vec3 flu = vec3(sin(uTime * 7.3 + ph1 * 6.), sin(uTime * 8.9 + ph1 * 9. + 1.), sin(uTime * 6.1 + ph1 * 7. + 2.)); transformed += flu * (.0025 + .011 * gust);` : ''}`}` : ''}`).replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vec4 wq = vec4(transformed, 1.);
#ifdef USE_INSTANCING
 wq = instanceMatrix * wq;
#endif
vAt = (modelMatrix * wq).xyz;`);
    if (o.both) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vAt; uniform float uTime, uWind, uSnow;${o.weave ? ' varying vec3 vB;' : ''}${o.grain || o.wave ? `
float hh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hh(i), hh(i + vec3(1., 0., 0.)), f.x), mix(hh(i + vec3(0., 1., 0.)), hh(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(hh(i + vec3(0., 0., 1.)), hh(i + vec3(1., 0., 1.)), f.x), mix(hh(i + vec3(0., 1., 1.)), hh(i + vec3(1.)), f.x), f.y), f.z); }` : ''}`).replace('#include <lights_phong_pars_fragment>', V.ShaderChunk.lights_phong_pars_fragment.replace('float dotNL = saturate( dot( geometry.normal, directLight.direction ) );', 'float dotNL = smoothstep(-.25, 1., dot(geometry.normal, directLight.direction));')).replace('#include <color_fragment>', `#include <color_fragment>${o.weave ? `
vec3 tq = vB * 610.; float tw = length(fwidth(tq)), tk = 1. - smoothstep(1.1, 3.4, tw); diffuseColor.rgb *= 1. + tk * .11 * sin(tq.x + tq.z * .8) * sin(tq.y * 1.05) + .05 * (sin(vB.x * 61. + vB.y * 23.) * sin(vB.y * 47. - vB.z * 31.)); /* threads */` : ''}${o.grain ? `
vec3 gq = vAt * ${(o.freq || 14).toFixed(1)}; diffuseColor.rgb *= 1. + ${o.grain.toFixed(3)} * (vnoise(gq) * 1.5 + vnoise(gq * 2.7 + 7.) - 1.25);` : ''}${o.wave ? `
float wp = vAt.x * .37 + vAt.z * .23, wg = .5 + .5 * sin(wp - uTime * 1.15) * (.7 + .3 * sin(wp * .43 + uTime * .37)); diffuseColor.rgb *= 1. + ${o.wave.toFixed(3)} * uWind * (smoothstep(.55, 1., wg + .16 * (vnoise(vec3(vAt.x * 1.7 - uTime * 1.6, 0., vAt.z * 1.7 - uTime * .85)) - .5)) - .25) * smoothstep(.0, .12, vColor.g - vColor.r + .06);` : ''}`).replace('#include <dithering_fragment>', `${o.sway === 'tree' ? `if (uSnow > 0.) { vec3 wn = normalize((vec4(normal, 0.) * viewMatrix).xyz); float sn = smoothstep(${o.leaf ? '.38, .70, wn.y * .60 + (texture2D(map, vUv).g - .72) * 1.7' : '.35, .75, wn.y'}) * uSnow; float lum = dot(gl_FragColor.rgb, vec3(.3, .6, .1)) / max(.05, dot(diffuseColor.rgb, vec3(.3, .6, .1))); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.93, .97, 1.) * min(1.05, lum * .97 + .05), sn); }` : ''}${o.leaf ? `
#if NUM_DIR_LIGHTS > 0
 float thr = pow(saturate(dot(-normalize(vViewPosition), directionalLights[0].direction) * .5 + .5), 2.5) * (1. - uSnow * .8); gl_FragColor.rgb += diffuseColor.rgb * directionalLights[0].color * vec3(.42, .46, .16) * thr;
#endif` : ''}${o.rim === 0 ? '' : `float rim = pow(1. - saturate(dot(normalize(vViewPosition), normal)), 3.); gl_FragColor.rgb += gl_FragColor.rgb * rim * ${(o.rim || .5).toFixed(2)};`}
#include <dithering_fragment>`);
  }; if (o.weave) m.extensions = { derivatives: true }; m.customProgramCacheKey = () => 'clay' + JSON.stringify(o); return m;
}
/* Cloth. Tied edges stay put, the rest swells and ripples in the wind; flags lift, stream out and flutter, and hang limp when it is calm */
function cloth() {
  const m = new V.MeshPhongMaterial({ vertexColors: true, side: V.DoubleSide, shininess: 6, specular: new V.Color(.03, .03, .03) }); m.onBeforeCompile = s => { s.uniforms.uTime = time; s.uniforms.uWind = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float flex; attribute vec4 pin; uniform float uTime, uWind; varying float vThin;
vec3 cPos, cNor; void drape(){ vec3 r = modelMatrix[3].xyz; float sc = length(modelMatrix[0].xyz), gp = (r.x + position.x) * .37 + (r.z + position.z) * .23, g = .5 + .5 * sin(gp - uTime * 1.15) * (.7 + .3 * sin(gp * .43 + uTime * .37)); g = (.28 + 1.05 * g * g) * uWind; float own = fract(sin(dot(r.xz + pin.xz, vec2(12.9, 78.2))) * 437.5) * 6.28, T = uTime; vec3 wd = normalize((vec4(.88, 0., .47, 0.) * modelMatrix).xyz);
 if (flex > 1.99) { float u = pin.w, v = flex - 2., lift = smoothstep(.1, 1.0, g), k = 10.5 / max(.2, sc); vec3 side = vec3(-wd.z, 0., wd.x), d = normalize(wd * (.22 + lift) - vec3(0., 1.05 - lift, 0.)); float ph = u * k - T * (5.5 + 2.5 * uWind) + v * 2.5 + own, A = u * (.12 + .12 * lift); cPos = pin.xyz + d * u - vec3(0., v, 0.) + side * A * sin(ph) + vec3(0., 1., 0.) * u * .06 * sin(ph * .7 + 1.); float sl = A * k * cos(ph) * .8; cNor = normalize(side - d * sl); }
 else { vec3 k1 = vec3(5.3, 3.1, 4.1), k2 = vec3(-4.3, 7.7, 6.1), k3 = vec3(10.9, -6.1, 9.3); float a = dot(position, k1) - T * 4.4 + own, b = dot(position, k2) - T * 6.1 + own * 2., c = dot(position, k3) - T * 9.7; float F = flex * g; cPos = position + normal * F * (.030 * sin(a) + .021 * sin(b) + .009 * sin(c)) + wd * F * .035; vec3 gr = F * (.030 * k1 * cos(a) + .021 * k2 * cos(b) + .009 * k3 * cos(c)); cNor = normalize(normal - (gr - normal * dot(gr, normal))); } }`).replace('#include <beginnormal_vertex>', 'drape(); vec3 objectNormal = cNor;').replace('#include <begin_vertex>', 'vec3 transformed = cPos; vThin = .5;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vThin;').replace('#include <lights_phong_pars_fragment>', V.ShaderChunk.lights_phong_pars_fragment.replace('float dotNL = saturate( dot( geometry.normal, directLight.direction ) );', 'float dotNL = max(saturate(dot(geometry.normal, directLight.direction)), .5 * saturate(dot(-geometry.normal, directLight.direction)));')); };
  m.customProgramCacheKey = () => 'cloth'; m.depth = new V.MeshDepthMaterial({ depthPacking: V.RGBADepthPacking, side: V.DoubleSide }); m.depth.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <clipping_planes_vertex>', 'gl_Position.z += .0045 * gl_Position.w;\n#include <clipping_planes_vertex>'); }; return m;
}
/* one model, in one colour */
const mesh = (name, colour, o) => { const m = new V.Mesh(geo[name], soft(o)); if (colour) m.material.tint.value.set(colour); return m; };

/* ---------- Fire ---------- drawn, not modelled: tongues of flame that always face you */
const flameMat = (seed, dim) => new V.ShaderMaterial({ transparent: true, depthWrite: false, side: V.DoubleSide, uniforms: { t: time, seed: { value: seed }, dim: { value: dim } },
  vertexShader: `varying vec2 u; void main(){ u = position.xy; vec4 c = modelViewMatrix * vec4(0., 0., position.z, 1.); float s = length(modelMatrix[0].xyz), k = length(modelMatrix[1].xyz); vec3 up = normalize(mix((viewMatrix * vec4(0., 1., 0., 0.)).xyz, vec3(0., 1., 0.), .5)); c.xyz += vec3(1., 0., 0.) * position.x * .5 * s + up * position.y * k; gl_Position = projectionMatrix * c; }`,
  fragmentShader: `precision highp float; varying vec2 u; uniform float t, seed, dim;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
  float f3(vec2 p){ return n(p) * .55 + n(p * 2.1 + 3.) * .3 + n(p * 4.3 + 7.) * .15; }
  void main(){ float y = u.y, x = u.x, q = t * 1.55 + seed * 9.; x += (f3(vec2(x * 1.3 + seed * 5., y * 1.6 - q)) - .5) * 1.15 * y; x += sin(q * 1.7 + y * 4. + seed) * .07 * y;
    float w = .8 * pow(max(y, 0.) + .035, .42) * pow(max(1. - y, 0.), .78) * 1.42; float v = 1. - abs(x) / max(w, .001); v -= (f3(vec2(u.x * 3.1 + seed * 3., y * 2.7 - q * 1.35)) - .28) * (.35 + y * 1.9);
    if (v < .0) discard; float a = smoothstep(.0, .09, v); vec3 c = mix(vec3(.86, .20, .05), vec3(1., .46, .07), smoothstep(.05, .2, v)); c = mix(c, vec3(1., .71, .16), smoothstep(.2, .34, v)); c = mix(c, vec3(1., .90, .45), smoothstep(.36, .5, v)); c = mix(c, vec3(1., .98, .82), smoothstep(.56, .74, v - y * .12)); gl_FragColor = vec4(c * dim, a * .97 * smoothstep(-.01, .05, y)); }` });
const haloMat = () => new V.ShaderMaterial({ transparent: true, depthWrite: false, blending: V.AdditiveBlending, uniforms: { t: time }, vertexShader: 'varying vec2 u; void main(){ u = position.xy; vec4 c = modelViewMatrix * vec4(0., .35, 0., 1.); float s = length(modelMatrix[0].xyz); c.xy += position.xy * s; gl_Position = projectionMatrix * c; }', fragmentShader: 'precision highp float; varying vec2 u; uniform float t; void main(){ float d = length(u); float a = pow(max(0., 1. - d), 2.4) * (.30 + .03 * sin(t * 7.)); gl_FragColor = vec4(vec3(1., .52, .18) * a, a); }' });
let FM; function flame(big) { FM = FM || { g: new V.PlaneGeometry(2, 1, 1, 1).translate(0, .5, 0), h: new V.PlaneGeometry(2.6, 2.6), a: flameMat(.13, 1), b: flameMat(.71, 1), c: haloMat() }; const g = new V.Group(), add = (q, m, w, h, z, r) => { const e = new V.Mesh(q, m); e.scale.set(w * big, h * big, 1); e.position.z = z; e.renderOrder = r; e.frustumCulled = false; g.add(e); }; add(FM.h, FM.c, 1, 1, 0, 3); add(FM.g, FM.a, 1.05, 1.42, 0, 4); add(FM.g, FM.b, .7, .92, .1 * big, 5); return g; }
window.Clay = { unpack, snow, cloth, geo, soft, mesh, flame, time, wind };
})();
