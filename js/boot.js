/* Everything is loaded: start the game. If the saved village is so broken that it will not start, nobody is left with a blank page: earlier versions are offered, and the broken one can be downloaded first. */
(function () {
'use strict';
const KEY = window.DEEDHOLM_KEY || 'deedholm.v1'; let shown = false;
function rescue(e) {
  console.error(e); if (shown) return; shown = true; try { Store.stop(); } catch (x) { } /* the broken village must not be written again */ const box = document.createElement('div'), add = (t, text, f) => { const q = document.createElement(t); q.textContent = text; if (f) { q.className = 'btn main'; q.style.cssText = 'display:block;width:100%;max-width:460px;margin-top:10px;padding:13px 16px;border:0;border-radius:12px;background:#e9b84c;color:#1d2a24;font:600 17px/1.3 Figtree,system-ui,sans-serif'; q.onclick = f; } box.append(q); return q; };
  box.style.cssText = 'position:fixed;inset:0;z-index:999;overflow:auto;padding:36px 22px;background:#14303a;color:#ecf4f2;font:500 17px/1.5 Figtree,system-ui,sans-serif'; add('h1', Tx('Your village will not open')).style.cssText = 'font:700 40px/1.1 Grenze,serif;margin:0 0 10px'; add('p', Tx('Something in the saved copy on this device is broken. Nothing has been deleted. If you have an account, your village is kept there as well: start again here, then sign in.'));
  let l = []; try { l = Store.copies().slice().reverse(); } catch (x) { } for (const c of l) add('button', Tx`Go back to ${new Date(c.t).toLocaleString()} (${+c.b || 0} buildings)`, async () => { const v = await Store.reopen(c.t); if (!v) return; localStorage.setItem(KEY, JSON.stringify(v)); location.reload(); });
  add('button', Tx('Download the broken copy'), () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([localStorage.getItem(KEY) || ''], { type: 'application/json' })); a.download = 'deedholm-broken.json'; a.click(); }); add('button', Tx('Try again'), () => location.reload()); let sure = false; const z = add('button', Tx('Start a new village'), () => { if (!sure) { sure = true; z.textContent = Tx('Really start again? This removes the broken village from this device'); return; } localStorage.removeItem(KEY); location.reload(); }); document.body.append(box);
}
/* the very first start asks which language, and nothing else happens until there is an answer */
Lang.ask().then(() => { try { const p = UI.boot(); if (p && p.catch) p.catch(rescue); } catch (e) { rescue(e); } });
})();
