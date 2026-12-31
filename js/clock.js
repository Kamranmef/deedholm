/* The game's own time. The clock of a phone or a computer can be set to anything, so it is never believed: time comes from the web server that sends the game, and between two
   checks from a counter in the browser that no setting can move. Without a connection the village waits at the last time that was checked, plus the time the game has been open.
   When the connection is back, whatever is missing is added. */
(function () {
'use strict';
const KEY = (window.DEEDHOLM_KEY || 'deedholm.v1') + '.clock', K = { mode: 'wait', onMove: () => { } }, perf = () => performance.now(), strict = !window.claude && !window.DEEDHOLM_KEY && /^http/.test(location.protocol);
let base, p0 = perf(), d0 = Date.now(), last = -1e9, busy = null; try { const t = JSON.parse(localStorage.getItem(KEY)); if (t > 1.6e12) base = t; } catch (e) { } const had = base !== undefined; if (!had) base = Date.now();
/* the private copies have nobody to check with if this fails, and nobody to compete with either */
if (!strict) { K.mode = 'device'; base = Date.now(); }
K.now = () => base + perf() - p0; const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(Math.round(K.now()))); } catch (e) { } };
const set = (t, mode) => { const by = t - K.now(), was = K.mode; base = t; p0 = perf(); d0 = Date.now(); K.mode = mode; keep(); if (Math.abs(by) > 1500 || was === 'offline') K.onMove(by, was); };
K.check = () => busy || (busy = (async () => {
  const a = perf(); try { const c = new AbortController(), stop = setTimeout(() => c.abort(), 6000), r = await fetch('manifest.webmanifest?t=' + Math.random().toString(36).slice(2), { method: 'HEAD', cache: 'no-store', signal: c.signal }); clearTimeout(stop); const d = Date.parse(r.headers.get('date')); last = perf();
    if (d) set(d + 500 + (perf() - a) / 2, 'server'); else set(Date.now(), 'device'); return true; }
  catch (e) { last = perf(); if (!strict) { set(Date.now(), 'device'); return true; } if (K.mode !== 'server') K.mode = 'offline'; return false; }
})().finally(() => { busy = null; }));
K.ready = K.check();
/* the device clock was moved, or the device has slept: ask again instead of guessing */
K.watch = () => { const drift = Date.now() - d0 - (perf() - p0); if (Math.abs(drift) > 2000) { d0 = Date.now() - (perf() - p0); return K.check(); } if (perf() - last > (K.mode === 'server' ? 6e5 : 2e4)) K.check(); keep(); };
setInterval(K.watch, 5000); addEventListener('online', () => K.check()); addEventListener('pagehide', keep); document.addEventListener('visibilitychange', () => { document.hidden ? keep() : K.watch(); });
window.Clock = K;
})();
