/* Deedholm care: what the game does when something outside it goes wrong. On a good day nothing in this file is ever seen.
   - The picture. A phone may take the 3D picture away from a page that waited in the background. three.js asks for it back, and a moment later the village
     is drawn again. If it has not come back after a few seconds of looking at it, the player is told, with a button that loads the game again.
     Loading again costs nothing: the village and a running clock are saved all the time. A player who says "Not now" is told again the next time
     they come back to the page, if the picture is still missing.
   - A mistake that repeats. One error is nobody's business. The same error again and again means something is stuck, and the same button is offered, once.
   - A new version. play.js tells a player who is looking. Here it is simply taken at the first moment when nobody is looking and nothing is going on.
   - Room. The browser is asked not to clear the village away when the device runs short of space.
   Nothing here decides anything about the village. Every sentence is in TEXT, so that it can be translated in one place. */
(function () {
'use strict';
const U = window.UI, { $ } = U;
const TEXT = { lost: 'The picture of your village has gone missing. The village itself is safe.', stuck: 'Something has gone wrong. Your village is safe.', again: 'Load again', later: 'Not now' };
const load = () => location.reload();
/* a notice that stays until it is dealt with. It looks like the other notes at the top, but no clock takes it away. The player can always put it away:
   on a small phone it lies over the top of an open page, and no question in this game is without a way to say no */
let note = null, about = ''; const tell = (k, t) => { if (note && note.isConnected) return; about = k; const n = note = document.createElement('div'); n.className = 'stay'; n.setAttribute('role', 'alert'); n.innerHTML = `<span>${U.esc(t)}</span><button>${U.esc(TEXT.again)}</button><button>${U.esc(TEXT.later)}</button>`; const b = n.querySelectorAll('button'); b[0].onclick = load; b[1].onclick = () => { n.remove(); if (note === n) note = null; }; $('#toasts').append(n); },
  untell = k => { if (note && about === k) { note.remove(); note = null; } };

/* ---------- The picture ---------- */
const cv = $('#world'), WAIT = 4000; let gone = false, timer = 0;
const watch = () => { clearTimeout(timer); if (gone && !document.hidden) timer = setTimeout(() => { if (gone && !document.hidden) tell('lost', TEXT.lost); }, WAIT); };
if (cv) { cv.addEventListener('webglcontextlost', () => { gone = true; watch(); }); cv.addEventListener('webglcontextrestored', () => { gone = false; clearTimeout(timer); untell('lost'); }); document.addEventListener('visibilitychange', watch); }

/* ---------- A mistake that repeats ---------- only mistakes in the game's own files count, and only when the same one comes back MANY times within SPAN */
const MANY = 12, SPAN = 30000, seen = new Map(); let told = false;
addEventListener('error', e => {
  if (told || !e.message || !e.filename || e.filename.indexOf(location.origin) || /ResizeObserver/.test(e.message)) return; const k = e.message + '|' + e.filename + ':' + e.lineno, t = Date.now(); let o = seen.get(k);
  if (!o || t - o.t > SPAN) { if (seen.size > 30) seen.clear(); seen.set(k, o = { n: 0, t }); } if (++o.n >= MANY) { told = true; tell('stuck', TEXT.stuck); }
});

/* ---------- A new version, taken quietly ---------- only over the plain village: never over a running clock, an open page, a window, a story, a lesson, a raid or a visit */
if (navigator.serviceWorker) {
  const had = !!navigator.serviceWorker.controller; let due = false;
  const quiet = () => document.hidden && U.S && !U.S.ses && !U.V.v && $('#modal').hidden && !(window.Story && (Story.active || Story.teaching())) && !U.placing && !U.visiting && !U.busy() && !/\b(raiding|photo|cine)\b/.test(document.body.className), take = () => { if (due && quiet()) load(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { due = true; take(); } }); document.addEventListener('visibilitychange', take);
}

/* ---------- Room ---------- Firefox would ask the player with a window of its own, which is too much for a game that has only just begun, so it is left alone there */
setTimeout(() => { try { const st = navigator.storage; if (st && st.persist && st.persisted && U.S && U.S.flags.started && !/firefox/i.test(navigator.userAgent)) st.persisted().then(p => p || st.persist()).catch(() => { }); } catch (e) { } }, 9000);

window.Care = { TEXT, get lost() { return gone; } };
})();
