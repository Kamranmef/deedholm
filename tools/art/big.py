"""Hands for the big talking characters: open, fist, point and grip. +y runs on from the forearm, the palm faces +z, the thumb is at -x."""
from clay import *
O = {}
def palm(c, w=1., curl=0.):
    c.ell((0, .15, 0), (.235 * w, .25, .125)); c.ell((0, .30, -.005), (.245 * w, .11, .105)); c.ell((-.12, .10, .07), (.115, .17, .095), (0, 0, .35)); c.ell((.13, .10, .055), (.095, .17, .08), (0, 0, -.15)); c.tube([(0, -.24, 0), (0, -.08, 0), (0, .06, 0)], [.185, .165, .19], flat=.82)
X4 = [-.175, -.06, .058, .168]; LEN = [.37, .42, .40, .31]; R4 = [.082, .086, .083, .073]
def finger(c, i, a, bend, k=1.):
    """a splays the finger, bend curls it towards the palm at each of its three joints"""
    p = Vector((X4[i], .335 - abs(i - 1.3) * .02, 0)); L = LEN[i] * k; P = [tuple(p + Vector((0, -.1, -.0))), tuple(p)]; th = 0
    for j, f in enumerate((.42, .32, .26)): th += bend[j]; p = p + Vector((math.sin(a) * math.cos(th), math.cos(a) * math.cos(th), math.sin(th))) * L * f; P.append(tuple(p))
    c.tube(P, [R4[i] * 1.02, R4[i] * 1.06, R4[i] * 1.0, R4[i] * .95, R4[i] * .84], seg=14, n=26)
    return P[-1]
def thumb(c, pts): c.tube(pts, [.1, .098, .085, .072], seg=14, n=24)
def make(kind):
    c = Clay()
    if kind == 'open': palm(c); [finger(c, i, a, (.06, .16, .16)) for i, a in enumerate((-.24, -.07, .09, .27))]; thumb(c, [(-.1, .04, .03), (-.235, .12, .07), (-.36, .235, .10), (-.43, .36, .10)])
    if kind == 'fist': palm(c, .98); [finger(c, i, a, (1.15, 1.35, 1.0), 1.0) for i, a in enumerate((-.03, -.01, .01, .03))]; thumb(c, [(-.13, .03, .06), (-.235, .15, .15), (-.17, .245, .27), (-.02, .27, .30)])
    if kind == 'point': palm(c, .98); finger(c, 0, -.02, (.04, .06, .04), 1.22); [finger(c, i, a, (1.15, 1.35, 1.0)) for i, a in ((1, .0), (2, .02), (3, .04))]; thumb(c, [(-.13, .03, .06), (-.235, .15, .14), (-.15, .25, .26), (0, .275, .29)])
    if kind == 'grip': palm(c); [finger(c, i, a, (.34, .5, .45), 1.06) for i, a in enumerate((-.1, -.03, .04, .12))]; thumb(c, [(-.12, .03, .05), (-.25, .13, .10), (-.33, .25, .19), (-.31, .37, .27)])
    m = c.fuse(.0125, 1500 if kind != 'fist' else 1300, 3, '#ffffff', 1); m.ao(None, .16, lo=.62, warm=(1.0, .86, .8)); return m
for k in ('open', 'fist', 'point', 'grip'): O['B' + k] = make(k)

def beard():
    """Gorm's beard, one mass of combed locks. It sits in his head's own space; the mouth stays clear at (0, -.64, 1.06)"""
    c = Clay(); c.ell((0, -.74, .36), (.86, .58, .6)); c.ell((0, -1.12, .5), (.55, .5, .42)); rng = np.random.default_rng(4)
    for row, n, y0, y1, out in ((0, 15, -.02, -1.15, 1.0), (1, 12, -.45, -1.55, .93), (2, 7, -.95, -1.85, .74)):
        for i in range(n):
            a = (i / (n - 1) - .5) * (3.0 if row == 0 else 2.5 if row == 1 else 1.5); s = math.sin(a); k = math.cos(a); w = (1 if i % 2 else -1) * .09; m = abs(a) < .62 and row < 2
            ys = -.98 if m else y0 - abs(rng.normal(0, .04)); ye = y1 - .16 * k + rng.normal(0, .06); mid = (ys + ye) / 2; r = .135 if row else .14
            c.tube([(s * 1.0, ys, k * .93 * (.86 if m else 1)), (s * 1.06 * out + w * .5, mid, k * .98 * out + .02), (s * .84 * out - w, ye + .1, k * .9 * out + .06), (s * .66 * out - w * .1, ye - .12, k * .86 * out + .13)], [r * .8, r * 1.15, r * .85, r * .22], 12, 24)
    m = c.fuse(.024, 3600, 2, '#ffffff', 1); V = m.V; m.ao(None, .22, lo=.5, warm=(1.0, .82, .74)); return m
def tash():
    c = Clay()
    for s in (-1, 1):
        c.tube([(.02 * s, -.38, 1.12), (.24 * s, -.47, 1.17), (.55 * s, -.47, 1.07), (.85 * s, -.34, .93), (1.02 * s, -.1, .88), (.95 * s, .06, .9)], [.13, .165, .15, .12, .075, .03], 16, 40); c.tube([(.05 * s, -.33, 1.14), (.3 * s, -.38, 1.17), (.58 * s, -.36, 1.05), (.8 * s, -.24, .95)], [.09, .11, .09, .03], 12, 26)
    m = c.fuse(.017, 1500, 2, '#ffffff', 1); m.ao(None, .15, lo=.6, warm=(1.0, .82, .74)); return m
O['Bbeard'] = beard(); O['Btash'] = tash()
if __name__ == '__main__': pack(O, '../../models/big', 'big')
