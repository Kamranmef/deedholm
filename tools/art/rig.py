"""Limbs with real joints, and hands that can hold things.
Every limb hangs down from its own joint at (0, 0, 0). A right hand starts at the wrist: fingers run along -y, the palm looks to -x and the thumb is at +z.
The bar in a closed hand runs along z through GRIP; the pen in a pinch passes through PINCH. Left hands are mirrored by the game (js/clay.js)."""
from clay import *
A = lambda v: np.array(v, float)
O = {}
UP, FO, TH, SH = .080, .078, .088, .088          # upper arm, forearm, thigh, shin
GRIP = (-.0165, -.050, .0)                        # middle of the bar in a closed hand
PINCH = (-.0225, -.0720, .0205)                   # where thumb and first finger meet
def upper():
    c = Clay().tube([(0, .010, 0), (0, -.02, 0), (0, -.05, .001), (0, -UP, 0)], [.0325, .0335, .0285, .0262], 18, 18).ell((0, -UP, 0), .0268, seg=18)
    m = c.fuse(.0042, 230, 3, tint=1., bump=lambda V: -.0016 * np.exp(-((V[:, 1] + UP - .012) / .006) ** 2) * (V[:, 2] > -.01)); return m.ao(dist=.05, lo=.66, sky=.15)
def fore():
    c = Clay().ell((0, 0, 0), .0246, seg=18).tube([(0, 0, 0), (0, -.03, .001), (0, -.056, .001)], [.0246, .0252, .0275], 18, 14); m = c.fuse(.0042, 230, 3, tint=1.).ao(dist=.05, lo=.66, sky=.15)
    cu = Clay().lathe([(.021, -.0665), (.0285, -.0675), (.0315, -.064), (.0315, -.052), (.0290, -.0485), (.024, -.0485)], 24).raw(tint=1., crease=80); cu.C *= .9
    return join([m, cu.ao([m], dist=.03, lo=.6)], 250)
def fing(c, P, r): c.tube(P, r, 9, 16)
def arc(b, R, a0, a1, z, n=6): return [(b[0] + math.cos(a) * R, b[1] + math.sin(a) * R, z) for a in np.linspace(a0, a1, n)]
Z4 = (.0225, .0085, -.0055, -.0185); L4 = (.93, 1.04, 1.0, .84); R4 = (.0088, .0091, .0089, .0079)
def palm(c, w=1.): c.ell((0, 0, 0), .0185, seg=16).tube([(0, .012, 0), (0, -.012, 0)], [.0165, .0175], 14, 6); c.ell((.001, -.030, .002), (.0150 * w, .0265, .0265), seg=20); c.ell((-.006, -.022, .015), (.0125, .017, .0125), seg=14)
def hand(kind):
    c = Clay()
    if kind == 'hand':       # at ease
        palm(c)
        for z, l, r in zip(Z4, L4, R4): fing(c, [(.001, -.040, z * .92), (.001, -.054, z), (-.004, -.054 - .018 * l, z * 1.02), (-.015, -.054 - .030 * l, z * 1.02)], [r, r, r * .95, r * .78])
        fing(c, [(-.004, -.016, .018), (-.011, -.027, .031), (-.0165, -.043, .036), (-.0195, -.057, .034)], [.0098, .0095, .0088, .0072])
    if kind == 'grip':       # closed round a bar along z
        palm(c, .95); b = GRIP
        for z, l, r in zip(Z4, L4, R4): fing(c, [(.004, -.034, z * .95), *arc(b, .0195, .30, -3.75, z * .97, 7)], [r, *np.linspace(r, r * .82, 7)])
        fing(c, [(-.002, -.018, .020), (-.013, -.0235, .032), (-.028, -.032, .031), (-.0385, -.044, .0215)], [.0100, .0096, .0089, .0074])
    if kind == 'flat':       # pressed on something, or typing
        palm(c, .9)
        for i, (z, l, r) in enumerate(zip(Z4, L4, R4)): s = (.0065, .002, -.002, -.0065)[i]; fing(c, [(.000, -.040, z * .92), (.000, -.055, z), (-.0015, -.055 - .021 * l, z + s * .6), (-.0035, -.055 - .037 * l, z + s)], [r, r, r * .94, r * .78])
        fing(c, [(-.002, -.016, .018), (-.006, -.028, .033), (-.0075, -.042, .043), (-.009, -.055, .047)], [.0098, .0094, .0087, .0072])
    if kind == 'pinch':      # a pen, a brush, the handle of a cup
        palm(c); q = PINCH; fing(c, [(.001, -.040, Z4[0] * .92), (.0025, -.056, .0215), (-.0075, -.071, .0215), (q[0] + .0055, q[1] - .0045, q[2] + .001)], [R4[0], R4[0], R4[0] * .92, R4[0] * .74]); fing(c, [(-.004, -.016, .018), (-.015, -.030, .030), (-.0245, -.049, .0285), (q[0] - .0025, q[1] + .0065, q[2] + .003)], [.0098, .0094, .0085, .0068])
        for i in (1, 2, 3): r = R4[i]; t = (0, .0, .15, .3)[i]; fing(c, [(.002, -.036, Z4[i] * .94), *arc((-.0125, -.052), .0165, .25, -2.7 - t, Z4[i] * .97, 6)], [r, *np.linspace(r, r * .8, 6)])
    m = c.fuse(.0025, 330 if kind != 'grip' else 360, 2, tint=1.); return m.ao(dist=.026, lo=.46, sky=.12)
def glove():
    c = Clay().ell((-.004, -.050, .000), (.036, .042, .038), (0, 0, .12), 24).ell((-.016, -.062, .0), (.031, .028, .037), seg=20).ell((-.012, -.036, .034), (.015, .025, .016), (.5, 0, -.2), 16); m = c.fuse(.0045, 340, 4, tint=1.); m.ao(dist=.05, lo=.6, sky=.2)
    cu = Clay().lathe([(.021, .012), (.0275, .012), (.030, .008), (.030, -.012), (.027, -.018), (.02, -.018)], 22).raw('#f6eddb', crease=80); return join([m, cu.ao([m], dist=.03, lo=.65)])
def thigh():
    c = Clay().tube([(0, .008, 0), (0, -.03, .002), (0, -TH, 0)], [.0425, .0415, .0362], 18, 16).ell((0, -TH, .001), .0366, seg=18); return c.fuse(.005, 210, 3, tint=1.).ao(dist=.05, lo=.68, sky=.15)
def shin():
    m = Clay().ell((0, .001, 0), .0338, seg=18).tube([(0, 0, 0), (0, -.022, 0), (0, -.044, 0)], [.0338, .0345, .036], 18, 10).fuse(.005, 170, 3, tint=1.).ao(dist=.05, lo=.68, sky=.15); b = Clay().tube([(0, -.036, -.001), (0, -.06, -.002), (0, -SH, -.001)], [.0300, .0302, .0300], 16, 10).ell((0, -SH, 0), .0302, seg=16).fuse(.0046, 130, 3, '#6a462e').ao([m], dist=.05, lo=.6, sky=.2)
    cu = Clay().lathe([(.026, -.052), (.0355, -.052), (.0385, -.046), (.037, -.036), (.028, -.034)], 22).raw('#8a6242', crease=180); return join([m, b, cu.ao([m], dist=.03, lo=.65)], 270)
def foot():
    b = Clay().ell((0, .002, 0), (.0302, .026, .0305), seg=18).ell((0, -.012, .011), (.0318, .0225, .043), seg=20).ell((0, -.0145, .034), (.0308, .0185, .031), seg=20).fuse(.0042, 270, 5, '#6a462e'); b.V[:, 1] = np.maximum(b.V[:, 1], -.0285); b.ao(dist=.05, lo=.62, sky=.15); b.blend('#8a6242', .5 * ss(.0, .06, b.V[:, 2]) * ss(-.026, -.004, b.V[:, 1]))
    so = Clay().lathe([(0, -.035), (.9, -.035), (1, -.0318), (1, -.0258), (.92, -.0225), (0, -.0225)], 26, (0, 0, .013), (.0335, 1, .0535), f=lambda x, y, z, a, i: (x * (.92 + .1 * math.cos(a)), y, z)).raw('#3a271b', crease=50); return join([b, so], 300)
O.update(upper=upper(), fore=fore(), hand=hand('hand'), grip=hand('grip'), flat=hand('flat'), pinch=hand('pinch'), glove=glove(), thigh=thigh(), shin=shin(), foot=foot())
