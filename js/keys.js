/* Deedholm keys: the whole game without a mouse or a finger, and for people who listen to the screen instead of looking at it.
   - A window keeps the Tab key inside and gives the focus back to where it was. 1 to 5 open the five pages, and ? lists the keys.
   - The village is a drawing, and a screen reader cannot read a drawing. So every building is also a real button inside the canvas. Together they are one stop
     for the Tab key: the arrow keys go from building to building, and Enter opens one. A gold frame and a name show which one.
   - Putting up a building and laying roads: the arrow keys move the spot, square by square.
   Nothing here decides anything: every key ends in the same call as a tap. Every sentence is in TEXT, so that it can be translated in one place. */
(function () {
'use strict';
const U = window.UI, { $, A, esc, modal } = U, V = window.THREE, TILE = 2, wx = t => (t - 7.5) * TILE, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TEXT = {
  group: 'The buildings of your village. The arrow keys go from one to the next.', level: 'level {n}', up: 'work going on', hurt: 'damaged', cut: 'no road yet',
  placeHint: 'Arrow keys move it. Enter puts it here, Escape cancels.', roadHint: 'Arrow keys move the gold square. Enter lays a road there or takes it up. Escape when you are done.',
  square: 'Road square', sqRoad: 'A road lies here.', sqFree: 'Free ground, {n} timber.', tip: 'Press ? to see what the keys do.',
  keysT: 'Keys', ok: 'Good to know',
  keys: [['1 to 5', 'Today, Build, Start, Research and Journal'], ['Tab', 'The next button. The village is one of the stops'], ['Arrow keys', 'From building to building. They also move what you are putting down'], ['Enter', 'Open, press, or put down'], ['+ and -', 'Closer and further away'], ['Escape', 'Close'], ['?', 'This list']]
};
const tx = (k, o) => TEXT[k].replace(/\{(\w+)\}/g, (_, n) => o[n]);

/* ---------- Windows and pages ---------- */
const m = $('#modal'), sh = $('#sheet'); let back = null, backS = null, keys = false;
const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable, shooting = () => !!(window.Plan && Plan.shooting);
const playing = () => U.S.flags.started && !Story.active && !$('#boot');
function setKeys(v, tab) { if (keys !== v) { keys = v; document.body.classList.toggle('kb', v); } if (v && tab && playing() && !Store.keep('keysTold')) { Store.keep('keysTold', 1); U.toast(TEXT.tip); } }
addEventListener('keydown', e => { if (e.key === 'Tab' || !typing(e) && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(Shift|Control|Alt|Meta|Dead|Unidentified)$/.test(e.key)) setKeys(true, e.key === 'Tab'); }, true); addEventListener('pointerdown', () => setKeys(false), true);
const can = r => [...r.querySelectorAll('button,a[href],input,select,textarea,[tabindex="0"]')].filter(e => !e.disabled && e.offsetParent !== null);
addEventListener('focusin', e => { if (!m.contains(e.target)) back = e.target; if (!sh.contains(e.target) && !m.contains(e.target)) backS = e.target; });
new MutationObserver(() => { if (m.hidden && back && back.isConnected && keys && (document.activeElement === document.body || !document.activeElement)) back.focus({ preventScroll: true }); }).observe(m, { attributes: true, attributeFilter: ['hidden'] });
sh.setAttribute('role', 'region'); sh.setAttribute('aria-labelledby', 'sheetTitle'); $('#sheetTitle').tabIndex = -1; $('#sheetTitle').style.outline = 'none';
new MutationObserver(() => { if (!keys) return; if (!sh.hidden) $('#sheetTitle').focus({ preventScroll: true }); else if (backS && backS.isConnected && m.hidden) backS.focus({ preventScroll: true }); }).observe(sh, { attributes: true, attributeFilter: ['hidden'] });
A.keysHelp = () => modal(`<h2 style="font-size:36px">${TEXT.keysT}</h2><dl class="keys">${TEXT.keys.map(([k, t]) => `<dt>${esc(k)}</dt><dd>${esc(t)}</dd>`).join('')}</dl><button class="btn main full" data-act="shut">${TEXT.ok}</button>`);
document.addEventListener('keydown', e => {
  if (e.key === 'Tab' && !m.hidden) { const l = can(m); if (!l.length) return; const i = l.indexOf(document.activeElement); if (i < 0 || (e.shiftKey ? i === 0 : i === l.length - 1)) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } return; }
  if (e.ctrlKey || e.metaKey || e.altKey || typing(e) || !m.hidden || !playing() || U.visiting || shooting() || Play.open()) return;
  if (e.key === '?') { e.preventDefault(); A.keysHelp(); } else if (/^[1-5]$/.test(e.key) && !U.placing) { e.preventDefault(); U.open(['today', 'build', 'start', 'research', 'journal'][e.key - 1]); }
});

/* ---------- The village: a button for every building ---------- */
const cv = $('#world'), box = document.createElement('div'), bl = document.createElement('div'), sqB = document.createElement('button'), live = document.createElement('div'), tag = document.createElement('div');
bl.setAttribute('role', 'group'); bl.setAttribute('aria-label', TEXT.group); sqB.type = 'button'; sqB.hidden = true; box.append(sqB, bl); cv.append(box);
live.className = 'sr'; live.setAttribute('role', 'status'); document.body.append(live); tag.id = 'kbTag'; tag.hidden = true; tag.setAttribute('aria-hidden', 'true'); $('#stage').append(tag);
let sayT = 0; const say = t => { clearTimeout(sayT); live.textContent = ''; sayT = setTimeout(() => { live.textContent = t; }, 70); };
const W = () => World._, S = () => U.S, there = () => U.has3D && playing() && !World.stage && !Scenes.active() && !U.visiting && !shooting();
let cur = -1, stale = true, mark = null, on = null /* what the gold frame is around: {x, z, s: squares across, top, name} */;
const label = b => { const d = G.B[b.t]; if (!d) return (G.DECO[b.t] || {}).name || ''; const l = [d.name]; if (b.l) l.push(tx('level', { n: b.l })); if (b.up) l.push(TEXT.up); if (b.hurt) l.push(TEXT.hurt); else if (!G.joined(S(), b)) l.push(TEXT.cut); return l.join(', '); };
/* the buttons follow the village. One that stays is kept, so that the focus stays on it */
function fill() {
  stale = false; const have = new Map([...bl.children].map(e => [+e.dataset.id, e])), l = [...W().items.values()].map(it => U.find(it.b.i) || it.b).sort((a, b) => Math.hypot(a.x - 7.5, a.y - 7.5) - Math.hypot(b.x - 7.5, b.y - 7.5) || a.i - b.i);
  if (!l.some(b => b.i === cur)) cur = l.length ? l[0].i : -1; let prev = null;
  for (const b of l) { let e = have.get(b.i); if (e) have.delete(b.i); else { e = document.createElement('button'); e.type = 'button'; e.dataset.id = b.i; } const t = label(b); if (e.textContent !== t) e.textContent = t; e.tabIndex = b.i === cur ? 0 : -1; if (e.parentNode !== bl || e.previousElementSibling !== prev) { if (prev) prev.after(e); else bl.prepend(e); } prev = e; }
  for (const e of have.values()) e.remove();
}
{ const sync0 = World.sync; World.sync = function () { stale = true; return sync0.apply(this, arguments); }; }
setInterval(() => { if (!U.has3D) return; const ok = there(); if (box.hidden === ok) { box.hidden = box.inert = !ok; if (!ok) frame(null); } if (ok && stale) fill(); }, 400);

/* the gold frame on the ground, the gem above the roof and the name beside it */
function frame(o) {
  on = o; if (!U.has3D) return; tag.hidden = !o || !o.name; if (!mark) { if (!o) return; const g = new V.Group(), c = '#f3b32e', ring = new V.Mesh(new V.RingGeometry(1.3, 1.45, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new V.MeshBasicMaterial({ color: c, transparent: true, opacity: .95, depthWrite: false })), gem = new V.Mesh(new V.OctahedronGeometry(.17), new V.MeshBasicMaterial({ color: c })); ring.position.y = .11; ring.renderOrder = 5; g.add(ring, gem); W().scene.add(g); mark = { g, ring, gem }; }
  mark.g.visible = !!o; if (!o) return; mark.g.position.set(o.x, 0, o.z); mark.ring.scale.setScalar(o.s); mark.gem.visible = o.top > 0; mark.gem.position.y = o.top + .5; tag.textContent = o.name || ''; if (!turning) { turning = true; requestAnimationFrame(turn); }
}
let turning = false; const v3 = new V.Vector3();
function turn(t) {
  if (!on || !mark) { turning = false; return; } if (!W().calm.matches) { mark.gem.position.y = on.top + .5 + Math.sin(t / 260) * .07; mark.gem.rotation.y = t / 500; mark.ring.material.opacity = .78 + Math.sin(t / 260) * .2; }
  if (on.name) { const r = cv.getBoundingClientRect(); v3.set(on.x, on.top + 1, on.z).project(W().cam); tag.style.transform = `translate(${Math.round((v3.x + 1) / 2 * r.width)}px,${Math.round((1 - v3.y) / 2 * r.height)}px) translate(-50%,-100%)`; }
  requestAnimationFrame(turn);
}
function pick(id, look) {
  cur = id; for (const e of bl.children) e.tabIndex = +e.dataset.id === id ? 0 : -1; const p = World.itemPos(id), it = W().items.get(id); if (!p || !it) return frame(null);
  const b = U.find(id) || it.b, top = new V.Box3().setFromObject(it.g).max.y; frame({ x: p.x, z: p.z, s: G.B[b.t] ? G.B[b.t].size : 1, top: isFinite(top) && top > 0 ? Math.min(top, 6) : 1.5, name: label(b) }); if (look) World.look(p.x / TILE + 7.5, p.z / TILE + 7.5);
}
const go = id => { if (stale) fill(); const e = bl.querySelector(`[data-id="${id}"]`); if (e) e.focus({ preventScroll: true }); };
/* the nearest building in the direction of the arrow, as the player sees it on the screen */
function toward(key) {
  const c = W().cam, asp = cv.clientWidth / Math.max(1, cv.clientHeight), at = id => { const p = World.itemPos(id); if (!p) return null; v3.set(p.x, 0, p.z).project(c); return [v3.x * asp, v3.y]; }, me = at(cur); if (!me) return null;
  const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[key]; let best = null, bs = 1e9, wide = null, ws = 1e9;
  for (const it of W().items.values()) { if (it.b.i === cur) continue; const q = at(it.b.i); if (!q) continue; const dx = q[0] - me[0], dy = q[1] - me[1], along = dx * d[0] + dy * d[1], off = Math.abs(dx * d[1] - dy * d[0]); if (along < 1e-4) continue; const s = along + off * 1.8; if (off <= along * 2.2) { if (s < bs) { bs = s; best = it.b.i; } } else if (s < ws) { ws = s; wide = it.b.i; } }
  return best !== null ? best : wide;
}
bl.addEventListener('focusin', e => { if (e.target.dataset.id === undefined) return; if (stale) fill(); pick(+e.target.dataset.id, true); });
box.addEventListener('focusout', () => setTimeout(() => { if (!box.contains(document.activeElement) && !Roads.on) frame(null); }, 0));
bl.addEventListener('click', e => { if (e.target.dataset.id !== undefined && there()) World.onTap({ kind: 'item', id: +e.target.dataset.id }); });
bl.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^Arrow/.test(e.key)) { e.preventDefault(); const n = toward(e.key); if (n !== null) go(n); } else if (e.key === 'Home') { e.preventDefault(); go(S().b[0].i); } });

/* ---------- Putting a building down, and laying roads ---------- */
/* which way on the island an arrow points, with the island turned as it is */
const step = key => { const a = W().view.yaw || 0, f = [-Math.sin(a), -Math.cos(a)], r = [Math.cos(a), -Math.sin(a)], v = key === 'ArrowUp' ? f : key === 'ArrowDown' ? [-f[0], -f[1]] : key === 'ArrowRight' ? r : [-r[0], -r[1]]; return Math.abs(v[0]) >= Math.abs(v[1]) ? [Math.sign(v[0]), 0] : [0, Math.sign(v[1])]; };
const barText = () => { const p = $('#placeBar p'); return p ? p.textContent : ''; }, toOk = () => { const b = $('#placeBar [data-act=placeOk]'); if (b) b.focus({ preventScroll: true }); };
/* while something is being put down or a road is laid, a tap means a square and not a building, so the buttons of the buildings step aside */
let spot = null; const mode = () => { bl.hidden = !!spot || Roads.on; sqB.hidden = !Roads.on; };
let old = new Set();
{ const place0 = World.place; World.place = function (p) { const was = spot; spot = p || null; mode(); if (p && !was) old = new Set(W().items.keys()); const r = place0.apply(this, arguments); if (p && !was) setTimeout(() => { if (spot && keys) { toOk(); say(barText()); } }, 0); else if (!p && was && keys) setTimeout(() => placed(was), 80); return r; }; }
/* the button that had the focus is gone with the bar, so the focus goes to what was just put down */
function placed(was) { const a = document.activeElement; if (spot || Roads.on || !keys || !there() || a && a !== document.body) return; fill(); const id = was.move || [...W().items.keys()].find(i => !old.has(i)); go(id !== undefined && W().items.has(id) ? id : cur); }
let sq = { x: 8, y: 8 };
const sqText = () => { const s = S(); return G.roadOn(s, sq.x, sq.y) ? TEXT.sqRoad : G.canRoad(s, sq.x, sq.y) || tx('sqFree', { n: G.roadPrice(sq.x, sq.y) }); };
function toSq(x, y, quiet) { sq = { x: clamp(x, G.LO, G.HI - 1), y: clamp(y, G.LO, G.HI - 1) }; frame({ x: wx(sq.x), z: wx(sq.y), s: 1, top: 0 }); World.look(sq.x, sq.y); const t = sqText(); sqB.setAttribute('aria-label', `${TEXT.square}. ${t}`); if (!quiet) say(t); }
/* the square starts where the shortest way to the building begins */
function roadMode(id) { if (!Roads.on) return; const s = S(), b = id ? U.find(+id) : null, l = b && !G.joined(s, b) ? [b] : G.cutOff(s), h = l.length ? G.wayTo(s, l) : null, v = W().view, c = h && h.length ? h[0] : [Math.round(v.tx / TILE + 7.5), Math.round(v.tz / TILE + 7.5)]; mode(); sq = { x: c[0], y: c[1] }; if (b) cur = b.i; if (keys) { toSq(sq.x, sq.y, true); sqB.focus({ preventScroll: true }); } }
{ const open0 = Roads.open, close0 = Roads.close; Roads.open = function (id) { const r = open0.apply(this, arguments); if (Roads.on) setTimeout(() => roadMode(id), 0); return r; };
  Roads.close = function () { const was = Roads.on, had = document.activeElement === sqB; close0.apply(this, arguments); if (!was) return; mode(); frame(null); if (had && keys) go(cur); }; }
sqB.addEventListener('click', () => { if (!Roads.on) return; Roads.tap(sq.x, sq.y); if (Roads.on) toSq(sq.x, sq.y); });
/* the bar with its buttons is far away in the page, so Tab goes straight from the square to the bar and back */
sqB.addEventListener('keydown', e => { const b = $('#placeBar button'); if (e.key === 'Tab' && !e.shiftKey && b) { e.preventDefault(); b.focus({ preventScroll: true }); } });
$('#placeBar').addEventListener('keydown', e => { if (e.key === 'Tab' && e.shiftKey && Roads.on && e.target === $('#placeBar button')) { e.preventDefault(); sqB.focus({ preventScroll: true }); } });
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || typing(e) || !m.hidden || !there()) return; const k = e.key;
  if (k === '+' || k === '=' || k === '-') { e.preventDefault(); const v = W().view; v.tspan = clamp(v.tspan * (k === '-' ? 1.25 : .8), 2.6, 58); return; } if (!/^Arrow/.test(k)) return;
  if (Roads.on) { e.preventDefault(); const [dx, dy] = step(k); toSq(sq.x + dx, sq.y + dy); }
  else if (spot) { e.preventDefault(); const [dx, dy] = step(k), a = document.activeElement, mine = !a || a === document.body || $('#placeBar').contains(a); World.onTap({ kind: 'place', x: clamp(spot.x + dx, G.LO, G.HI - 1), y: clamp(spot.y + dy, G.LO, G.HI - 1) }); if (mine) toOk(); say(barText()); }
});
/* the bar at the bottom says which keys do what, for as long as keys are being used */
new MutationObserver(() => { const bar = $('#placeBar'), d = bar.querySelector('div'); if (!keys || bar.hidden || !d || bar.querySelector('.kbhint')) return; if (Roads.on && document.activeElement === document.body) sqB.focus({ preventScroll: true }); /* the bar was drawn again, and the button that was pressed went with it */ const p = document.createElement('p'); p.className = 'small mute kbhint'; p.textContent = Roads.on ? TEXT.roadHint : TEXT.placeHint; d.append(p); }).observe($('#placeBar'), { childList: true });
})();
