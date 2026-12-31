/* How much moves on the screen. Some phones and computers ask every app for less movement: a battery saver may do it, or a Windows setting called Animation effects.
     full   everything moves
     less   the village stays alive (people walk, trees sway, water runs), but the camera does not swing or shake, and nothing flies across the screen
     still  nothing moves, only for people who choose it
   Without a choice, a device that asks for less gets "less" and any other gets "full". The choice belongs to the device, not to the village. */
(function () {
'use strict';
const ask = matchMedia('(prefers-reduced-motion: reduce)'), KEY = (window.DEEDHOLM_KEY || 'deedholm.v1') + '.move', M = { pick: 'auto', asked: () => ask.matches };
try { const v = JSON.parse(localStorage.getItem(KEY)); if (['full', 'less', 'still'].includes(v)) M.pick = v; } catch (e) { }
Object.defineProperty(M, 'mode', { get: () => M.pick !== 'auto' ? M.pick : ask.matches ? 'less' : 'full' });
/* these two look like media queries, so the rest of the game can simply ask .matches */
M.still = { get matches() { return M.mode === 'still'; } }; M.calm = { get matches() { return M.mode !== 'full'; } };
const paint = () => { document.documentElement.dataset.move = M.mode; };
M.set = v => { M.pick = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { } paint(); };
if (ask.addEventListener) ask.addEventListener('change', paint); paint(); window.Move = M;
})();
