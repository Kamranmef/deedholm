/* Deedholm fit: nothing on a panel may stick out of its box, whatever the screen, the language or the length of a number.
   The style sheet does most of it. This file watches what is on the page and puts right what is left, one step at a time:
   let the words wrap, let the row wrap, make the words a little smaller, and only then break a word. */
(function () {
'use strict';
const ROOTS = '#ses,#sheet,#modal,#hud,#nav,#side,#timer,#coach,#toast,#body', SEL = 'button,label,.btn,.chip,.earn,.rate,.say,.pop,h1,h2,h3,b,span,p,td,th,summary,.li,.row,.seg', SKIP = 'svg,canvas,input[type=range]', done = new WeakMap(); let due = 0;
const px = (e, k) => parseFloat(getComputedStyle(e)[k]) || 0;
/* does something inside e reach past its own edge? A box that cuts its text off on purpose (with dots) is left alone */
function spills(e) { if (e.scrollWidth <= e.clientWidth + 1 || !e.clientWidth) return false; const c = getComputedStyle(e); return c.textOverflow !== 'ellipsis' && c.display !== 'inline' && c.overflowX !== 'auto' && c.overflowX !== 'scroll'; }
function mend(e) {
  if (e.closest(SKIP)) return; const w = e.clientWidth, was = done.get(e); if (was && was[0] === w && was[1] === e.textContent) return; if (was) { e.classList.remove('fit-wrap', 'fit-row'); e.style.fontSize = ''; } done.delete(e); if (!spills(e)) return;
  const c = getComputedStyle(e); if (c.whiteSpace === 'nowrap' && e.children.length < 4) e.classList.add('fit-wrap'); if (spills(e) && c.display.includes('flex')) e.classList.add('fit-row'); if (spills(e)) { const f = px(e, 'fontSize'); for (let k = .94; k > .7 && spills(e); k -= .06) e.style.fontSize = (f * k).toFixed(1) + 'px'; } if (spills(e)) e.classList.add('fit-wrap'); done.set(e, [w, e.textContent]);
}
/* a number that is longer than its field gets smaller type */
function number(i) { if (!i.clientWidth) return; i.style.fontSize = ''; const f = px(i, 'fontSize'); for (let k = .92; k > .5 && i.scrollWidth > i.clientWidth + 1; k -= .08) i.style.fontSize = (f * k).toFixed(1) + 'px'; }
function all() { due = 0; for (const r of document.querySelectorAll(ROOTS)) { if (r.hidden || !r.clientWidth) continue; for (const e of r.querySelectorAll(SEL)) mend(e); for (const i of r.querySelectorAll('input[type=number]')) if (i.value) number(i); } }
const soon = () => { if (!due) due = requestAnimationFrame(all); };
new MutationObserver(l => { if (l.some(m => m.type === 'childList' && m.addedNodes.length && !(m.target.id && /^(sesT|sesE|restT|voice|payN)$/.test(m.target.id)))) soon(); }).observe(document.body, { childList: true, subtree: true }); addEventListener('resize', soon); document.addEventListener('input', e => { if (e.target.type === 'number') number(e.target); }); if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon); window.Fit = { all };
})();
